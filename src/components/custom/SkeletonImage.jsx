/* eslint-disable react/prop-types */
import { useLayoutEffect, useRef, useState } from 'react';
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
  const [failedSrc, setFailedSrc] = useState('');

  const primarySrc = src && failedSrc !== src ? src : '';
  const effectiveSrc =
    primarySrc || (!resolving && fallbackSrc && failedSrc !== fallbackSrc ? fallbackSrc : '');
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
    setFailedSrc(effectiveSrc);
    if (onError) onError(event);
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
          {...(fetchPriority ? { fetchPriority } : {})}
          style={style}
          className={`${className ? `${className} ` : ''}ts-skel-img${isReady ? ' is-ready' : ' is-loading'}`}
          onLoad={handleLoad}
          onError={handleError}
        />
      )}
    </>
  );
}
