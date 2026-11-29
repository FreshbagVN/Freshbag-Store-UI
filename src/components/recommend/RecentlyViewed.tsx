"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import ProductCard from "@/components/ProductCard";
import { Icon } from "@/components/ui/Icon";
import type { WebProductCardDto } from "@/lib/storefront/types";
import {
  clearRecentlyViewed,
  getRecentlyViewed,
  MAX_RECENTLY_VIEWED,
  RECENTLY_VIEWED_EVENT,
  RECENTLY_VIEWED_KEY,
} from "@/lib/recently-viewed";

type RecentlyViewedProps = {
  excludeId?: number;
  limit?: number;
  title?: string;
  className?: string;
};

type ViewState = "idle" | "ready" | "empty";

/**
 * Dải cuộn ngang "Sản phẩm bạn đã xem":
 * - Đọc ảnh chụp thẻ sản phẩm từ localStorage sau mount (không gọi API; giá có thể đã cũ, trang chi tiết là chuẩn).
 * - Tự ẩn khi rỗng.
 */
export function RecentlyViewed({
  excludeId,
  limit = 12,
  title = "Sản phẩm bạn đã xem",
  className = "",
}: RecentlyViewedProps) {
  const [state, setState] = useState<ViewState>("idle");
  const [items, setItems] = useState<WebProductCardDto[]>([]);
  const stripRef = useRef<HTMLDivElement>(null);
  const headingId = useId();

  const safeLimit = Math.max(1, Math.min(MAX_RECENTLY_VIEWED, limit));

  const loadProducts = useCallback(() => {
    const cards = getRecentlyViewed()
      .filter((entry) => entry.id !== excludeId)
      .slice(0, safeLimit)
      .map((entry) => entry.card);
    setItems(cards);
    setState(cards.length ? "ready" : "empty");
  }, [excludeId, safeLimit]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) loadProducts(); });

    const onLocalUpdate = () => loadProducts();
    const onStorage = (e: StorageEvent) => {
      if (e.key === RECENTLY_VIEWED_KEY || e.key === null) loadProducts();
    };

    window.addEventListener(RECENTLY_VIEWED_EVENT, onLocalUpdate);
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      window.removeEventListener(RECENTLY_VIEWED_EVENT, onLocalUpdate);
      window.removeEventListener("storage", onStorage);
    };
  }, [loadProducts]);

  const handleClear = () => {
    clearRecentlyViewed();
    setItems([]);
    setState("empty");
  };

  const scrollStrip = (delta: number) => {
    const el = stripRef.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({
      left: delta * Math.max(240, el.clientWidth * 0.8),
      behavior: reduced ? "instant" : "smooth",
    });
  };

  if (state === "idle" || state === "empty") return null;

  return (
    <section
      className={`related-products ${className}`.trim()}
      aria-labelledby={headingId}
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="eyebrow">LỊCH SỬ XEM GẦN ĐÂY</span>
          <h2
            id={headingId}
            className="mt-1 text-xl font-bold text-[#263532] sm:text-2xl"
          >
            {title}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="inline-flex min-h-[44px] items-center px-3 text-xs font-semibold text-[#5c6662] underline underline-offset-4 hover:text-[#263532]"
            onClick={handleClear}
          >
            Xóa lịch sử
          </button>
          <div className="hidden items-center gap-1.5 sm:flex">
            <button
              type="button"
              className="icon-button outlined min-h-[44px] min-w-[44px]"
              aria-label="Cuộn sản phẩm đã xem sang trái"
              onClick={() => scrollStrip(-1)}
            >
              <Icon name="chevron" style={{ transform: "rotate(180deg)" }} />
            </button>
            <button
              type="button"
              className="icon-button outlined min-h-[44px] min-w-[44px]"
              aria-label="Cuộn sản phẩm đã xem sang phải"
              onClick={() => scrollStrip(1)}
            >
              <Icon name="chevron" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={stripRef}
        className="grid grid-flow-col auto-cols-[calc((100%-14px)/2)] gap-3.5 overflow-x-auto snap-x snap-mandatory sm:auto-cols-[calc((100%-40px)/3)] sm:gap-5 lg:auto-cols-[calc((100%-80px)/5)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((product) => <ProductCard key={product.itemId} p={product} />)}
      </div>
    </section>
  );
}
