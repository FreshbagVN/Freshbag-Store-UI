"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Container } from "@/components/ui/Container";

/** Error boundary: an edge outage (or any render failure) shows this page; no error detail reaches the visitor. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return <Container><section className="empty-state"><span className="eyebrow">FRESHBAG</span><h1>Hệ thống đang bận</h1><p>Freshbag chưa tải được nội dung lúc này. Vui lòng thử lại sau ít phút.</p><div className="action-row"><button type="button" className="fb-button" onClick={() => retry()}>THỬ LẠI</button><Link className="fb-button secondary" href="/">VỀ TRANG CHỦ</Link></div></section></Container>;
}
