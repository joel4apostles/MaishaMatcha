import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { useTranslations } from "next-intl";
import { Eyebrow } from "@/components/Eyebrow";
import { RecipeBuilder } from "@/components/RecipeBuilder";
import { MadeYourWay } from "@/components/MadeYourWay";
import { pageMetadata } from "@/lib/seo";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "meta.create" });
  return pageMetadata({
    locale: locale as Locale,
    path: "/crea",
    title: t("title"),
    description: t("description"),
  });
}

export default async function CreatePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return <CreateContent />;
}

function CreateContent() {
  const t = useTranslations("create");
  return (
    <>
      <RecipeBuilder>
        <Eyebrow>{t("eyebrow")}</Eyebrow>
        <h1 className="mt-7 max-w-[12ch] text-balance font-serif text-hero font-light text-sumi">{t("title")}</h1>
        <p className="mt-8 max-w-[34ch] text-xl leading-relaxed text-sumi/80">{t("intro")}</p>
      </RecipeBuilder>
      <MadeYourWay atBar />
    </>
  );
}
