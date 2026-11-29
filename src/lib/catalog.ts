import type { ListingPrice, ListingSort, ListingView, WebCategoryNodeDto } from "@/lib/storefront/types";

export const sortOptions: readonly (readonly [ListingSort, string])[] = [
  ["featured", "Nổi bật"], ["price-asc", "Giá tăng dần"], ["price-desc", "Giá giảm dần"],
  ["name-asc", "Tên A–Z"], ["name-desc", "Tên Z–A"], ["newest", "Mới nhất"],
];
// Half-open intervals [min, max) on the lowest effective variant price (edge wire values).
export const priceOptions: readonly { value: ListingPrice; label: string }[] = [
  { value: "lt50k", label: "Dưới 50.000đ" },
  { value: "50k-200k", label: "50.000 – dưới 200.000đ" },
  { value: "200k-500k", label: "200.000 – dưới 500.000đ" },
  { value: "500k-1m", label: "500.000 – dưới 1.000.000đ" },
  { value: "gte1m", label: "Từ 1.000.000đ" },
];
export const viewOptions: readonly (readonly [ListingView, string])[] = [["new", "Hàng mới"], ["bestsellers", "Bán chạy"], ["sale", "Khuyến mãi"]];

export type FlatCategory = { id: number; slug: string; name: string; productCount: number; depth: number; parentSlug: string | null };

/** The curated tree flattened in staff order (parents before children). */
export function flattenCategories(tree: readonly WebCategoryNodeDto[], depth = 0, parentSlug: string | null = null): FlatCategory[] {
  return tree.flatMap((node) => [
    { id: node.id, slug: node.slug, name: node.name, productCount: node.productCount, depth, parentSlug },
    ...flattenCategories(node.children ?? [], depth + 1, node.slug),
  ]);
}

/** A category tree trimmed to nodes that have listable products. */
export function nonEmptyTree(tree: readonly WebCategoryNodeDto[]): WebCategoryNodeDto[] {
  return tree.filter((node) => node.productCount > 0).map((node) => ({ ...node, children: nonEmptyTree(node.children ?? []) }));
}
