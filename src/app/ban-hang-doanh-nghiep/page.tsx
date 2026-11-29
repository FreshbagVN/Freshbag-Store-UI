import { MarkdownPage, markdownPageMetadata } from "@/components/content/MarkdownPage";

export function generateMetadata() {
  return markdownPageMetadata("ban-hang-doanh-nghiep");
}

export default function Page() {
  return <MarkdownPage pageKey="ban-hang-doanh-nghiep"/>;
}
