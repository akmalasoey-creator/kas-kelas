let deferredPrompt = null;
const installListeners = new Set();

function notifyInstallListeners() {
  const canInstall = Boolean(deferredPrompt);
  installListeners.forEach((cb) => cb(canInstall));
}

export function initInstallPrompt() {
  if (typeof window === 'undefined') return;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    notifyInstallListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notifyInstallListeners();
  });
}

export function subscribeInstallState(cb) {
  installListeners.add(cb);
  cb(Boolean(deferredPrompt));
  return () => {
    installListeners.delete(cb);
  };
}

export async function promptInstall() {
  if (!deferredPrompt) return false;
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  deferredPrompt = null;
  notifyInstallListeners();
  return outcome === 'accepted';
}

export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        if (registration.waiting) {
          window.dispatchEvent(new CustomEvent('casa:sw-update', { detail: registration.waiting }));
        }

        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (!newWorker) return;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              window.dispatchEvent(new CustomEvent('casa:sw-update', { detail: newWorker }));
            }
          });
        });
      })
      .catch(() => {});
  });
}
