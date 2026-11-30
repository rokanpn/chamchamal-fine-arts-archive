export const DEFAULT_ADMIN_SECRET_PATH = 'portal-chm-94x';

export function normalizeAdminPathSegment(raw?: string | null): string {
  return (raw || '').replace(/^\/+|\/+$/g, '');
}

/**
 * Resolves the client-visible admin base path from NEXT_PUBLIC_ADMIN_PATH
 * (or falls back to '/portal-chm-94x').
 * Server-side middleware reads ADMIN_SECRET_PATH directly and passes the
 * active base path to rewritten admin requests via request header.
 */
export function getPublicAdminBasePath(): string {
  const cleaned = normalizeAdminPathSegment(process.env.NEXT_PUBLIC_ADMIN_PATH);
  const slug = cleaned && cleaned !== 'admin' ? cleaned : DEFAULT_ADMIN_SECRET_PATH;
  return `/${slug}`;
}

export function buildAdminPath(
  subPath: string = '',
  basePath: string = getPublicAdminBasePath(),
): string {
  const cleanedBase = normalizeAdminPathSegment(basePath);
  const safeBase = `/${cleanedBase && cleanedBase !== 'admin' ? cleanedBase : DEFAULT_ADMIN_SECRET_PATH}`;
  if (!subPath || subPath === '/') return safeBase;
  const cleanSub =
    subPath.startsWith('/') || subPath.startsWith('?') ? subPath : `/${subPath}`;
  return `${safeBase}${cleanSub}`;
}
