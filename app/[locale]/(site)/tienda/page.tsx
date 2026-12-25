import type { Metadata } from "next";
import stillLife from "@/public/images/shop-tins.jpg";
import { getPayload } from "payload";
import { getTranslations, setRequestLocale } from "next-intl/server";
import config from "@payload-config";
import { PageOpening } from "@/components/PageOpening";
import { QuietLink } from "@/components/Button";
import { OnlineOrder } from "@/components/OnlineOrder";
import { availableSlots } from "@/lib/online";
import { currentMember } from "@/lib/members-server";
import { loadCatalog } from "@/lib/pos/sales";
import { addLine } from "@/lib/shop";
import { stripeEnabled } from "@/lib/stripe";
import { pageMetadata } from "@/lib/seo";
import type { Locale } from "@/i18n/routing";

// Stock and slots change by the minute.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "meta.shop" });
  return pageMetadata({ locale: locale as Locale, path: "/tienda", title: t("title"), description: t("description") });
}

async function load(locale: "es" | "en") {
  try {
    const payload = await getPayload({ config });
    const products = (await loadCatalog(payload, locale, "online")).filter((i) => i.shop);
    const { enabled, slots } = await availableSlots(payload);
    return { open: enabled && products.length > 0, products, slots };
  } catch {
    return { open: false, products: [], slots: [] };
  }
}

/** The shop: products the team uploads in /admin (a Tienda category), collected at the salon. */
export default async function ShopPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ add?: string | string[] }>;
}) {
  const { locale } = await params;
  const { add } = await searchParams;
  setRequestLocale(locale as Locale);
  const t = await getTranslations({ locale: locale as Locale, namespace: "shop" });
  const o = await getTranslations({ locale: locale as Locale, namespace: "order" });
  const [data, member] = await Promise.all([load(locale as "es" | "en"), currentMember()]);

  return (
    <>
      <PageOpening compact={data.open} eyebrow={t("eyebrow")} title={data.open ? t("title") : t("soon")} brush="茶" phrase={t("phrase")} photo={stillLife} alt={t("photoAlt")} photoClass="object-[50%_75%]">
        <p className="mt-8 max-w-[34ch] text-xl leading-relaxed text-sumi/80">{data.open ? t("intro") : t("soonBody")}</p>
        {!data.open ? (
          <div className="mt-8">
            <QuietLink href="/menu">{o("toCarta")}</QuietLink>
          </div>
        ) : null}
      </PageOpening>
      {data.open ? (
    <div className="px-6 sm:px-8 lg:px-14">
      <div className="mx-auto max-w-page pt-12 pb-24 sm:pt-16 sm:pb-32">
        <OnlineOrder
            variant="shop"
            catalog={data.products}
            slots={data.slots}
            stripe={stripeEnabled()}
            initialLines={addLine(data.products, add)}
            customer={member ? { name: member.name, email: member.email } : null}
          />
      </div>
    </div>
      ) : null}
    </>
  );
}
