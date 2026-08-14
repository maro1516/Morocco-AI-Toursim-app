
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
        setImgSrc(getMoroccanFallback(alt || prompt || ''));
      } else {
        setImgSrc(finalSrc);
      }
    };

    updateImage();
    const unsubscribe = imageService.subscribe(updateImage);
    return () => unsubscribe();
  }, [src, alt, prompt]);

  const getMoroccanFallback = (keyword: string): string => {
    const kw = keyword.toLowerCase();
    
    // Curated high-resolution open-source Unsplash photos for Morocco
    if (kw.includes('desert') || kw.includes('dune') || kw.includes('sahara') || kw.includes('camel') || kw.includes('trek')) {
      return 'https://images.unsplash.com/photo-1539020140153-e479b8c22e70?auto=format&fit=crop&q=80&w=800';
    }
    if (kw.includes('riad') || kw.includes('pool') || kw.includes('hotel') || kw.includes('room') || kw.includes('stay') || kw.includes('palace') || kw.includes('architecture')) {
      return 'https://images.unsplash.com/photo-1541971875076-8f97a344446d?auto=format&fit=crop&q=80&w=800';
    }
    if (kw.includes('food') || kw.includes('tagine') || kw.includes('tea') || kw.includes('cook') || kw.includes('restaurant') || kw.includes('dine') || kw.includes('culinary')) {
      return 'https://images.unsplash.com/photo-1541518763669-27fef04b14ea?auto=format&fit=crop&q=80&w=800';
    }
    if (kw.includes('rug') || kw.includes('carpet') || kw.includes('spice') || kw.includes('stall') || kw.includes('pottery') || kw.includes('bazaar') || kw.includes('artisan') || kw.includes('shop') || kw.includes('craft') || kw.includes('souk')) {
      return 'https://images.unsplash.com/photo-1600166898405-da9535204843?auto=format&fit=crop&q=80&w=800';
    }
    if (kw.includes('chefchaouen') || kw.includes('blue') || kw.includes('pearl')) {
      return 'https://images.unsplash.com/photo-1548013146-72479768bbaa?auto=format&fit=crop&q=80&w=800';
    }
    if (kw.includes('sea') || kw.includes('beach') || kw.includes('essaouira') || kw.includes('coast') || kw.includes('atlantic')) {
      return 'https://images.unsplash.com/photo-1627931326466-24e03f0b2405?auto=format&fit=crop&q=80&w=800';
    }
    if (kw.includes('marrakech')) {
      return 'https://images.unsplash.com/photo-1597212618440-806262de496b?auto=format&fit=crop&q=80&w=800';
    }
    if (kw.includes('fes')) {
      return 'https://images.unsplash.com/photo-1549221193-4a6c8e963c0a?auto=format&fit=crop&q=80&w=800';
    }
    
    // Default gorgeous general Moroccan scenery fallback
    return 'https://images.unsplash.com/photo-1539020140153-e479b8c22e70?auto=format&fit=crop&q=80&w=800';
  };

  return (
    <img 
      src={imgSrc || undefined} 
      alt={alt} 
      className={className}
      onError={() => {
        if (!error) {
          setError(true);
          setImgSrc(getMoroccanFallback(alt || prompt || ''));
        }
      }}
      referrerPolicy="no-referrer"
      loading="lazy"
      {...props} 
    />
  );
};
