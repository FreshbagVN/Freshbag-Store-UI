"use client";
/* eslint-disable @next/next/no-img-element -- PR_RULES 8.4. */
import Link from "next/link";
import { useCart } from "@/lib/cart";
import { useCartNote, setCartNote } from "@/lib/cart-note";
import { vnd } from "@/lib/data";
import { productPath } from "@/lib/storefront/slug";
import { RecentlyViewed } from "@/components/recommend/RecentlyViewed";

/**
 * The cart. Prices are the ones seen when the line was added (advisory); the checkout quote re-prices every line and
 * flags unavailable ones, so there is no live refresh here.
 */
export default function CartPage() {
  const note = useCartNote();
  const { lines, count, ready, subtotal, setQty, remove } = useCart();

  if (!ready) return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-black/50">Đang tải giỏ hàng…</div>;

  if (lines.length === 0)
    return (
      <div className="fb-container py-12">
        <div className="mx-auto max-w-6xl px-4 py-8 text-center">
          <h1 className="text-2xl font-semibold text-brand-dark">Giỏ hàng của bạn</h1><p>Có 0 sản phẩm trong giỏ hàng</p><h2 className="mt-4">Giỏ hàng đang trống</h2>
          <p className="mt-2 text-black/60">Hãy chọn vài sản phẩm bạn thích.</p>
          <Link href="/san-pham" className="mt-6 inline-block rounded bg-brand px-6 py-2.5 font-medium text-white">Tiếp tục mua sắm</Link>
        </div>
        <RecentlyViewed limit={10} />
      </div>
    );

  return <div className="fb-container cart-page"><div className="page-heading"><h1>Giỏ hàng của bạn</h1><p aria-live="polite">Có {count} sản phẩm trong giỏ hàng</p></div><ul className="cart-lines">{lines.map(l => {
    const href = productPath(l.slug, l.item_id);
    return <li key={l.key} className="cart-line">{l.image && <Link href={href} className="cart-line-image"><img src={l.image} alt={l.name.slice(0,120)} width="120" height="120"/></Link>}<div className="cart-line-info"><Link href={href}>{l.name}</Link>{l.variant_name && <p className="muted">Phân loại: {l.variant_name}</p>}<p className="text-price">{vnd(l.price)}</p><div className="quantity-control"><button aria-label={`Giảm số lượng ${l.name}`} disabled={l.qty <= 1} onClick={() => setQty(l.key,l.qty-1)}>−</button><span aria-live="polite">{l.qty}</span><button aria-label={`Tăng số lượng ${l.name}`} disabled={l.qty >= 99} onClick={() => setQty(l.key,l.qty+1)}>+</button></div></div><div className="cart-line-end"><button className="remove-line" aria-label={`Xóa ${l.name}`} onClick={() => remove(l.key)}>Xóa</button><strong aria-live="polite">{vnd(l.price*l.qty)}</strong></div></li>;
  })}</ul><div className="cart-bottom"><label className="cart-note" htmlFor="cart-note">Ghi chú đơn hàng<textarea id="cart-note" name="note" rows={4} maxLength={500} placeholder="Lời nhắn cho Freshbag…" value={note} onChange={e => setCartNote(e.target.value)}/></label><aside className="cart-summary"><div className="cart-grand-total" aria-live="polite"><span>Tổng tiền</span><strong>{vnd(subtotal)}</strong></div><p className="muted">Giá tạm tính. Giá chính xác, tình trạng hàng và phí vận chuyển được xác nhận ở bước thanh toán.</p><div className="action-row"><Link className="fb-button secondary" href="/san-pham">TIẾP TỤC MUA</Link><Link className="fb-button" href="/thanh-toan">THANH TOÁN</Link></div></aside></div><RecentlyViewed limit={10}/></div>;
}
