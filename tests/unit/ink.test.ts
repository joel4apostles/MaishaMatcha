import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { carta } from "@/content/carta";
import { TEAS } from "@/content/ink/teas";
import { WORDS } from "@/content/ink/words";
import { story } from "@/content/story";
import { teaInk } from "@/lib/teaInk";

describe("brush characters", () => {
  it("have their real number of strokes", () => {
    const counts: Record<string, number> = { 茶: 9, 和: 8, 禅: 13, 光: 6, 一: 1, 宇: 6, 西: 6, 鹿: 11, 紅: 9, 焙: 12 };
    const all: Record<string, unknown[]> = { ...TEAS, ...WORDS };
    for (const [c, n] of Object.entries(counts)) expect(all[c], c).toHaveLength(n);
  });

  it("exist for every phrase a page opens with", () => {
    const files = execFileSync("find", ["app/[locale]", "-name", "*.tsx"], { encoding: "utf8" }).trim().split("\n");
    const phrases = files.flatMap((f) => [...readFileSync(f, "utf8").matchAll(/brush="([^"]+)"/g)].map((m) => m[1]));
    expect(phrases.length).toBeGreaterThan(4);
    for (const c of phrases.join("")) expect(Object.keys(WORDS)).toContain(c);
  });

  it("are different for every tea on the carta", () => {
    const teas = carta.filter((c) => c.slug === "matcha" || c.slug === "otros-tes").flatMap((c) => c.items);
    expect(new Set(teas.map((t) => teaInk(t.name))).size).toBe(teas.length);
  });

  it("exist for every chapter, and a large sentence is the chapter's own", () => {
    for (const c of story) {
      if (c.glyph && c.id !== "uji") expect(Object.keys(WORDS)).toContain(c.glyph);
      if (c.pull) for (const l of ["es", "en"] as const) expect(c.body[l]).toContain(`${c.pull[l]} `);
    }
  });
});
