import { Icon } from "@/components/ui/Icon";
import { formatPhone, safeHttpUrl, telHref } from "@/lib/contact";
import type { WebSiteSettingsDto } from "@/lib/storefront/types";

/** Contact details from the published site settings (contact page and settings preview). */
export function ContactBlock({ settings }: { settings: WebSiteSettingsDto | null }) {
  if (!settings) return null;
  const hotline = settings.hotline.trim();
  const zalo = safeHttpUrl(settings.zaloChatUrl);
  const rows: [string, string][] = [
    ["Công ty", settings.companyName], ["Mã số thuế", settings.taxCode], ["Đăng ký kinh doanh", settings.businessRegistration],
    ["Người đại diện", settings.legalRepresentative], ["Địa chỉ", settings.address], ["Email", settings.email],
  ].filter((row): row is [string, string] => !!row[1]?.trim());
  return <section aria-label="Thông tin liên hệ" className="rounded-[var(--radius-control)] border border-[var(--color-line)] bg-white p-5 md:p-6">
    <h2 className="text-lg font-bold text-[var(--color-brand)]">Liên hệ Freshbag</h2>
    {(hotline || zalo) && <div className="mt-4 flex flex-wrap gap-3 text-sm">
      {hotline && <a href={telHref(hotline)} className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-control)] bg-[var(--color-brand)] px-4 py-2 font-semibold text-white hover:opacity-90"><Icon name="phone" width="18" height="18"/><span>Gọi {formatPhone(hotline)}</span></a>}
      {zalo && <a href={zalo} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] border border-[var(--color-brand)] bg-white px-4 py-2 font-semibold text-[var(--color-brand)] hover:bg-[var(--color-soft)]">Nhắn Zalo</a>}
    </div>}
    {rows.length > 0 && <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-[180px_1fr]">{rows.map(([label, value]) => <div key={label} className="contents"><dt className="font-semibold text-[var(--color-muted)]">{label}</dt><dd className="text-[var(--color-ink)]">{label === "Email" ? <a href={`mailto:${value}`} className="underline underline-offset-4">{value}</a> : value}</dd></div>)}</dl>}
  </section>;
}
