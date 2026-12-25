import { describe, expect, it } from "vitest";
import { drinkPhoto, extraPhotos } from "@/lib/drinkPhoto";

describe("the photograph of a chosen drink", () => {
  it("shows a matcha latte, plain or with a pictured extra", () => {
    expect(drinkPhoto("Uji", ["prep.latte", "leche.avena"])?.missing).toEqual([]);
    expect(drinkPhoto("Nishio", ["prep.latte", "extra.ube"])).toEqual({ photo: extraPhotos["extra.ube"], missing: [] });
  });
  it("names every extra the photograph does not show", () => {
    expect(drinkPhoto("Uji", ["prep.latte", "extra.coconut-cloud"])?.missing).toEqual(["extra.coconut-cloud"]);
    expect(drinkPhoto("Uji", ["prep.latte", "extra.coconut-cloud", "extra.ube", "extra.pure-mango"])).toEqual({
      photo: extraPhotos["extra.ube"],
      missing: ["extra.coconut-cloud", "extra.pure-mango"],
    });
  });
  it("shows the black tea latte as itself", () => {
    expect(drinkPhoto("Black Tea", ["prep.te-latte", "extra.ube"])?.missing).toEqual(["extra.ube"]);
    expect(drinkPhoto("Black Tea", ["prep.solo"])).toBeNull();
  });
  it("never passes a latte off as another tea", () => {
    expect(drinkPhoto("Uji", ["prep.usucha"])).toBeNull();
    expect(drinkPhoto("Hojicha", ["prep.te-latte", "leche.vaca"])).toBeNull();
  });
});
