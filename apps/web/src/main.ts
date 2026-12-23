import { mount } from 'svelte';
import App from './App.svelte';
import './hudTokens.css';

const target = document.getElementById('app');

if (!target) {
  throw new Error('Target element #app not found in document');
}

const app = mount(App, {
  target,
});

if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  } else {
    // Unregister stale PWA service workers during Vite dev so HMR /@vite/client is never cached
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => Promise.all(registrations.map((reg) => reg.unregister())))
      .catch(() => {});
    if ('caches' in window) {
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys.filter((k) => k.startsWith('gev-v2-shell-')).map((k) => caches.delete(k))
          )
        )
        .catch(() => {});
    }
  }
}

export default app;
