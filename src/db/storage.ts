import type { DbMetadata } from '../db/types';
import type {
  EncryptedCostsBundleRecord,
  EncryptedFinanceBundleRecord,
} from '../sync/types';

const IDB_NAME = 'smarttvstore_companion_idb';
const IDB_VERSION = 1;
const STORE_NAME = 'databases';
const ACTIVE_KEY = 'active_db';
const FINANCE_BUNDLE_KEY = 'encrypted_finance_bundle';
const COSTS_BUNDLE_KEY = 'encrypted_costs_bundle';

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
      tx.objectStore(STORE_NAME).delete(FINANCE_BUNDLE_KEY);
      tx.objectStore(STORE_NAME).delete(COSTS_BUNDLE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear DB from IndexedDB'));
    });
  } finally {
    idb.close();
  }
}

export async function saveEncryptedFinanceBundle(
  bundle: EncryptedFinanceBundleRecord | null,
): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const idb = await openIdb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(STORE_NAME, 'readwrite');
      if (bundle) {
        tx.objectStore(STORE_NAME).put(bundle, FINANCE_BUNDLE_KEY);
      } else {
        tx.objectStore(STORE_NAME).delete(FINANCE_BUNDLE_KEY);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted finance bundle'));
    });
  } finally {
    idb.close();
  }
}

export async function loadEncryptedFinanceBundle(): Promise<EncryptedFinanceBundleRecord | null> {
  if (typeof indexedDB === 'undefined') return null;
  const idb = await openIdb();
  try {
    return await new Promise<EncryptedFinanceBundleRecord | null>((resolve, reject) => {
      const tx = idb.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(FINANCE_BUNDLE_KEY);
      req.onsuccess = () => {
        const res = req.result as EncryptedFinanceBundleRecord | undefined;
        resolve(res && res.financeBundle ? res : null);
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to load encrypted finance bundle'));
    });
  } finally {
    idb.close();
  }
}

export async function saveEncryptedCostsBundle(
  bundle: EncryptedCostsBundleRecord | null,
): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const idb = await openIdb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(STORE_NAME, 'readwrite');
      if (bundle) {
        tx.objectStore(STORE_NAME).put(bundle, COSTS_BUNDLE_KEY);
      } else {
        tx.objectStore(STORE_NAME).delete(COSTS_BUNDLE_KEY);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted costs bundle'));
    });
  } finally {
    idb.close();
  }
}

export async function loadEncryptedCostsBundle(): Promise<EncryptedCostsBundleRecord | null> {
  if (typeof indexedDB === 'undefined') return null;
  const idb = await openIdb();
  try {
    return await new Promise<EncryptedCostsBundleRecord | null>((resolve, reject) => {
      const tx = idb.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(COSTS_BUNDLE_KEY);
      req.onsuccess = () => {
        const res = req.result as EncryptedCostsBundleRecord | undefined;
        resolve(res && res.costsBundle ? res : null);
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to load encrypted costs bundle'));
    });
  } finally {
    idb.close();
  }
}
