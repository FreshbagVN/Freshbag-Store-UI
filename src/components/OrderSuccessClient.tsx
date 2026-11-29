"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { dateTimeLabel } from "@/lib/checkout/checkout-view";
import { LAST_ORDER_STORAGE_KEY, readLastOrder } from "@/lib/checkout/last-order";
import { vnd } from "@/lib/data";

const noopSubscribe = () => () => {};
function readRaw(): string | null {
  try {
    return window.sessionStorage.getItem(LAST_ORDER_STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Order confirmation. `code` comes from `?code=` (validated by the page; never a phone). The totals come from the
 * summary the checkout saved in sessionStorage for that code; without it (another tab, reload after the session) only
 * the code and a lookup link are shown.
 */
export default function OrderSuccess({ code }: { code: string | null }) {
  const raw = useSyncExternalStore(noopSubscribe, readRaw, () => null);
  const order = readLastOrder({ getItem: () => raw }, code);

  if (!code)
    return (
      <div className="order-success mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold text-brand-dark">Thông tin đơn hàng</h1>
        <p className="mt-2">Không tìm thấy mã đơn hàng. Bạn có thể tra cứu đơn bằng mã đơn và số điện thoại đã đặt.</p>
        <Link href="/tra-cuu-don" className="fb-button mt-6">Tra cứu đơn hàng</Link>
      </div>
    );

  return (
    <div className="order-success mx-auto max-w-2xl px-4 py-10">
      <div className="rounded border border-brand bg-brand/10 p-6 text-center">
        <div className="text-3xl" aria-hidden="true">✓</div>
        <h1 className="mt-1 text-2xl font-semibold text-brand-dark">Đặt hàng thành công</h1>
        <p className="mt-2">Mã đơn hàng của bạn: <b className="text-lg">{code}</b></p>
        <p className="text-sm text-black/60">Hãy lưu lại mã đơn và số điện thoại đã đặt để tra cứu. Freshbag sẽ liên hệ xác nhận đơn sớm.</p>
      </div>
      {order && (
        <div className="mt-6 rounded border border-black/10 p-4 text-sm">
          <h2 className="mb-2 font-semibold uppercase text-brand">Chi tiết đơn</h2>
          <p>Trạng thái: <b className="text-brand-dark">{order.statusLabel}</b></p>
          {order.placedUtc && <p>Thời gian đặt: {dateTimeLabel(order.placedUtc)}</p>}
          <p>Thanh toán: Khi nhận hàng (COD)</p>
          <ul className="mt-3 divide-y divide-black/10">
            <li className="flex justify-between py-1.5"><span>Tạm tính</span><span>{vnd(order.subtotal)}</span></li>
            <li className="flex justify-between py-1.5"><span>Phí vận chuyển</span><span>{vnd(order.shippingFee)}</span></li>
            <li className="flex justify-between py-1.5 text-base font-semibold"><span>Tổng thanh toán</span><span className="text-price">{vnd(order.total)}</span></li>
          </ul>
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/tra-cuu-don" className="fb-button secondary">Tra cứu đơn hàng</Link>
        <Link href="/san-pham" className="fb-button">Tiếp tục mua sắm</Link>
      </div>
    </div>
  );
}
