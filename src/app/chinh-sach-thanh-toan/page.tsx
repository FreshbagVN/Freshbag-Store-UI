import { MarkdownPage, markdownPageMetadata } from "@/components/content/MarkdownPage";

export function generateMetadata() {
  return markdownPageMetadata("chinh-sach-thanh-toan");
}

export default function Page() {
  return <MarkdownPage pageKey="chinh-sach-thanh-toan"/>;
}
