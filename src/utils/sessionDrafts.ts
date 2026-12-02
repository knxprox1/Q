import { FORBIDDEN_RECORD_KEYS, isSafeIdentifier } from './sanitize';

const CHAT_DRAFT_SESSION_KEY = 'layali_alward_chat_draft_v1';
const QUESTION_DRAFTS_SESSION_KEY = 'layali_alward_question_drafts_v1';
const MAX_CHAT_DRAFT_CHARS = 1000;
const MAX_QUESTION_DRAFT_ENTRIES = 24;

function getSessionStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage ?? null;
  } catch {
    return null;
  }
}

export function loadChatDraft(): string {
  const ss = getSessionStorage();
  if (!ss) return '';
  try {
    const raw = ss.getItem(CHAT_DRAFT_SESSION_KEY);
    return typeof raw === 'string' ? raw.slice(0, MAX_CHAT_DRAFT_CHARS) : '';
  } catch {
    return '';
  }
}

export function saveChatDraft(draft: string): void {
  const ss = getSessionStorage();
  if (!ss) return;
  try {
    if (!draft) {
      ss.removeItem(CHAT_DRAFT_SESSION_KEY);
    } else {
      ss.setItem(CHAT_DRAFT_SESSION_KEY, draft.slice(0, MAX_CHAT_DRAFT_CHARS));
    }
  } catch {
    // Ignore sessionStorage quota or privacy-mode errors cleanly
  }
}

export function clearChatDraft(): void {
  const ss = getSessionStorage();
  if (!ss) return;
  try {
    ss.removeItem(CHAT_DRAFT_SESSION_KEY);
  } catch {
    // Ignore sessionStorage errors cleanly
  }
}

function readQuestionDraftMap(): Record<string, string[]> {
  const ss = getSessionStorage();
  if (!ss) return {};
  try {
    const raw = ss.getItem(QUESTION_DRAFTS_SESSION_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: Record<string, string[]> = {};
    let count = 0;
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (count >= MAX_QUESTION_DRAFT_ENTRIES) break;
      if (!k || k.length > 200 || FORBIDDEN_RECORD_KEYS.has(k) || !Array.isArray(v)) {
        continue;
      }
      const picks = Array.from(
        new Set(v.filter((item): item is string => isSafeIdentifier(item)).slice(0, 32))
      );
      if (picks.length > 0) {
        clean[k] = picks;
        count += 1;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function writeQuestionDraftMap(map: Record<string, string[]>): void {
  const ss = getSessionStorage();
  if (!ss) return;
  try {
    const keys = Object.keys(map);
    if (keys.length === 0) {
      ss.removeItem(QUESTION_DRAFTS_SESSION_KEY);
      return;
    }
    const trimmed =
      keys.length > MAX_QUESTION_DRAFT_ENTRIES
        ? Object.fromEntries(keys.slice(-MAX_QUESTION_DRAFT_ENTRIES).map((k) => [k, map[k]]))
        : map;
    ss.setItem(QUESTION_DRAFTS_SESSION_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore sessionStorage errors cleanly
  }
}

function makeDraftKey(setId: string, questionId: string): string | null {
  if (!isSafeIdentifier(setId) || !isSafeIdentifier(questionId)) return null;
  return `${setId}::${questionId}`;
}

export function loadQuestionDraft(setId: string, questionId: string): string[] | null {
  const key = makeDraftKey(setId, questionId);
  if (!key) return null;
  const map = readQuestionDraftMap();
  return map[key] ?? null;
}

export function saveQuestionDraft(
  setId: string,
  questionId: string,
  selectedIds: string[]
): void {
  const key = makeDraftKey(setId, questionId);
  if (!key) return;
  const cleanPicks = Array.from(
    new Set(selectedIds.filter((id) => isSafeIdentifier(id)).slice(0, 32))
  );
  const map = readQuestionDraftMap();
  if (cleanPicks.length === 0) {
    if (key in map) {
      delete map[key];
      writeQuestionDraftMap(map);
    }
    return;
  }
  map[key] = cleanPicks;
  writeQuestionDraftMap(map);
}

export function clearQuestionDraft(setId: string, questionId: string): void {
  const key = makeDraftKey(setId, questionId);
  if (!key) return;
  const map = readQuestionDraftMap();
  if (key in map) {
    delete map[key];
    writeQuestionDraftMap(map);
  }
}

export function clearQuestionDraftsForSet(setId: string): void {
  if (!isSafeIdentifier(setId)) return;
  const prefix = `${setId}::`;
  const map = readQuestionDraftMap();
  let changed = false;
  for (const key of Object.keys(map)) {
    if (key.startsWith(prefix)) {
      delete map[key];
      changed = true;
    }
  }
  if (changed) {
    writeQuestionDraftMap(map);
  }
}

export function clearAllSessionDrafts(): void {
  clearChatDraft();
  const ss = getSessionStorage();
  if (!ss) return;
  try {
    ss.removeItem(QUESTION_DRAFTS_SESSION_KEY);
    ss.removeItem(LAST_MODE_SESSION_KEY);
    ss.removeItem(INTERACTIVE_VIEW_SESSION_KEY);
  } catch {
    // Ignore sessionStorage errors cleanly
  }
}

const LAST_MODE_SESSION_KEY = 'layali_alward_last_mode_v1';
const INTERACTIVE_VIEW_SESSION_KEY = 'layali_alward_interactive_view_v1';
const SEEN_REACTIONS_LOCAL_KEY = 'layali_alward_seen_reactions_v1';

export interface InteractiveActivityViewState {
  filter?: string;
  index?: number;
  isShuffle?: boolean;
}

export function loadLastSelectedModeId(): string | null {
  const ss = getSessionStorage();
  if (!ss) return null;
  try {
    const raw = ss.getItem(LAST_MODE_SESSION_KEY);
    return raw && isSafeIdentifier(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function saveLastSelectedModeId(modeId: string | null): void {
  const ss = getSessionStorage();
  if (!ss) return;
  try {
    if (!modeId || !isSafeIdentifier(modeId)) {
      ss.removeItem(LAST_MODE_SESSION_KEY);
    } else {
      ss.setItem(LAST_MODE_SESSION_KEY, modeId);
    }
  } catch {
    // Ignore sessionStorage errors
  }
}

function readInteractiveViewMap(): Record<string, InteractiveActivityViewState> {
  const ss = getSessionStorage();
  if (!ss) return {};
  try {
    const raw = ss.getItem(INTERACTIVE_VIEW_SESSION_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: Record<string, InteractiveActivityViewState> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (!isSafeIdentifier(k) || FORBIDDEN_RECORD_KEYS.has(k) || !v || typeof v !== 'object') {
        continue;
      }
      const obj = v as Record<string, unknown>;
      clean[k] = {
        filter: typeof obj.filter === 'string' && obj.filter.length <= 40 ? obj.filter : undefined,
        index: typeof obj.index === 'number' && Number.isInteger(obj.index) && obj.index >= 0 ? obj.index : 0,
        isShuffle: Boolean(obj.isShuffle),
      };
    }
    return clean;
  } catch {
    return {};
  }
}

export function loadInteractiveViewState(modeId: string): InteractiveActivityViewState {
  if (!isSafeIdentifier(modeId)) return {};
  return readInteractiveViewMap()[modeId] ?? {};
}

export function saveInteractiveViewState(
  modeId: string,
  state: InteractiveActivityViewState
): void {
  if (!isSafeIdentifier(modeId)) return;
  const ss = getSessionStorage();
  if (!ss) return;
  try {
    const map = readInteractiveViewMap();
    map[modeId] = {
      filter: state.filter,
      index: typeof state.index === 'number' && state.index >= 0 ? state.index : 0,
      isShuffle: Boolean(state.isShuffle),
    };
    ss.setItem(INTERACTIVE_VIEW_SESSION_KEY, JSON.stringify(map));
  } catch {
    // Ignore sessionStorage errors
  }
}

function getLocalStorageSafe(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadSeenReactionTimestamps(): Record<string, number> {
  const ls = getLocalStorageSafe();
  if (!ls) return {};
  try {
    const raw = ls.getItem(SEEN_REACTIONS_LOCAL_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (k && k.length <= 200 && !FORBIDDEN_RECORD_KEYS.has(k) && typeof v === 'number' && Number.isFinite(v)) {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function markReactionsSeen(entries: Array<[string, number]>): Record<string, number> {
  const current = loadSeenReactionTimestamps();
  if (entries.length === 0) return current;
  let changed = false;
  const next = { ...current };
  for (const [key, updatedAt] of entries) {
    if (!key || key.length > 200 || FORBIDDEN_RECORD_KEYS.has(key) || !Number.isFinite(updatedAt)) {
      continue;
    }
    if ((next[key] ?? 0) < updatedAt) {
      next[key] = updatedAt;
      changed = true;
    }
  }
  if (!changed) return current;
  const ls = getLocalStorageSafe();
  if (ls) {
    try {
      ls.setItem(SEEN_REACTIONS_LOCAL_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  return next;
}

export function clearSeenReactions(): void {
  const ls = getLocalStorageSafe();
  if (!ls) return;
  try {
    ls.removeItem(SEEN_REACTIONS_LOCAL_KEY);
  } catch {
    // Ignore errors
  }
}

