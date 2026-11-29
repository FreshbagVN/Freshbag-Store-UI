import { resolveContentImage } from "@/lib/storefront/images";
import type { WebHomeDto, WebHomeItemDto, WebHomeSectionDto } from "@/lib/storefront/types";
import type { HeroSlide } from "@/components/HomeShowcase";

export const HOME_SECTION_KEYS = ["hero", "promo-tiles", "lookbook", "faq"] as const;
export type HomeSectionKey = (typeof HOME_SECTION_KEYS)[number];

/** A content link: a site path (`/…`, not `//…`) or an absolute http(s) URL; anything else falls back to `/`. */
export function safeLink(url: string | null | undefined): string {
  const value = (url ?? "").trim();
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  if (/^https?:\/\//i.test(value)) return value;
  return "/";
}

/** The published section with that key and at least one item, else null (the page omits it). */
export function homeSection(home: WebHomeDto | null, key: HomeSectionKey): WebHomeSectionDto | null {
  const section = home?.sections.find((s) => s.key === key);
  return section && section.items.length ? section : null;
}

export type ImageItem = WebHomeItemDto & { image: string; href: string };

/** Items that carry a loadable image (hero, promo tiles and lookbook require one). */
export function imageItems(section: WebHomeSectionDto | null): ImageItem[] {
  return (section?.items ?? []).flatMap((item) => {
    const image = resolveContentImage(item.imageUrl);
    return image ? [{ ...item, image, href: safeLink(item.linkUrl) }] : [];
  });
}

export function heroSlides(section: WebHomeSectionDto | null): HeroSlide[] {
  return imageItems(section).map((item) => ({ title: item.title, text: item.text, label: item.linkLabel || "Khám phá ngay", href: item.href, image: item.image, mobileImage: item.image, productName: item.title || "Freshbag" }));
}

export function promoTiles(section: WebHomeSectionDto | null) {
  return imageItems(section).map((item) => ({ title: item.title, caption: item.text, href: item.href, image: item.image, banner: true, cta: item.linkLabel }));
}
