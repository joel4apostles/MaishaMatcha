import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createLocalReq, initTransaction, killTransaction, type Payload } from "payload";
import { lockMember } from "@/cms/db";
import { onPremiumInvoicePaid, onPremiumSubscription } from "@/lib/premium";
import { boot } from "./harness";

/**
 * Two things happening to one member at the same moment. Payload writes the
 * whole record back, so without a lock the slower one undoes the other.
 * Each race runs several times: a single lucky order proves nothing.
 */
const ROUNDS = 12;
let payload: Payload;
const fetchMock = vi.fn(async () => new Response("{}"));
const emails = (to: string) =>
  (fetchMock.mock.calls as unknown as [string, { body: string }][]).filter(([url, init]) => String(url).includes("api.resend.com") && JSON.parse(init.body).to === to);

beforeAll(async () => {
  payload = await boot();
  process.env.RESEND_API_KEY = "re_test";
  vi.stubGlobal("fetch", fetchMock);
});
afterAll(() => {
  delete process.env.RESEND_API_KEY;
  vi.unstubAllGlobals();
});

const member = (email: string) =>
  payload.create({ collection: "members", overrideAccess: true, data: { name: "Race", email, tier: "customer", status: "active", locale: "es" } });
const read = (id: number) => payload.findByID({ collection: "members", id, depth: 0, overrideAccess: true, showHiddenFields: true });
const premium = (id: number) => ({ kind: "premium", memberId: String(id), taxBp: "2100" });
const rounds = async (run: (i: number) => Promise<void>) => { for (let i = 0; i < ROUNDS; i++) await run(i); };

describe("one member, two changes at once", () => {
  it("sends one welcome when Stripe repeats an event at the same moment", () =>
    rounds(async (i) => {
      const m = await member(`welcome${i}@race.test`);
      const sub = { id: `sub_r${i}`, status: "active", metadata: premium(m.id) };
      await Promise.all([10, 11, 12].map((at) => onPremiumSubscription(payload, sub, false, at)));
      await onPremiumSubscription(payload, sub, false, 13);
      expect(emails(m.email)).toHaveLength(1);
    }));

  it("never lets an older event undo a cancellation", () =>
    rounds(async (i) => {
      const m = await member(`cancel${i}@race.test`);
      const sub = { id: `sub_c${i}`, status: "active", metadata: premium(m.id) };
      await onPremiumSubscription(payload, sub, false, 10);
      await Promise.all([
        onPremiumSubscription(payload, { ...sub, status: "canceled" }, true, 30),
        onPremiumSubscription(payload, sub, false, 20),
      ]);
      expect((await read(m.id)).subscriptionStatus).toBe("cancelled");
    }));

  it("settles events of the same second by what cannot be undone", () =>
    rounds(async (i) => {
      const m = await member(`tie${i}@race.test`);
      const sub = { id: `sub_t${i}`, status: "active", metadata: premium(m.id) };
      await Promise.all([onPremiumSubscription(payload, { ...sub, status: "incomplete" }, false, 10), onPremiumSubscription(payload, sub, false, 10)]);
      expect((await read(m.id)).subscriptionStatus).toBe("active");
      await Promise.all([onPremiumSubscription(payload, { ...sub, status: "canceled" }, true, 20), onPremiumSubscription(payload, sub, false, 20)]);
      expect((await read(m.id)).subscriptionStatus).toBe("cancelled");
    }));

  it("does not lock anything for a caller Payload will refuse", async () => {
    const m = await member("stranger@race.test");
    const req = await createLocalReq({}, payload);
    await initTransaction(req);
    try {
      await lockMember(req, m.id); // Held here: a refused caller must not even wait for it.
      const stranger = { collection: "members" as const, overrideAccess: false, data: { notes: "x" } };
      await expect(payload.update({ ...stranger, id: m.id })).rejects.toThrow();
      await expect(payload.update({ ...stranger, where: { id: { exists: true } } })).rejects.toThrow();
    } finally {
      await killTransaction(req);
    }
    expect((await read(m.id)).notes ?? null).toBeNull();
  }, 5000);

  it("keeps both changes, by record and in bulk", () =>
    rounds(async (i) => {
      const m = await member(`both${i}@race.test`);
      await Promise.all([
        payload.update({ collection: "members", id: m.id, overrideAccess: true, data: { notes: "a" } }),
        payload.update({ collection: "members", id: m.id, overrideAccess: true, data: { favoriteRecipeCode: "b" } }),
        payload.update({ collection: "members", where: { id: { equals: m.id } }, overrideAccess: true, data: { boxDelivery: "shipping" } }),
      ]);
      expect(await read(m.id)).toMatchObject({ notes: "a", favoriteRecipeCode: "b", boxDelivery: "shipping" });
    }));

  it("says once that a box is ready when the invoice arrives twice at once", async () => {
    const rate = await payload.create({ collection: "tax-rates", overrideAccess: true, data: { name: "IVA 21 race test", rateBasisPoints: 2100 } as never });
    const cat = await payload.create({ collection: "menu-categories", overrideAccess: true, data: { slug: "tienda-race", title: "Tienda race", order: 98, shop: true } });
    const tin = await payload.create({ collection: "menu-items", overrideAccess: true, data: { name: "Lata race", category: cat.id, priceCents: 2400, taxRate: rate.id, description: "Ceremonial.", color: "#5E7A2E", stock: 50 } as never });
    const before = await payload.findGlobal({ slug: "business", depth: 0, overrideAccess: true });
    await payload.updateGlobal({ slug: "business", data: { premiumProduct: tin.id } as never });
    try {
      await rounds(async (i) => {
        const m = await member(`box${i}@race.test`);
        const invoice = { id: `in_race${i}`, amount_paid: 1500, customer: `cus_r${i}`, subscription: `sub_b${i}`, payment_intent: `pi_r${i}`, subscription_details: { metadata: premium(m.id) } };
        await Promise.all([onPremiumInvoicePaid(payload, invoice), onPremiumInvoicePaid(payload, invoice)]);
        expect(emails(m.email).map(([, init]) => JSON.parse(init.body).subject)).toHaveLength(1);
      });
    } finally {
      await payload.updateGlobal({ slug: "business", data: { premiumProduct: (before as { premiumProduct?: unknown }).premiumProduct ?? null } as never });
    }
  });
});
