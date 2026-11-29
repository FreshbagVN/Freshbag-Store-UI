import { MarkdownPage, markdownPageMetadata } from "@/components/content/MarkdownPage";

export function generateMetadata() {
  return markdownPageMetadata("dieu-khoan-su-dung");
}

export default function Page() {
  return <MarkdownPage pageKey="dieu-khoan-su-dung"/>;
}
