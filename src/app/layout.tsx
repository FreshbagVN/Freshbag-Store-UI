import { Analytics } from "@/components/Analytics";
import type { Metadata } from "next";
import { createMetadata, IS_PRODUCTION, SITE_URL, organizationJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/lib/cart";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { nonEmptyTree } from "@/lib/catalog";
import { getCategoryTree, getSiteSettings, toSiteContact } from "@/lib/storefront/site";

const beVietnam = Be_Vietnam_Pro({ variable: "--font-be-vietnam", subsets: ["vietnamese", "latin"], weight: ["400", "500", "600", "700", "800"], display: "swap" });
export const metadata: Metadata = { ...createMetadata({ title: "Balo, túi xách và vali đồng hành mỗi ngày", description: "Khám phá balo, túi xách và vali tại Freshbag. Chọn phân loại, xem thông số thật, đặt hàng COD và được hỗ trợ bảo hành 6 tháng lỗi nhà sản xuất.", path: "/" }), metadataBase: new URL(SITE_URL) };
/** Shown off production while the site settings were never published (or the edge is down); published settings decide otherwise. */
const DEFAULT_TEST_BANNER = "Bản thử nghiệm · Đơn hàng chưa được xử lý thật";

// Rendered per request: the Storefront fetchers await connection(), so `next build` never calls the edge, while
// their fetch Data Cache (300 s, tagged) keeps shared content fresh within 5 minutes.
export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [settings, tree] = await Promise.all([getSiteSettings(), getCategoryTree()]);
  const contact = toSiteContact(settings);
  const testBanner = settings ? (settings.testBannerEnabled ? settings.testBannerText.trim() || DEFAULT_TEST_BANNER : null) : IS_PRODUCTION ? null : DEFAULT_TEST_BANNER;
  return <html lang="vi" className={beVietnam.variable}><head><link rel="preconnect" href="https://cf.shopee.vn" crossOrigin="anonymous"/><link rel="dns-prefetch" href="https://cf.shopee.vn"/></head><body><Analytics/><JsonLd data={organizationJsonLd(contact)}/><CartProvider>
    <a className="skip-link" href="#noi-dung">Bỏ qua điều hướng</a>
    <SiteHeader categories={nonEmptyTree(tree)} contact={contact} testBanner={testBanner}/><main id="noi-dung" className="site-main">{children}</main><SiteFooter contact={contact}/>
  </CartProvider></body></html>;
}
