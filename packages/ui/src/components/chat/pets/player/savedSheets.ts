import { z } from 'zod';

const DATABASE = 'openchamber-pet-pictures';
const RAISE_WHEN_THE_MODEL_CHANGES = 1;
const STORE = 'sheets';
const SAVED_AT_INDEX = 'savedAt';
const MAX_SHEETS = 400;

const recordSchema = z.object({ key: z.string(), savedAt: z.number(), sheet: z.instanceof(Blob) });

let databasePromise: Promise<IDBDatabase | null> | null = null;

const openDatabase = (): Promise<IDBDatabase | null> => {
  databasePromise ??= new Promise((resolve) => {
    const factory = globalThis.indexedDB;
    if (!factory) {
      resolve(null);
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = factory.open(DATABASE, RAISE_WHEN_THE_MODEL_CHANGES);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const database = request.result;
      if (database.objectStoreNames.contains(STORE)) database.deleteObjectStore(STORE);
      database.createObjectStore(STORE, { keyPath: 'key' }).createIndex(SAVED_AT_INDEX, 'savedAt');
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      database.onclose = () => { databasePromise = null; };
      resolve(database);
    };
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
  return databasePromise;
};

export const readSheet = async (key: string): Promise<Blob | null> => {
  const database = await openDatabase();
  if (!database) return null;
  try {
    const request = database.transaction(STORE, 'readonly').objectStore(STORE).get(key);
    const stored = await new Promise((resolve) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    });
    const record = recordSchema.safeParse(stored);
    return record.success ? record.data.sheet : null;
  } catch {
    return null;
  }
};

const dropOldest = (store: IDBObjectStore): void => {
  const count = store.count();
  count.onsuccess = () => {
    let excess = count.result - MAX_SHEETS;
    if (excess <= 0) return;
    const oldest = store.index(SAVED_AT_INDEX).openCursor();
    oldest.onsuccess = () => {
      const cursor = oldest.result;
      if (!cursor || excess <= 0) return;
      cursor.delete();
      excess -= 1;
      cursor.continue();
    };
  };
};

export const saveSheet = async (key: string, sheet: Blob): Promise<boolean> => {
  const database = await openDatabase();
  if (!database) return false;
  try {
    const transaction = database.transaction(STORE, 'readwrite');
    const isStored = new Promise<boolean>((resolve) => {
      transaction.oncomplete = () => resolve(true);
      transaction.onabort = () => resolve(false);
    });
    const store = transaction.objectStore(STORE);
    store.put({ key, savedAt: Date.now(), sheet });
    dropOldest(store);
    return await isStored;
  } catch {
    return false;
  }
};
