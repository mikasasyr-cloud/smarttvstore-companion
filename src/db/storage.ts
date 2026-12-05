import type { DbMetadata } from './types';

const IDB_NAME = 'smarttvstore_companion_idb';
const IDB_VERSION = 1;
const STORE_NAME = 'databases';
const ACTIVE_KEY = 'active_db';

export interface StoredDbPayload {
  bytes: Uint8Array;
  metadata: DbMetadata;
}

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveDbToIndexedDb(payload: StoredDbPayload): Promise<void> {
  const idb = await openIdb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(payload, ACTIVE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save DB to IndexedDB'));
    });
  } finally {
    idb.close();
  }
}

export async function loadDbFromIndexedDb(): Promise<StoredDbPayload | null> {
  if (typeof indexedDB === 'undefined') return null;
  const idb = await openIdb();
  try {
    return await new Promise<StoredDbPayload | null>((resolve, reject) => {
      const tx = idb.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(ACTIVE_KEY);
      req.onsuccess = () => {
        const res = req.result as StoredDbPayload | undefined;
        if (!res || !res.bytes || !res.metadata) {
          resolve(null);
          return;
        }
        const bytes = res.bytes instanceof Uint8Array ? res.bytes : new Uint8Array(res.bytes);
        resolve({ bytes, metadata: res.metadata });
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to load DB from IndexedDB'));
    });
  } finally {
    idb.close();
  }
}

export async function clearDbFromIndexedDb(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const idb = await openIdb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(ACTIVE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear DB from IndexedDB'));
    });
  } finally {
    idb.close();
  }
}
