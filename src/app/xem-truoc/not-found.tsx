import Link from "next/link";
import { Container } from "@/components/ui/Container";

export default function PreviewNotFound() {
  return <Container><section className="empty-state"><span className="eyebrow">404 · XEM TRƯỚC</span><h1>Liên kết xem trước đã hết hạn</h1><p>Liên kết không hợp lệ hoặc đã hết hạn. Hãy tạo liên kết xem trước mới trong trang quản trị.</p><div className="action-row"><Link className="fb-button" href="/">VỀ TRANG CHỦ</Link></div></section></Container>;
}
