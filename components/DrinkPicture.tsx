import Image from "next/image";
import { useTranslations } from "next-intl";
import { teaInk } from "@/lib/teaInk";
import { drinkPhoto } from "@/lib/drinkPhoto";
import { Ink } from "./Ink";

/**
 * The drink being chosen: the closest photograph from the bar, with a line
 * naming any extra it does not show. A tea we have not photographed is a
 * field of its own colour with its character written on it, never someone else's cup.
 */
export function DrinkPicture({
  name,
  color,
  modifierKeys,
  labels,
  sizes,
  className = "",
}: {
  name: string;
  color: string;
  modifierKeys: string[];
  /** Option key to its name, for the line under the photograph. */
  labels: Record<string, string>;
  sizes: string;
  className?: string;
}) {
  const t = useTranslations("create");
  const shot = drinkPhoto(name, modifierKeys);
  const missing = shot?.missing.map((k) => labels[k]).filter(Boolean) ?? [];
  return (
    <div className={`relative overflow-hidden ${className}`.trim()}>
      {shot ? (
        <Image key={shot.photo.src} src={shot.photo} alt="" fill sizes={sizes} placeholder="blur" className="anim-rise object-cover" />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 grid place-items-center" style={{ backgroundColor: color }}>
          <span key={name} className="ink-go block w-[min(42%,15rem)] text-washi/85">
            <Ink strokes={teaInk(name)} ms={1100} />
          </span>
        </div>
      )}
      {missing.length ? (
        <p className="absolute inset-x-0 bottom-0 bg-washi/95 px-3 py-2 text-[0.8125rem] leading-snug text-sumi/85">{t("photoWithout", { extras: missing.join(", ") })}</p>
      ) : null}
    </div>
  );
}
