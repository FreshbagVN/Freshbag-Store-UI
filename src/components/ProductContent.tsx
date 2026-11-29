"use client";
import { useId, useState, type ReactNode } from "react";
import ProductCard from "./ProductCard";
import { BottomSheet } from "./ui/BottomSheet";
import { Icon } from "./ui/Icon";
import type { WebProductCardDto } from "@/lib/storefront/types";

export function ProductSpecifications({ rows }: { rows: [string, string][] }) {
  const [open, setOpen] = useState(false);
  if (!rows.length) return null;
  const table = <table className="spec-table"><caption>Thông tin từ dữ liệu sản phẩm</caption><tbody>{rows.map(([key, value], i) => <tr key={i}><th scope="row">{key}</th><td>{value}</td></tr>)}</tbody></table>;
  return <section className="pdp-section pdp-specifications"><div className="pdp-spec-desktop"><h2>Chi tiết sản phẩm</h2>{table}<p className="muted">Kích thước đóng gói phục vụ vận chuyển; kích thước sử dụng xem trong mô tả nếu có.</p></div><button type="button" className="pdp-spec-trigger" onClick={() => setOpen(true)}><strong>Chi tiết sản phẩm</strong><span>Mã hàng, Kích thước, Trọng lượng…</span><Icon name="chevron" width="16"/></button><BottomSheet open={open} onClose={() => setOpen(false)} title="Chi tiết sản phẩm">{table}<p className="muted">Kích thước đóng gói phục vụ vận chuyển; kích thước sử dụng xem trong mô tả nếu có.</p></BottomSheet></section>;
}
export function ProductDescription({ children }: { children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  return <section className="pdp-section pdp-description"><h2>Mô tả sản phẩm</h2><div id={id} className={`pdp-description-body ${expanded ? "is-expanded" : "is-collapsed"}`}>{children}</div><div className="pdp-description-toggle"><button type="button" className="fb-button secondary" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>{expanded ? "Thu gọn" : "Xem thêm"}<Icon name="down" width="16" style={expanded ? { transform: "rotate(180deg)" } : undefined}/></button></div></section>;
}
/** A server-provided card list (`related` or `similar` from the product detail); hidden when empty. */
export function ProductRecommendations({ title, items }: { title: string; items: WebProductCardDto[] }) {
  if (!items.length) return null;
  return <section className="pdp-recommendations"><h2>{title}</h2><div className="pdp-product-grid">{items.map((p) => <ProductCard p={p} key={p.itemId}/>)}</div></section>;
}
