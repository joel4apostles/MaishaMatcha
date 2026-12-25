import Image from "next/image";
import { drinkPhoto } from "@/lib/drinkPhoto";
import { drinkBands } from "@/lib/pos/drinkBands";
import type { CatalogItem } from "@/lib/pos/pricing";

/**
 * The drink being ordered: its photograph when we have that exact one, else
 * its layers as flat colour. Decorative, the options beside it say the same.
 */
export function DrinkPicture({ item, modifierKeys }: { item: CatalogItem; modifierKeys: string[] }) {
  const photo = drinkPhoto(item.name, modifierKeys);
  return (
    <div aria-hidden="true" className="relative aspect-[4/5] min-h-full overflow-hidden bg-sumi/[0.03]">
      {photo ? (
        <Image key={photo.src} src={photo} alt="" fill sizes="(min-width: 640px) 14rem, 38vw" className="settle-in object-cover" />
      ) : (
        <div className="absolute inset-0 flex flex-col">
          {drinkBands(item, modifierKeys).map((b) => (
            <div key={b.id} className="settle-in" style={{ flexGrow: b.grow, flexBasis: 0, backgroundColor: b.color }} />
          ))}
        </div>
      )}
    </div>
  );
}
