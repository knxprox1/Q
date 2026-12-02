import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { FeedbackToastTone } from '../components/FeedbackToastHost';
import type { GameProgress } from '../data/types';
import {
  createInitialProgress,
  loadProgressFromStorage,
  saveProgressToStorage,
  STORAGE_KEY,
} from '../game/engine';
import {
  CHAT_STORAGE_KEY,
  clearChatStoreCompletely,
  createInitialChatStore,
  hydrateChatStoreMediaFromIdb,
  loadChatStore,
  saveChatStore,
  type LocalChatStore,
} from '../utils/chatStorage';
import {
  consumePendingStorageWriteIssues,
  subscribeStorageWriteIssues,
  type StorageWriteIssue,
} from '../utils/security';
import {
  clearAllSessionDrafts,
  loadChatDraft,
  saveChatDraft,
} from '../utils/sessionDrafts';
import {
  clearUpdatedSyncSetIds,
  loadUpdatedSyncSetIds,
  NEW_SYNC_SETS_STORAGE_KEY,
  saveUpdatedSyncSetIds,
} from '../utils/syncMarkers';

interface UsePersistedStoresParams {
  pushToast: (options: {
    message: string;
    tone: FeedbackToastTone;
    durationMs?: number | null;
    dedupeKey?: string;
  }) => void;
}

export function usePersistedStores({ pushToast }: UsePersistedStoresParams) {
  const [progress, setProgress] = useState<GameProgress>(() => loadProgressFromStorage());
  const [updatedSyncSetIds, setUpdatedSyncSetIds] = useState<string[]>(() =>
    loadUpdatedSyncSetIds()
  );
  const [chatDraft, setChatDraft] = useState<string>(() => loadChatDraft());
  const [chatStore, setChatStore] = useState<LocalChatStore>(() => loadChatStore());

  const progressRef = useRef<GameProgress>(progress);
  progressRef.current = progress;
  const chatStoreRef = useRef<LocalChatStore>(chatStore);
  chatStoreRef.current = chatStore;

  const didMountProgressRef = useRef(false);
  const progressDirtyRef = useRef(false);
  const progressTimerRef = useRef<number | null>(null);
  const skipNextProgressPersistRef = useRef(false);

  const didMountChatRef = useRef(false);
  const chatDirtyRef = useRef(false);
  const chatTimerRef = useRef<number | null>(null);
  const skipNextChatPersistRef = useRef(false);

  const didMountSyncMarkersRef = useRef(false);
  const skipNextSyncMarkersPersistRef = useRef(false);
  const lastStorageToastAtRef = useRef<Record<string, number>>({});

  useEffect(() => {
    saveChatDraft(chatDraft);
  }, [chatDraft]);

  useEffect(() => {
    const handleStorageIssue = (issue: StorageWriteIssue) => {
      const now = Date.now();
      const lastShown = lastStorageToastAtRef.current[issue.reason] ?? 0;
      if (now - lastShown < 8000) return;
      lastStorageToastAtRef.current[issue.reason] = now;

      if (issue.reason === 'write-protected') {
        pushToast({
          message:
            'وضع حماية البيانات المحلية مفعّل — تعذّر الوصول إلى مخزن المفاتيح؛ أعد فتح التطبيق لحماية بياناتك.',
          tone: 'warning',
          durationMs: null,
          dedupeKey: 'storage-write-protected',
        });
      } else if (issue.reason === 'quota') {
        pushToast({
          message: 'مساحة التخزين على الجهاز ممتلئة؛ يرجى تفريغ مساحة لضمان حفظ التقدم.',
          tone: 'error',
          durationMs: null,
          dedupeKey: 'storage-quota',
        });
      } else {
        pushToast({
          message: 'تعذّر حفظ التغييرات محلياً الآن؛ تأكّد من سماح المتصفح بالتخزين المحلي.',
          tone: 'warning',
          durationMs: null,
          dedupeKey: 'storage-error',
        });
      }
    };

    const bootIssues = consumePendingStorageWriteIssues();
    for (const issue of bootIssues) {
      handleStorageIssue(issue);
    }

    return subscribeStorageWriteIssues(handleStorageIssue);
  }, [pushToast]);

  useEffect(() => {
    if (!didMountProgressRef.current) {
      didMountProgressRef.current = true;
      return;
    }
    if (skipNextProgressPersistRef.current) {
      skipNextProgressPersistRef.current = false;
      progressDirtyRef.current = false;
      return;
    }
    progressDirtyRef.current = true;
    const timer = window.setTimeout(() => {
      progressTimerRef.current = null;
      progressDirtyRef.current = false;
      saveProgressToStorage(progressRef.current);
    }, 250);
    progressTimerRef.current = timer;
    return () => {
      window.clearTimeout(timer);
      if (progressTimerRef.current === timer) {
        progressTimerRef.current = null;
      }
    };
  }, [progress]);

  useEffect(() => {
    let cancelled = false;
    const initial = chatStoreRef.current;
    if (!initial.messages.some((m) => m.media && !m.media.dataUrl)) {
      return;
    }
    void hydrateChatStoreMediaFromIdb(initial).then((hydrated) => {
      if (cancelled || hydrated === initial) return;
      const mediaById = new Map(
        hydrated.messages
          .filter((m) => m.media?.dataUrl)
          .map((m) => [m.id, m.media!.dataUrl])
      );
      if (mediaById.size === 0) return;
      skipNextChatPersistRef.current = true;
      setChatStore((prev) => {
        let changed = false;
        const nextMessages = prev.messages.map((m) => {
          if (!m.media || m.media.dataUrl) return m;
          const url = mediaById.get(m.id);
          if (!url) return m;
          changed = true;
          return { ...m, media: { ...m.media, dataUrl: url } };
        });
        return changed ? { ...prev, messages: nextMessages } : prev;
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!didMountChatRef.current) {
      didMountChatRef.current = true;
      return;
    }
    if (skipNextChatPersistRef.current) {
      skipNextChatPersistRef.current = false;
      chatDirtyRef.current = false;
      return;
    }
    chatDirtyRef.current = true;
    const timer = window.setTimeout(() => {
      chatTimerRef.current = null;
      chatDirtyRef.current = false;
      saveChatStore(chatStoreRef.current);
    }, 200);
    chatTimerRef.current = timer;
    return () => {
      window.clearTimeout(timer);
      if (chatTimerRef.current === timer) {
        chatTimerRef.current = null;
      }
    };
  }, [chatStore]);

  useEffect(() => {
    if (!didMountSyncMarkersRef.current) {
      didMountSyncMarkersRef.current = true;
      return;
    }
    if (skipNextSyncMarkersPersistRef.current) {
      skipNextSyncMarkersPersistRef.current = false;
      return;
    }
    saveUpdatedSyncSetIds(updatedSyncSetIds);
  }, [updatedSyncSetIds]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const flushPendingStores = () => {
      if (progressTimerRef.current !== null) {
        window.clearTimeout(progressTimerRef.current);
        progressTimerRef.current = null;
      }
      if (progressDirtyRef.current) {
        progressDirtyRef.current = false;
        saveProgressToStorage(progressRef.current);
      }
      if (chatTimerRef.current !== null) {
        window.clearTimeout(chatTimerRef.current);
        chatTimerRef.current = null;
      }
      if (chatDirtyRef.current) {
        chatDirtyRef.current = false;
        saveChatStore(chatStoreRef.current);
      }
    };
    const onVisibilityFlush = () => {
      if (document.hidden) flushPendingStores();
    };
    const onExternalStorageChange = (e: StorageEvent) => {
      if (!e.storageArea || e.storageArea !== window.localStorage || !e.key) return;
      if (e.key === STORAGE_KEY) {
        if (progressTimerRef.current !== null) {
          window.clearTimeout(progressTimerRef.current);
          progressTimerRef.current = null;
        }
        progressDirtyRef.current = false;
        skipNextProgressPersistRef.current = true;
        setProgress(e.newValue === null ? createInitialProgress() : loadProgressFromStorage());
      } else if (e.key === CHAT_STORAGE_KEY) {
        if (chatTimerRef.current !== null) {
          window.clearTimeout(chatTimerRef.current);
          chatTimerRef.current = null;
        }
        chatDirtyRef.current = false;
        skipNextChatPersistRef.current = true;
        const reloaded = e.newValue === null ? createInitialChatStore() : loadChatStore();
        setChatStore(reloaded);
        if (reloaded.messages.some((m) => m.media && !m.media.dataUrl)) {
          void hydrateChatStoreMediaFromIdb(reloaded).then((hydrated) => {
            if (hydrated === reloaded) return;
            const mediaById = new Map(
              hydrated.messages
                .filter((m) => m.media?.dataUrl)
                .map((m) => [m.id, m.media!.dataUrl])
            );
            if (mediaById.size === 0) return;
            skipNextChatPersistRef.current = true;
            setChatStore((prev) => {
              let changed = false;
              const nextMessages = prev.messages.map((m) => {
                if (!m.media || m.media.dataUrl) return m;
                const url = mediaById.get(m.id);
                if (!url) return m;
                changed = true;
                return { ...m, media: { ...m.media, dataUrl: url } };
              });
              return changed ? { ...prev, messages: nextMessages } : prev;
            });
          });
        }
      } else if (e.key === NEW_SYNC_SETS_STORAGE_KEY) {
        skipNextSyncMarkersPersistRef.current = true;
        setUpdatedSyncSetIds(e.newValue === null ? [] : loadUpdatedSyncSetIds());
      }
    };
    window.addEventListener('pagehide', flushPendingStores);
    window.addEventListener('beforeunload', flushPendingStores);
    window.addEventListener('storage', onExternalStorageChange);
    document.addEventListener('visibilitychange', onVisibilityFlush);
    return () => {
      window.removeEventListener('pagehide', flushPendingStores);
      window.removeEventListener('beforeunload', flushPendingStores);
      window.removeEventListener('storage', onExternalStorageChange);
      document.removeEventListener('visibilitychange', onVisibilityFlush);
      flushPendingStores();
    };
  }, []);

  const cancelPendingChatPersist = useCallback(() => {
    if (chatTimerRef.current !== null) {
      window.clearTimeout(chatTimerRef.current);
      chatTimerRef.current = null;
    }
    chatDirtyRef.current = false;
  }, []);

  const wipeAllPersistedStores = useCallback(() => {
    if (progressTimerRef.current !== null) {
      window.clearTimeout(progressTimerRef.current);
      progressTimerRef.current = null;
    }
    if (chatTimerRef.current !== null) {
      window.clearTimeout(chatTimerRef.current);
      chatTimerRef.current = null;
    }
    progressDirtyRef.current = false;
    chatDirtyRef.current = false;
    skipNextProgressPersistRef.current = true;
    skipNextChatPersistRef.current = true;
    skipNextSyncMarkersPersistRef.current = true;

    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage removal errors
      }
    }
    clearUpdatedSyncSetIds();
    clearChatStoreCompletely();
    clearAllSessionDrafts();

    setProgress(createInitialProgress());
    setChatStore(createInitialChatStore());
    setUpdatedSyncSetIds([]);
    setChatDraft('');
  }, []);

  return {
    progress,
    setProgress,
    progressRef,
    chatStore,
    setChatStore,
    chatStoreRef,
    chatDraft,
    setChatDraft,
    updatedSyncSetIds,
    setUpdatedSyncSetIds,
    cancelPendingChatPersist,
    wipeAllPersistedStores,
  };
}
