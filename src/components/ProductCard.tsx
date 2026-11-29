import Link from "next/link";
import { vnd } from "@/lib/data";
import { resolveContentImage } from "@/lib/storefront/images";
import { productPath } from "@/lib/storefront/slug";
import type { WebProductCardDto } from "@/lib/storefront/types";
import { Badge } from "./ui/Badge";

export default function ProductCard({ p }: { p: WebProductCardDto }) {
  const discount = p.discountPercent && p.discountPercent > 0 ? p.discountPercent : 0;
  const coverImage = resolveContentImage(p.thumbnail);
  return <div className="product-card group relative">
    <Link href={productPath(p.slug, p.itemId)} className="product-card-link">
      <div className="product-image">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {coverImage ? <img src={coverImage} alt={`${p.name.slice(0, 108)} – ảnh sản phẩm`} loading="lazy" width="480" height="480"/> : <span>Freshbag</span>}
        <div className="product-labels">{!p.inStock ? <Badge>Hết hàng</Badge> : p.isNew ? <Badge tone="new">New</Badge> : p.isBestseller ? <Badge>Bán chạy</Badge> : null}</div>
        {discount > 0 && <div className="product-discount"><Badge tone="sale">−{discount}%</Badge></div>}
      </div>
      <div className="product-info"><h3>{p.name}</h3><div className="product-prices"><span>{vnd(p.price)}</span>{discount > 0 && p.originalPrice != null && <del>{vnd(p.originalPrice)}</del>}</div></div>
    </Link>
  </div>;
}
