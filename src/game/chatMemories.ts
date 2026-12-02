import type {
  ChatCardRef,
  ChatDiscussInput,
  ChatDiscussPayload,
  ChatMessageLikeRecord,
  ChatReplyRef,
  DeviceRole,
  GameProgress,
  MemorySourceKind,
  SpecialMemoryItem,
} from '../data/types';
import { FORBIDDEN_RECORD_KEYS, isSafeIdentifier } from '../utils/sanitize';

export const MAX_CARD_TITLE_CHARS = 120;
export const MAX_CARD_SUBTITLE_CHARS = 180;
export const MAX_CARD_BADGE_CHARS = 48;
export const MAX_REPLY_EXCERPT_CHARS = 140;
export const MAX_CHAT_LIKES_COUNT = 250;
export const MAX_SPECIAL_MEMORIES = 120;
export const MAX_DELETED_MEMORIES = 300;
export const MAX_MEMORY_EXCERPT_CHARS = 260;
export const MAX_MEMORY_NOTE_CHARS = 240;

const VALID_CARD_KINDS = new Set([
  'question',
  'realm-keepsake',
  'card',
  'dialogue',
  'challenge',
  'magazine',
  'memory',
]);

const VALID_MEMORY_SOURCES = new Set<MemorySourceKind>([
  'question',
  'card',
  'dialogue',
  'challenge',
  'magazine',
  'chat',
  'custom',
]);

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const MESSAGE_ID_RE = /^[a-zA-Z0-9_-]{4,64}$/;

export function sanitizeChatCardRef(raw: unknown): ChatCardRef | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;
  if (typeof src.kind !== 'string' || !VALID_CARD_KINDS.has(src.kind)) return undefined;
  if (typeof src.title !== 'string' || !src.title.trim()) return undefined;

  const clean: ChatCardRef = {
    kind: src.kind as ChatCardRef['kind'],
    title: src.title.trim().slice(0, MAX_CARD_TITLE_CHARS),
  };

  if (typeof src.subtitle === 'string' && src.subtitle.trim()) {
    clean.subtitle = src.subtitle.trim().slice(0, MAX_CARD_SUBTITLE_CHARS);
  }
  if (typeof src.badge === 'string' && src.badge.trim()) {
    clean.badge = src.badge.trim().slice(0, MAX_CARD_BADGE_CHARS);
  }
  if (typeof src.accentHex === 'string' && HEX_COLOR_RE.test(src.accentHex.trim())) {
    clean.accentHex = src.accentHex.trim();
  }
  if (isSafeIdentifier(src.realmId)) clean.realmId = src.realmId;
  if (isSafeIdentifier(src.setId)) clean.setId = src.setId;
  if (isSafeIdentifier(src.questionId)) clean.questionId = src.questionId;
  if (
    typeof src.questionNumber === 'number' &&
    Number.isFinite(src.questionNumber) &&
    src.questionNumber >= 1
  ) {
    clean.questionNumber = Math.floor(src.questionNumber);
  }
  if (
    src.modeId === 'mode-magazine' ||
    src.modeId === 'mode-cards' ||
    src.modeId === 'mode-dialogue' ||
    src.modeId === 'mode-challenges'
  ) {
    clean.modeId = src.modeId;
  }
  if (isSafeIdentifier(src.itemId)) clean.itemId = src.itemId;
  if (isSafeIdentifier(src.memoryId)) clean.memoryId = src.memoryId;

  return clean;
}

export function sanitizeChatReplyRef(raw: unknown): ChatReplyRef | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;
  if (typeof src.messageId !== 'string' || !MESSAGE_ID_RE.test(src.messageId)) return undefined;
  if (typeof src.excerpt !== 'string' || !src.excerpt.trim()) return undefined;

  return {
    messageId: src.messageId,
    senderName:
      typeof src.senderName === 'string' && src.senderName.trim()
        ? src.senderName.trim().slice(0, 24)
        : 'الشريك',
    excerpt: src.excerpt.trim().slice(0, MAX_REPLY_EXCERPT_CHARS),
  };
}

export function normalizeChatDiscussInput(input: ChatDiscussInput): ChatDiscussPayload {
  if (typeof input === 'string') {
    return { text: input.trim().slice(0, 1000) };
  }
  return {
    text: typeof input.text === 'string' ? input.text.trim().slice(0, 1000) : '',
    cardRef: sanitizeChatCardRef(input.cardRef),
  };
}

export function getCardAttachmentFallbackText(cardRef: ChatCardRef): string {
  switch (cardRef.kind) {
    case 'question':
      return `عن سؤال «${cardRef.title}»`;
    case 'realm-keepsake':
      return `خلاصة «${cardRef.title}»`;
    case 'card':
      return `بطاقة الجرأة «${cardRef.title}»`;
    case 'dialogue':
      return `محور الحوار «${cardRef.title}»`;
    case 'challenge':
      return `تحدي المساء «${cardRef.title}»`;
    case 'memory':
      return `ذكرى خاصة «${cardRef.title}»`;
    default:
      return cardRef.title;
  }
}

export function sanitizeChatMessageLikes(
  raw: unknown
): Record<string, ChatMessageLikeRecord> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const entries: Array<[string, ChatMessageLikeRecord, number]> = [];

  for (const [msgId, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!MESSAGE_ID_RE.test(msgId) || FORBIDDEN_RECORD_KEYS.has(msgId)) continue;
    if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
    const rec = val as Record<string, unknown>;
    const clean: ChatMessageLikeRecord = {};
    if (typeof rec.wife === 'boolean') clean.wife = rec.wife;
    if (typeof rec.husband === 'boolean') clean.husband = rec.husband;
    if (
      typeof rec.wifeUpdatedAt === 'number' &&
      Number.isFinite(rec.wifeUpdatedAt) &&
      rec.wifeUpdatedAt >= 0
    ) {
      clean.wifeUpdatedAt = Math.floor(rec.wifeUpdatedAt);
    }
    if (
      typeof rec.husbandUpdatedAt === 'number' &&
      Number.isFinite(rec.husbandUpdatedAt) &&
      rec.husbandUpdatedAt >= 0
    ) {
      clean.husbandUpdatedAt = Math.floor(rec.husbandUpdatedAt);
    }
    if (
      clean.wife === undefined &&
      clean.husband === undefined &&
      clean.wifeUpdatedAt === undefined &&
      clean.husbandUpdatedAt === undefined
    ) {
      continue;
    }
    const maxTs = Math.max(clean.wifeUpdatedAt ?? 0, clean.husbandUpdatedAt ?? 0);
    entries.push([msgId, clean, maxTs]);
  }

  entries.sort((a, b) => b[2] - a[2]);
  const cleanMap: Record<string, ChatMessageLikeRecord> = {};
  for (const [msgId, clean] of entries.slice(0, MAX_CHAT_LIKES_COUNT)) {
    cleanMap[msgId] = clean;
  }
  return cleanMap;
}

export function getChatLikesUpdatedAt(
  likes: Record<string, ChatMessageLikeRecord> | undefined
): number {
  if (!likes) return 0;
  let maxTs = 0;
  for (const rec of Object.values(likes)) {
    if (typeof rec.wifeUpdatedAt === 'number' && rec.wifeUpdatedAt > maxTs) {
      maxTs = rec.wifeUpdatedAt;
    }
    if (typeof rec.husbandUpdatedAt === 'number' && rec.husbandUpdatedAt > maxTs) {
      maxTs = rec.husbandUpdatedAt;
    }
  }
  return maxTs;
}

export function areChatLikeMapsEqual(
  a: Record<string, ChatMessageLikeRecord> | undefined,
  b: Record<string, ChatMessageLikeRecord> | undefined
): boolean {
  const mapA = a ?? {};
  const mapB = b ?? {};
  const keysA = Object.keys(mapA);
  const keysB = Object.keys(mapB);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    const recA = mapA[k];
    const recB = mapB[k];
    if (
      !recB ||
      recA.wife !== recB.wife ||
      recA.husband !== recB.husband ||
      recA.wifeUpdatedAt !== recB.wifeUpdatedAt ||
      recA.husbandUpdatedAt !== recB.husbandUpdatedAt
    ) {
      return false;
    }
  }
  return true;
}

export function toggleChatMessageLike(
  progress: GameProgress,
  messageId: string,
  now = Date.now()
): GameProgress {
  if (!MESSAGE_ID_RE.test(messageId) || FORBIDDEN_RECORD_KEYS.has(messageId)) {
    return progress;
  }
  const role: DeviceRole = progress.role === 'husband' ? 'husband' : 'wife';
  const currentMap = progress.chatMessageLikes ?? {};
  const prevRec = currentMap[messageId] ?? {};
  const prevLiked = Boolean(prevRec[role]);
  const prevTs = role === 'wife' ? prevRec.wifeUpdatedAt ?? 0 : prevRec.husbandUpdatedAt ?? 0;
  const nextTs = Math.max(Math.floor(now), prevTs + 1);

  const nextRec: ChatMessageLikeRecord = {
    ...prevRec,
    [role]: !prevLiked,
    ...(role === 'wife' ? { wifeUpdatedAt: nextTs } : { husbandUpdatedAt: nextTs }),
  };

  const nextMap = sanitizeChatMessageLikes({
    ...currentMap,
    [messageId]: nextRec,
  });

  return {
    ...progress,
    chatMessageLikes: nextMap,
  };
}

export function applyIncomingChatLike(
  progress: GameProgress,
  incomingRole: DeviceRole,
  messageId: string,
  liked: boolean,
  updatedAt: number
): GameProgress {
  if (!MESSAGE_ID_RE.test(messageId) || FORBIDDEN_RECORD_KEYS.has(messageId)) {
    return progress;
  }
  const safeTs = Number.isFinite(updatedAt) && updatedAt >= 0 ? Math.floor(updatedAt) : Date.now();
  const currentMap = progress.chatMessageLikes ?? {};
  const prevRec = currentMap[messageId] ?? {};
  const prevRoleTs =
    incomingRole === 'wife' ? prevRec.wifeUpdatedAt ?? 0 : prevRec.husbandUpdatedAt ?? 0;
  if (safeTs < prevRoleTs) {
    return progress;
  }
  if (Boolean(prevRec[incomingRole]) === liked && safeTs === prevRoleTs) {
    return progress;
  }

  const nextRec: ChatMessageLikeRecord = {
    ...prevRec,
    [incomingRole]: liked,
    ...(incomingRole === 'wife'
      ? { wifeUpdatedAt: safeTs }
      : { husbandUpdatedAt: safeTs }),
  };

  return {
    ...progress,
    chatMessageLikes: sanitizeChatMessageLikes({
      ...currentMap,
      [messageId]: nextRec,
    }),
  };
}

export function mergeChatMessageLikesMap(
  localRaw: Record<string, ChatMessageLikeRecord> | undefined,
  incomingRaw: Record<string, ChatMessageLikeRecord> | undefined,
  myRole: DeviceRole,
  incomingRole: DeviceRole
): Record<string, ChatMessageLikeRecord> {
  const local = sanitizeChatMessageLikes(localRaw);
  const incoming = sanitizeChatMessageLikes(incomingRaw);
  const allIds = new Set([...Object.keys(local), ...Object.keys(incoming)]);
  const merged: Record<string, ChatMessageLikeRecord> = {};

  for (const msgId of allIds) {
    const l = local[msgId];
    const r = incoming[msgId];
    const nextRec: ChatMessageLikeRecord = {};

    const resolveRole = (targetRole: DeviceRole) => {
      const tsKey = targetRole === 'wife' ? 'wifeUpdatedAt' : 'husbandUpdatedAt';
      const lTs = l?.[tsKey] ?? 0;
      const rTs = r?.[tsKey] ?? 0;
      const lVal = l?.[targetRole];
      const rVal = r?.[targetRole];

      if (lVal === undefined && rVal === undefined) return;

      if (targetRole === myRole) {
        // Local device is authoritative for its own role unless it has no record at all and incoming is populated
        if (lVal !== undefined && lTs >= rTs) {
          nextRec[targetRole] = lVal;
          if (lTs > 0) nextRec[tsKey] = lTs;
        } else if (lVal === undefined && rVal !== undefined) {
          nextRec[targetRole] = rVal;
          if (rTs > 0) nextRec[tsKey] = rTs;
        } else if (lVal !== undefined) {
          nextRec[targetRole] = lVal;
          if (lTs > 0) nextRec[tsKey] = lTs;
        }
        return;
      }

      if (targetRole === incomingRole) {
        if (rVal !== undefined && rTs >= lTs) {
          nextRec[targetRole] = rVal;
          if (rTs > 0) nextRec[tsKey] = rTs;
        } else if (lVal !== undefined) {
          nextRec[targetRole] = lVal;
          if (lTs > 0) nextRec[tsKey] = lTs;
        }
      }
    };

    resolveRole('wife');
    resolveRole('husband');

    if (nextRec.wife !== undefined || nextRec.husband !== undefined) {
      merged[msgId] = nextRec;
    }
  }

  return sanitizeChatMessageLikes(merged);
}

export function generateSpecialMemoryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `mem_${Date.now().toString(36)}_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`;
  }
  return `mem_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function sanitizeSpecialMemories(raw: unknown): SpecialMemoryItem[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, SpecialMemoryItem>();

  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const src = item as Record<string, unknown>;
    if (!isSafeIdentifier(src.id, 80)) continue;
    if (typeof src.sourceKind !== 'string' || !VALID_MEMORY_SOURCES.has(src.sourceKind as MemorySourceKind)) {
      continue;
    }
    if (typeof src.title !== 'string' || !src.title.trim()) continue;
    if (typeof src.excerpt !== 'string' || !src.excerpt.trim()) continue;

    const cleanItem: SpecialMemoryItem = {
      id: src.id,
      sourceKind: src.sourceKind as MemorySourceKind,
      title: src.title.trim().slice(0, MAX_CARD_TITLE_CHARS),
      excerpt: src.excerpt.trim().slice(0, MAX_MEMORY_EXCERPT_CHARS),
      createdByRole: src.createdByRole === 'husband' ? 'husband' : 'wife',
      createdAt:
        typeof src.createdAt === 'number' && Number.isFinite(src.createdAt) && src.createdAt >= 0
          ? Math.floor(src.createdAt)
          : Date.now(),
    };

    if (typeof src.note === 'string' && src.note.trim()) {
      cleanItem.note = src.note.trim().slice(0, MAX_MEMORY_NOTE_CHARS);
    }
    if (typeof src.accentHex === 'string' && HEX_COLOR_RE.test(src.accentHex.trim())) {
      cleanItem.accentHex = src.accentHex.trim();
    }
    const cleanRef = sanitizeChatCardRef(src.cardRef);
    if (cleanRef) {
      cleanItem.cardRef = cleanRef;
    }

    const existing = byId.get(cleanItem.id);
    if (!existing || cleanItem.createdAt >= existing.createdAt) {
      byId.set(cleanItem.id, cleanItem);
    }
  }

  return Array.from(byId.values())
    .sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id))
    .slice(0, MAX_SPECIAL_MEMORIES);
}

export function sanitizeDeletedMemoryIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const unique = Array.from(
    new Set(raw.filter((id): id is string => isSafeIdentifier(id, 80)))
  );
  if (unique.length <= MAX_DELETED_MEMORIES) return unique;
  return unique.slice(unique.length - MAX_DELETED_MEMORIES);
}

export function findMatchingMemory(
  memories: readonly SpecialMemoryItem[] | undefined,
  matcher: {
    sourceKind?: MemorySourceKind;
    itemId?: string;
    setId?: string;
    questionId?: string;
    messageId?: string;
  }
): SpecialMemoryItem | undefined {
  if (!memories || memories.length === 0) return undefined;
  return memories.find((m) => {
    if (matcher.sourceKind && m.sourceKind !== matcher.sourceKind) return false;
    if (matcher.messageId) {
      return m.id === `mem_chat_${matcher.messageId}`;
    }
    if (matcher.itemId) {
      return m.cardRef?.itemId === matcher.itemId;
    }
    if (matcher.setId && matcher.questionId) {
      return m.cardRef?.setId === matcher.setId && m.cardRef?.questionId === matcher.questionId;
    }
    return false;
  });
}

export interface CreateSpecialMemoryInput {
  id?: string;
  sourceKind: MemorySourceKind;
  title: string;
  excerpt: string;
  note?: string;
  accentHex?: string;
  cardRef?: ChatCardRef;
}

export function saveSpecialMemory(
  progress: GameProgress,
  input: CreateSpecialMemoryInput,
  now = Date.now()
): { progress: GameProgress; memory: SpecialMemoryItem; added: boolean } {
  const currentMemories = progress.specialMemories ?? [];
  const safeNow = Math.max(Math.floor(now), (progress.memoriesUpdatedAt ?? 0) + 1);
  const cleanId =
    input.id && isSafeIdentifier(input.id, 80) ? input.id : generateSpecialMemoryId();

  const existing = currentMemories.find((m) => m.id === cleanId);
  if (existing) {
    return { progress, memory: existing, added: false };
  }

  const newMemory: SpecialMemoryItem = {
    id: cleanId,
    sourceKind: input.sourceKind,
    title: input.title.trim().slice(0, MAX_CARD_TITLE_CHARS) || 'ذكرى خاصة',
    excerpt: input.excerpt.trim().slice(0, MAX_MEMORY_EXCERPT_CHARS) || 'لحظة جميلة بينكما',
    note: input.note?.trim() ? input.note.trim().slice(0, MAX_MEMORY_NOTE_CHARS) : undefined,
    accentHex:
      input.accentHex && HEX_COLOR_RE.test(input.accentHex.trim())
        ? input.accentHex.trim()
        : undefined,
    createdByRole: progress.role,
    createdAt: safeNow,
    cardRef: sanitizeChatCardRef(input.cardRef),
  };

  const nextDeleted = (progress.deletedMemoryIds ?? []).filter((id) => id !== newMemory.id);
  const nextMemories = sanitizeSpecialMemories([newMemory, ...currentMemories]);

  return {
    progress: {
      ...progress,
      specialMemories: nextMemories,
      deletedMemoryIds: nextDeleted,
      memoriesUpdatedAt: safeNow,
    },
    memory: newMemory,
    added: true,
  };
}

export function deleteSpecialMemory(
  progress: GameProgress,
  memoryId: string,
  now = Date.now()
): GameProgress {
  if (!isSafeIdentifier(memoryId, 80)) return progress;
  const currentMemories = progress.specialMemories ?? [];
  const currentDeleted = progress.deletedMemoryIds ?? [];
  const hadMemory = currentMemories.some((m) => m.id === memoryId);
  const alreadyDeleted = currentDeleted.includes(memoryId);
  if (!hadMemory && alreadyDeleted) return progress;

  const safeNow = Math.max(Math.floor(now), (progress.memoriesUpdatedAt ?? 0) + 1);
  const nextMemories = currentMemories.filter((m) => m.id !== memoryId);
  const nextDeleted = sanitizeDeletedMemoryIds([...currentDeleted, memoryId]);

  return {
    ...progress,
    specialMemories: nextMemories,
    deletedMemoryIds: nextDeleted,
    memoriesUpdatedAt: safeNow,
  };
}

export function areSpecialMemoriesEqual(
  a: readonly SpecialMemoryItem[] | undefined,
  b: readonly SpecialMemoryItem[] | undefined
): boolean {
  const listA = a ?? [];
  const listB = b ?? [];
  if (listA.length !== listB.length) return false;
  for (let i = 0; i < listA.length; i += 1) {
    if (
      listA[i].id !== listB[i].id ||
      listA[i].createdAt !== listB[i].createdAt ||
      listA[i].title !== listB[i].title ||
      listA[i].excerpt !== listB[i].excerpt ||
      listA[i].note !== listB[i].note
    ) {
      return false;
    }
  }
  return true;
}

export function mergeSpecialMemories(
  localMemoriesRaw: readonly SpecialMemoryItem[] | undefined,
  localDeletedRaw: readonly string[] | undefined,
  incomingMemoriesRaw: readonly SpecialMemoryItem[] | undefined,
  incomingDeletedRaw: readonly string[] | undefined
): { specialMemories: SpecialMemoryItem[]; deletedMemoryIds: string[] } {
  const localDeleted = sanitizeDeletedMemoryIds(localDeletedRaw);
  const incomingDeleted = sanitizeDeletedMemoryIds(incomingDeletedRaw);
  const deletedMemoryIds = sanitizeDeletedMemoryIds([...localDeleted, ...incomingDeleted]);
  const deletedSet = new Set(deletedMemoryIds);

  const localMemories = sanitizeSpecialMemories(localMemoriesRaw);
  const incomingMemories = sanitizeSpecialMemories(incomingMemoriesRaw);

  const combined = [...localMemories, ...incomingMemories].filter(
    (m) => !deletedSet.has(m.id)
  );
  return {
    specialMemories: sanitizeSpecialMemories(combined),
    deletedMemoryIds,
  };
}

export function buildCardRefForMemory(memory: SpecialMemoryItem): ChatCardRef {
  if (memory.cardRef) {
    return memory.cardRef;
  }
  return {
    kind: 'memory',
    title: memory.title,
    subtitle: memory.excerpt,
    badge: 'ذكرى خاصة',
    accentHex: memory.accentHex ?? '#D6286C',
    memoryId: memory.id,
  };
}
