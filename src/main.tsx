import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { OfflineIndicator } from './components/PWAInstallButton.tsx';
import { PWAInstallProvider } from './context/PWAInstallContext.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import {
  applyClockGlowCssVars,
  loadClockGlowSettings,
} from './services/clockAppearanceService.ts';
import './index.css';

applyClockGlowCssVars(loadClockGlowSettings());

// Production builds register the PWA service worker for install & offline caching.
// In dev mode, proactively unregister any stale /dev-sw.js service worker that could
// serve cached index.html pointing at outdated Vite module hashes (blank white screen).
if (import.meta.env.PROD) {
  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (registration && typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('dhub-sw-registered', { detail: registration })
        );
      }
    },
    onRegisterError(error) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('dhub-sw-error', { detail: error }));
      }
    },
  });
} else if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      for (const reg of registrations) {
        const scriptUrl =
          reg.active?.scriptURL ||
          reg.installing?.scriptURL ||
          reg.waiting?.scriptURL ||
          '';
        if (scriptUrl.includes('dev-sw.js')) {
          void reg.unregister();
        }
      }
    })
    .catch(() => {
      // Ignore SW cleanup errors in restricted browsing contexts
    });

  if ('caches' in window) {
    caches
      .keys()
      .then((keys) => {
        for (const key of keys) {
          if (key.includes('workbox-precache')) {
            void caches.delete(key);
          }
        }
      })
      .catch(() => {
        // Ignore cache cleanup errors
      });
  }
}

function renderFatalFallback(rootEl: HTMLElement, error: unknown): void {
  const message =
    error instanceof Error
      ? error.message
      : 'An unexpected error occurred while starting D Hub Studio.';
  rootEl.textContent = '';

  const wrap = document.createElement('div');
  wrap.className =
    'min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-[#080B0A] text-slate-900 dark:text-[#F5F7F6]';

  const card = document.createElement('div');
  card.className =
    'max-w-md w-full rounded-2xl bg-white dark:bg-[#141D19] border border-slate-200 dark:border-white/[0.08] p-6 space-y-4 shadow-sm';

  const title = document.createElement('h1');
  title.className = 'text-lg font-semibold';
  title.textContent = 'Unable to start D Hub Studio';

  const desc = document.createElement('p');
  desc.className = 'text-sm text-slate-600 dark:text-slate-400';
  desc.textContent = message;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className =
    'inline-flex items-center justify-center px-4 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer';
  btn.textContent = 'Reload Application';
  btn.addEventListener('click', () => window.location.reload());

  card.append(title, desc, btn);
  wrap.appendChild(card);
  rootEl.appendChild(wrap);
}

const rootEl = document.getElementById('root');
if (rootEl) {
  try {
    createRoot(rootEl).render(
      <ThemeProvider>
        <PWAInstallProvider>
          <App />
          <OfflineIndicator />
        </PWAInstallProvider>
      </ThemeProvider>
    );
  } catch (err) {
    console.error('Fatal mount error:', err);
    renderFatalFallback(rootEl, err);
  }
} else {
  console.error('Root element #root not found.');
}
