import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx';
import './index.css';
import { registerSW } from 'virtual:pwa-register';

// Non-inline activation of deferred Google Fonts stylesheet (CSP compatible)
const deferredFontsLink = document.getElementById('swami-google-fonts') as HTMLLinkElement | null;
if (deferredFontsLink) {
  if (deferredFontsLink.sheet) {
    deferredFontsLink.media = 'all';
  } else {
    deferredFontsLink.addEventListener(
      'load',
      () => {
        deferredFontsLink.media = 'all';
      },
      { once: true }
    );
  }
}

// Non-inline fallback for pre-React splash image (CSP compatible)
const splashImg = document.getElementById('swami-splash-img') as HTMLImageElement | null;
if (splashImg) {
  const applySplashFallback = () => {
    if (!splashImg.dataset.fallbackApplied) {
      splashImg.dataset.fallbackApplied = '1';
      splashImg.src = '/pwa-512x512.png';
    }
  };
  if (splashImg.complete && splashImg.naturalWidth === 0) {
    applySplashFallback();
  } else {
    splashImg.addEventListener('error', applySplashFallback, { once: true });
  }
}

// Automatically register the service worker for full offline PWA caching
registerSW({
  immediate: true,
  onNeedRefresh() {
    window.dispatchEvent(new CustomEvent('swami-sw-update-available'));
  },
  onOfflineReady() {
    (window as unknown as { __SWAMI_SW_OFFLINE_READY__?: boolean }).__SWAMI_SW_OFFLINE_READY__ = true;
    window.dispatchEvent(new CustomEvent('swami-sw-offline-ready'));
  },
});

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
