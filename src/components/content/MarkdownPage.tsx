import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cache } from "react";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Container } from "@/components/ui/Container";
import { JsonLd } from "@/components/JsonLd";
import { absoluteUrl, breadcrumbJsonLd, createMetadata, organizationId } from "@/lib/seo";
import { fetchPage } from "@/lib/storefront/api";
import type { PageKey, WebPageDto } from "@/lib/storefront/types";
import { dataOrNotFound } from "@/lib/storefront/unwrap";
import { Markdown } from "./Markdown";

const readPage = cache(async (key: PageKey) => dataOrNotFound(await fetchPage(key)));

export async function markdownPageMetadata(key: PageKey): Promise<Metadata> {
  const page = await readPage(key);
  return createMetadata({ title: page.title, description: page.seoDescription || page.title, path: `/${key}` });
}

const SCHEMA_TYPE: Partial<Record<PageKey, string>> = { "gioi-thieu": "AboutPage", "lien-he": "ContactPage" };

/** The page header and Markdown body; shared by the live pages and the draft preview. */
export function MarkdownArticle({ page, children }: { page: Pick<WebPageDto, "title" | "body" | "publishedUtc">; children?: ReactNode }) {
  const published = new Date(page.publishedUtc);
  const date = Number.isFinite(published.getTime()) ? published : null;
  return <div className="mx-auto max-w-4xl">
    <header className="rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface)] p-6 md:p-8">
      <span className="eyebrow">FRESHBAG</span>
      <h1 className="mt-3 text-2xl font-bold leading-snug text-[var(--color-brand)] md:text-4xl">{page.title}</h1>
      {date && <p className="mt-2 text-xs text-[var(--color-muted)]">Cập nhật: <time dateTime={date.toISOString()}>{date.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</time></p>}
    </header>
    <article className="mt-8 rounded-[var(--radius-control)] border border-[var(--color-line)] bg-white p-5 md:p-7"><Markdown source={page.body}/></article>
    {children && <div className="mt-8">{children}</div>}
  </div>;
}

/** A published static/policy page (`/api/web/content/pages/{key}`); 404 when it was never published. */
export async function MarkdownPage({ pageKey, children }: { pageKey: PageKey; children?: ReactNode }) {
  const page = await readPage(pageKey);
  const path = `/${pageKey}`;
  const schemaType = SCHEMA_TYPE[pageKey] ?? "WebPage";
  return <>
    <JsonLd data={breadcrumbJsonLd([{ name: "Trang chủ", href: "/" }, { name: page.title, href: path }])}/>
    <JsonLd data={{ "@context": "https://schema.org", "@type": schemaType, name: page.title, url: absoluteUrl(path), description: page.seoDescription, dateModified: page.publishedUtc, inLanguage: "vi", ...(schemaType !== "WebPage" ? { mainEntity: { "@id": organizationId } } : {}) }}/>
    <Breadcrumb label={page.title}/>
    <Container className="py-8 md:py-12"><MarkdownArticle page={page}>{children}</MarkdownArticle></Container>
  </>;
}
