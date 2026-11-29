"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { trackEvent } from "@/lib/analytics";
import { useCart } from "@/lib/cart";
import type { WebProductModelDto, WebVariantAxisDto } from "@/lib/storefront/types";

export type PurchaseProps = {
  itemId: number; name: string; image: string | null;
  axes: WebVariantAxisDto[]; models: WebProductModelDto[];
  basePrice: number; inStock: boolean;
};

export type OptionState = { exists: boolean; available: boolean };

/** True when every model names one option per axis, so the picker can work axis by axis. */
export function usesAxes(axes: WebVariantAxisDto[], models: WebProductModelDto[]) {
  return axes.length > 0 && models.length > 0 && models.every((m) => Array.isArray(m.optionIndexes) && m.optionIndexes.length === axes.length);
}

/**
 * Variant selection and add-to-cart. A model is sellable only when `inStock`; out-of-stock options, adding and
 * buying are blocked. The cart line shape is unchanged (`{item_id, model_id, name, variant_name, image, price, qty}`);
 * the price is display-only, the checkout quote is authoritative.
 */
export function useProductPurchase({ itemId, name, image, axes, models, basePrice, inStock }: PurchaseProps) {
  const { add, count } = useCart();
  const router = useRouter();
  const axisMode = usesAxes(axes, models);
  const single = models.length === 1 ? models[0] : null;
  const [picked, setPicked] = useState<(number | null)[]>(() => axes.map((_, i) => (single && axisMode ? single.optionIndexes![i] ?? null : null)));
  const [flatSel, setFlatSel] = useState<number | null>(single ? single.modelId : null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [err, setErr] = useState("");

  const variant = useMemo(() => {
    if (!axisMode) return models.find((m) => m.modelId === flatSel) ?? null;
    if (picked.some((p) => p == null)) return null;
    return models.find((m) => m.optionIndexes!.every((o, i) => o === picked[i])) ?? null;
  }, [axisMode, models, flatSel, picked]);

  const soldOut = models.length ? models.every((m) => !m.inStock) : !inStock;
  const price = models.length ? (variant?.price ?? null) : basePrice;
  const complete = axisMode ? picked.every((p) => p != null) : flatSel != null;

  /** Whether an option exists / is sellable given the other picked axes. */
  function optionState(axis: number, option: number): OptionState {
    const matching = models.filter((m) => m.optionIndexes?.[axis] === option && picked.every((p, i) => i === axis || p == null || m.optionIndexes?.[i] === p));
    return { exists: matching.length > 0, available: matching.some((m) => m.inStock) };
  }
  function pick(axis: number, option: number) {
    setPicked((current) => current.map((p, i) => (i === axis ? option : p)));
    setQty(1); setErr("");
  }
  function selectModel(model: WebProductModelDto) {
    if (axisMode) setPicked(axes.map((_, i) => model.optionIndexes![i] ?? null));
    else setFlatSel(model.modelId);
    setQty(1); setErr("");
  }
  function submit(buyNow = false, selectedImage = image) {
    setErr("");
    if (soldOut) { setErr("Sản phẩm tạm hết hàng"); return false; }
    if (models.length && !complete) { setErr("Vui lòng chọn phân loại"); return false; }
    if (models.length && !variant) { setErr("Phân loại này không có sẵn"); return false; }
    if (variant && !variant.inStock) { setErr("Phân loại này đã hết hàng"); return false; }
    if (price == null) { setErr("Sản phẩm chưa có giá, vui lòng liên hệ shop"); return false; }
    add({ item_id: itemId, model_id: variant?.modelId ?? null, name, variant_name: variant?.name ?? null, image: selectedImage, price, qty });
    trackEvent("add_to_cart", { currency: "VND", value: price * qty, items: [{ item_id: String(itemId), item_name: name, item_variant: variant?.name, price, quantity: qty }] });
    if (buyNow) router.push("/thanh-toan"); else setAdded(true);
    return true;
  }
  return { axisMode, picked, variant, qty, setQty, pick, selectModel, optionState, price, soldOut, complete, err, added, setAdded, submit, count };
}
