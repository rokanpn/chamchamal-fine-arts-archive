export const DEFAULT_SITE_URL = 'https://archive.chamchamal-arts.workers.dev';

/**
 * Returns the canonical base URL for QR codes, museum plaques, and share links,
 * trimmed of any trailing slashes.
 */
export function getSiteBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, '');
  if (configured) {
    return configured;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return DEFAULT_SITE_URL;
}

/**
 * Builds the canonical public URL for an artwork's detail page.
 */
export function getArtworkUrl(slug: string, baseUrl: string = getSiteBaseUrl()): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return `${cleanBase}/artworks/${slug}`;
}
