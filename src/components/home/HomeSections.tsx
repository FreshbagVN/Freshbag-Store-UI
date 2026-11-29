/* eslint-disable @next/next/no-img-element -- content images are served by the /media proxy. */
import Link from "next/link";
import { CollectionBanners, Hero } from "@/components/HomeShowcase";
import { Icon } from "@/components/ui/Icon";
import { heroSlides, imageItems, promoTiles, type ImageItem } from "@/lib/home-content";
import type { WebCategoryNodeDto, WebHomeSectionDto } from "@/lib/storefront/types";

/** Banner images of the mockup, matched to a curated category by slug keywords (no match → text card). */
const CATEGORY_IMAGES: [RegExp, string][] = [
  [/deo-cheo/, "/banners/cat-tui-deo-cheo.webp"],
  [/du-lich|hanh-ly/, "/banners/cat-tui-du-lich.webp"],
  [/vali/, "/banners/cat-vali.webp"],
  [/cap|cong-so/, "/banners/cat-cap-cong-so.webp"],
  [/tui-xach|tote/, "/banners/cat-tui-xach.webp"],
  [/balo|ba-lo/, "/banners/cat-balo.webp"],
];
const categoryImage = (slug: string) => CATEGORY_IMAGES.find(([pattern]) => pattern.test(slug))?.[1] ?? null;
const categoryHref = (slug: string) => `/san-pham?cat=${encodeURIComponent(slug)}`;

export function HeroSection({ section }: { section: WebHomeSectionDto | null }) {
  const slides = heroSlides(section);
  return slides.length ? <Hero slides={slides}/> : null;
}

export function PromoSection({ section }: { section: WebHomeSectionDto | null }) {
  const tiles = promoTiles(section);
  return tiles.length ? <CollectionBanners items={tiles}/> : null;
}

function Spotlight({ item, badge }: { item: ImageItem; badge?: string | null }) {
  return <Link href={item.href} className="yuumy-cat-spotlight">
    <img src={item.image} alt={item.title || "Bộ sưu tập Freshbag"} width="1080" height="1350" loading="lazy"/>
    {badge && <span className="yuumy-spotlight-badge">{badge}</span>}
    <div className="yuumy-spotlight-copy">
      {item.title && <h3>{item.title}</h3>}
      {item.text && <p>{item.text}</p>}
      <span className="yuumy-spotlight-cta">{item.linkLabel || "Xem bộ sưu tập"} <Icon name="chevron" width="14"/></span>
    </div>
  </Link>;
}

function CategoryCard({ c }: { c: WebCategoryNodeDto }) {
  const image = categoryImage(c.slug);
  return <Link href={categoryHref(c.slug)} className="yuumy-cat-card">
    {image && <img src={image} alt={`Danh mục ${c.name} Freshbag`} width="800" height="800" loading="lazy"/>}
    <div className="yuumy-cat-label"><h3>{c.name}</h3><p>{c.productCount} sản phẩm</p></div>
  </Link>;
}

/** Category tiles (root categories with products) around the lookbook spotlight; either part may be empty. */
export function CategoriesAndLookbook({ roots, lookbook }: { roots: WebCategoryNodeDto[]; lookbook: WebHomeSectionDto | null }) {
  const spotlights = imageItems(lookbook);
  if (!roots.length && !spotlights.length) return null;
  const [first, ...moreSpotlights] = spotlights;
  const wide = first ? roots.slice(0, 2) : [];
  const square = first ? roots.slice(2) : roots;
  return <section className="home-categories">
    <div className="section-heading"><span className="eyebrow">BẠN ĐANG TÌM GÌ?</span><h2>{roots.length ? "Khám phá theo danh mục" : lookbook?.title || "Bộ sưu tập"}</h2>{roots.length > 0 && <p>Chọn nhanh dòng sản phẩm phù hợp với nhu cầu mỗi ngày.</p>}</div>
    {first && <div className="yuumy-cat-top">
      {wide.length > 0 && <div className="yuumy-cat-stack">{wide.map((c) => { const image = categoryImage(c.slug); return <Link href={categoryHref(c.slug)} className="yuumy-cat-banner" key={c.id}>
        {image && <img src={image} alt={`Danh mục ${c.name} Freshbag`} width="1200" height="600" loading="lazy"/>}
        <div className="yuumy-cat-banner-copy"><span className="eyebrow">DANH MỤC</span><h3>{c.name}</h3><p>{c.productCount} sản phẩm</p><span className="yuumy-cat-cta">Khám phá ngay <Icon name="chevron" width="14"/></span></div>
      </Link>; })}</div>}
      <Spotlight item={first} badge={lookbook?.title || "FRESHBAG LOOKBOOK"}/>
    </div>}
    {(square.length > 0 || moreSpotlights.length > 0) && <div className="yuumy-cat-grid">
      {square.map((c) => <CategoryCard c={c} key={c.id}/>)}
      {moreSpotlights.map((item, i) => <Link href={item.href} className="yuumy-cat-card" key={`lookbook-${i}`}><img src={item.image} alt={item.title || "Bộ sưu tập Freshbag"} width="800" height="800" loading="lazy"/><div className="yuumy-cat-label"><h3>{item.title}</h3>{item.text && <p>{item.text}</p>}</div></Link>)}
    </div>}
  </section>;
}

export function FaqSection({ section }: { section: WebHomeSectionDto | null }) {
  const items = (section?.items ?? []).filter((item) => item.title && item.text);
  if (!items.length) return null;
  return <section className="store-faq"><h2>{section?.title || "Hỏi đáp khi mua tại Freshbag"}</h2>{items.map((item, i) => <details key={i}><summary>{item.title}</summary>{item.text.split(/\n{2,}/).map((para, j) => <p key={j}>{para}</p>)}</details>)}</section>;
}
