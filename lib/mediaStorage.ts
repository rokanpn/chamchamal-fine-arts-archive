// Media URL Resolution & Utility Helpers (Pure Cloud Storage via Same-Origin R2 Proxy)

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
 * Synchronously normalizes any Cloudflare R2 URL to the same-origin `/api/media/<key>` proxy
 * so Three.js TextureLoader, GLTFLoader, <model-viewer>, and <img> tags never fail CORS.
 */
export function toSameOriginMediaUrl(url: string | undefined | null): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('idb://')) return '';

  if (
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('/api/media/') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }

  const customR2Origin = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (customR2Origin && trimmed.startsWith(customR2Origin)) {
    const key = trimmed.slice(customR2Origin.length).replace(/^\/+/, '');
    if (key) return `/api/media/${key}`;
  }

  try {
    const parsed = new URL(trimmed);
    if (
      parsed.hostname.endsWith('.r2.dev') ||
      parsed.hostname.endsWith('.r2.cloudflarestorage.com')
    ) {
      const key = parsed.pathname.replace(/^\/+/, '');
      if (key) return `/api/media/${key}`;
    }
  } catch {
    // non-URL relative string
  }

  return trimmed;
}

/**
 * Resolves any media reference into a live, CORS-safe same-origin browser URL.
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
