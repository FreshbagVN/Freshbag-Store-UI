import { MarkdownPage, markdownPageMetadata } from "@/components/content/MarkdownPage";

export function generateMetadata() {
  return markdownPageMetadata("chinh-sach-doi-tra");
}

export default function Page() {
  return <MarkdownPage pageKey="chinh-sach-doi-tra"/>;
}
