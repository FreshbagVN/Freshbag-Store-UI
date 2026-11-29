import "server-only";
import { cache } from "react";
import type { SiteContact } from "@/lib/contact";
import { fetchCategories, fetchSettings } from "./api";
import { StorefrontUnavailableError } from "./errors";
import type { WebCategoryNodeDto, WebSiteSettingsDto } from "./types";

/**
 * Published site settings, or null when never published or the edge is down. Never throws: the layout must still
 * render (cart and checkout work without it) and each page decides about its own data.
 */
export const getSiteSettings = cache(async (): Promise<WebSiteSettingsDto | null> => {
  try {
    const result = await fetchSettings();
    return result.ok ? result.data : null;
  } catch (error) {
    if (error instanceof StorefrontUnavailableError) return null;
    throw error;
  }
});

/** The curated category tree, or an empty list when the edge is down (header menu degrades). */
export const getCategoryTree = cache(async (): Promise<WebCategoryNodeDto[]> => {
  try {
    const result = await fetchCategories();
    return result.ok ? result.data : [];
  } catch (error) {
    if (error instanceof StorefrontUnavailableError) return [];
    throw error;
  }
});

export function toSiteContact(settings: WebSiteSettingsDto | null): SiteContact | null {
  if (!settings) return null;
  const { hotline, zaloChatUrl, companyName, address, email, taxCode, legalRepresentative, businessRegistration } = settings;
  return { hotline, zaloChatUrl, companyName, address, email, taxCode, legalRepresentative, businessRegistration };
}
