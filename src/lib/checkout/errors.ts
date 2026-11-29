/*
 * Vietnamese copy for checkout and lookup outcomes. Client-safe. Codes are the edge's `error.code` names
 * (platform `WebStoreErrorCode`), plus the site's own `RateLimited`, `unavailable` and `unknown`.
 */
import type { ApiErrorDetail } from "../storefront/types";

export const CHECKOUT_MESSAGES = {
  // Quote refusals: address problems vs. courier down vs. limits.
  AddressInvalid: "Địa chỉ giao hàng chưa hợp lệ. Vui lòng kiểm tra lại tỉnh/thành phố, phường/xã và số nhà, tên đường.",
  ShippingAddressUnsupported: "Đơn vị vận chuyển chưa giao được đến địa chỉ này. Vui lòng chọn địa chỉ nhận hàng khác.",
  ShippingUnavailable: "Đơn vị vận chuyển đang gián đoạn nên chưa tính được phí giao hàng. Vui lòng thử lại sau.",
  SenderAddressMissing: "Cửa hàng đang cập nhật thông tin gửi hàng nên chưa nhận đơn trực tuyến. Vui lòng gọi hotline để đặt hàng.",
  CodLimitExceeded: "Giá trị đơn vượt hạn mức thu hộ 20.000.000đ. Vui lòng giảm số lượng hoặc chia thành nhiều đơn.",
  ParcelTooHeavy: "Kiện hàng nặng hơn 15 kg, vượt giới hạn của đơn vị vận chuyển. Vui lòng giảm số lượng hoặc chia thành nhiều đơn.",
  // Placement refusals.
  PriceChanged: "Giá hoặc phí vận chuyển vừa thay đổi. Chúng tôi đã cập nhật lại đơn, vui lòng kiểm tra và xác nhận lần nữa.",
  OrderingClosed: "Cửa hàng tạm thời chưa nhận đặt hàng trực tuyến. Giỏ hàng của bạn vẫn được giữ nguyên.",
  OpenOrderCapReached: "Số điện thoại này đang có nhiều đơn chưa hoàn tất. Vui lòng chờ các đơn đó được giao rồi đặt thêm.",
  OutOfStock: "Có sản phẩm vừa hết hàng. Vui lòng bỏ sản phẩm được đánh dấu khỏi giỏ rồi đặt lại.",
  ConsentRequired: "Vui lòng đọc và đồng ý với Chính sách bảo mật và Điều khoản sử dụng để đặt hàng.",
  ConsentOutdated: "Chính sách bảo mật hoặc Điều khoản sử dụng vừa được cập nhật. Vui lòng đọc và xác nhận lại.",
  ClientOrderKeyReused: "Thông tin đơn đã thay đổi so với lần gửi trước. Vui lòng bấm Đặt hàng một lần nữa.",
  ValidationFailed: "Một số thông tin chưa hợp lệ. Vui lòng kiểm tra lại các ô được đánh dấu.",
  // Lookup.
  OrderNotFound: "Không tìm thấy đơn hàng. Vui lòng kiểm tra lại mã đơn và số điện thoại đã đặt.",
  // Transport.
  RateLimited: "Bạn thao tác hơi nhanh. Thử lại sau ít phút.",
  unavailable: "Hệ thống tạm thời gián đoạn. Vui lòng thử lại sau hoặc gọi hotline để được hỗ trợ.",
  unknown: "Chưa xử lý được yêu cầu lúc này. Vui lòng thử lại.",
} as const;

export type CheckoutMessageCode = keyof typeof CHECKOUT_MESSAGES;

/** Shown instead of the consent box when the privacy or terms page is not published; placement stays disabled. */
export const CONSENT_NOT_READY_MESSAGE = "Chính sách chưa sẵn sàng. Tạm thời chưa thể đặt hàng trực tuyến, vui lòng gọi hotline.";

/** Message for an edge code, `RateLimited`, `unavailable` or anything else (`unknown`). */
export function checkoutMessage(code: string | null | undefined): string {
  return code && Object.prototype.hasOwnProperty.call(CHECKOUT_MESSAGES, code) ? CHECKOUT_MESSAGES[code as CheckoutMessageCode] : CHECKOUT_MESSAGES.unknown;
}

/** A quote refused with `ValidationFailed`: the cart lines (not a form field) are at fault, e.g. > 50 lines or a corrupt stored line. */
export const QUOTE_CART_INVALID_MESSAGE = "Giỏ hàng có tối đa 50 sản phẩm hoặc có sản phẩm không hợp lệ. Vui lòng kiểm tra lại giỏ hàng.";

/** Message for a refused quote: `ValidationFailed` points at the cart, any other code uses {@link checkoutMessage}. */
export function quoteRefusalMessage(code: string | null | undefined): string {
  return code === "ValidationFailed" ? QUOTE_CART_INVALID_MESSAGE : checkoutMessage(code);
}

/** Badge of a quote line that cannot be bought; null for `Available`. An unknown state reads as "Ngừng bán". */
export function lineStateLabel(state: string): string | null {
  if (state === "Available") return null;
  if (state === "OutOfStock") return "Hết hàng";
  return "Ngừng bán";
}

export const FIELD_MESSAGES: Record<string, string> = {
  name: "Vui lòng nhập họ tên (tối đa 100 ký tự).",
  phone: "Số điện thoại di động chưa đúng (ví dụ 0901 234 567).",
  provinceCode: "Vui lòng chọn tỉnh/thành phố.",
  wardCode: "Vui lòng chọn phường/xã.",
  street: "Vui lòng nhập số nhà, tên đường (tối đa 200 ký tự).",
  note: "Ghi chú tối đa 500 ký tự.",
  code: "Mã đơn có dạng FB- và 8 ký tự, ví dụ FB-AB12CD34.",
  consent: "Vui lòng đồng ý với chính sách để đặt hàng.",
  "invoice.buyerType": "Vui lòng chọn người mua là công ty hay cá nhân.",
  "invoice.taxCode": "Mã số thuế gồm 10 hoặc 13 chữ số.",
  "invoice.buyerName": "Vui lòng nhập tên người mua / đơn vị (tối đa 200 ký tự).",
  "invoice.address": "Vui lòng nhập địa chỉ trên hóa đơn (tối đa 300 ký tự).",
  "invoice.email": "Email nhận hóa đơn chưa đúng.",
};
export const DEFAULT_FIELD_MESSAGE = "Thông tin chưa hợp lệ.";

/** Lowercase name → canonical form field name. */
const CANONICAL: Record<string, string> = Object.fromEntries(
  ["name", "phone", "provinceCode", "wardCode", "street", "note", "code", "consent", "buyerType", "taxCode", "buyerName", "address", "email", "quoteToken", "clientOrderKey", "lines", "quantity", "invoice"].map((n) => [n.toLowerCase(), n]),
);

/**
 * Form key of a detail's `field` path, case-insensitively: the last path segment (array indexes dropped), prefixed
 * with `invoice.` when the path is under `invoice` (`Invoice.TaxCode`, `$.invoice.taxCode` → `invoice.taxCode`;
 * `lines[2].quantity` → `quantity`; `PHONE` → `phone`). Null for a detail without a field.
 */
export function fieldKey(field: unknown): string | null {
  if (typeof field !== "string") return null;
  const segments = field.replace(/^\$\.?/, "").split(".").map((s) => s.replace(/\[\d*\]/g, "").trim()).filter(Boolean);
  const last = segments.at(-1);
  if (!last) return null;
  const name = CANONICAL[last.toLowerCase()] ?? last;
  const underInvoice = segments.slice(0, -1).some((s) => s.toLowerCase() === "invoice");
  return underInvoice ? `invoice.${name}` : name;
}

/** Field errors (form key → Vietnamese message) from `ValidationFailed` details, local or from the edge. */
export function fieldErrors(details: readonly ApiErrorDetail[] | null | undefined): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const detail of details ?? []) {
    const key = fieldKey(detail?.messageParams?.field);
    if (key && !(key in errors)) errors[key] = FIELD_MESSAGES[key] ?? DEFAULT_FIELD_MESSAGE;
  }
  return errors;
}

/** The lines named by `OutOfStock` details (`{index, itemId, modelId}`), for flagging in the cart. */
export function outOfStockLines(details: readonly ApiErrorDetail[] | null | undefined): { itemId: number; modelId: number; index?: number }[] {
  const lines: { itemId: number; modelId: number; index?: number }[] = [];
  for (const detail of details ?? []) {
    const p = detail?.messageParams;
    if (p && typeof p.itemId === "number" && typeof p.modelId === "number") lines.push(typeof p.index === "number" ? { itemId: p.itemId, modelId: p.modelId, index: p.index } : { itemId: p.itemId, modelId: p.modelId });
  }
  return lines;
}
