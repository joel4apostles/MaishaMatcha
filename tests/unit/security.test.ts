import { describe, expect, it } from "vitest";
import { deviceLabel } from "@/lib/auth/device";
import { isSealed, open, seal } from "@/lib/auth/secretBox";
import { adminCsp, posCsp, siteCsp } from "@/lib/csp";
import { hourBars, openState } from "@/lib/dashboard";
import { centsFromText, textFromCents } from "@/lib/euroInput";

describe("authenticator secrets at rest", () => {
  it("come back whole, differ every time, and never show the secret", () => {
    const secret = "JBSWY3DPEHPK3PXP";
    const a = seal(secret);
    expect(isSealed(a)).toBe(true);
    expect(a).not.toContain(secret);
    expect(seal(secret)).not.toBe(a);
    expect(open(a)).toBe(secret);
    expect(seal(a)).toBe(a);
  });
  it("still read plain secrets from before, and never turn a damaged one into nothing", () => {
    expect(open("JBSWY3DPEHPK3PXP")).toBe("JBSWY3DPEHPK3PXP");
    const sealed = seal("JBSWY3DPEHPK3PXP");
    const damaged = sealed.slice(0, -4) + (sealed.endsWith("AAAA") ? "BBBB" : "AAAA");
    expect(open(damaged)).toBe(damaged);
  });
});

describe("what the browser may load", () => {
  it("lets no unknown script run in the admin", () => {
    const script = adminCsp("abc").split("; ").find((d) => d.startsWith("script-src"))!;
    expect(script).toContain("'nonce-abc'");
    expect(script).not.toContain("unsafe-inline");
  });
  it("refuses framing and plugins everywhere", () => {
    for (const csp of [adminCsp("x"), posCsp, siteCsp]) {
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).toContain("object-src 'none'");
    }
  });
});

describe("prices typed in euros", () => {
  it("reads what people type", () => {
    expect(centsFromText("7,40")).toBe(740);
    expect(centsFromText("7.4")).toBe(740);
    expect(centsFromText(" 11 €")).toBe(1100);
    expect(centsFromText("0,05")).toBe(5);
    expect(centsFromText("-0,50")).toBe(-50);
    expect(centsFromText("")).toBeNull();
  });
  it("refuses what is not a price", () => {
    for (const t of ["7,405", "siete", "1.234,50", "7,", "--5"]) expect(centsFromText(t)).toBeUndefined();
  });
  it("goes back and forth", () => {
    for (const c of [0, 5, 99, 740, 123456, -50]) expect(centsFromText(textFromCents(c))).toBe(c);
  });
});

it("names devices", () => {
  expect(deviceLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605 Version/19.0 Mobile Safari/604.1")).toBe("Safari · iPhone");
  expect(deviceLabel("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/159.0 Safari/537.36")).toBe("Chrome · Mac");
  expect(deviceLabel("Mozilla/5.0 (Windows NT 10.0) Chrome/159.0 Safari/537.36 Edg/159.0")).toBe("Edge · Windows");
  expect(deviceLabel(null)).toBe("Navegador");
});

describe("the dashboard's day", () => {
  const hours = { openDays: ["mon", "tue", "wed", "thu", "fri", "sat"], openingTime: "09:30", closingTime: "19:00" };
  it("knows when the salon is open, in Spanish time", () => {
    expect(openState(hours, new Date("2026-12-18T08:00:00Z"))).toEqual({ state: "before", time: "9:30" });
    expect(openState(hours, new Date("2026-12-18T08:30:00Z")).state).toBe("open");
    expect(openState(hours, new Date("2026-12-18T18:00:00Z")).state).toBe("after");
    expect(openState(hours, new Date("2026-12-20T11:00:00Z")).state).toBe("closed");
  });
  it("draws opening hours, one peak, and any sale outside them", () => {
    const by = Array.from({ length: 24 }, () => 0);
    expect(hourBars(by).map((b) => b.hour)).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
    expect(hourBars(by).some((b) => b.peak)).toBe(false);
    by[12] = 500; by[17] = 1000; by[20] = 100;
    const bars = hourBars(by);
    expect(bars.at(-1)!.hour).toBe(20);
    expect(bars.filter((b) => b.peak).map((b) => b.hour)).toEqual([17]);
    expect(bars.find((b) => b.hour === 12)!.percent).toBe(50);
  });
});
