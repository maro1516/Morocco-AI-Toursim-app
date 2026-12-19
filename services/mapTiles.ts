// Which basemap every Leaflet map draws (used by components/map/MapKit.tsx).
/**
 * Basemap (MSJ-505). CARTO's free basemaps now need a key on every tile URL, otherwise they
 * draw "API KEY REQUIRED" over the whole map. With VITE_CARTO_BASEMAP_KEY (a public browser
 * key, like the Supabase publishable key) CARTO's Voyager style is used; without it the
 * OpenStreetMap standard tiles, so a map is never empty. A CARTO key never holds spaces, so any
 * whitespace (easy to paste in by accident) is removed; with a space CARTO rejects the key.
 */
export const tileSource = (raw = String(import.meta.env.VITE_CARTO_BASEMAP_KEY ?? '')) => {
  const key = raw.replace(/\s+/g, '');
  return key
    ? {
        // Keyed URL format from carto.com/basemaps/apikey: one host, no {s} subdomains.
        url: `https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=${encodeURIComponent(key)}`,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: 'abc',
      }
    : {
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        subdomains: 'abc',
      };
};
