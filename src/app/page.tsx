import { createMetadata, websiteJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ProductCarousel } from "@/components/HomeShowcase";
import { CategoriesAndLookbook, FaqSection, HeroSection, PromoSection } from "@/components/home/HomeSections";
import { RecentlyViewed } from "@/components/recommend/RecentlyViewed";
import { heroSlides, homeSection } from "@/lib/home-content";
import { fetchHome, fetchProducts } from "@/lib/storefront/api";
import { sanitizeListingParams } from "@/lib/storefront/listing";
import { getCategoryTree } from "@/lib/storefront/site";
import { dataOrNotFound } from "@/lib/storefront/unwrap";

export function generateMetadata() { return createMetadata({ title: "Balo, túi xách và vali đồng hành mỗi ngày", description: "Khám phá balo, túi xách và vali tại Freshbag. Chọn mẫu cho đi học, đi làm hay du lịch, đặt hàng COD và nhận hỗ trợ bảo hành 6 tháng lỗi nhà sản xuất.", path: "/" }); }

export default async function Home() {
  const [homeResult, productsResult, tree] = await Promise.all([
    fetchHome(),
    fetchProducts({ ...sanitizeListingParams({}), sort: "featured" }, { pageSize: 24 }),
    getCategoryTree(),
  ]);
  // Home content that was never published is simply absent; the page still renders the catalog parts.
  const home = homeResult.ok ? homeResult.data : null;
  const products = dataOrNotFound(productsResult).items;
  const roots = tree.filter((c) => c.productCount > 0);
  // The hero's first slide title is the page <h1>; without one, a visually hidden fallback keeps the heading.
  const heroHasH1 = !!heroSlides(homeSection(home, "hero"))[0]?.title.trim();
  const commitments: [IconName, string, string][] = [["shield", "Sản phẩm chính hãng", "An tâm lựa chọn"], ["shield", "Bảo hành 6 tháng", "Lỗi từ nhà sản xuất"], ["return", "Hỗ trợ đổi trả", "Qua hotline Freshbag"], ["truck", "Giao hàng toàn quốc", "Đồng hành mọi nơi"], ["wallet", "Thanh toán COD", "Khi nhận hàng"]];
  return <>
    <JsonLd data={websiteJsonLd()}/>
    {!heroHasH1 && <h1 className="sr-only">Freshbag – Balo, túi xách và vali đồng hành mỗi ngày</h1>}
    <HeroSection section={homeSection(home, "hero")}/>
    <Container><p className="home-answer">Freshbag mang đến balo, túi xách, cặp, ví và vali cho việc đi học, đi làm và du lịch. Bạn có thể xem ảnh, giá và phân loại từng mẫu, chọn thanh toán khi nhận hàng và tìm hiểu bảo hành 6 tháng đối với lỗi nhà sản xuất.</p>
    <PromoSection section={homeSection(home, "promo-tiles")}/>
    {products.length > 0 && <section className="home-products"><div className="section-heading"><span className="eyebrow">MANG THEO ĐIỀU BẠN YÊU</span><h2>Chiếc túi cho mỗi hành trình</h2><p>Chọn mẫu phù hợp với nhịp sống của bạn.</p></div><ProductCarousel products={products}/><div className="section-more"><Link href="/san-pham" className="text-link">Xem tất cả sản phẩm <Icon name="chevron" width="16"/></Link></div></section>}
    <CategoriesAndLookbook roots={roots} lookbook={homeSection(home, "lookbook")}/>
    <FaqSection section={homeSection(home, "faq")}/>
    <RecentlyViewed limit={10}/>
    </Container><section className="commitment-strip" aria-label="Cam kết Freshbag"><Container><div className="commitments">{commitments.map(([icon, title, text]) => <div key={title}><Icon name={icon} width="30" height="30"/><h3>{title}</h3><p>{text}</p></div>)}</div></Container></section>
  </>;
}
