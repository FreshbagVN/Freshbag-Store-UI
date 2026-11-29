/*
 * The VND formatter shared by the cart, checkout, lookup and order-success components. Catalog data comes from the
 * Storefront edge (`lib/storefront`).
 */
export const vnd = (n: number | null | undefined) =>
  n == null ? "Liên hệ" : new Intl.NumberFormat("vi-VN").format(n) + "₫";
