
import React, { useState, useEffect } from 'react';
import { GoogleGenAI } from "@google/genai";
import { imageService } from '../services/imageService';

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
    let finalSrc = src;
    
    const updateImage = () => {
      // Check if there's an overridden URL in the image registry
      if (src) {
        const images = imageService.getImages();
        const registryImage = images.find(img => img.defaultUrl === src || img.id === src);
        if (registryImage && registryImage.currentUrl) {
          finalSrc = registryImage.currentUrl;
        }
      }

      if (!finalSrc || finalSrc.includes('placeholder') || finalSrc === '') {
        setImgSrc(`https://picsum.photos/seed/${alt ? alt.replace(/[^a-zA-Z0-9]/g, '') : 'morocco'}/800/600`);
      } else {
        setImgSrc(finalSrc);
      }
    };

    updateImage();
    const unsubscribe = imageService.subscribe(updateImage);
    return () => unsubscribe();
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
      loading="lazy"
      {...props} 
    />
  );
};
