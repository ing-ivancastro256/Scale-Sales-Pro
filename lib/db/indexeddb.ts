'use client';

import type { DatabaseSchema, TableName, LocalAuthAccount } from '@/types/database';
import {
  DB_NAME,
  DB_VERSION,
  STORE_DEFINITIONS,
  TECHNICAL_LOCAL_AUTH_STORE,
  TECHNICAL_MEDIA_BLOB_STORE,
} from './schema';

let dbPromise: Promise<IDBDatabase> | null = null;

function ensureBrowser(): void {
  if (typeof window === 'undefined' || !window.indexedDB) {
    throw new Error('IndexedDB is only available in the browser.');
  }
}

export function openDatabase(): Promise<IDBDatabase> {
  ensureBrowser();
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      for (const storeDef of STORE_DEFINITIONS) {
        if (!db.objectStoreNames.contains(storeDef.name)) {
          const store = db.createObjectStore(storeDef.name, { keyPath: storeDef.keyPath });
          for (const idx of storeDef.indexes ?? []) {
            store.createIndex(idx.name, idx.keyPath, { unique: Boolean(idx.unique) });
          }
        }
      }

      if (!db.objectStoreNames.contains(TECHNICAL_LOCAL_AUTH_STORE)) {
        const authStore = db.createObjectStore(TECHNICAL_LOCAL_AUTH_STORE, { keyPath: 'id' });
        authStore.createIndex('by_email', 'email', { unique: true });
      }

      if (!db.objectStoreNames.contains(TECHNICAL_MEDIA_BLOB_STORE)) {
        db.createObjectStore(TECHNICAL_MEDIA_BLOB_STORE, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open IndexedDB'));
    };
  });

  return dbPromise;
}

function reqToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function txComplete(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
  });
}

export async function dbGetAll<T extends TableName>(table: T): Promise<DatabaseSchema[T][]> {
  const db = await openDatabase();
  const tx = db.transaction(table, 'readonly');
  const store = tx.objectStore(table);
  return reqToPromise<DatabaseSchema[T][]>(store.getAll() as IDBRequest<DatabaseSchema[T][]>);
}

export async function dbGetByKey<T extends TableName>(
  table: T,
  key: IDBValidKey,
): Promise<DatabaseSchema[T] | undefined> {
  const db = await openDatabase();
  const tx = db.transaction(table, 'readonly');
  const store = tx.objectStore(table);
  return reqToPromise<DatabaseSchema[T] | undefined>(
    store.get(key) as IDBRequest<DatabaseSchema[T] | undefined>,
  );
}

export async function dbGetByOrg<T extends TableName>(
  table: T,
  organizationId: string,
): Promise<DatabaseSchema[T][]> {
  const db = await openDatabase();
  const tx = db.transaction(table, 'readonly');
  const store = tx.objectStore(table);
  if (store.indexNames.contains('by_organization_id')) {
    const idx = store.index('by_organization_id');
    return reqToPromise<DatabaseSchema[T][]>(
      idx.getAll(organizationId) as IDBRequest<DatabaseSchema[T][]>,
    );
  }
  const all = await reqToPromise<unknown[]>(store.getAll());
  return all.filter(
    (row) =>
      Boolean(row) &&
      typeof row === 'object' &&
      (row as { organization_id?: unknown }).organization_id === organizationId,
  ) as unknown as DatabaseSchema[T][];
}

export async function dbPut<T extends TableName>(
  table: T,
  record: DatabaseSchema[T],
): Promise<DatabaseSchema[T]> {
  const db = await openDatabase();
  const tx = db.transaction(table, 'readwrite');
  tx.objectStore(table).put(record);
  await txComplete(tx);
  return record;
}

export async function dbPutMany<T extends TableName>(
  table: T,
  records: DatabaseSchema[T][],
): Promise<void> {
  if (records.length === 0) return;
  const db = await openDatabase();
  const tx = db.transaction(table, 'readwrite');
  const store = tx.objectStore(table);
  for (const record of records) {
    store.put(record);
  }
  await txComplete(tx);
}

export async function dbDelete<T extends TableName>(
  table: T,
  key: IDBValidKey,
): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(table, 'readwrite');
  tx.objectStore(table).delete(key);
  await txComplete(tx);
}

export async function dbCount<T extends TableName>(table: T): Promise<number> {
  const db = await openDatabase();
  const tx = db.transaction(table, 'readonly');
  return reqToPromise<number>(tx.objectStore(table).count());
}

export async function dbClearTables(tables: TableName[]): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(tables, 'readwrite');
  for (const table of tables) {
    tx.objectStore(table).clear();
  }
  await txComplete(tx);
}

export async function dbGetAllTableCounts(): Promise<Record<TableName, number>> {
  const db = await openDatabase();
  const storeNames = STORE_DEFINITIONS.map((s) => s.name);
  const tx = db.transaction(storeNames, 'readonly');
  const counts = {} as Record<TableName, number>;
  await Promise.all(
    storeNames.map(async (name) => {
      counts[name] = await reqToPromise<number>(tx.objectStore(name).count());
    }),
  );
  return counts;
}

export async function dbDumpAllTables(): Promise<Record<TableName, unknown[]>> {
  const db = await openDatabase();
  const storeNames = STORE_DEFINITIONS.map((s) => s.name);
  const tx = db.transaction(storeNames, 'readonly');
  const dump = {} as Record<TableName, unknown[]>;
  await Promise.all(
    storeNames.map(async (name) => {
      dump[name] = await reqToPromise<unknown[]>(tx.objectStore(name).getAll());
    }),
  );
  return dump;
}

export async function dbRestoreAllTables(data: Partial<Record<TableName, unknown[]>>): Promise<void> {
  const db = await openDatabase();
  const storeNames = STORE_DEFINITIONS.map((s) => s.name);
  const tx = db.transaction(storeNames, 'readwrite');
  for (const name of storeNames) {
    const store = tx.objectStore(name);
    store.clear();
    const rows = data[name];
    if (Array.isArray(rows)) {
      for (const row of rows) {
        if (row && typeof row === 'object') {
          store.put(row);
        }
      }
    }
  }
  await txComplete(tx);
}

/* Technical store helpers strictly for Phase A simulated auth */
export async function localAuthPut(account: LocalAuthAccount): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(TECHNICAL_LOCAL_AUTH_STORE, 'readwrite');
  tx.objectStore(TECHNICAL_LOCAL_AUTH_STORE).put(account);
  await txComplete(tx);
}

export async function localAuthGetByEmail(email: string): Promise<LocalAuthAccount | undefined> {
  const db = await openDatabase();
  const tx = db.transaction(TECHNICAL_LOCAL_AUTH_STORE, 'readonly');
  const idx = tx.objectStore(TECHNICAL_LOCAL_AUTH_STORE).index('by_email');
  return reqToPromise<LocalAuthAccount | undefined>(
    idx.get(email.trim().toLowerCase()) as IDBRequest<LocalAuthAccount | undefined>,
  );
}

export async function localAuthGetById(id: string): Promise<LocalAuthAccount | undefined> {
  const db = await openDatabase();
  const tx = db.transaction(TECHNICAL_LOCAL_AUTH_STORE, 'readonly');
  return reqToPromise<LocalAuthAccount | undefined>(
    tx.objectStore(TECHNICAL_LOCAL_AUTH_STORE).get(id) as IDBRequest<LocalAuthAccount | undefined>,
  );
}

export async function localAuthClear(): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(TECHNICAL_LOCAL_AUTH_STORE, 'readwrite');
  tx.objectStore(TECHNICAL_LOCAL_AUTH_STORE).clear();
  await txComplete(tx);
}

export async function localAuthGetAll(): Promise<LocalAuthAccount[]> {
  const db = await openDatabase();
  const tx = db.transaction(TECHNICAL_LOCAL_AUTH_STORE, 'readonly');
  return reqToPromise<LocalAuthAccount[]>(
    tx.objectStore(TECHNICAL_LOCAL_AUTH_STORE).getAll() as IDBRequest<LocalAuthAccount[]>,
  );
}
