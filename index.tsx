
import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import { NotificationProvider } from './components/NotificationProvider';
// MSJ-232: the consent page is rare and pulls the business dictionary: load it only on /oauth/consent.
const OAuthConsent = React.lazy(() => import('./components/business/OAuthConsent').then((m) => ({ default: m.OAuthConsent })));

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

// MSJ-232: let the browser paint the pre-rendered page first (hero, title, links), then mount the app on the
// next frame. Without this, a fast network runs the bundle before the first paint and the visitor waits for React.
const mount = () => {
const root = ReactDOM.createRoot(rootElement);
// MSJ-227: the OAuth consent screen for AI assistants is a page of its own (no app shell around it).
const isConsent = window.location.pathname.replace(/\/$/, '') === '/oauth/consent';
root.render(
  <React.StrictMode>
    {isConsent ? <React.Suspense fallback={null}><OAuthConsent /></React.Suspense> : (
      <NotificationProvider>
        <App />
      </NotificationProvider>
    )}
  </React.StrictMode>
);
};
if (rootElement.querySelector('section, main')) {
  // MSJ-434: the app re-creates the hero photo. If it did that while the pre-rendered photo is still downloading,
  // the largest paint would restart. So wait for that photo (or an error, a tap/key, or 4 s), then mount.
  const photo = rootElement.querySelector<HTMLImageElement>('section img');
  // two frames: the loaded photo must be painted once before the app swaps it for its own copy.
  const go = () => { const next = () => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(mount, 0))); if (photo && photo.decode) photo.decode().then(next, next); else next(); };
  if (!photo || photo.complete) go();
  else {
    let done = false;
    const once = () => { if (done) return; done = true; ['load', 'error'].forEach((e) => photo.removeEventListener(e, once)); ['pointerdown', 'keydown'].forEach((e) => window.removeEventListener(e, once)); clearTimeout(timer); go(); };
    const timer = setTimeout(once, 4000);
    ['load', 'error'].forEach((e) => photo.addEventListener(e, once));
    ['pointerdown', 'keydown'].forEach((e) => window.addEventListener(e, once, { once: true }));
  }
} else mount();

if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      // A returning visitor's page is controlled by the previous release: when the new
      // service worker takes over, reload once so they see the new version at once.
      const hadController = Boolean(navigator.serviceWorker.controller);
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || reloaded) return;
        reloaded = true;
        window.location.reload();
      });
      navigator.serviceWorker.register('/service-worker.js', { updateViaCache: 'none' })
        .then((registration) => {
          // Check for a new release when the app comes back to the foreground (installed apps stay open for days).
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') registration.update().catch(() => {});
          });
        })
        .catch((err) => {
          console.error('Service Worker registration failed:', err);
        });
    });
  } else {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      let unregisteredAny = false;
      for (const registration of registrations) {
        registration.unregister();
        unregisteredAny = true;
      }
      if (unregisteredAny) {
        console.log('Development mode: unregistering active service workers to prevent stale module caches.');
        // Clear caches to be completely safe
        if (window.caches) {
          caches.keys().then((keys) => {
            keys.forEach((key) => caches.delete(key));
          });
        }
        setTimeout(() => {
          window.location.reload();
        }, 100);
      }
    });
  }
}
