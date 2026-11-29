import Client from "@/components/OrderSuccessClient";
import { createMetadata, breadcrumbJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { normalizeOrderCode } from "@/lib/checkout/validation";

export function generateMetadata() { return createMetadata({ title: "Xác nhận đặt hàng và mã đơn của bạn", description: "Xem mã đơn Freshbag và tổng thanh toán sau khi đặt hàng. Lưu mã đơn cùng số điện thoại đã đặt để tra cứu trạng thái khi cần.", path: "/dat-hang-thanh-cong", noindex: true }); }

export default async function Page({ searchParams }: PageProps<"/dat-hang-thanh-cong">) {
  const { code } = await searchParams;
  return <><Breadcrumb label="Xác nhận đặt hàng"/><JsonLd data={breadcrumbJsonLd([{ name: "Trang chủ", href: "/" }, { name: "Xác nhận đặt hàng", href: "/dat-hang-thanh-cong" }])}/><Client code={normalizeOrderCode(typeof code === "string" ? code : null)}/></>;
}
