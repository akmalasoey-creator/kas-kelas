import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, WifiOff } from 'lucide-react';
import { promptInstall, subscribeInstallState } from '../pwa';

export function InstallAppButton() {
  const [canInstall, setCanInstall] = useState(false);

  useEffect(() => subscribeInstallState(setCanInstall), []);

  if (!canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => { promptInstall(); }}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm transition-colors"
      title="Install aplikasi CASA ke perangkat"
    >
      <Download size={13} />
      <span>Install App</span>
    </button>
  );
}

export function PwaManager() {
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  const [waitingWorker, setWaitingWorker] = useState(null);

  useEffect(() => {
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    const onSwUpdate = (event) => {
      setWaitingWorker(event.detail || null);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('casa:sw-update', onSwUpdate);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('casa:sw-update', onSwUpdate);
    };
  }, []);

  const handleUpdate = () => {
    if (!waitingWorker) return;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        window.location.reload();
      }, { once: true });
    }
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    setWaitingWorker(null);
  };

  return (
    <>
      {offline && (
        <div className="fixed bottom-4 left-4 z-50 bg-slate-900 text-white text-xs font-medium px-3.5 py-2.5 rounded-xl shadow-lg flex items-center gap-2 no-print">
          <WifiOff size={14} className="text-amber-400 shrink-0" />
          <span>Mode offline — koneksi internet terputus</span>
        </div>
      )}

      {waitingWorker && (
        <div className="fixed bottom-4 right-4 z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl px-4 py-3 flex items-center gap-3 max-w-xs no-print animate-card-in">
          <div className="text-xs text-slate-700 dark:text-slate-200">
            <p className="font-bold text-slate-900 dark:text-white">Pembaruan tersedia</p>
            <p className="text-slate-500 dark:text-slate-400">Muat ulang untuk versi terbaru.</p>
          </div>
          <button
            type="button"
            onClick={handleUpdate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white text-xs font-semibold rounded-lg hover:bg-indigo-700 transition-colors shrink-0"
          >
            <RefreshCw size={13} />
            Muat Ulang
          </button>
        </div>
      )}
    </>
  );
}
