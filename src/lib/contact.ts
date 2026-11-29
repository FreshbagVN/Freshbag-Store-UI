/** `tel:` target of a hotline as staff typed it (digits and a leading +). */
export function telHref(phone: string): string {
  const trimmed = phone.trim();
  return `tel:${trimmed.startsWith("+") ? "+" : ""}${trimmed.replace(/\D/g, "")}`;
}

/** A 10-digit VN number as `093 268 2008`; anything else is shown as typed. */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10 && digits.startsWith("0") ? `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}` : phone.trim();
}

/** Only http(s) links from content are rendered as links. */
export function safeHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/** Public subset of the site settings the client components need (no versions, no secrets). */
export type SiteContact = {
  hotline: string;
  zaloChatUrl: string;
  companyName: string;
  address: string;
  email: string;
  taxCode: string;
  legalRepresentative: string;
  businessRegistration: string;
};
