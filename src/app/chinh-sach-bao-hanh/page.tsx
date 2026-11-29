import { MarkdownPage, markdownPageMetadata } from "@/components/content/MarkdownPage";

export function generateMetadata() {
  return markdownPageMetadata("chinh-sach-bao-hanh");
}

export default function Page() {
  return <MarkdownPage pageKey="chinh-sach-bao-hanh"/>;
}
