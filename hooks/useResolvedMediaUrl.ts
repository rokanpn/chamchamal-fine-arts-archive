'use client';

import { useMemo } from 'react';
import { toSameOriginMediaUrl } from '@/lib/mediaStorage';

/**
 * Universal React Hook to resolve media URLs directly to Cloudflare R2 CDN URLs.
 * Strips legacy idb:// schemes cleanly.
 */
export function useResolvedMediaUrl(rawUrl: string | undefined): {
  resolvedUrl: string;
  isLoading: boolean;
  isIdb: boolean;
  error: Error | null;
} {
  const resolvedUrl = useMemo(() => toSameOriginMediaUrl(rawUrl), [rawUrl]);

  return { resolvedUrl, isLoading: false, isIdb: false, error: null };
}
