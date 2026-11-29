/* eslint-disable @next/next/no-img-element -- PR_RULES 8.4. */
import { ConversionEvent } from "@/components/Analytics";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ProductDetail } from "@/components/ProductDetail";
import type { ProductMedia } from "@/components/ProductGallery";
import { ProductDescription, ProductRecommendations, ProductSpecifications } from "@/components/ProductContent";
import { RecentlyViewed } from "@/components/recommend/RecentlyViewed";
import { TrackRecentlyViewed } from "@/components/recommend/TrackRecentlyViewed";
import { Container } from "@/components/ui/Container";
import { JsonLd } from "@/components/JsonLd";
import { brandFacts } from "@/content/brand-facts";
import { safeHttpUrl } from "@/lib/contact";
import { createMetadata, absoluteUrl, organizationId, breadcrumbJsonLd, plainText } from "@/lib/seo";
import { fetchProduct } from "@/lib/storefront/api";
import { resolveContentImage } from "@/lib/storefront/images";
import { getSiteSettings } from "@/lib/storefront/site";
import { parseProductSegment, productPath } from "@/lib/storefront/slug";
import type { WebProductDetailDto } from "@/lib/storefront/types";
import { dataOrNotFound } from "@/lib/storefront/unwrap";

type Props = { params: Promise<{ slug: string }> };

/** `proxy.ts` has already redirected wrong slugs and answered 410/404 states; any code that still arrives is a 404. */
const readProduct = cache(async (segment: string): Promise<WebProductDetailDto> => {
  const parsed = parseProductSegment(segment);
  if (!parsed) notFound();
  return dataOrNotFound(await fetchProduct(parsed.itemId));
});

function specRows(p: WebProductDetailDto): [string, string][] {
  const rows: [string, string][] = [];
  if (p.specs.sku) rows.push(["Mã sản phẩm (SKU)", p.specs.sku]);
  if (p.specs.weightGrams != null && p.specs.weightGrams > 0) rows.push(["Trọng lượng", `${p.specs.weightGrams.toLocaleString("vi-VN")} g`]);
  if (p.specs.size) rows.push(["Kích thước đóng gói", p.specs.size]);
  if (p.specs.categories.length) rows.push(["Danh mục", p.specs.categories.map((c) => c.name).join(", ")]);
  return rows;
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const p = await readProduct(slug);
  const description = plainText(p.description || `Xem ảnh và các phân loại của ${p.name}`);
  const detail = description.length < 120 ? `${description}. Xem phân loại, giá và thông số tại Freshbag, giao hàng toàn quốc và thanh toán khi nhận hàng.` : description;
  return createMetadata({ title: p.name, description: detail, path: productPath(p.slug, p.itemId), image: resolveContentImage(p.images[0]) ?? undefined });
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const [p, settings] = await Promise.all([readProduct(slug), getSiteSettings()]);
  const images = p.images.map(resolveContentImage).filter((x): x is string => !!x);
  const modelImages: Record<number, string> = {};
  for (const m of p.models) {
    const optionImage = p.axes.map((axis, i) => axis.options[m.optionIndexes?.[i] ?? -1]?.imageUrl).find(Boolean);
    const image = resolveContentImage(m.imageUrl) ?? resolveContentImage(optionImage);
    if (image) modelImages[m.modelId] = image;
  }
  const media: ProductMedia[] = [...new Set([...images, ...Object.values(modelImages)])].map((src) => ({ type: "image" as const, src }));
  const descriptionImages = p.descriptionImages.map(resolveContentImage).filter((x): x is string => !!x);
  const paragraphs = (p.description ?? "").split(/\n{1,}/).map((t) => t.trim()).filter(Boolean);
  const path = productPath(p.slug, p.itemId);
  const crumbs = [{ name: "Trang chủ", href: "/" }, { name: "Sản phẩm", href: "/san-pham" }, ...p.breadcrumb.map((c) => ({ name: c.name, href: `/san-pham?cat=${encodeURIComponent(c.slug)}` })), { name: p.name, href: path }];
  const zaloUrl = safeHttpUrl(settings?.zaloChatUrl);
  const card = { itemId: p.itemId, slug: p.slug, name: p.name, thumbnail: p.images[0] ?? null, price: p.price, originalPrice: p.originalPrice ?? null, discountPercent: p.discountPercent ?? null, isNew: p.isNew, isBestseller: p.isBestseller, inStock: p.inStock };

  // Thời hạn đổi trả đã xác nhận; phí và điều kiện chi tiết theo trang chính sách.
  const returnPolicy = { "@type": "MerchantReturnPolicy", merchantReturnDays: brandFacts.returnDays, returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow", applicableCountry: "VN", returnPolicyCountry: "VN", merchantReturnLink: absoluteUrl("/chinh-sach-doi-tra") };
  const shippingDetails = { "@type": "OfferShippingDetails", shippingDestination: { "@type": "DefinedRegion", addressCountry: "VN" }, shippingSettingsLink: absoluteUrl("/chinh-sach-van-chuyen") };
  const offer = (price: number, inStock: boolean, sku?: string | null) => ({ "@type": "Offer", url: absoluteUrl(path), price, priceCurrency: "VND", ...(sku ? { sku } : {}), availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock", itemCondition: "https://schema.org/NewCondition", seller: { "@id": organizationId }, hasMerchantReturnPolicy: returnPolicy, shippingDetails });
  const offers = p.models.length ? p.models.map((m) => offer(m.price, m.inStock, m.sku)) : offer(p.price, p.inStock, p.specs.sku);
  const absoluteImages = images.map((src) => absoluteUrl(src));
  const productSchema = { "@context": "https://schema.org", "@type": "Product", "@id": absoluteUrl(path) + "#product", url: absoluteUrl(path), name: p.name, image: absoluteImages, description: plainText(p.description || p.name), ...(p.specs.sku ? { sku: p.specs.sku } : {}), brand: { "@type": "Brand", name: brandFacts.brandName }, offers };

  return <div className="freshbag-pdp">
    <TrackRecentlyViewed card={card}/>
    <ConversionEvent name="view_item" params={{ currency: "VND", value: p.price, items: [{ item_id: String(p.itemId), item_name: p.name }] }}/>
    <JsonLd data={breadcrumbJsonLd(crumbs)}/><JsonLd data={productSchema}/>
    <nav className="breadcrumb pdp-breadcrumb" aria-label="Đường dẫn"><Container><ol>{crumbs.map((c, i) => <li key={c.href}>{i > 0 && <span aria-hidden="true">/ </span>}{i === crumbs.length - 1 ? <span aria-current="page">{c.name}</span> : <Link href={c.href}>{c.name}</Link>}</li>)}</ol></Container></nav>
    <Container className="pdp-container"><article>
      <ProductDetail key={p.itemId} itemId={p.itemId} name={p.name} image={images[0] ?? null} axes={p.axes} models={p.models} basePrice={p.price} inStock={p.inStock} media={media} modelImages={modelImages} originalPrice={p.originalPrice ?? null} discountPercent={p.discountPercent ?? null} zaloUrl={zaloUrl} hotline={settings?.hotline?.trim() || null}/>
      <ProductSpecifications rows={specRows(p)}/>
      <ProductDescription><div className="product-description">{paragraphs.length || descriptionImages.length ? <>{paragraphs.map((text, i) => <p key={`t${i}`}>{text}</p>)}{descriptionImages.map((src, i) => <img key={`i${i}`} src={src} alt={`${p.name.slice(0, 90)} – chi tiết ${i + 1}`} width="800" height="800" loading="lazy" decoding="async"/>)}</> : <p>Thông tin chi tiết đang được cập nhật.{zaloUrl && <> Nhắn <a href={zaloUrl}>Freshbag qua Zalo</a> để được tư vấn về mẫu này.</>}</p>}</div></ProductDescription>
    </article>
    <ProductRecommendations title="Mẫu tương tự" items={p.similar}/>
    <ProductRecommendations title="Có thể bạn cũng thích" items={p.related}/>
    <RecentlyViewed excludeId={p.itemId} limit={12}/>
    </Container>
  </div>;
}
