"use client";

import { useEffect } from "react";
import { addRecentlyViewed } from "@/lib/recently-viewed";
import type { WebProductCardDto } from "@/lib/storefront/types";

/** Ghi ảnh chụp thẻ sản phẩm đã xem vào localStorage (không gọi API), không render giao diện. */
export function TrackRecentlyViewed({ card }: { card: WebProductCardDto }) {
  const serialized = JSON.stringify(card);
  useEffect(() => {
    addRecentlyViewed(JSON.parse(serialized) as WebProductCardDto);
  }, [serialized]);

  return null;
}
