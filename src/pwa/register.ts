/** Offline support for the installed app. Only in production builds: in dev it would cache stale code. */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* works fine online without it */ });
  });
}
