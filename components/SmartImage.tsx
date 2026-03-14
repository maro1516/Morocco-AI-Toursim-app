
import React, { useState, useEffect } from 'react';
import { GoogleGenAI } from "@google/genai";

interface SmartImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  prompt?: string;
  fallbackType?: 'landscape' | 'portrait' | 'square';
}

export const SmartImage: React.FC<SmartImageProps> = ({ 
  src, 
  alt, 
  prompt, 
  fallbackType = 'landscape',
  className,
  ...props 
}) => {
  const [imgSrc, setImgSrc] = useState<string | undefined>(src);
  const [loading, setLoading] = useState(false);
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
      alt={alt} 
      className={className}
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
