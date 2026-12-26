import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import {
  clearAllOfflineData,
  getPendingOfflineSOS,
  markOfflineSOSSynced,
  queueOfflineSOS,
  removeSyncedOfflineSOS,
} from '../utils/offlineDb';
import type { OfflineSOSEvent } from '../types';
import { useAuth } from './AuthContext';

interface OfflineContextValue {
  isOnline: boolean;
  pendingEvents: OfflineSOSEvent[];
  isSyncing: boolean;
  lastSyncMessage: string | null;
  enqueueSOS: (event: Omit<OfflineSOSEvent, 'syncStatus'>) => Promise<void>;
  syncNow: () => Promise<void>;
  refreshPending: () => Promise<void>;
  wipeOfflineData: () => Promise<void>;
}

const OfflineContext = createContext<OfflineContextValue>({
  isOnline: true,
  pendingEvents: [],
  isSyncing: false,
  lastSyncMessage: null,
  enqueueSOS: async () => {},
  syncNow: async () => {},
  refreshPending: async () => {},
  wipeOfflineData: async () => {},
});

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingEvents, setPendingEvents] = useState<OfflineSOSEvent[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);

  const refreshPending = useCallback(async () => {
    const events = await getPendingOfflineSOS();
    setPendingEvents(events);
  }, []);

  const syncNow = useCallback(async () => {
    if (!navigator.onLine || !token || isSyncing) return;
    const pending = await getPendingOfflineSOS();
    if (pending.length === 0) return;

    setIsSyncing(true);
    try {
      const res = await api.post('/sos/sync', {
        events: pending.map((e) => ({
          clientEventId: e.clientEventId,
          triggerType: 'offline-sync',
          message: e.message,
          location: e.location,
          batteryLevel: e.batteryLevel,
          triggeredAt: e.triggeredAt,
        })),
      });

      const results = (res.data?.results || []) as Array<{
        clientEventId: string;
        status: string;
      }>;
      for (const r of results) {
        await markOfflineSOSSynced(r.clientEventId);
      }
      await removeSyncedOfflineSOS();
      await refreshPending();

      const synced = res.data?.syncedCount ?? 0;
      const dupes = res.data?.duplicateCount ?? 0;
      setLastSyncMessage(
        `Synced ${synced} offline SOS event(s)${dupes ? ` (${dupes} duplicate skipped)` : ''}.`
      );
    } catch {
      setLastSyncMessage('Sync failed — will retry automatically when connection stabilizes.');
    } finally {
      setIsSyncing(false);
    }
  }, [token, isSyncing, refreshPending]);

  useEffect(() => {
    refreshPending();
  }, [refreshPending]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncNow();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setLastSyncMessage('Connection lost. Switched to Offline Emergency Mode.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncNow]);

  useEffect(() => {
    if (isOnline && token && pendingEvents.length > 0) {
      syncNow();
    }
  }, [isOnline, token, pendingEvents.length, syncNow]);

  const enqueueSOS = async (event: Omit<OfflineSOSEvent, 'syncStatus'>) => {
    await queueOfflineSOS({ ...event, syncStatus: 'pending' });
    await refreshPending();
  };

  const wipeOfflineData = async () => {
    await clearAllOfflineData();
    setPendingEvents([]);
    setLastSyncMessage('Local offline emergency cache cleared.');
  };

  return (
    <OfflineContext.Provider
      value={{
        isOnline,
        pendingEvents,
        isSyncing,
        lastSyncMessage,
        enqueueSOS,
        syncNow,
        refreshPending,
        wipeOfflineData,
      }}
    >
      {children}
    </OfflineContext.Provider>
  );
}

export const useOffline = () => useContext(OfflineContext);
