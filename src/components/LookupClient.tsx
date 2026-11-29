"use client";
import { useState } from "react";
import { lookupOrder } from "@/app/tra-cuu-don/actions";
import { dateTimeLabel } from "@/lib/checkout/checkout-view";
import { lookupFieldErrors, runLookup } from "@/lib/checkout/lookup-view";
import { LIMITS } from "@/lib/checkout/validation";
import { vnd } from "@/lib/data";
import type { WebOrderLookupDto } from "@/lib/storefront/types";

/** Order lookup by code + phone (sent in the action body, never in the URL). */
export default function LookupPage() {
  const [code, setCode] = useState("");
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState<WebOrderLookupDto | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setMsg("");
    setOrder(null);
    const local = lookupFieldErrors(code, phone);
    setErrors(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    const outcome = await runLookup(lookupOrder, code, phone);
    setBusy(false);
    if (outcome.kind === "found") setOrder(outcome.order);
    else {
      setErrors(outcome.fields);
      setMsg(outcome.message);
    }
  }

  const describe = (name: string) => (errors[name] ? { "aria-invalid": true, "aria-describedby": `lk-${name}-err` } : {});
  return (
    <div className="lookup-page fb-container">
      <div className="page-heading"><h1>Tra cứu đơn hàng</h1><p>Nhập mã đơn và số điện thoại bạn đã dùng khi đặt hàng.</p></div>
      <form onSubmit={submit} noValidate className="space-y-4">
        <label className="block text-sm">Mã đơn hàng
          <input {...describe("code")} name="code" autoComplete="off" autoCapitalize="characters" required maxLength={20} placeholder="FB-AB12CD34" className="form-input" value={code} onChange={(e) => setCode(e.target.value)} />
          {errors.code && <p id="lk-code-err" className="mt-1 text-sm text-price">{errors.code}</p>}
        </label>
        <label className="block text-sm">Số điện thoại đặt hàng
          <input {...describe("phone")} name="phone" type="tel" autoComplete="tel" required inputMode="tel" maxLength={LIMITS.phoneRawMax} className="form-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
          {errors.phone && <p id="lk-phone-err" className="mt-1 text-sm text-price">{errors.phone}</p>}
        </label>
        <button type="submit" disabled={busy} className="fb-button w-full">{busy ? "Đang tìm…" : "Tra cứu"}</button>
      </form>
      {msg && <p role="alert" className="mt-4 text-price">{msg}</p>}
      {order && (
        <div role="status" className="order-result mt-6 rounded border border-black/10 p-4 text-sm">
          <p>Mã đơn: <b>{order.code}</b></p>
          <p>Trạng thái: <b className="text-brand-dark">{order.statusLabel}</b></p>
          <p>Ngày đặt: {dateTimeLabel(order.placedUtc)}</p>
          {order.cancelReasonLabel && <p>Lý do hủy: {order.cancelReasonLabel}</p>}
          {order.timeline.length > 0 && (
            <>
              <h2 className="mt-3 font-semibold">Hành trình đơn hàng</h2>
              <ol className="mt-1 border-l-2 border-brand/30 pl-4">
                {order.timeline.map((t, i) => (
                  <li key={`${t.status}-${i}`}><span className="font-medium">{t.label}</span> <span className="text-black/60">· {dateTimeLabel(t.atUtc)}</span></li>
                ))}
              </ol>
            </>
          )}
          <h2 className="mt-3 font-semibold">Sản phẩm</h2>
          <ul className="divide-y divide-black/10">
            {order.items.map((item, k) => (
              <li key={k} className="flex justify-between gap-3"><span className="min-w-0">{item.productName}{item.variantName ? ` (${item.variantName})` : ""} × {item.quantity}</span><span className="shrink-0">{vnd(item.lineTotal)}</span></li>
            ))}
          </ul>
          <div className="mt-2 border-t border-black/10 pt-2">
            <p className="flex justify-between"><span>Tạm tính</span><span>{vnd(order.subtotal)}</span></p>
            <p className="flex justify-between"><span>Phí vận chuyển</span><span>{vnd(order.shippingFee)}</span></p>
            <p className="flex justify-between font-semibold"><span>Tổng thanh toán</span><span className="text-price">{vnd(order.total)}</span></p>
          </div>
        </div>
      )}
    </div>
  );
}
