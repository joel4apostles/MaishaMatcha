import Image from "next/image";
import { useTranslations } from "next-intl";
import { drinkPhoto } from "@/lib/drinkPhoto";

/**
 * The drink being chosen: the closest photograph from the bar, with a line
 * naming any extra it does not show. A tea we have not photographed is a
 * field of its own colour with 茶 brushed on it, never someone else's cup.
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
          <span lang="ja" className="select-none font-brush text-[clamp(3.5rem,8vw,7rem)] leading-none text-washi/85">
            茶
          </span>
        </div>
      )}
      {missing.length ? (
        <p className="absolute inset-x-0 bottom-0 bg-washi/95 px-3 py-2 text-[0.8125rem] leading-snug text-sumi/85">{t("photoWithout", { extras: missing.join(", ") })}</p>
      ) : null}
    </div>
  );
}
