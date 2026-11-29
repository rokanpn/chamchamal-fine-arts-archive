// Media URL Resolution & Utility Helpers (Direct Cloudflare R2 CDN URLs)

const DEFAULT_R2_PUBLIC_URL =
  'https://pub-bf027d69b4bc4ecd85ab759c061ad1c8.r2.dev';

function getDirectR2BaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.trim() || DEFAULT_R2_PUBLIC_URL
  ).replace(/\/+$/, '');
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

export function fileToDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Synchronously resolves any media reference to its direct R2 CDN URL
 * (converting legacy `/api/media/<key>` proxy paths directly to R2_PUBLIC_URL
 * so zero bytes stream through Cloudflare Workers).
 */
export function toSameOriginMediaUrl(url: string | undefined | null): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('idb://')) return '';

  if (trimmed.startsWith('/api/media/')) {
    const key = trimmed.slice('/api/media/'.length).replace(/^\/+/, '');
    return key ? `${getDirectR2BaseUrl()}/${key}` : '';
  }

  return trimmed;
}

/**
 * Resolves any media reference into a live, direct browser URL.
 */
export async function resolveMediaUrl(url: string | undefined): Promise<string> {
  return toSameOriginMediaUrl(url);
}

/**
 * Deprecated IndexedDB blob getter (kept as no-op returning null for interface compatibility)
 */
export async function getStoredMediaBlob(_idOrUrl: string): Promise<Blob | null> {
  return null;
}
