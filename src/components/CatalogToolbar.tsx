"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { priceOptions, sortOptions, type FlatCategory } from "@/lib/catalog";
import { listingHref, type ListingParams } from "@/lib/storefront/listing";
import { Drawer } from "./ui/Drawer";
import { Button } from "./ui/Button";
import { Icon } from "./ui/Icon";

export function CatalogToolbar({ categories, params, title, total }: { categories: FlatCategory[]; params: ListingParams; title: string; total: number }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const listed = categories.filter((c) => c.productCount > 0);
  const updateSort = (value: string) => router.push(listingHref(params, { sort: value === "featured" ? null : (value as ListingParams["sort"]), page: 1 }));
  const filtered = params.cat.length > 0 || params.price.length > 0;
  return <><div className="catalog-toolbar"><Button className="filter-button" onClick={() => setOpen(true)}><Icon name="filter"/>Bộ lọc{filtered ? <span className="filter-indicator" aria-label="Đang áp dụng bộ lọc"/> : null}</Button><div className="catalog-title"><h2>{title}</h2><p>{total} sản phẩm</p></div><label className="sort-select"><span className="sr-only">Sắp xếp sản phẩm</span><select value={params.sort ?? "featured"} onChange={(e) => updateSort(e.target.value)}>{sortOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>
    <Drawer title="Bộ lọc sản phẩm" open={open} onClose={() => setOpen(false)}><form action="/san-pham" className="filter-form" onSubmit={() => setOpen(false)}>
      {params.view && <input type="hidden" name="view" value={params.view}/>}{params.sort && <input type="hidden" name="sort" value={params.sort}/>}{params.q && <input type="hidden" name="q" value={params.q}/>}
      <fieldset><legend>Danh mục sản phẩm</legend>{listed.map((c) => <label className="radio-label" key={c.id} style={c.depth > 0 ? { paddingLeft: 20 * c.depth } : undefined}><input type="checkbox" name="cat" value={c.slug} defaultChecked={params.cat.includes(c.slug)}/><span>{c.name} <small>({c.productCount})</small></span></label>)}{!listed.length && <p className="filter-hint">Chưa có danh mục.</p>}</fieldset>
      <fieldset><legend>Giá sản phẩm</legend>{priceOptions.map((p) => <label className="radio-label" key={p.value}><input type="checkbox" name="price" value={p.value} defaultChecked={params.price.includes(p.value)}/>{p.label}</label>)}<p className="filter-hint">Lọc theo giá thấp nhất của sản phẩm; chọn nhiều mức để mở rộng kết quả.</p></fieldset><div className="filter-actions"><button type="submit" className="fb-button">ÁP DỤNG BỘ LỌC</button><Link href="/san-pham" className="text-link" onClick={() => setOpen(false)}>Xóa bộ lọc</Link></div>
    </form></Drawer>
  </>;
}
