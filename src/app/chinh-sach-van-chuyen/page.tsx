import { MarkdownPage, markdownPageMetadata } from "@/components/content/MarkdownPage";

export function generateMetadata() {
  return markdownPageMetadata("chinh-sach-van-chuyen");
}

export default function Page() {
  return <MarkdownPage pageKey="chinh-sach-van-chuyen"/>;
}
