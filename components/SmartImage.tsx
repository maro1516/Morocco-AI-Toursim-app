import React, { useEffect, useState } from 'react';
import { imageService } from '../services/imageService';
import { themePhoto } from '../data/photos';
import { COMMONS_WIDTHS, commonsThumb, type CommonsWidth } from '../services/commons';

// Shown if both the photo and its theme fallback fail (offline, blocked host):
// a warm sand gradient instead of a broken-image icon or a black box.
const OFFLINE_PLACEHOLDER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 9'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%23E9D8B4'/%3E%3Cstop offset='1' stop-color='%23C65B39'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='16' height='9' fill='url(%23g)'/%3E%3C/svg%3E";

interface SmartImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  /** Subject used to pick a matching fallback photo when `src` is missing or fails. */
  prompt?: string;
  /** Load immediately (above-the-fold images such as the home banner). */
  eager?: boolean;
  /** Wikimedia thumbnail width to request (MSJ-210); defaults to 1280 when eager, else 960. */
  thumbWidth?: CommonsWidth;
}

/** Image with admin overrides, a subject-matched fallback and a no-network placeholder. */
export const SmartImage: React.FC<SmartImageProps> = ({ src, alt, prompt, eager, thumbWidth, className, ...props }) => {
  const original = () => {
    const override = src ? imageService.getImages().find((i) => i.defaultUrl === src || i.id === src)?.currentUrl : undefined;
    return override || src || themePhoto(alt || prompt || '');
  };
  // Direct Wikimedia thumbnail first (no redirect, no third-party cookie); the original link if it fails.
  const resolve = () => commonsThumb(original(), thumbWidth ?? (eager ? 1280 : 960)) ?? original();
  const [imgSrc, setImgSrc] = useState<string>(resolve);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const update = () => { setImgSrc(resolve()); setAttempt(0); };
    update();
    return imageService.subscribe(update);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, alt, prompt]);

  const onError = () => {
    const direct = resolve();
    const orig = original();
    if (attempt === 0 && direct !== orig) { setAttempt(1); setImgSrc(orig); }
    else if (attempt <= 1) { setAttempt(2); setImgSrc(themePhoto(alt || prompt || '')); }
    else if (attempt === 2) { setAttempt(3); setImgSrc(OFFLINE_PLACEHOLDER); }
  };

  // MSJ-210: let the browser pick a standard Wikimedia width for the screen (phones get 500 or 960 px).
  const orig = original();
  const responsive = attempt === 0 && imgSrc !== orig && !props.srcSet
    ? { srcSet: COMMONS_WIDTHS.map((w) => `${commonsThumb(orig, w)} ${w}w`).join(', '), sizes: props.sizes ?? (eager ? '100vw' : '(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw') }
    : {};

  return (
    <img
      src={imgSrc}
      {...responsive}
      alt={alt ?? ''}
      className={`bg-[#E9D8B4] ${className ?? ''}`}
      onError={onError}
      referrerPolicy="no-referrer"
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={eager ? 'high' : 'auto'}
      {...props}
    />
  );
};
