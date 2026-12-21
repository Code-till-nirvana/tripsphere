/* eslint-disable react/prop-types */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';

/**
 * Renders an animated content-image skeleton shimmer while an image URL is still
 * being resolved asynchronously or downloading over the network, only revealing a
 * labeled fallback image once authentic resolution completes with no image or fails.
 */
export default function SkeletonImage({
  src = '',
  fallbackSrc = '',
  alt = '',
  fallbackAlt = '',
  resolving = false,
  variant = 'card',
  className = '',
  skeletonClassName = '',
  style,
  width,
  height,
  loading = 'lazy',
  decoding = 'async',
  fetchPriority,
  srcSet,
  sizes,
  onLoad,
  onError,
}) {
  const imgRef = useRef(null);
  const [loadedSrc, setLoadedSrc] = useState('');
  const [failedPrimaryUrl, setFailedPrimaryUrl] = useState('');
  const [failedFallbackUrl, setFailedFallbackUrl] = useState('');

  useEffect(() => {
    if (!src) {
      setFailedPrimaryUrl('');
    }
  }, [src]);

  const primarySrc = src && failedPrimaryUrl !== src ? src : '';
  const fallbackCandidate =
    !resolving && fallbackSrc && failedFallbackUrl !== fallbackSrc ? fallbackSrc : '';
  const effectiveSrc = primarySrc || fallbackCandidate;
  const isUsingFallback = Boolean(effectiveSrc) && effectiveSrc !== src;
  const isReady = Boolean(effectiveSrc) && loadedSrc === effectiveSrc;
  const showSkeleton = resolving || (Boolean(effectiveSrc) && !isReady);

  useLayoutEffect(() => {
    if (!effectiveSrc) return;
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoadedSrc(effectiveSrc);
    }
  }, [effectiveSrc]);

  const handleLoad = (event) => {
    setLoadedSrc(effectiveSrc);
    if (onLoad) onLoad(event);
  };

  const handleError = (event) => {
    if (effectiveSrc === primarySrc && primarySrc) {
      setFailedPrimaryUrl(effectiveSrc);
      if (onError) onError(event);
      return;
    }
    setFailedFallbackUrl(effectiveSrc);
  };

  return (
    <>
      {showSkeleton && (
        <div
          className={`ts-img-skeleton is-${variant}${skeletonClassName ? ` ${skeletonClassName}` : ''}`}
          aria-hidden="true"
        >
          <div className="ts-img-skeleton-shimmer" />
          {variant === 'card' && (
            <div className="ts-img-skeleton-emblem">
              <div className="ts-img-skeleton-thumb">
                <ImageIcon size={22} strokeWidth={1.65} />
              </div>
              <div className="ts-img-skeleton-lines">
                <span />
                <span className="is-short" />
              </div>
            </div>
          )}
        </div>
      )}
      {effectiveSrc && (
        <img
          ref={imgRef}
          src={effectiveSrc}
          srcSet={!isUsingFallback ? srcSet : undefined}
          sizes={!isUsingFallback ? sizes : undefined}
          alt={isUsingFallback && fallbackAlt ? fallbackAlt : alt}
          width={width}
          height={height}
          loading={loading}
          decoding={decoding}
          {...(fetchPriority ? { fetchpriority: fetchPriority } : {})}
          style={style}
          data-img-state={isReady ? 'ready' : 'loading'}
          className={className || undefined}
          onLoad={handleLoad}
          onError={handleError}
        />
      )}
    </>
  );
}
