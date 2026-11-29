import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { resolveContentImage } from "@/lib/storefront/images";

const text = "text-sm leading-relaxed text-[var(--color-ink)] md:text-[15px]";
const components: Components = {
  h1: ({ children }) => <h2 className="mt-8 text-xl font-bold text-[var(--color-brand)] md:text-2xl">{children}</h2>,
  h2: ({ children }) => <h2 className="mt-8 text-lg font-bold text-[var(--color-brand)] md:text-xl">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-6 text-base font-bold text-[var(--color-ink)]">{children}</h3>,
  h4: ({ children }) => <h4 className="mt-5 text-sm font-bold text-[var(--color-ink)]">{children}</h4>,
  p: ({ children }) => <p className={`mt-3 ${text}`}>{children}</p>,
  ul: ({ children }) => <ul className={`mt-4 list-disc space-y-2 pl-5 ${text}`}>{children}</ul>,
  ol: ({ children }) => <ol className={`mt-4 list-decimal space-y-2 pl-5 ${text}`}>{children}</ol>,
  blockquote: ({ children }) => <blockquote className="mt-4 rounded-[var(--radius-control)] border-l-4 border-[var(--color-brand)] bg-[var(--color-surface)] p-4">{children}</blockquote>,
  table: ({ children }) => <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[520px] border-collapse border border-[var(--color-line)] text-left text-sm">{children}</table></div>,
  th: ({ children }) => <th scope="col" className="border border-[var(--color-line)] bg-[var(--color-soft)] px-3.5 py-2.5 font-semibold text-[var(--color-brand)]">{children}</th>,
  td: ({ children }) => <td className="border border-[var(--color-line)] px-3.5 py-3 align-top leading-relaxed text-[var(--color-ink)]">{children}</td>,
  a: ({ href, children }) => {
    const target = href ?? "";
    if (target.startsWith("/") && !target.startsWith("//")) return <Link href={target} className="font-semibold text-[var(--color-brand)] underline underline-offset-4">{children}</Link>;
    return <a href={target} target={/^https?:/i.test(target) ? "_blank" : undefined} rel="noreferrer" className="font-semibold text-[var(--color-brand)] underline underline-offset-4">{children}</a>;
  },
  // Content images go through the /media proxy; other http(s) images pass through; anything else shows its alt text.
  img: ({ src, alt }) => {
    const image = typeof src === "string" ? resolveContentImage(src) : null;
    // eslint-disable-next-line @next/next/no-img-element
    return image ? <img src={image} alt={alt ?? ""} loading="lazy" className="mt-4 h-auto max-w-full"/> : alt ? <span>{alt}</span> : null;
  },
};

/** Staff-edited Markdown (GFM). Raw HTML is never rendered (`skipHtml`), and only safe URLs survive (default transform). */
export function Markdown({ source }: { source: string }) {
  return <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml components={components}>{source}</ReactMarkdown>;
}
