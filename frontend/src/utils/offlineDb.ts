import type { Coordinates, OfflineSOSEvent, TrustedContact } from '../types';

const DB_NAME = 'safeher-offline-db';
const DB_VERSION = 1;

const STORES = {
  contacts: 'contacts',
  pendingSOS: 'pendingSOS',
  meta: 'meta',
} as const;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.contacts)) {
        db.createObjectStore(STORES.contacts, { keyPath: '_id' });
      }
      if (!db.objectStoreNames.contains(STORES.pendingSOS)) {
        db.createObjectStore(STORES.pendingSOS, { keyPath: 'clientEventId' });
      }
      if (!db.objectStoreNames.contains(STORES.meta)) {
        db.createObjectStore(STORES.meta, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = fn(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export async function cacheTrustedContactsOffline(contacts: TrustedContact[]): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.contacts, 'readwrite');
    const store = tx.objectStore(STORES.contacts);
    store.clear();
    for (const c of contacts) {
      store.put(c);
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function getOfflineTrustedContacts(): Promise<TrustedContact[]> {
  try {
    return await withStore<TrustedContact[]>(STORES.contacts, 'readonly', (s) => s.getAll());
  } catch {
    return [];
  }
}

export async function queueOfflineSOS(event: OfflineSOSEvent): Promise<void> {
  await withStore(STORES.pendingSOS, 'readwrite', (s) => s.put(event));
}

export async function getPendingOfflineSOS(): Promise<OfflineSOSEvent[]> {
  try {
    const all = await withStore<OfflineSOSEvent[]>(STORES.pendingSOS, 'readonly', (s) => s.getAll());
    return all.filter((e) => e.syncStatus === 'pending');
  } catch {
    return [];
  }
}

export async function markOfflineSOSSynced(clientEventId: string): Promise<void> {
  const existing = await withStore<OfflineSOSEvent | undefined>(
    STORES.pendingSOS,
    'readonly',
    (s) => s.get(clientEventId)
  );
  if (existing) {
    existing.syncStatus = 'synced';
    await withStore(STORES.pendingSOS, 'readwrite', (s) => s.put(existing));
  }
}

export async function removeSyncedOfflineSOS(): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.pendingSOS, 'readwrite');
    const store = tx.objectStore(STORES.pendingSOS);
    const req = store.getAll();
    req.onsuccess = () => {
      for (const item of req.result as OfflineSOSEvent[]) {
        if (item.syncStatus === 'synced') store.delete(item.clientEventId);
      }
    };
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function saveOfflineLocation(location: Coordinates): Promise<void> {
  try {
    await withStore(STORES.meta, 'readwrite', (s) =>
      s.put({ key: 'lastLocation', value: { ...location, updatedAt: new Date().toISOString() } })
    );
  } catch {
    // Non-fatal in private browsing without IndexedDB
  }
}

export async function getOfflineLocation(): Promise<Coordinates | null> {
  try {
    const rec = await withStore<{ key: string; value: Coordinates } | undefined>(
      STORES.meta,
      'readonly',
      (s) => s.get('lastLocation')
    );
    return rec?.value ?? null;
  } catch {
    return null;
  }
}

export async function saveOfflinePreference(key: string, value: unknown): Promise<void> {
  try {
    await withStore(STORES.meta, 'readwrite', (s) => s.put({ key: `pref:${key}`, value }));
  } catch {
    // Non-fatal
  }
}

export async function clearAllOfflineData(): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORES.contacts, STORES.pendingSOS, STORES.meta], 'readwrite');
    tx.objectStore(STORES.contacts).clear();
    tx.objectStore(STORES.pendingSOS).clear();
    tx.objectStore(STORES.meta).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
