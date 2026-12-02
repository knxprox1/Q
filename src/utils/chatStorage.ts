import {
  CURRENT_CHAT_SCHEMA_VERSION,
  type ChatCardRef,
  type ChatDeliveryVia,
  type ChatMediaAttachment,
  type ChatMessage,
  type ChatReplyRef,
  type DeviceRole,
} from '../data/types';
import { sanitizeChatCardRef, sanitizeChatReplyRef } from '../game/chatMemories';
import { getMediaAttachmentFallbackText, sanitizeChatMedia } from './chatMedia';
import {
  archiveChatMessagesToIdb,
  clearArchivedChatMessagesFromIdb,
  clearChatMediaFromIdb,
  deleteChatMediaUpToFromIdb,
  isIndexedDbAvailable,
  loadChatMediaFromIdb,
  saveChatMediaToIdb,
} from './indexedDbArchive';
import {
  isLocalVaultWriteProtected,
  isStorageQuotaError,
  recordBootStorageIssue,
  reportStorageWriteIssue,
  sealLocalStoragePayload,
  shouldBlockEncryptedStorageOverwrite,
  unsealLocalStoragePayload,
} from './security';

export const CHAT_STORAGE_KEY = 'layali_alward_chat_v1';
export const MAX_CHAT_HISTORY = 200;
export const MAX_CHAT_MESSAGE_CHARS = 1000;

const MEDIA_DATA_URL_CACHE = new Map<string, string>();
const MAX_MEDIA_CACHE_ENTRIES = 250;

function rememberMediaDataUrl(messageId: string, dataUrl: string): void {
  if (!messageId || !dataUrl) return;
  if (MEDIA_DATA_URL_CACHE.size >= MAX_MEDIA_CACHE_ENTRIES && !MEDIA_DATA_URL_CACHE.has(messageId)) {
    const oldestKey = MEDIA_DATA_URL_CACHE.keys().next().value;
    if (oldestKey) MEDIA_DATA_URL_CACHE.delete(oldestKey);
  }
  MEDIA_DATA_URL_CACHE.set(messageId, dataUrl);
}

export interface LocalChatStore {
  schemaVersion?: number;
  clearedAt: number;
  pendingCloudClearAt: number | null;
  pendingCloudClearVaultId?: string | null;
  messages: ChatMessage[];
}

export function migrateChatStorePayload(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      schemaVersion: CURRENT_CHAT_SCHEMA_VERSION,
      clearedAt: 0,
      pendingCloudClearAt: null,
      pendingCloudClearVaultId: null,
      messages: [],
    };
  }
  const source = raw as Record<string, unknown>;
  const version =
    typeof source.schemaVersion === 'number' && Number.isFinite(source.schemaVersion)
      ? Math.floor(source.schemaVersion)
      : 1;
  if (version >= CURRENT_CHAT_SCHEMA_VERSION) {
    return source;
  }
  return {
    ...source,
    schemaVersion: CURRENT_CHAT_SCHEMA_VERSION,
    pendingCloudClearVaultId:
      typeof source.pendingCloudClearVaultId === 'string' ? source.pendingCloudClearVaultId : null,
  };
}

export function createInitialChatStore(): LocalChatStore {
  return {
    schemaVersion: CURRENT_CHAT_SCHEMA_VERSION,
    clearedAt: 0,
    pendingCloudClearAt: null,
    pendingCloudClearVaultId: null,
    messages: [],
  };
}

export function generateChatMessageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `msg_${Date.now().toString(36)}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `msg_${Date.now().toString(36)}_${hex}`;
  }
  return `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export function createLocalChatMessage(params: {
  id?: string;
  senderRole: DeviceRole;
  senderName: string;
  senderDeviceId: string;
  text: string;
  cardRef?: ChatCardRef;
  replyTo?: ChatReplyRef;
  media?: ChatMediaAttachment;
  createdAt?: number;
  needsCloudUpload: boolean;
  needsNearbyAck: boolean;
}): ChatMessage {
  const cleanMedia = sanitizeChatMedia(params.media);
  const rawCleanText = params.text.trim().slice(0, MAX_CHAT_MESSAGE_CHARS);
  const cleanText =
    rawCleanText || (cleanMedia ? getMediaAttachmentFallbackText(cleanMedia).slice(0, MAX_CHAT_MESSAGE_CHARS) : '');
  const cleanCardRef = sanitizeChatCardRef(params.cardRef);
  const cleanReplyTo = sanitizeChatReplyRef(params.replyTo);
  const msgId = params.id ?? generateChatMessageId();
  if (cleanMedia?.dataUrl) {
    rememberMediaDataUrl(msgId, cleanMedia.dataUrl);
  }
  return {
    id: msgId,
    senderRole: params.senderRole,
    senderName: (params.senderName.trim() || (params.senderRole === 'wife' ? 'الزوجة' : 'الزوج')).slice(0, 24),
    senderDeviceId: (params.senderDeviceId.trim() || 'lw-device').slice(0, 64),
    text: cleanText,
    ...(cleanCardRef ? { cardRef: cleanCardRef } : {}),
    ...(cleanReplyTo ? { replyTo: cleanReplyTo } : {}),
    ...(cleanMedia ? { media: cleanMedia } : {}),
    createdAt: params.createdAt ?? Date.now(),
    deliveredVia: 'local',
    pendingNearbyAck: params.needsNearbyAck,
    pendingCloudUpload: params.needsCloudUpload,
  };
}

function combineDeliveryVia(a: ChatDeliveryVia, b: ChatDeliveryVia): ChatDeliveryVia {
  if (a === 'hybrid' || b === 'hybrid') return 'hybrid';
  if ((a === 'nearby' && b === 'cloud') || (a === 'cloud' && b === 'nearby')) {
    return 'hybrid';
  }
  if (a === 'nearby' || b === 'nearby') return 'nearby';
  if (a === 'cloud' || b === 'cloud') return 'cloud';
  return 'local';
}

function resolveMergedMedia(
  existingMedia: ChatMediaAttachment | undefined,
  incomingMedia: ChatMediaAttachment | undefined
): ChatMediaAttachment | undefined {
  if (!existingMedia) return incomingMedia;
  if (!incomingMedia) return existingMedia;
  if (!existingMedia.dataUrl && incomingMedia.dataUrl) {
    return { ...existingMedia, dataUrl: incomingMedia.dataUrl };
  }
  return existingMedia;
}

function sortAndTrimMessages(
  messages: ChatMessage[],
  options?: {
    skipIdbArchive?: boolean;
    onEvictedForArchive?: (evicted: ChatMessage[]) => void;
  }
): ChatMessage[] {
  const sorted = [...messages].sort(
    (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)
  );
  if (sorted.length <= MAX_CHAT_HISTORY) return sorted;

  const splitAt = sorted.length - MAX_CHAT_HISTORY;
  const olderSlice = sorted.slice(0, splitAt);
  const newestSlice = sorted.slice(splitAt);
  const olderPending = olderSlice.filter((m) => m.pendingCloudUpload || m.pendingNearbyAck);

  if (olderPending.length === 0) {
    options?.onEvictedForArchive?.(olderSlice);
    if (!options?.skipIdbArchive) {
      void archiveChatMessagesToIdb(olderSlice).catch(() => {});
    }
    return newestSlice;
  }

  const protectedIds = new Set(
    olderPending.slice(-MAX_CHAT_HISTORY).map((m) => m.id)
  );
  const remainingSlots = Math.max(0, MAX_CHAT_HISTORY - protectedIds.size);
  const retainedNewest = remainingSlots > 0 ? newestSlice.slice(-remainingSlots) : [];
  for (const m of retainedNewest) {
    protectedIds.add(m.id);
  }
  const evictedForArchive = olderSlice.filter((m) => !protectedIds.has(m.id));
  if (evictedForArchive.length > 0) {
    options?.onEvictedForArchive?.(evictedForArchive);
    if (!options?.skipIdbArchive) {
      void archiveChatMessagesToIdb(evictedForArchive).catch(() => {});
    }
  }
  return sorted.filter((m) => protectedIds.has(m.id));
}

/**
 * Pure idempotent merge supporting both P2P Nearby and Cloud E2EE messages
 * without duplicating messages arriving over both transports.
 */
export function mergeIncomingChatMessage(
  store: LocalChatStore,
  incoming: ChatMessage
): LocalChatStore {
  if ((!incoming.text.trim() && !incoming.media) || incoming.createdAt <= store.clearedAt) {
    return store;
  }
  if (incoming.media?.dataUrl) {
    rememberMediaDataUrl(incoming.id, incoming.media.dataUrl);
  }

  const idx = store.messages.findIndex((m) => m.id === incoming.id);
  if (idx >= 0) {
    const existing = store.messages[idx];
    const nextVia = combineDeliveryVia(existing.deliveredVia, incoming.deliveredVia);
    const nextPendingNearby =
      incoming.deliveredVia === 'nearby' || incoming.deliveredVia === 'hybrid'
        ? false
        : existing.pendingNearbyAck && incoming.pendingNearbyAck;
    const nextPendingCloud =
      incoming.deliveredVia === 'cloud' || incoming.deliveredVia === 'hybrid'
        ? false
        : existing.pendingCloudUpload && incoming.pendingCloudUpload;

    const nextCardRef = existing.cardRef ?? incoming.cardRef;
    const nextReplyTo = existing.replyTo ?? incoming.replyTo;
    const nextMedia = resolveMergedMedia(existing.media, incoming.media);

    if (
      existing.deliveredVia === nextVia &&
      existing.pendingNearbyAck === nextPendingNearby &&
      existing.pendingCloudUpload === nextPendingCloud &&
      existing.cardRef === nextCardRef &&
      existing.replyTo === nextReplyTo &&
      existing.media === nextMedia
    ) {
      return store;
    }

    const updated = [...store.messages];
    updated[idx] = {
      ...existing,
      ...(nextCardRef ? { cardRef: nextCardRef } : {}),
      ...(nextReplyTo ? { replyTo: nextReplyTo } : {}),
      ...(nextMedia ? { media: nextMedia } : {}),
      deliveredVia: nextVia,
      pendingNearbyAck: nextPendingNearby,
      pendingCloudUpload: nextPendingCloud,
    };
    return {
      ...store,
      messages: updated,
    };
  }

  return {
    ...store,
    messages: sortAndTrimMessages([...store.messages, incoming]),
  };
}

/**
 * دمج دفعة رسائل دفعة واحدة مع الحفاظ على منع التكرار والفرز والتقليص مرة واحدة فقط (O(N log N)).
 */
export function mergeIncomingChatMessagesBatch(
  store: LocalChatStore,
  incomingList: ChatMessage[]
): LocalChatStore {
  if (incomingList.length === 0) return store;

  const byId = new Map<string, ChatMessage>();
  for (const msg of store.messages) {
    byId.set(msg.id, msg);
  }

  let changed = false;
  let added = false;

  for (const incoming of incomingList) {
    if ((!incoming.text.trim() && !incoming.media) || incoming.createdAt <= store.clearedAt) {
      continue;
    }
    if (incoming.media?.dataUrl) {
      rememberMediaDataUrl(incoming.id, incoming.media.dataUrl);
    }
    const existing = byId.get(incoming.id);
    if (existing) {
      const nextVia = combineDeliveryVia(existing.deliveredVia, incoming.deliveredVia);
      const nextPendingNearby =
        incoming.deliveredVia === 'nearby' || incoming.deliveredVia === 'hybrid'
          ? false
          : existing.pendingNearbyAck && incoming.pendingNearbyAck;
      const nextPendingCloud =
        incoming.deliveredVia === 'cloud' || incoming.deliveredVia === 'hybrid'
          ? false
          : existing.pendingCloudUpload && incoming.pendingCloudUpload;

      const nextCardRef = existing.cardRef ?? incoming.cardRef;
      const nextReplyTo = existing.replyTo ?? incoming.replyTo;
      const nextMedia = resolveMergedMedia(existing.media, incoming.media);

      if (
        existing.deliveredVia !== nextVia ||
        existing.pendingNearbyAck !== nextPendingNearby ||
        existing.pendingCloudUpload !== nextPendingCloud ||
        existing.cardRef !== nextCardRef ||
        existing.replyTo !== nextReplyTo ||
        existing.media !== nextMedia
      ) {
        byId.set(incoming.id, {
          ...existing,
          ...(nextCardRef ? { cardRef: nextCardRef } : {}),
          ...(nextReplyTo ? { replyTo: nextReplyTo } : {}),
          ...(nextMedia ? { media: nextMedia } : {}),
          deliveredVia: nextVia,
          pendingNearbyAck: nextPendingNearby,
          pendingCloudUpload: nextPendingCloud,
        });
        changed = true;
      }
    } else {
      byId.set(incoming.id, incoming);
      changed = true;
      added = true;
    }
  }

  if (!changed) return store;

  const nextMessages = Array.from(byId.values());
  return {
    ...store,
    messages: added ? sortAndTrimMessages(nextMessages) : nextMessages,
  };
}

export function markChatMessageDelivered(
  store: LocalChatStore,
  messageId: string,
  via: 'nearby' | 'cloud'
): LocalChatStore {
  const idx = store.messages.findIndex((m) => m.id === messageId);
  if (idx < 0) return store;
  const existing = store.messages[idx];
  const nextVia = combineDeliveryVia(existing.deliveredVia, via);
  const nextPendingNearby = via === 'nearby' ? false : existing.pendingNearbyAck;
  const nextPendingCloud = via === 'cloud' ? false : existing.pendingCloudUpload;

  if (
    existing.deliveredVia === nextVia &&
    existing.pendingNearbyAck === nextPendingNearby &&
    existing.pendingCloudUpload === nextPendingCloud
  ) {
    return store;
  }

  const nextMessages = [...store.messages];
  nextMessages[idx] = {
    ...existing,
    deliveredVia: nextVia,
    pendingNearbyAck: nextPendingNearby,
    pendingCloudUpload: nextPendingCloud,
  };
  return {
    ...store,
    messages: nextMessages,
  };
}

export function clearLocalChatHistory(
  store: LocalChatStore,
  clearedAt = Date.now(),
  options?: {
    pendingCloudClearAt?: number | null;
    pendingCloudClearVaultId?: string | null;
  }
): LocalChatStore {
  const nextClearedAt = Math.max(store.clearedAt, clearedAt);
  for (const m of store.messages) {
    if (m.createdAt <= nextClearedAt) {
      MEDIA_DATA_URL_CACHE.delete(m.id);
    }
  }
  if (isIndexedDbAvailable()) {
    void deleteChatMediaUpToFromIdb(nextClearedAt).catch(() => {});
  }
  const nextPendingCloudClearAt =
    options && 'pendingCloudClearAt' in options
      ? options.pendingCloudClearAt ?? null
      : store.pendingCloudClearAt;
  const nextPendingCloudClearVaultId =
    options && 'pendingCloudClearVaultId' in options
      ? options.pendingCloudClearVaultId ?? null
      : store.pendingCloudClearVaultId ?? null;
  return {
    schemaVersion: CURRENT_CHAT_SCHEMA_VERSION,
    clearedAt: nextClearedAt,
    pendingCloudClearAt: nextPendingCloudClearAt,
    pendingCloudClearVaultId: nextPendingCloudClearAt ? nextPendingCloudClearVaultId : null,
    messages: store.messages.filter((m) => m.createdAt > nextClearedAt),
  };
}

export function clearPendingCloudClearWatermark(store: LocalChatStore): LocalChatStore {
  if (store.pendingCloudClearAt === null && !store.pendingCloudClearVaultId) return store;
  return {
    ...store,
    pendingCloudClearAt: null,
    pendingCloudClearVaultId: null,
  };
}

function sanitizeChatMessage(raw: unknown): ChatMessage | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Partial<ChatMessage>;
  if (typeof r.id !== 'string' || !/^[a-zA-Z0-9_-]{4,64}$/.test(r.id)) return null;
  if (r.senderRole !== 'wife' && r.senderRole !== 'husband') return null;

  let cleanMedia = sanitizeChatMedia(r.media, { allowEmptyDataUrl: true });
  if (cleanMedia) {
    if (!cleanMedia.dataUrl) {
      const cached = MEDIA_DATA_URL_CACHE.get(r.id);
      if (cached) {
        cleanMedia = { ...cleanMedia, dataUrl: cached };
      }
    } else {
      rememberMediaDataUrl(r.id, cleanMedia.dataUrl);
    }
  }

  const rawText = typeof r.text === 'string' ? r.text.trim().slice(0, MAX_CHAT_MESSAGE_CHARS) : '';
  const cleanText =
    rawText || (cleanMedia ? getMediaAttachmentFallbackText(cleanMedia).slice(0, MAX_CHAT_MESSAGE_CHARS) : '');
  if (!cleanText && !cleanMedia) return null;

  const via: ChatDeliveryVia =
    r.deliveredVia === 'nearby' ||
    r.deliveredVia === 'cloud' ||
    r.deliveredVia === 'hybrid'
      ? r.deliveredVia
      : 'local';

  const cleanCardRef = sanitizeChatCardRef(r.cardRef);
  const cleanReplyTo = sanitizeChatReplyRef(r.replyTo);

  return {
    id: r.id,
    senderRole: r.senderRole,
    senderName:
      typeof r.senderName === 'string' && r.senderName.trim()
        ? r.senderName.trim().slice(0, 24)
        : r.senderRole === 'wife'
          ? 'الزوجة'
          : 'الزوج',
    senderDeviceId:
      typeof r.senderDeviceId === 'string' && r.senderDeviceId.trim()
        ? r.senderDeviceId.trim().slice(0, 64)
        : 'lw-device',
    text: cleanText,
    ...(cleanCardRef ? { cardRef: cleanCardRef } : {}),
    ...(cleanReplyTo ? { replyTo: cleanReplyTo } : {}),
    ...(cleanMedia ? { media: cleanMedia } : {}),
    createdAt: typeof r.createdAt === 'number' && r.createdAt >= 0 ? r.createdAt : 0,
    deliveredVia: via,
    pendingNearbyAck: Boolean(r.pendingNearbyAck),
    pendingCloudUpload: Boolean(r.pendingCloudUpload),
  };
}

export function parseChatStoreWithArchive(
  raw: string | null,
  options?: { skipIdbArchive?: boolean }
): { store: LocalChatStore; archivedMessages: ChatMessage[] } {
  const fallback = createInitialChatStore();
  if (!raw) return { store: fallback, archivedMessages: [] };
  try {
    const rawParsed = JSON.parse(raw) as unknown;
    if (!rawParsed || typeof rawParsed !== 'object' || Array.isArray(rawParsed)) {
      return { store: fallback, archivedMessages: [] };
    }
    const parsed = migrateChatStorePayload(rawParsed) as Partial<LocalChatStore>;
    const clearedAt =
      typeof parsed.clearedAt === 'number' && parsed.clearedAt >= 0 ? parsed.clearedAt : 0;
    const pendingCloudClearAt =
      typeof parsed.pendingCloudClearAt === 'number' && parsed.pendingCloudClearAt > 0
        ? parsed.pendingCloudClearAt
        : null;
    const pendingCloudClearVaultId =
      pendingCloudClearAt &&
      typeof parsed.pendingCloudClearVaultId === 'string' &&
      /^[a-zA-Z0-9_-]{8,64}$/.test(parsed.pendingCloudClearVaultId)
        ? parsed.pendingCloudClearVaultId
        : null;
    const cleanMessages = Array.isArray(parsed.messages)
      ? parsed.messages
          .map(sanitizeChatMessage)
          .filter((m): m is ChatMessage => m !== null && m.createdAt > clearedAt)
      : [];
    let archivedMessages: ChatMessage[] = [];
    const trimmedMessages = sortAndTrimMessages(cleanMessages, {
      skipIdbArchive: options?.skipIdbArchive,
      onEvictedForArchive: (evicted) => {
        archivedMessages = evicted;
      },
    });
    return {
      store: {
        schemaVersion: CURRENT_CHAT_SCHEMA_VERSION,
        clearedAt,
        pendingCloudClearAt,
        pendingCloudClearVaultId,
        messages: trimmedMessages,
      },
      archivedMessages,
    };
  } catch {
    return { store: fallback, archivedMessages: [] };
  }
}

export function parseChatStore(
  raw: string | null,
  options?: { skipIdbArchive?: boolean }
): LocalChatStore {
  return parseChatStoreWithArchive(raw, options).store;
}

export function loadChatStore(): LocalChatStore {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createInitialChatStore();
  }
  try {
    const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return createInitialChatStore();
    return parseChatStore(unsealLocalStoragePayload(raw));
  } catch {
    recordBootStorageIssue(
      isLocalVaultWriteProtected() ? 'write-protected' : 'error',
      CHAT_STORAGE_KEY
    );
    return createInitialChatStore();
  }
}

export function saveChatStore(store: LocalChatStore): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  if (shouldBlockEncryptedStorageOverwrite(CHAT_STORAGE_KEY)) {
    reportStorageWriteIssue('write-protected', CHAT_STORAGE_KEY);
    return;
  }
  const hasIdb = isIndexedDbAvailable();
  const mediaRecords: Array<{ messageId: string; dataUrl: string; createdAt: number }> = [];
  let storeForStorage = store;

  if (hasIdb && store.messages.some((m) => m.media?.dataUrl)) {
    storeForStorage = {
      ...store,
      messages: store.messages.map((m) => {
        if (!m.media?.dataUrl) return m;
        rememberMediaDataUrl(m.id, m.media.dataUrl);
        mediaRecords.push({
          messageId: m.id,
          dataUrl: m.media.dataUrl,
          createdAt: m.createdAt,
        });
        return {
          ...m,
          media: {
            ...m.media,
            dataUrl: '',
          },
        };
      }),
    };
    if (mediaRecords.length > 0) {
      void saveChatMediaToIdb(mediaRecords).catch(() => {});
    }
  }

  try {
    const sealed = sealLocalStoragePayload(JSON.stringify(storeForStorage));
    window.localStorage.setItem(CHAT_STORAGE_KEY, sealed);
  } catch (err) {
    reportStorageWriteIssue(
      isStorageQuotaError(err) ? 'quota' : 'error',
      CHAT_STORAGE_KEY
    );
  }
}

export async function hydrateChatStoreMediaFromIdb(
  store: LocalChatStore
): Promise<LocalChatStore> {
  const missingIds = store.messages
    .filter((m) => m.media && !m.media.dataUrl)
    .map((m) => m.id);
  if (missingIds.length === 0) return store;

  const resolvedMap = new Map<string, string>();
  const idbLookupIds: string[] = [];
  for (const id of missingIds) {
    const cached = MEDIA_DATA_URL_CACHE.get(id);
    if (cached) {
      resolvedMap.set(id, cached);
    } else {
      idbLookupIds.push(id);
    }
  }

  if (idbLookupIds.length > 0 && isIndexedDbAvailable()) {
    const loaded = await loadChatMediaFromIdb(idbLookupIds).catch(() => new Map<string, string>());
    for (const [id, dataUrl] of loaded.entries()) {
      rememberMediaDataUrl(id, dataUrl);
      resolvedMap.set(id, dataUrl);
    }
  }

  if (resolvedMap.size === 0) return store;

  let changed = false;
  const nextMessages = store.messages.map((m) => {
    if (!m.media || m.media.dataUrl) return m;
    const loadedDataUrl = resolvedMap.get(m.id);
    if (!loadedDataUrl) return m;
    changed = true;
    return {
      ...m,
      media: {
        ...m.media,
        dataUrl: loadedDataUrl,
      },
    };
  });

  return changed ? { ...store, messages: nextMessages } : store;
}

export function clearChatStoreCompletely(): void {
  MEDIA_DATA_URL_CACHE.clear();
  void clearArchivedChatMessagesFromIdb().catch(() => {});
  void clearChatMediaFromIdb().catch(() => {});
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(CHAT_STORAGE_KEY);
  } catch {
    // Ignore storage errors cleanly
  }
}
