// Which basemap every Leaflet map draws (used by components/map/MapKit.tsx).
/**
 * Basemap (MSJ-505). CARTO's free basemaps now need a key on every tile URL, otherwise they
 * draw "API KEY REQUIRED" over the whole map. With VITE_CARTO_BASEMAP_KEY (a public browser
 * key, like the Supabase publishable key) the light CARTO style is used; without it the
 * OpenStreetMap standard tiles, so a map is never empty.
 */
export const tileSource = (key = String(import.meta.env.VITE_CARTO_BASEMAP_KEY ?? '').trim()) => key
  ? {
      url: `https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(key)}`,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
    }
  : {
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      subdomains: 'abc',
    };
