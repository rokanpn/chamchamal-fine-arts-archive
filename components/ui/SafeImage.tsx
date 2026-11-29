'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useResolvedMediaUrl } from '@/hooks/useResolvedMediaUrl';
import { withCacheBust } from '@/lib/cacheBust';

export interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string;
  alt: string;
  fill?: boolean;
  priority?: boolean;
  fallbackSrc?: string;
  sizes?: string;
}

/**
 * SafeImage: Universal Image component for archive media.
 * - Resolves media URLs cleanly through useResolvedMediaUrl.
 * - Displays an animated skeleton shimmer while loading and fades in smoothly onLoad.
 */
export function SafeImage({
  src,
  alt,
  fill,
  priority,
  fallbackSrc = 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=1200&q=80',
  className = '',
  style,
  onError,
  onLoad,
  sizes,
  ...props
}: SafeImageProps) {
  const { resolvedUrl } = useResolvedMediaUrl(src);

  const isIdb = Boolean(src && src.startsWith('idb://'));
  const rawTarget = isIdb
    ? (resolvedUrl || fallbackSrc)
    : (resolvedUrl || src || fallbackSrc);
  const effectiveSrc = isIdb ? rawTarget : withCacheBust(rawTarget);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setIsLoaded(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setIsLoaded(true);
    }
  }, [effectiveSrc]);

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    setIsLoaded(true);
    if (onLoad) {
      onLoad(e);
    }
  };

  const handleError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    if (fallbackSrc && e.currentTarget.src !== fallbackSrc) {
      e.currentTarget.src = fallbackSrc;
    } else {
      setIsLoaded(true);
    }
    if (onError) {
      onError(e);
    }
  };

  if (fill) {
    const defaultFit = className.includes('object-') ? '' : 'object-cover';
    return (
      <>
        {!isLoaded && (
          <div
            aria-hidden="true"
            className="absolute inset-0 animate-pulse bg-slate-800/60 dark:bg-slate-800/80"
          />
        )}
        <img
          ref={imgRef}
          src={effectiveSrc}
          alt={alt}
          className={`absolute inset-0 w-full h-full ${defaultFit} transition-opacity duration-300 ${
            isLoaded ? 'opacity-100' : 'opacity-0'
          } ${className}`.trim()}
          style={style}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={handleLoad}
          onError={handleError}
          {...props}
        />
      </>
    );
  }

  return (
    <span className="relative inline-block overflow-hidden">
      {!isLoaded && (
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-slate-800/60 dark:bg-slate-800/80"
        />
      )}
      <img
        ref={imgRef}
        src={effectiveSrc}
        alt={alt}
        className={`transition-opacity duration-300 ${
          isLoaded ? 'opacity-100' : 'opacity-0'
        } ${className}`.trim()}
        style={style}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={handleLoad}
        onError={handleError}
        {...props}
      />
    </span>
  );
}
