/*
 * What is left of the Supabase-era catalog module: the VND formatter the cart, checkout, lookup and order-success
 * components (story 11) still import. Catalog data now comes from the Storefront edge (`lib/storefront`).
 */
export const vnd = (n: number | null | undefined) =>
  n == null ? "Liên hệ" : new Intl.NumberFormat("vi-VN").format(n) + "₫";
