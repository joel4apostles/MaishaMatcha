import type { Payload } from "payload";
import { setupSteps, type Lang } from "@/lib/dashboard";

/** The set-up list with its live answers. */
export async function setupState(payload: Payload, lang: Lang) {
  const now = new Date().toISOString();
  const [business, shop, upcoming] = await Promise.all([
    payload.findGlobal({ slug: "business", overrideAccess: true, depth: 0 }),
    payload.count({ collection: "menu-items", overrideAccess: true, where: { and: [{ "category.shop": { equals: true } }, { available: { equals: true } }] } }),
    payload.count({ collection: "events", overrideAccess: true, where: { startsAt: { greater_than: now } } }),
  ]);
  return setupSteps({
    legalName: business.legalName,
    nif: business.nif,
    stripe: Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET),
    email: Boolean(process.env.RESEND_API_KEY),
    shopProducts: shop.totalDocs,
    foundingReady: Boolean(business.foundingOpen && business.foundingPriceCents && business.foundingTaxRate),
    upcomingEvents: upcoming.totalDocs,
    onlineOrdering: Boolean(business.onlineOrdering),
  }, lang);
}
