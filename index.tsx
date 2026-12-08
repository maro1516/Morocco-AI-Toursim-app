
import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import { NotificationProvider } from './components/NotificationProvider';
import { i18nReady } from './services/i18n';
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
// MSJ-435: the app loads after the first paint, so tests and tools need a sign that it is running.
requestAnimationFrame(() => { document.documentElement.dataset.app = 'mounted'; });
};
// MSJ-232: French/Arabic visitors mount once their dictionary chunk is in (i18nReady never rejects; English
// resolves at once), so the first React render is already in their language.
const start = () => { void i18nReady.then(mount); };
if (rootElement.querySelector('section, main')) requestAnimationFrame(() => setTimeout(start, 0)); else start();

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
