import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { RecentlyViewed } from "@/components/recommend/RecentlyViewed";

/** Internal status page that `proxy.ts` rewrites a product URL to (410 or 404); never linked, noindex. */
export function ProductStatusPage({ eyebrow, title, text }: { eyebrow: string; title: string; text: string }) {
  return <Container><section className="empty-state"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{text}</p><div className="action-row"><Link className="fb-button" href="/san-pham">XEM SẢN PHẨM KHÁC</Link><Link className="fb-button secondary" href="/">VỀ TRANG CHỦ</Link></div></section><RecentlyViewed limit={10}/></Container>;
}
