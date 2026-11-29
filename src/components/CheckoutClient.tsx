"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { placeOrder, quoteCart, refreshConsent } from "@/app/thanh-toan/actions";
import { useCart } from "@/lib/cart";
import { setCartNote, useCartNote } from "@/lib/cart-note";
import { loadAdminUnits } from "@/lib/checkout/admin-units-client";
import {
  buildPlaceBody,
  canPlace,
  EMPTY_INVOICE,
  expiryLabel,
  flaggedLines,
  invoiceOf,
  pairKey,
  quoteRequestOf,
  quoteSignature,
  type DeliveryForm,
  type InvoiceForm,
} from "@/lib/checkout/checkout-view";
import { consentReady, type ConsentPin } from "@/lib/checkout/consent";
import { checkoutMessage, CONSENT_NOT_READY_MESSAGE, FIELD_MESSAGES, fieldErrors, quoteRefusalMessage } from "@/lib/checkout/errors";
import { submitOrder } from "@/lib/checkout/flow";
import { saveLastOrder } from "@/lib/checkout/last-order";
import type { KeyStorage } from "@/lib/checkout/order-key";
import type { QuoteCartResult } from "@/lib/checkout/results";
import { LIMITS, validateCheckoutForm } from "@/lib/checkout/validation";
import { vnd } from "@/lib/data";
import type { WebAdminUnitDto } from "@/lib/storefront/types";

type Props = { privacy: ConsentPin | null; terms: ConsentPin | null };
/** A quote answers one `quoteSignature` (cart + address); it is shown only while that signature is current. */
type QuoteState = { signature: string; result: QuoteCartResult };
type OutOfStock = { signature: string; lines: { itemId: number; modelId: number; index?: number }[] };
type Notice = { tone: "error" | "info"; text: string };
type Delivery = Omit<DeliveryForm, "note">;

const UNAVAILABLE: QuoteCartResult = { ok: false, kind: "unavailable" };
const INVOICE_KEYS = ["invoice.buyerType", "invoice.taxCode", "invoice.buyerName", "invoice.address", "invoice.email"];

function sessionStore(): KeyStorage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

const fieldId = (key: string) => `co-${key.replace(".", "-")}`;

function quoteFailureMessage(result: QuoteCartResult): string | null {
  if (result.ok) return null;
  if (result.kind === "rate-limited") return checkoutMessage("RateLimited");
  if (result.kind === "unavailable") return checkoutMessage("unavailable");
  return quoteRefusalMessage(result.code);
}

function FieldError({ name, errors }: { name: string; errors: Record<string, string> }) {
  return errors[name] ? <p id={`${fieldId(name)}-err`} className="mt-1 text-sm text-price">{errors[name]}</p> : null;
}

/**
 * Guest COD checkout: address pickers, a server quote for this cart + address (authoritative prices, fee, total and a
 * 15-minute token), delivery form, optional e-invoice, consent to the live privacy/terms pages, and placement via
 * `submitOrder` (idempotent per request body). The cart is cleared only after a placed order.
 */
export default function Checkout({ privacy: initialPrivacy, terms: initialTerms }: Props) {
  const router = useRouter();
  const note = useCartNote();
  const { lines, ready, subtotal, clear, remove } = useCart();

  const [provinces, setProvinces] = useState<WebAdminUnitDto[] | null>(null);
  const [wards, setWards] = useState<Record<string, WebAdminUnitDto[]>>({});
  const [unitsError, setUnitsError] = useState<string | null>(null);
  const [delivery, setDelivery] = useState<Delivery>({ name: "", phone: "", provinceCode: "", wardCode: "", street: "" });
  const [invoiceOn, setInvoiceOn] = useState(false);
  const [invoice, setInvoice] = useState<InvoiceForm>(EMPTY_INVOICE);
  const [accepted, setAccepted] = useState(false);
  const [pins, setPins] = useState({ privacy: initialPrivacy, terms: initialTerms });
  const [quoteState, setQuoteState] = useState<QuoteState | null>(null);
  const [quoteNonce, setQuoteNonce] = useState(0);
  const [outOfStock, setOutOfStock] = useState<OutOfStock | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [placedCode, setPlacedCode] = useState<string | null>(null);

  const signature = quoteSignature(lines, delivery.provinceCode, delivery.wardCode);

  useEffect(() => {
    let cancelled = false;
    loadAdminUnits(null).then((r) => {
      if (cancelled) return;
      if (r.ok) setProvinces(r.units);
      else setUnitsError(r.message);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Re-quote whenever the cart or the address changes (or on "Thử lại"). Server actions run one at a time per client.
  useEffect(() => {
    if (!signature) return;
    let cancelled = false;
    quoteCart(quoteRequestOf(signature))
      .catch(() => UNAVAILABLE)
      .then((result) => {
        if (!cancelled) setQuoteState({ signature, result });
      });
    return () => {
      cancelled = true;
    };
  }, [signature, quoteNonce]);

  if (placedCode) return <div className="fb-container py-16 text-center" role="status">Đặt hàng thành công. Đang mở thông tin đơn {placedCode}…</div>;
  if (!ready) return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-black/50">Đang tải…</div>;
  if (lines.length === 0)
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold text-brand-dark">Thanh toán đơn hàng</h1>
        <p className="text-black/60">Giỏ hàng trống.</p>
        <Link href="/san-pham" className="mt-4 inline-block rounded bg-brand px-6 py-2.5 font-medium text-white">Xem sản phẩm</Link>
      </div>
    );

  const current = quoteState && quoteState.signature === signature ? quoteState.result : null;
  const quoting = !!signature && !current;
  const quote = current?.ok ? current.quote : null;
  const quoteError = current ? quoteFailureMessage(current) : null;
  const flags = flaggedLines(quote, outOfStock && outOfStock.signature === signature ? outOfStock.lines : []);
  const pinsReady = consentReady(pins.privacy, pins.terms);
  const placeEnabled = canPlace({ quoteToken: quote?.quoteToken, quoteCurrent: !!quote, flagged: flags.size, privacy: pins.privacy, terms: pins.terms, busy });
  const expires = expiryLabel(quote?.expiresUtc);
  const quoteLine = (itemId: number, modelId: number | null) => quote?.lines.find((q) => pairKey(q.itemId, q.modelId) === pairKey(itemId, modelId));
  const provinceWards = delivery.provinceCode ? wards[delivery.provinceCode] : undefined;

  function clearError(...keys: string[]) {
    if (keys.some((k) => k in errors)) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !keys.includes(k))));
  }
  function setField<K extends keyof Delivery>(key: K, value: Delivery[K]) {
    setDelivery((d) => ({ ...d, [key]: value }));
    clearError(key);
  }
  function setInvoiceField<K extends keyof InvoiceForm>(key: K, value: InvoiceForm[K]) {
    setInvoice((i) => ({ ...i, [key]: value }));
    clearError(`invoice.${key}`);
  }
  async function loadWards(code: string) {
    const r = await loadAdminUnits(code);
    if (r.ok) setWards((w) => ({ ...w, [code]: r.units }));
    else setUnitsError(r.message);
  }
  function chooseProvince(code: string) {
    setDelivery((d) => ({ ...d, provinceCode: code, wardCode: "" }));
    clearError("provinceCode", "wardCode");
    setUnitsError(null);
    if (code && !wards[code]) void loadWards(code);
  }
  function retryUnits() {
    setUnitsError(null);
    if (!provinces) loadAdminUnits(null).then((r) => (r.ok ? setProvinces(r.units) : setUnitsError(r.message)));
    else if (delivery.provinceCode && !provinceWards) void loadWards(delivery.provinceCode);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const local = fieldErrors(validateCheckoutForm({ ...delivery, note, invoice: invoiceOf(invoiceOn, invoice) }));
    if (pinsReady && !accepted) local.consent = FIELD_MESSAGES.consent;
    setErrors(local);
    const firstInvalid = Object.keys(local)[0];
    if (firstInvalid) {
      setNotice({ tone: "error", text: checkoutMessage("ValidationFailed") });
      document.getElementById(fieldId(firstInvalid))?.focus();
      return;
    }
    if (!placeEnabled || !quote?.quoteToken || !signature) return;

    const placedFor = signature;
    setBusy(true);
    setNotice(null);
    const body = buildPlaceBody({ form: { ...delivery, note }, invoiceEnabled: invoiceOn, invoice, accepted, privacy: pins.privacy, terms: pins.terms, quoteToken: quote.quoteToken });
    const outcome = await submitOrder({ body, lines: quoteRequestOf(placedFor).lines, place: placeOrder, quote: quoteCart, storage: sessionStore() });

    switch (outcome.kind) {
      case "placed": {
        const code = outcome.order.code;
        setPlacedCode(code);
        saveLastOrder(sessionStore(), outcome.order);
        clear();
        setCartNote("");
        router.push(`/dat-hang-thanh-cong?code=${encodeURIComponent(code)}`);
        return;
      }
      case "requoted":
        setQuoteState({ signature: placedFor, result: { ok: true, quote: outcome.quote } });
        setNotice({ tone: "info", text: outcome.message });
        break;
      case "refused":
        if (outcome.requoteFailure) {
          // The re-quote after PriceChanged failed: drop the stale quote so its error shows and place is disabled.
          setQuoteState({ signature: placedFor, result: outcome.requoteFailure });
          setNotice({ tone: "error", text: outcome.message });
          break;
        }
        setErrors(outcome.fields);
        if (outcome.code === "OutOfStock") setOutOfStock({ signature: placedFor, lines: outcome.outOfStock });
        if (outcome.code === "ConsentRequired" || outcome.code === "ConsentOutdated") setAccepted(false);
        if (outcome.code === "ConsentOutdated") {
          const fresh = await refreshConsent().catch(() => null);
          if (fresh?.ok) setPins({ privacy: fresh.privacy, terms: fresh.terms });
        }
        setNotice({ tone: "error", text: outcome.message });
        break;
      default:
        if (outcome.requoteFailure) setQuoteState({ signature: placedFor, result: outcome.requoteFailure });
        setNotice({ tone: "error", text: outcome.message });
    }
    setBusy(false);
  }

  const inputProps = (name: string) => ({
    id: fieldId(name),
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${fieldId(name)}-err` : undefined,
  });

  return (
    <div className="fb-container checkout-page">
      <div className="page-heading"><h1>Thanh toán đơn hàng</h1><p>Điền thông tin nhận hàng. Thanh toán khi nhận hàng (COD).</p></div>
      <form onSubmit={submit} noValidate className="grid gap-8 md:grid-cols-[1fr_360px]">
        <div className="checkout-fields space-y-4">
          <h2>Thông tin nhận hàng</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">Họ và tên *
              <input {...inputProps("name")} name="name" required maxLength={LIMITS.nameMax} autoComplete="name" className="form-input" value={delivery.name} onChange={(e) => setField("name", e.target.value)} />
              <FieldError name="name" errors={errors} />
            </label>
            <label className="block text-sm">Số điện thoại di động *
              <input {...inputProps("phone")} name="phone" type="tel" required inputMode="tel" maxLength={LIMITS.phoneRawMax} placeholder="0901 234 567" autoComplete="tel" className="form-input" value={delivery.phone} onChange={(e) => setField("phone", e.target.value)} />
              <FieldError name="phone" errors={errors} />
            </label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">Tỉnh / Thành phố *
              <select {...inputProps("provinceCode")} name="provinceCode" required autoComplete="address-level1" className="form-input" value={delivery.provinceCode} disabled={!provinces} onChange={(e) => chooseProvince(e.target.value)}>
                <option value="">{provinces ? "Chọn tỉnh/thành phố" : "Đang tải…"}</option>
                {provinces?.map((u) => <option key={u.code} value={u.code}>{u.name}</option>)}
              </select>
              <FieldError name="provinceCode" errors={errors} />
            </label>
            <label className="block text-sm">Phường / Xã *
              <select {...inputProps("wardCode")} name="wardCode" required autoComplete="address-level2" className="form-input" value={delivery.wardCode} disabled={!provinceWards} onChange={(e) => setField("wardCode", e.target.value)}>
                <option value="">{!delivery.provinceCode ? "Chọn tỉnh/thành phố trước" : provinceWards ? "Chọn phường/xã" : "Đang tải…"}</option>
                {provinceWards?.map((u) => <option key={u.code} value={u.code}>{u.name}</option>)}
              </select>
              <FieldError name="wardCode" errors={errors} />
            </label>
          </div>
          {unitsError && <p role="alert" className="text-sm text-price">{unitsError} <button type="button" className="underline" onClick={retryUnits}>Thử lại</button></p>}
          <label className="block text-sm">Số nhà, tên đường *
            <input {...inputProps("street")} name="street" required maxLength={LIMITS.streetMax} placeholder="Ví dụ: 367 Nguyễn Văn Luông" autoComplete="street-address" className="form-input" value={delivery.street} onChange={(e) => setField("street", e.target.value)} />
            <FieldError name="street" errors={errors} />
          </label>
          <label className="block text-sm">Ghi chú
            <textarea {...inputProps("note")} name="note" rows={3} maxLength={LIMITS.noteMax} className="form-input" value={note} onChange={(e) => { setCartNote(e.target.value); clearError("note"); }} />
            <FieldError name="note" errors={errors} />
          </label>

          <fieldset className="rounded border border-black/10 p-4">
            <legend className="px-1 text-sm font-semibold uppercase text-brand">Thanh toán</legend>
            <label className="flex items-start gap-2 py-1">
              <input type="radio" name="payment" value="cod" checked readOnly className="mt-1" />
              <span><b>Thanh toán khi nhận hàng (COD)</b><br /><span className="text-sm text-black/60">Bạn trả tiền mặt cho nhân viên giao hàng khi nhận đơn.</span></span>
            </label>
          </fieldset>

          <fieldset className="rounded border border-black/10 p-4">
            <legend className="px-1 text-sm font-semibold uppercase text-brand">Hóa đơn điện tử</legend>
            <label className="flex items-center gap-2 py-1 text-sm">
              <input type="checkbox" checked={invoiceOn} onChange={(e) => { setInvoiceOn(e.target.checked); clearError(...INVOICE_KEYS); }} />
              Tôi cần xuất hóa đơn điện tử
            </label>
            {invoiceOn && (
              <div className="mt-3 space-y-4">
                <div role="radiogroup" aria-label="Người mua" className="flex flex-wrap gap-6 text-sm" id={fieldId("invoice.buyerType")}>
                  <label className="flex items-center gap-2"><input type="radio" name="buyerType" checked={invoice.buyerType === "Company"} onChange={() => setInvoiceField("buyerType", "Company")} />Công ty / tổ chức</label>
                  <label className="flex items-center gap-2"><input type="radio" name="buyerType" checked={invoice.buyerType === "Individual"} onChange={() => setInvoiceField("buyerType", "Individual")} />Cá nhân</label>
                </div>
                <FieldError name="invoice.buyerType" errors={errors} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm">Mã số thuế *
                    <input {...inputProps("invoice.taxCode")} inputMode="numeric" maxLength={13} placeholder="10 hoặc 13 chữ số" className="form-input" value={invoice.taxCode} onChange={(e) => setInvoiceField("taxCode", e.target.value)} />
                    <FieldError name="invoice.taxCode" errors={errors} />
                  </label>
                  <label className="block text-sm">Email nhận hóa đơn *
                    <input {...inputProps("invoice.email")} type="email" maxLength={LIMITS.emailMax} autoComplete="email" className="form-input" value={invoice.email} onChange={(e) => setInvoiceField("email", e.target.value)} />
                    <FieldError name="invoice.email" errors={errors} />
                  </label>
                </div>
                <label className="block text-sm">{invoice.buyerType === "Company" ? "Tên công ty / tổ chức *" : "Họ tên người mua *"}
                  <input {...inputProps("invoice.buyerName")} maxLength={LIMITS.buyerNameMax} className="form-input" value={invoice.buyerName} onChange={(e) => setInvoiceField("buyerName", e.target.value)} />
                  <FieldError name="invoice.buyerName" errors={errors} />
                </label>
                <label className="block text-sm">Địa chỉ trên hóa đơn *
                  <input {...inputProps("invoice.address")} maxLength={LIMITS.invoiceAddressMax} className="form-input" value={invoice.address} onChange={(e) => setInvoiceField("address", e.target.value)} />
                  <FieldError name="invoice.address" errors={errors} />
                </label>
              </div>
            )}
          </fieldset>
        </div>

        <aside className="checkout-summary h-fit">
          <h2 className="mb-3 font-semibold uppercase text-brand">Đơn hàng</h2>
          <ul className="space-y-3 text-sm">
            {lines.map((l) => {
              const q = quoteLine(l.item_id, l.model_id);
              const flag = flags.get(pairKey(l.item_id, l.model_id));
              const variantName = q?.variantName ?? l.variant_name;
              const total = q ? q.lineTotal : l.price * l.qty;
              return (
                <li key={l.key} className="flex justify-between gap-3">
                  <span className="min-w-0">
                    <span className="line-clamp-2">{q?.name ?? l.name}{variantName ? ` (${variantName})` : ""} × {l.qty}</span>
                    <span className="block text-xs text-black/50">{vnd(q?.unitPrice ?? l.price)} / sản phẩm</span>
                    {flag && (
                      <span className="mt-1 flex flex-wrap items-center gap-2">
                        <span className="rounded bg-price px-2 py-0.5 text-xs font-semibold text-white">{flag}</span>
                        <button type="button" className="text-xs underline" onClick={() => remove(l.key)}>Xóa khỏi giỏ</button>
                      </span>
                    )}
                  </span>
                  <span className="shrink-0">{total != null ? vnd(total) : "—"}</span>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 space-y-1 border-t border-black/10 pt-3 text-sm" aria-live="polite">
            <div className="flex justify-between"><span>Tạm tính</span><span>{vnd(quote ? quote.subtotal : subtotal)}</span></div>
            <div className="flex justify-between gap-3">
              <span className="shrink-0">Phí vận chuyển</span>
              <span className="text-right">{quote?.shippingFee != null ? vnd(quote.shippingFee) : quoting ? "Đang tính…" : signature ? "—" : "Chọn địa chỉ để tính phí"}</span>
            </div>
            <div className="flex justify-between pt-1 text-base font-semibold"><span>Tổng thanh toán</span><span className="text-price">{quote?.total != null ? vnd(quote.total) : "—"}</span></div>
            {expires && quote?.quoteToken && <p className="text-xs text-black/50">Giá và phí vận chuyển được giữ đến {expires}.</p>}
            {!signature && <p className="text-xs text-black/50">Giá tạm tính. Chọn tỉnh/thành phố và phường/xã để xác nhận giá và phí vận chuyển.</p>}
            {flags.size > 0 && <p role="alert" className="text-price">Có sản phẩm không còn bán được. Vui lòng xóa khỏi giỏ để tiếp tục.</p>}
            {quoteError && (
              <p role="alert" className="text-price">{quoteError} {current && !current.ok && current.kind === "refused" && current.code === "ValidationFailed" ? <Link href="/gio-hang" className="underline">Về giỏ hàng</Link> : <button type="button" className="underline" onClick={() => setQuoteNonce((n) => n + 1)}>Thử lại</button>}</p>
            )}
          </div>

          <div className="mt-4 text-sm">
            {pinsReady ? (
              <>
                <label className="flex items-start gap-2">
                  <input {...inputProps("consent")} type="checkbox" className="mt-1" checked={accepted} onChange={(e) => { setAccepted(e.target.checked); clearError("consent"); }} />
                  <span>Tôi đã đọc và đồng ý với <Link href="/chinh-sach-bao-mat" target="_blank" className="underline">Chính sách bảo mật</Link> và <Link href="/dieu-khoan-su-dung" target="_blank" className="underline">Điều khoản sử dụng</Link>.</span>
                </label>
                <FieldError name="consent" errors={errors} />
              </>
            ) : (
              <p role="status" className="text-price">{CONSENT_NOT_READY_MESSAGE}</p>
            )}
          </div>

          {notice && <p role="alert" className={`mt-3 text-sm ${notice.tone === "error" ? "text-price" : "text-brand-dark"}`}>{notice.text}</p>}
          <button type="submit" disabled={!placeEnabled} className="fb-button mt-4 w-full">{busy ? "Đang đặt hàng…" : "ĐẶT HÀNG"}</button>
          <p className="mt-2 text-xs text-black/50">Vui lòng kiểm tra phân loại, số lượng và địa chỉ trước khi đặt hàng.</p>
          <Link href="/gio-hang" className="mt-3 block text-center text-sm text-brand-dark underline">Quay lại giỏ hàng</Link>
        </aside>
      </form>
    </div>
  );
}
