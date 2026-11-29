import Client from "@/components/CheckoutClient";
import { createMetadata, breadcrumbJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import type { ConsentPin } from "@/lib/checkout/consent";
import { fetchConsentPins } from "@/lib/storefront/checkout";

export function generateMetadata() { return createMetadata({ title: "Thanh toán đơn hàng và thông tin nhận hàng", description: "Hoàn tất đơn Freshbag với thông tin nhận hàng rõ ràng. Thanh toán khi nhận hàng (COD), phí vận chuyển SPX được tính theo địa chỉ trước khi bạn đặt.", path: "/thanh-toan", noindex: true }); }

/** Pins of the live privacy/terms pages; an outage still renders the page (pins null: placement stays disabled). */
async function consentPins(): Promise<{ privacy: ConsentPin | null; terms: ConsentPin | null }> {
  try {
    return await fetchConsentPins();
  } catch {
    return { privacy: null, terms: null };
  }
}

export default async function Page() {
  const { privacy, terms } = await consentPins();
  return <><Breadcrumb label="Thanh toán đơn hàng"/><JsonLd data={breadcrumbJsonLd([{ name: "Trang chủ", href: "/" }, { name: "Thanh toán đơn hàng", href: "/thanh-toan" }])}/><Client privacy={privacy} terms={terms}/></>;
}
