import { useEffect } from 'react';

const SITE = 'https://moroccoaitour.com';

/** Keeps the tab title, description and canonical in step with the screen (the pre-rendered HTML sets them for crawlers). */
export function useDocumentMeta(title: string, description: string, path: string, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', SITE + path);
    // Share cards follow the screen too, so a crawler that runs the app reads the same title and description.
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
    document.querySelector('meta[property="og:url"]')?.setAttribute('content', SITE + path);
  }, [title, description, path, enabled]);
}
