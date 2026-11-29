import type { Metadata } from "next";
import { ProductStatusPage } from "@/components/ProductStatusPage";

// Rendered by proxy.ts with HTTP 410 for a product no longer enabled for the web.
export const metadata: Metadata = { title: { absolute: "Sản phẩm không còn kinh doanh | Freshbag" }, robots: { index: false, follow: false } };

export default function ProductGonePage() {
  return <ProductStatusPage eyebrow="410 · FRESHBAG" title="Sản phẩm không còn kinh doanh" text="Freshbag không còn bán sản phẩm này trên website. Mời bạn xem các mẫu khác."/>;
}
