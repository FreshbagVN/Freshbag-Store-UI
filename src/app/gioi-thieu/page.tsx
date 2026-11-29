import { MarkdownPage, markdownPageMetadata } from "@/components/content/MarkdownPage";

export function generateMetadata() {
  return markdownPageMetadata("gioi-thieu");
}

export default function Page() {
  return <MarkdownPage pageKey="gioi-thieu"/>;
}
