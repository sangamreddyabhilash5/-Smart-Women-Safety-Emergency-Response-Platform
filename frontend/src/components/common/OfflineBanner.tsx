import { WifiOff, RefreshCw, AlertTriangle } from 'lucide-react';
import { useOffline } from '../../context/OfflineContext';
import { useLanguage } from '../../context/LanguageContext';

export function OfflineBanner() {
  const { isOnline, pendingEvents, isSyncing, syncNow, lastSyncMessage } = useOffline();
  const { t } = useLanguage();

  if (isOnline && pendingEvents.length === 0 && !lastSyncMessage) return null;

  return (
    <div
      className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
        !isOnline
          ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
          : pendingEvents.length > 0
          ? 'border-brand-200 bg-brand-50 text-brand-900 dark:border-brand-800 dark:bg-brand-950/50 dark:text-brand-200'
          : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
      }`}
    >
      <div className="flex items-center gap-2.5">
        {!isOnline ? (
          <WifiOff className="h-4 w-4 shrink-0" />
        ) : (
          <AlertTriangle className="h-4 w-4 shrink-0" />
        )}
        <div>
          {!isOnline ? (
            <span className="font-medium">
              {t.status.offline} — {t.sos.offlineNotice}
            </span>
          ) : pendingEvents.length > 0 ? (
            <span className="font-medium">
              {t.status.pendingSync}: {pendingEvents.length} event(s) queued locally.
            </span>
          ) : (
            <span className="font-medium">{lastSyncMessage}</span>
          )}
        </div>
      </div>

      {isOnline && pendingEvents.length > 0 && (
        <button
          onClick={syncNow}
          disabled={isSyncing}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          {isSyncing ? 'Syncing...' : t.status.syncNow}
        </button>
      )}
    </div>
  );
}
