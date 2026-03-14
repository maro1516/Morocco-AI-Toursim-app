
import React, { useState, useEffect, memo } from 'react';

interface SmartImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  prompt?: string;
  fallbackType?: 'landscape' | 'portrait' | 'square';
}

const getFallbackSrc = (alt?: string) =>
  `https://picsum.photos/seed/${alt ? alt.replace(/[^a-zA-Z0-9]/g, '') : 'morocco'}/800/600`;

/**
 * SmartImage Component
 * Optimized to prevent unnecessary re-renders and improve loading performance.
 * - Uses React.memo to avoid re-rendering when props haven't changed.
 * - Implements lazy loading by default.
 * - Optimized state management to avoid double-renders on mount.
 */
export const SmartImage: React.FC<SmartImageProps> = memo(({
  src, 
  alt, 
  prompt,
  fallbackType = 'landscape',
  className,
  loading = "lazy",
  ...props 
}) => {
  const [hasError, setHasError] = useState(false);

  // Reset error state when src changes
  useEffect(() => {
    setHasError(false);
  }, [src]);

  const displaySrc = (hasError || !src || src.includes('placeholder') || src === '')
    ? getFallbackSrc(alt)
    : src;

  return (
    <img 
      src={displaySrc}
      alt={alt} 
      className={className}
      loading={loading}
      onError={() => {
        if (!hasError) {
          setHasError(true);
        }
      }}
      referrerPolicy="no-referrer"
      {...props} 
    />
  );
});

SmartImage.displayName = 'SmartImage';
