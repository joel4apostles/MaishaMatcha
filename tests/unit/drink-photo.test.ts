import { describe, expect, it } from "vitest";
import { drinkPhoto, extraPhotos } from "@/lib/drinkPhoto";

describe("the order sheet's photograph", () => {
  it("shows a matcha latte, plain or with one pictured extra", () => {
    expect(drinkPhoto("Uji", ["prep.latte", "leche.avena"])).toBeTruthy();
    expect(drinkPhoto("Nishio", ["prep.latte", "extra.ube"])).toBe(extraPhotos["extra.ube"]);
  });
  it("never shows a drink that was not ordered", () => {
    expect(drinkPhoto("Uji", ["prep.usucha"])).toBeNull();
    expect(drinkPhoto("Hojicha", ["prep.te-latte", "leche.vaca"])).toBeNull();
    expect(drinkPhoto("Uji", ["prep.latte", "extra.coconut-cloud"])).toBeNull();
    expect(drinkPhoto("Uji", ["prep.latte", "extra.ube", "extra.pure-mango"])).toBeNull();
  });
});
