import { useEffect } from 'react';
import { commonsThumb } from '../services/commons';
import { DEFAULT_SHARE_IMAGE, SITE_URL } from '../config/social';

/** Sets a <meta> tag's content, adding the tag when the page has none (the dev template lacks some). */
function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/** Absolute https image for a social card: the direct Commons file (crawlers do not follow redirects). */
export const shareImage = (image?: string) => commonsThumb(image || DEFAULT_SHARE_IMAGE, 1280) ?? '';

/**
 * Keeps the tab title, description, canonical and social cards (Open Graph, Twitter) in step with the screen.
 * The pre-rendered HTML sets the same tags for crawlers (scripts/prerender.mjs, MSJ-203).
 */
export function useDocumentMeta(title: string, description: string, path: string, enabled = true, opts: { image?: string; type?: 'website' | 'article' } = {}) {
  const { image, type = 'website' } = opts;
  useEffect(() => {
    if (!enabled) return;
    const url = SITE_URL + path;
    const img = shareImage(image);
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', url);
    // Share cards follow the screen too, so a crawler that runs the app reads the same title and description.
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:url', url);
    setMeta('property', 'og:type', type);
    setMeta('property', 'og:image', img);
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', title);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'twitter:image', img);
  }, [title, description, path, enabled, image, type]);
}
