import React, { useState, useEffect } from 'react';

interface SmartImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  prompt?: string;
  fallbackType?: 'landscape' | 'portrait' | 'square';
}

/**
 * SmartImage Component
 * Optimized for SEO and Performance:
 * - Implements native lazy loading by default.
 * - Handles fallback images for broken or missing sources.
 * - Ensures alt text is passed for accessibility and SEO.
 */
export const SmartImage: React.FC<SmartImageProps> = ({ 
  src, 
  alt, 
  prompt, 
  fallbackType = 'landscape',
  className,
  loading = 'lazy',
  ...props 
}) => {
  const [imgSrc, setImgSrc] = useState<string | undefined>(src);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!src || src.includes('placeholder') || src === '') {
      setImgSrc(`https://picsum.photos/seed/${alt ? alt.replace(/[^a-zA-Z0-9]/g, '') : 'morocco'}/800/600`);
    } else {
      setImgSrc(src);
    }
  }, [src, alt]);

  return (
    <img 
      src={imgSrc} 
      alt={alt || 'Morocco travel illustration'}
      className={className}
      loading={loading}
      onError={() => {
        if (!error) {
          setError(true);
          setImgSrc(`https://picsum.photos/seed/${alt ? alt.replace(/[^a-zA-Z0-9]/g, '') : 'morocco'}/800/600`);
        }
      }}
      referrerPolicy="no-referrer"
      {...props} 
    />
  );
};
