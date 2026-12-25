import type { Locale } from "@/i18n/routing";

/**
 * Site-wide constants. Contact/address values are placeholders to be
 * replaced before or shortly after launch.
 */
export const site = {
  name: "maisha matcha",
  city: "Murcia",
  country: "España",
  email: "hola@maishamatcha.es",
  instagram: "@maishamatcha",
  instagramUrl: "https://instagram.com/maishamatcha",
  // Address from the founder (2026-11-05). geo is still approximate (city
  // centre): replace with the exact pin from Google Maps.
  address: "Plaza Cetina, 3",
  geo: { lat: 37.9834, lng: -1.128 },
} as const;

/** Opens the phone's maps app on the salon. */
export const siteMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  `maisha matcha, ${site.address}, ${site.city}`,
)}`;

/** From the founder's CafeRadar listing, confirmed 2026-12-25. Closed on Sundays. */
export const openingHours = {
  days: ["mon", "tue", "wed", "thu", "fri", "sat"],
  opens: "09:30",
  closes: "19:00",
};

const hours: Record<Locale, string> = {
  es: "Lun a Sáb · 9:30 a 19:00",
  en: "Mon to Sat · 9:30 to 19:00",
};

export function siteHours(locale: Locale): string {
  return hours[locale];
}
