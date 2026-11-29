import { createMetadata, absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import ProductCard from "@/components/ProductCard";
import { flattenCategories, priceOptions, viewOptions, type FlatCategory } from "@/lib/catalog";
import { Container } from "@/components/ui/Container";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { CatalogToolbar } from "@/components/CatalogToolbar";
import { RecentlyViewed } from "@/components/recommend/RecentlyViewed";
import { fetchProducts } from "@/lib/storefront/api";
import { clientIpFrom } from "@/lib/storefront/client-ip";
import { listingHref, sanitizeListingParams, type ListingParams, type RawSearchParams } from "@/lib/storefront/listing";
import { getCategoryTree } from "@/lib/storefront/site";
import { productPath } from "@/lib/storefront/slug";
import { dataOrNotFound } from "@/lib/storefront/unwrap";

type Props = { searchParams: Promise<RawSearchParams> };

function describe(params: ListingParams, categories: FlatCategory[]) {
  const names = params.cat.map((slug) => categories.find((c) => c.slug === slug)?.name).filter((n): n is string => !!n);
  const viewLabel = viewOptions.find(([value]) => value === params.view)?.[1];
  const title = names.length === 1 ? names[0] : names.length > 1 ? names.slice(0, 3).join(", ") + (names.length > 3 ? "…" : "") : viewLabel ?? "Tất cả sản phẩm";
  // Only a single category or a single view is a canonical, indexable listing.
  const canonical = params.cat.length === 1 && !params.view ? { cat: params.cat } : params.cat.length === 0 && params.view ? { view: params.view } : {};
  const indexable = !params.q && params.price.length === 0 && !params.sort && params.cat.length <= 1 && !(params.cat.length && params.view);
  return { names, viewLabel, title, canonical, indexable };
}

export async function generateMetadata({ searchParams }: Props) {
  const params = sanitizeListingParams(await searchParams);
  const categories = flattenCategories(await getCategoryTree());
  const { title, names, canonical, indexable } = describe(params, categories);
  const metaTitle = names.length === 1 ? `${names[0]} – Chọn mẫu phù hợp mỗi ngày` : params.view === "sale" ? "Khuyến mãi balo, túi xách và vali" : params.view === "bestsellers" ? "Sản phẩm bán chạy tại Freshbag" : params.view === "new" ? "Hàng mới balo, túi xách và vali" : title === "Tất cả sản phẩm" ? "Sản phẩm balo, túi xách và vali" : title;
  const description = names.length === 1 ? `Khám phá danh mục ${names[0].toLowerCase()} tại Freshbag, xem giá và phân loại từng mẫu. Lựa chọn theo nhu cầu, giao hàng toàn quốc và hỗ trợ thanh toán COD.` : "Tìm balo, túi xách, ví và vali tại Freshbag theo danh mục, khoảng giá và phân loại. Xem thông số từng mẫu, đặt hàng COD và nhận tư vấn khi cần.";
  return createMetadata({ title: metaTitle, description, path: listingHref({ ...canonical, page: params.page }), noindex: !indexable });
}

export default async function Products({ searchParams }: Props) {
  const params = sanitizeListingParams(await searchParams);
  const clientIp = params.q ? clientIpFrom(await headers()) : null;
  const [categories, result] = await Promise.all([getCategoryTree().then((tree) => flattenCategories(tree)), fetchProducts(params, { clientIp })]);
  const res = dataOrNotFound(result);
  const lastPage = Math.max(1, res.totalPages);
  if (params.page > lastPage) redirect(listingHref(params, { page: lastPage }));

  const { title, names, canonical } = describe(params, categories);
  const priceLabels = params.price.map((p) => priceOptions.find((o) => o.value === p)?.label).filter(Boolean);
  const canonicalHref = listingHref(canonical);
  const pages = [...new Set([1, ...Array.from({ length: 5 }, (_, i) => res.page - 2 + i), lastPage])].filter((p) => p > 0 && p <= lastPage).sort((a, b) => a - b);
  return <><JsonLd data={breadcrumbJsonLd([{ name: "Trang chủ", href: "/" }, { name: title, href: canonicalHref }])}/><JsonLd data={{ "@context": "https://schema.org", "@type": "CollectionPage", name: title, url: absoluteUrl(canonicalHref), mainEntity: { "@type": "ItemList", itemListElement: res.items.map((p, i) => ({ "@type": "ListItem", position: (res.page - 1) * res.pageSize + i + 1, name: p.name, url: absoluteUrl(productPath(p.slug, p.itemId)) })) } }}/><Breadcrumb label={title}/><Container><section className="catalog-banner"><span className="eyebrow">FRESHBAG · ĐỒNG HÀNH MỖI NGÀY</span><h1>{title}</h1><p>Balo, túi xách và những lựa chọn cho hành trình của bạn.</p><span className="catalog-banner-decoration" aria-hidden="true"/></section>
    <CatalogToolbar categories={categories} params={params} title={title} total={res.totalCount}/>
    {params.q && <p className="search-result">Kết quả cho “{params.q}”</p>}
    {(names.length > 0 || priceLabels.length > 0) && <div className="active-filters"><span>Đang lọc: {[...names, ...priceLabels].join(" · ")}</span><Link href={listingHref({ view: params.view, sort: params.sort, q: params.q })}>Xóa bộ lọc ×</Link></div>}
    {res.items.length ? <div className="catalog-grid">{res.items.map((p) => <ProductCard key={p.itemId} p={p}/>)}</div> : <><div className="catalog-empty"><h2>Chưa có sản phẩm phù hợp</h2><p>Thử chọn khoảng giá hoặc danh mục khác.</p><Link href="/san-pham" className="fb-button">Xem tất cả sản phẩm</Link></div><RecentlyViewed limit={10}/></>}
    {lastPage > 1 && <nav className="pagination" aria-label="Phân trang sản phẩm">{res.page > 1 && <Link href={listingHref(params, { page: res.page - 1 })} aria-label="Trang trước">‹</Link>}{pages.map((p, i) => <span key={p}>{i > 0 && p - pages[i - 1] > 1 && <span className="page-ellipsis">…</span>}<Link href={listingHref(params, { page: p })} aria-current={p === res.page ? "page" : undefined} aria-label={`Trang ${p}`}>{p}</Link></span>)}{res.page < lastPage && <Link href={listingHref(params, { page: res.page + 1 })} aria-label="Trang sau">›</Link>}</nav>}
    <section className="catalog-description"><h2>Tìm chiếc túi phù hợp cùng Freshbag</h2><p>Freshbag có balo, túi xách, cặp, ví và vali để bạn lựa chọn theo nhu cầu đi học, đi làm hoặc du lịch. Dùng bộ lọc danh mục và giá, xem ảnh cùng thông số từng mẫu, rồi chọn đúng phân loại trước khi thêm vào giỏ hàng.</p>
    <h3>Chọn theo những đồ bạn cần mang</h3><p>Hãy bắt đầu từ những vật dụng bạn sử dụng mỗi ngày: điện thoại, ví, sách vở, máy tính hay quần áo cho chuyến đi. Một chiếc túi phù hợp cần có không gian vừa với đồ dùng thực tế. Với laptop, bạn nên đo chiều ngang, chiều cao và độ dày của máy, sau đó đối chiếu thông tin ngăn chứa trong mô tả. Kích thước đóng gói phục vụ vận chuyển có thể khác kích thước sử dụng, vì vậy đừng dùng số đo đóng gói để quyết định máy tính có vừa túi hay không.</p>
    <h3>Xem phân loại và cách sử dụng</h3><p>Mỗi mẫu có thể có nhiều màu hoặc kích cỡ với mức giá khác nhau. Khi mở trang chi tiết, chọn một phân loại để xem giá của lựa chọn đó; phân loại đã hết hàng không thể chọn. Ảnh sản phẩm giúp bạn quan sát hình dáng và cách bố trí các ngăn; bảng thông số cung cấp những dữ liệu hiện có như mã hàng, trọng lượng và kích thước. Nếu thông tin bạn cần chưa xuất hiện, hãy hỏi Freshbag trước khi đặt.</p>
    <h3>So sánh giá và kiểm tra giỏ hàng</h3><p>Bạn có thể sắp xếp giá tăng hoặc giảm để tìm lựa chọn trong ngân sách. Giá gạch ngang và nhãn giảm chỉ xuất hiện khi sản phẩm đang được giảm giá. Trong giỏ hàng, xem lại tên, phân loại, số lượng và tạm tính; giá và phí vận chuyển cuối cùng được xác nhận ở bước thanh toán.</p>
    <h3>Đặt hàng và tìm hỗ trợ sau mua</h3><p>Ở bước thanh toán, điền họ tên, số điện thoại và địa chỉ nhận hàng đầy đủ để shop có thể liên hệ xác nhận. Sau khi đặt thành công, lưu mã đơn cùng số điện thoại để <Link href="/tra-cuu-don">tra cứu đơn hàng</Link>. Xem <Link href="/chinh-sach-bao-hanh">chính sách bảo hành</Link> và <Link href="/chinh-sach-doi-tra">chính sách đổi trả</Link>. Với nhu cầu quà tặng hoặc đặt số lượng lớn, xem trang <Link href="/ban-hang-doanh-nghiep">khách hàng doanh nghiệp</Link>.</p></section>
  </Container></>;
}
