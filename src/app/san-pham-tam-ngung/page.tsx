import type { Metadata } from "next";
import { ProductStatusPage } from "@/components/ProductStatusPage";

// Rendered by proxy.ts with HTTP 404 for a product that is enabled but cannot be sold right now.
export const metadata: Metadata = { title: { absolute: "Sản phẩm tạm ngừng bán | Freshbag" }, robots: { index: false, follow: false } };

export default function ProductUnavailablePage() {
  return <ProductStatusPage eyebrow="FRESHBAG" title="Sản phẩm tạm ngừng bán" text="Sản phẩm này tạm thời chưa thể đặt mua. Bạn có thể quay lại sau hoặc xem các mẫu khác."/>;
}
