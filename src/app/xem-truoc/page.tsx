import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ContactBlock } from "@/components/content/ContactBlock";
import { MarkdownArticle } from "@/components/content/MarkdownPage";
import { CategoriesAndLookbook, FaqSection, HeroSection, PromoSection } from "@/components/home/HomeSections";
import { Container } from "@/components/ui/Container";
import { fetchPreview } from "@/lib/storefront/api";
import { clientIpFrom } from "@/lib/storefront/client-ip";
import { dataOrNotFound } from "@/lib/storefront/unwrap";
import type { WebHomeSectionDto, WebSiteSettingsDto } from "@/lib/storefront/types";

// Staff draft preview: per request, never cached (the fetch is no-store), never indexed.
export const metadata: Metadata = { title: { absolute: "Xem trước nội dung | Freshbag" }, robots: { index: false, follow: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function PreviewNotice({ label }: { label: string }) {
  return <p className="test-notice" role="status">Bản xem trước chưa xuất bản · {label}</p>;
}

function HomeSectionPreview({ section }: { section: WebHomeSectionDto }) {
  switch (section.key) {
    case "hero": return <HeroSection section={section}/>;
    case "promo-tiles": return <Container><PromoSection section={section}/></Container>;
    case "lookbook": return <Container><CategoriesAndLookbook roots={[]} lookbook={section}/></Container>;
    case "faq": return <Container><FaqSection section={section}/></Container>;
    default: return null;
  }
}

function SettingsPreview({ settings }: { settings: WebSiteSettingsDto }) {
  return <Container className="py-8"><div className="mx-auto max-w-3xl space-y-6">
    <section className="rounded-[var(--radius-control)] border border-[var(--color-line)] bg-white p-5"><h2 className="text-lg font-bold text-[var(--color-brand)]">Banner thử nghiệm</h2><p className="mt-2 text-sm">{settings.testBannerEnabled ? "Bật" : "Tắt"}</p>{settings.testBannerEnabled && <div className="test-notice mt-3">{settings.testBannerText || "Bản thử nghiệm"}</div>}</section>
    <ContactBlock settings={settings}/>
  </div></Container>;
}

export default async function PreviewPage({ searchParams }: Props) {
  const raw = (await searchParams).token;
  const token = typeof raw === "string" ? raw.trim() : "";
  if (!token || token.length > 1024) notFound();
  const preview = dataOrNotFound(await fetchPreview(token, clientIpFrom(await headers())));
  if (preview.kind === "Page" && preview.page) return <><PreviewNotice label={`Trang ${preview.key}`}/><Container className="py-8 md:py-12"><MarkdownArticle page={preview.page}/></Container></>;
  if (preview.kind === "HomeSection" && preview.homeSection) return <><PreviewNotice label={`Trang chủ · ${preview.key}`}/><HomeSectionPreview section={preview.homeSection}/></>;
  if (preview.kind === "SiteSettings" && preview.settings) return <><PreviewNotice label="Cài đặt website"/><SettingsPreview settings={preview.settings}/></>;
  notFound();
}
