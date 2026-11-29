import { ContactBlock } from "@/components/content/ContactBlock";
import { MarkdownPage, markdownPageMetadata } from "@/components/content/MarkdownPage";
import { getSiteSettings } from "@/lib/storefront/site";

export function generateMetadata() {
  return markdownPageMetadata("lien-he");
}

export default async function Page() {
  const settings = await getSiteSettings();
  return <MarkdownPage pageKey="lien-he"><ContactBlock settings={settings}/></MarkdownPage>;
}
