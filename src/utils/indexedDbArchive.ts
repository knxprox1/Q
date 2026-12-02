import type { ChatMessage } from '../data/types';

const DB_NAME = 'layali_alward_archive_v1';
const DB_VERSION = 1;
const STORE_CHAT_ARCHIVE = 'chat_archive';
const MAX_ARCHIVED_MESSAGES = 2000;

const MEDIA_DB_NAME = 'layali_alward_media_v1';
const MEDIA_DB_VERSION = 1;
const STORE_CHAT_MEDIA = 'chat_media';

export interface StoredChatMediaRecord {
  messageId: string;
  dataUrl: string;
  createdAt: number;
}

export function isIndexedDbAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
  } catch {
    return false;
  }
}

function openArchiveDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_CHAT_ARCHIVE)) {
          const store = db.createObjectStore(STORE_CHAT_ARCHIVE, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function openMediaDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(MEDIA_DB_NAME, MEDIA_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_CHAT_MEDIA)) {
          const store = db.createObjectStore(STORE_CHAT_MEDIA, { keyPath: 'messageId' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveChatMediaToIdb(records: StoredChatMediaRecord[]): Promise<void> {
  if (records.length === 0) return;
  const db = await openMediaDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_CHAT_MEDIA, 'readwrite');
      const store = tx.objectStore(STORE_CHAT_MEDIA);
      for (const rec of records) {
        if (rec.messageId && rec.dataUrl) {
          store.put(rec);
        }
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } finally {
    db.close();
  }
}

export async function loadChatMediaFromIdb(
  messageIds: string[]
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  if (messageIds.length === 0) return result;
  const db = await openMediaDb();
  if (!db) return result;
  try {
    return await new Promise<Map<string, string>>((resolve) => {
      const tx = db.transaction(STORE_CHAT_MEDIA, 'readonly');
      const store = tx.objectStore(STORE_CHAT_MEDIA);
      if (typeof store.get !== 'function') {
        resolve(result);
        return;
      }
      let remaining = messageIds.length;
      const doneOne = () => {
        remaining -= 1;
        if (remaining <= 0) {
          resolve(result);
        }
      };
      for (const id of messageIds) {
        try {
          const req = store.get(id);
          req.onsuccess = () => {
            const val = req.result as StoredChatMediaRecord | undefined;
            if (val && typeof val.dataUrl === 'string' && val.dataUrl.length > 0) {
              result.set(id, val.dataUrl);
            }
            doneOne();
          };
          req.onerror = () => doneOne();
        } catch {
          doneOne();
        }
      }
    });
  } finally {
    db.close();
  }
}

export async function deleteChatMediaUpToFromIdb(maxCreatedAt: number): Promise<void> {
  if (typeof maxCreatedAt !== 'number' || !Number.isFinite(maxCreatedAt) || maxCreatedAt <= 0) {
    return;
  }
  const db = await openMediaDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_CHAT_MEDIA, 'readwrite');
      const store = tx.objectStore(STORE_CHAT_MEDIA);
      const index = store.index('createdAt');
      const range =
        typeof IDBKeyRange !== 'undefined' && typeof IDBKeyRange.upperBound === 'function'
          ? IDBKeyRange.upperBound(maxCreatedAt)
          : null;
      const req = index.openCursor(range);
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) return;
        const val = cursor.value as StoredChatMediaRecord | undefined;
        if (val && typeof val.createdAt === 'number' && val.createdAt <= maxCreatedAt) {
          cursor.delete();
        }
        cursor.continue();
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } finally {
    db.close();
  }
}

export async function clearChatMediaFromIdb(): Promise<void> {
  const db = await openMediaDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_CHAT_MEDIA, 'readwrite');
      tx.objectStore(STORE_CHAT_MEDIA).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } finally {
    db.close();
  }
}

export async function archiveChatMessagesToIdb(messages: ChatMessage[]): Promise<void> {
  if (messages.length === 0) return;
  const db = await openArchiveDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_CHAT_ARCHIVE, 'readwrite');
      const store = tx.objectStore(STORE_CHAT_ARCHIVE);
      for (const msg of messages) {
        store.put(msg);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } finally {
    db.close();
  }
}

export async function loadArchivedChatMessagesFromIdb(
  beforeCreatedAt = Number.MAX_SAFE_INTEGER,
  limitCount = 200,
  minCreatedAt = 0
): Promise<ChatMessage[]> {
  const safeLimit = Math.max(1, Math.min(Math.floor(limitCount), MAX_ARCHIVED_MESSAGES));
  const upperBound =
    typeof beforeCreatedAt === 'number' && Number.isFinite(beforeCreatedAt)
      ? beforeCreatedAt
      : Number.MAX_SAFE_INTEGER;
  const lowerBound =
    typeof minCreatedAt === 'number' && Number.isFinite(minCreatedAt) ? minCreatedAt : 0;

  const db = await openArchiveDb();
  if (!db) return [];
  try {
    return await new Promise<ChatMessage[]>((resolve) => {
      const tx = db.transaction(STORE_CHAT_ARCHIVE, 'readonly');
      const store = tx.objectStore(STORE_CHAT_ARCHIVE);
      const index = store.index('createdAt');
      const results: ChatMessage[] = [];
      const req = index.openCursor(null, 'prev');
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor || results.length >= safeLimit) {
          resolve(results.reverse());
          return;
        }
        const val = cursor.value as ChatMessage;
        if (val && typeof val.createdAt === 'number') {
          if (val.createdAt <= lowerBound) {
            resolve(results.reverse());
            return;
          }
          if (val.createdAt < upperBound) {
            results.push(val);
          }
        }
        cursor.continue();
      };
      req.onerror = () => resolve([]);
    });
  } finally {
    db.close();
  }
}

export async function clearArchivedChatMessagesUpToFromIdb(
  maxCreatedAt: number
): Promise<void> {
  if (typeof maxCreatedAt !== 'number' || !Number.isFinite(maxCreatedAt) || maxCreatedAt <= 0) {
    return;
  }
  const db = await openArchiveDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_CHAT_ARCHIVE, 'readwrite');
      const store = tx.objectStore(STORE_CHAT_ARCHIVE);
      const index = store.index('createdAt');
      const range =
        typeof IDBKeyRange !== 'undefined' && typeof IDBKeyRange.upperBound === 'function'
          ? IDBKeyRange.upperBound(maxCreatedAt)
          : null;
      const req = index.openCursor(range);
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) return;
        const val = cursor.value as ChatMessage | undefined;
        if (val && typeof val.createdAt === 'number' && val.createdAt <= maxCreatedAt) {
          cursor.delete();
        }
        cursor.continue();
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } finally {
    db.close();
  }
}

export async function clearArchivedChatMessagesFromIdb(): Promise<void> {
  const db = await openArchiveDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_CHAT_ARCHIVE, 'readwrite');
      tx.objectStore(STORE_CHAT_ARCHIVE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } finally {
    db.close();
  }
}
