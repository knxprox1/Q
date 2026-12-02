import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import type { User } from 'firebase/auth';
import type { ChatMessage, GameProgress, ScreenId } from '../../data/types';
import { loadCloudSyncModule } from '../../sync/cloudClientLoader';
import {
  clearPendingCloudClearWatermark,
  markChatMessageDelivered,
  mergeIncomingChatMessagesBatch,
  type LocalChatStore,
} from '../../utils/chatStorage';
import type { LocalCloudSyncState } from '../../utils/cloudCrypto';
import { formatCloudErrorMessage } from '../../utils/cloudErrors';
import { loadArchivedChatMessagesFromIdb } from '../../utils/indexedDbArchive';

interface UseCloudChatSyncParams {
  cloudUser: User | null;
  cloudUserRef: MutableRefObject<User | null>;
  cloudState: LocalCloudSyncState;
  cloudStateRef: MutableRefObject<LocalCloudSyncState>;
  hasVaultAccountMismatch: boolean;
  hasVaultAccountMismatchRef: MutableRefObject<boolean>;
  isOnline: boolean;
  isOnlineRef: MutableRefObject<boolean>;
  progress: GameProgress;
  progressRef: MutableRefObject<GameProgress>;
  screenRef: MutableRefObject<ScreenId>;
  chatStore: LocalChatStore;
  setChatStore: Dispatch<SetStateAction<LocalChatStore>>;
  chatStoreRef: MutableRefObject<LocalChatStore>;
  setProgress: Dispatch<SetStateAction<GameProgress>>;
  setUnreadChatCount: Dispatch<SetStateAction<number>>;
  setCloudError: Dispatch<SetStateAction<string | null>>;
  onIncomingChatNotificationRef: MutableRefObject<((count: number) => void) | undefined>;
  onActionFeedbackRef: MutableRefObject<
    ((message: string, tone: 'success' | 'info' | 'warning' | 'error') => void) | undefined
  >;
}

export function useCloudChatSync({
  cloudUser,
  cloudUserRef,
  cloudState,
  cloudStateRef,
  hasVaultAccountMismatch,
  hasVaultAccountMismatchRef,
  isOnline,
  isOnlineRef,
  progress,
  progressRef,
  screenRef,
  chatStore,
  setChatStore,
  chatStoreRef,
  setProgress,
  setUnreadChatCount,
  setCloudError,
  onIncomingChatNotificationRef,
  onActionFeedbackRef,
}: UseCloudChatSyncParams) {
  const [failedCloudChatIds, setFailedCloudChatIds] = useState<string[]>([]);
  const [olderMessages, setOlderMessages] = useState<ChatMessage[]>([]);
  const [hasMoreCloudOlder, setHasMoreCloudOlder] = useState<boolean>(false);
  const [hasMoreArchiveOlder, setHasMoreArchiveOlder] = useState<boolean>(false);
  const [isLoadingOlderMessages, setIsLoadingOlderMessages] = useState<boolean>(false);

  const cloudInflightChatIdsRef = useRef<Set<string>>(new Set());
  const seenIncomingChatIdsRef = useRef<Set<string>>(new Set());
  const clearingCloudWatermarkRef = useRef<number | null>(null);
  const olderMessagesRef = useRef<ChatMessage[]>(olderMessages);
  olderMessagesRef.current = olderMessages;

  // Check if local IndexedDB archive has older messages beyond the 200-item store
  useEffect(() => {
    let cancelled = false;
    const oldestLocal =
      chatStore.messages.length > 0 ? chatStore.messages[0].createdAt : Date.now();
    const clearedAt = Math.max(chatStore.clearedAt, chatStore.pendingCloudClearAt ?? 0);
    void loadArchivedChatMessagesFromIdb(oldestLocal, 1, clearedAt).then((items) => {
      if (!cancelled) {
        setHasMoreArchiveOlder(items.length > 0);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [chatStore.messages, chatStore.clearedAt, chatStore.pendingCloudClearAt]);

  // Reset paginated history when vault or clear watermark changes
  useEffect(() => {
    setOlderMessages([]);
    setHasMoreCloudOlder(false);
  }, [cloudState.vaultId, chatStore.clearedAt]);

  // Live Cloud E2EE Chat subscription
  useEffect(() => {
    if (
      !cloudUser ||
      !cloudState.vaultId ||
      !cloudState.vaultKey ||
      hasVaultAccountMismatch ||
      !progress.roleConfigured ||
      !progress.settings.cloudAutoSyncEnabled
    ) {
      return;
    }

    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    const vaultId = cloudState.vaultId;
    const vaultKey = cloudState.vaultKey;

    void loadCloudSyncModule()
      .then(({ subscribeToCloudChatMessages }) => {
        if (cancelled) return;
        unsubscribe = subscribeToCloudChatMessages(
          vaultId,
          vaultKey,
          (incomingMessages, meta) => {
            if (meta && typeof meta.hasMoreOlder === 'boolean') {
              setHasMoreCloudOlder(meta.hasMoreOlder);
            }
            if (incomingMessages.length === 0) return;
            const knownIds = new Set(chatStoreRef.current.messages.map((m) => m.id));
            const clearedAt = Math.max(
              chatStoreRef.current.clearedAt,
              chatStoreRef.current.pendingCloudClearAt ?? 0
            );
            let newPartnerCount = 0;
            let latestPartnerName: string | null = null;

            setChatStore((prev) => mergeIncomingChatMessagesBatch(prev, incomingMessages));

            for (const msg of incomingMessages) {
              if (msg.senderRole !== progressRef.current.role) {
                const cleanName = msg.senderName.trim().slice(0, 24);
                if (
                  cleanName &&
                  cleanName !== 'الشريك' &&
                  cleanName !== 'الشريكة' &&
                  cleanName !== 'الزوج' &&
                  cleanName !== 'الزوجة'
                ) {
                  latestPartnerName = cleanName;
                }
              }
              if (
                msg.senderRole !== progressRef.current.role &&
                msg.createdAt > clearedAt &&
                !knownIds.has(msg.id) &&
                !seenIncomingChatIdsRef.current.has(msg.id)
              ) {
                if (seenIncomingChatIdsRef.current.size > 600) {
                  seenIncomingChatIdsRef.current.clear();
                }
                seenIncomingChatIdsRef.current.add(msg.id);
                newPartnerCount += 1;
              }
            }
            if (latestPartnerName) {
              const nextName = latestPartnerName;
              setProgress((prev) =>
                prev.partnerSnapshot.partnerName === nextName
                  ? prev
                  : {
                      ...prev,
                      partnerSnapshot: {
                        ...prev.partnerSnapshot,
                        partnerName: nextName,
                      },
                    }
              );
            }
            if (newPartnerCount > 0 && screenRef.current !== 'chat') {
              setUnreadChatCount((c) => c + newPartnerCount);
              onIncomingChatNotificationRef.current?.(newPartnerCount);
            }
          },
          (err) => {
            if (!navigator.onLine) return;
            const rawMsg = err instanceof Error ? err.message : String(err ?? '');
            const lower = rawMsg.toLowerCase();
            if (
              lower.includes('unavailable') ||
              lower.includes('offline') ||
              lower.includes('network')
            ) {
              return;
            }
            setCloudError(
              formatCloudErrorMessage(err, 'تعذّر مزامنة رسائل الدردشة السحابية حالياً.')
            );
          }
        );
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [
    cloudUser,
    cloudState.vaultId,
    cloudState.vaultKey,
    hasVaultAccountMismatch,
    progress.roleConfigured,
    progress.settings.cloudAutoSyncEnabled,
    chatStoreRef,
    onIncomingChatNotificationRef,
    progressRef,
    screenRef,
    setChatStore,
    setCloudError,
    setProgress,
    setUnreadChatCount,
  ]);

  // Flush queued offline cloud chat clear watermark when connectivity returns
  useEffect(() => {
    const pendingClearAt = chatStore.pendingCloudClearAt;
    if (
      !pendingClearAt ||
      !isOnline ||
      !cloudUser ||
      !cloudState.vaultId ||
      !cloudState.vaultKey ||
      hasVaultAccountMismatch ||
      !progress.roleConfigured ||
      clearingCloudWatermarkRef.current === pendingClearAt
    ) {
      return;
    }

    if (
      chatStore.pendingCloudClearVaultId &&
      chatStore.pendingCloudClearVaultId !== cloudState.vaultId
    ) {
      setChatStore((prev) => clearPendingCloudClearWatermark(prev));
      return;
    }

    clearingCloudWatermarkRef.current = pendingClearAt;
    const activeVaultId = cloudState.vaultId;
    void loadCloudSyncModule()
      .then(({ clearCloudChatMessages }) => clearCloudChatMessages(activeVaultId, pendingClearAt))
      .then(() => {
        setChatStore((prev) => clearPendingCloudClearWatermark(prev));
      })
      .catch(() => {
        // Keep watermark to retry on next reconnect
      })
      .finally(() => {
        if (clearingCloudWatermarkRef.current === pendingClearAt) {
          clearingCloudWatermarkRef.current = null;
        }
      });
  }, [
    chatStore.pendingCloudClearAt,
    chatStore.pendingCloudClearVaultId,
    isOnline,
    cloudUser,
    cloudState.vaultId,
    cloudState.vaultKey,
    hasVaultAccountMismatch,
    progress.roleConfigured,
    setChatStore,
  ]);

  // Cloud Chat outbox uploader
  useEffect(() => {
    if (
      !isOnline ||
      !cloudUser ||
      !cloudState.vaultId ||
      !cloudState.vaultKey ||
      hasVaultAccountMismatch ||
      !progress.roleConfigured ||
      !progress.settings.cloudAutoSyncEnabled
    ) {
      return;
    }

    const activeClearedAt = Math.max(chatStore.clearedAt, chatStore.pendingCloudClearAt ?? 0);
    const pendingToUpload = chatStore.messages.filter(
      (m) =>
        m.createdAt > activeClearedAt &&
        (m.pendingCloudUpload ||
          m.deliveredVia === 'local' ||
          m.deliveredVia === 'nearby') &&
        m.senderRole === progress.role &&
        !(m.media && !m.media.dataUrl) &&
        !cloudInflightChatIdsRef.current.has(m.id) &&
        !failedCloudChatIds.includes(m.id)
    );
    if (pendingToUpload.length === 0) return;

    const activeVaultId = cloudState.vaultId;
    const activeVaultKey = cloudState.vaultKey;

    for (const msg of pendingToUpload) {
      cloudInflightChatIdsRef.current.add(msg.id);
      void loadCloudSyncModule()
        .then(({ pushEncryptedChatMessageToCloud }) =>
          pushEncryptedChatMessageToCloud(cloudUser, activeVaultId, activeVaultKey, msg)
        )
        .then(() => {
          setFailedCloudChatIds((prev) => prev.filter((id) => id !== msg.id));
          setChatStore((prev) => markChatMessageDelivered(prev, msg.id, 'cloud'));
        })
        .catch(() => {
          if (navigator.onLine) {
            setFailedCloudChatIds((prev) => (prev.includes(msg.id) ? prev : [...prev, msg.id]));
          }
        })
        .finally(() => {
          cloudInflightChatIdsRef.current.delete(msg.id);
        });
    }
  }, [
    isOnline,
    cloudUser,
    cloudState.vaultId,
    cloudState.vaultKey,
    hasVaultAccountMismatch,
    progress.roleConfigured,
    progress.role,
    progress.settings.cloudAutoSyncEnabled,
    chatStore.messages,
    chatStore.clearedAt,
    chatStore.pendingCloudClearAt,
    failedCloudChatIds,
    setChatStore,
  ]);

  // Automatic 12s retry timer for failed cloud chat uploads
  useEffect(() => {
    if (
      failedCloudChatIds.length === 0 ||
      !isOnline ||
      !cloudUser ||
      !cloudState.vaultId ||
      !cloudState.vaultKey ||
      hasVaultAccountMismatch ||
      !progress.roleConfigured ||
      !progress.settings.cloudAutoSyncEnabled
    ) {
      return;
    }

    const activeVaultId = cloudState.vaultId;
    const activeVaultKey = cloudState.vaultKey;
    const timer = window.setTimeout(() => {
      const activeClearedAt = Math.max(
        chatStoreRef.current.clearedAt,
        chatStoreRef.current.pendingCloudClearAt ?? 0
      );
      const retryQueue = chatStoreRef.current.messages.filter(
        (m) =>
          m.createdAt > activeClearedAt &&
          failedCloudChatIds.includes(m.id) &&
          m.pendingCloudUpload &&
          m.senderRole === progressRef.current.role &&
          !(m.media && !m.media.dataUrl) &&
          !cloudInflightChatIdsRef.current.has(m.id)
      );
      for (const msg of retryQueue) {
        cloudInflightChatIdsRef.current.add(msg.id);
        void loadCloudSyncModule()
          .then(({ pushEncryptedChatMessageToCloud }) =>
            pushEncryptedChatMessageToCloud(cloudUser, activeVaultId, activeVaultKey, msg)
          )
          .then(() => {
            setFailedCloudChatIds((prev) => prev.filter((id) => id !== msg.id));
            setChatStore((prev) => markChatMessageDelivered(prev, msg.id, 'cloud'));
          })
          .catch(() => {
            // Keep failed status so user can trigger manual retry
          })
          .finally(() => {
            cloudInflightChatIdsRef.current.delete(msg.id);
          });
      }
    }, 12_000);

    return () => window.clearTimeout(timer);
  }, [
    failedCloudChatIds,
    isOnline,
    cloudUser,
    cloudState.vaultId,
    cloudState.vaultKey,
    hasVaultAccountMismatch,
    progress.roleConfigured,
    progress.settings.cloudAutoSyncEnabled,
    chatStoreRef,
    progressRef,
    setChatStore,
  ]);

  const handleLoadOlderMessages = useCallback(async () => {
    if (isLoadingOlderMessages) return;
    setIsLoadingOlderMessages(true);
    try {
      const combinedExisting = [...olderMessagesRef.current, ...chatStoreRef.current.messages];
      const oldestCursor = combinedExisting.reduce(
        (minTs, m) => Math.min(minTs, m.createdAt),
        Date.now()
      );
      const clearedAt = Math.max(
        chatStoreRef.current.clearedAt,
        chatStoreRef.current.pendingCloudClearAt ?? 0
      );

      let loadedBatch: ChatMessage[] = [];
      const user = cloudUserRef.current;
      const curCloud = cloudStateRef.current;
      if (
        user &&
        curCloud.vaultId &&
        curCloud.vaultKey &&
        !hasVaultAccountMismatchRef.current &&
        isOnlineRef.current &&
        hasMoreCloudOlder
      ) {
        const { fetchOlderCloudChatMessages } = await loadCloudSyncModule();
        const res = await fetchOlderCloudChatMessages(
          curCloud.vaultId,
          curCloud.vaultKey,
          oldestCursor,
          100
        );
        loadedBatch = res.messages.filter((m) => m.createdAt > clearedAt);
        setHasMoreCloudOlder(res.hasMore);
      }

      if (loadedBatch.length === 0 && hasMoreArchiveOlder) {
        const archived = await loadArchivedChatMessagesFromIdb(oldestCursor, 100, clearedAt);
        loadedBatch = archived.filter((m) => m.createdAt > clearedAt);
        if (archived.length < 100) {
          setHasMoreArchiveOlder(false);
        }
      }

      if (loadedBatch.length > 0) {
        setOlderMessages((prev) => {
          const map = new Map<string, ChatMessage>();
          for (const item of [...loadedBatch, ...prev]) {
            map.set(item.id, item);
          }
          const knownActiveIds = new Set(chatStoreRef.current.messages.map((m) => m.id));
          return Array.from(map.values())
            .filter((m) => !knownActiveIds.has(m.id))
            .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
        });
      }
    } catch (err) {
      onActionFeedbackRef.current?.(
        formatCloudErrorMessage(err, 'تعذّر تحميل الرسائل الأقدم حالياً.'),
        'warning'
      );
    } finally {
      setIsLoadingOlderMessages(false);
    }
  }, [
    isLoadingOlderMessages,
    hasMoreCloudOlder,
    hasMoreArchiveOlder,
    chatStoreRef,
    cloudUserRef,
    cloudStateRef,
    hasVaultAccountMismatchRef,
    isOnlineRef,
    onActionFeedbackRef,
  ]);

  const handleRetryCloudChatMessage = useCallback(
    async (messageId: string) => {
      const user = cloudUserRef.current;
      const currentCloud = cloudStateRef.current;
      if (!user || !currentCloud.vaultId || !currentCloud.vaultKey) {
        onActionFeedbackRef.current?.(
          'يرجى ربط الخزنة السحابية وتسجيل الدخول أولاً لإرسال الرسالة سحابياً.',
          'warning'
        );
        return;
      }
      if (hasVaultAccountMismatchRef.current) {
        onActionFeedbackRef.current?.(
          'الحساب النشط يختلف عن حساب الخزنة المرتبطة؛ راجع إعدادات المزامنة.',
          'warning'
        );
        return;
      }
      if (!isOnlineRef.current) {
        onActionFeedbackRef.current?.(
          'لا يتوفر اتصال بالإنترنت حالياً؛ ستُرفع الرسالة تلقائياً عند عودة الشبكة.',
          'warning'
        );
        return;
      }
      const targetMsg = chatStoreRef.current.messages.find((m) => m.id === messageId);
      if (
        !targetMsg ||
        (!targetMsg.pendingCloudUpload && targetMsg.deliveredVia !== 'local') ||
        cloudInflightChatIdsRef.current.has(messageId)
      ) {
        return;
      }
      if (targetMsg.media && !targetMsg.media.dataUrl) {
        onActionFeedbackRef.current?.(
          'تعذّر استعادة بيانات المرفق محلياً لإعادة رفعه.',
          'warning'
        );
        return;
      }
      cloudInflightChatIdsRef.current.add(messageId);
      try {
        const { pushEncryptedChatMessageToCloud } = await loadCloudSyncModule();
        await pushEncryptedChatMessageToCloud(
          user,
          currentCloud.vaultId,
          currentCloud.vaultKey,
          targetMsg
        );
        setFailedCloudChatIds((prev) => prev.filter((id) => id !== messageId));
        setChatStore((prev) => markChatMessageDelivered(prev, messageId, 'cloud'));
      } catch (err) {
        setFailedCloudChatIds((prev) => (prev.includes(messageId) ? prev : [...prev, messageId]));
        onActionFeedbackRef.current?.(
          formatCloudErrorMessage(err, 'تعذّر إعادة إرسال الرسالة الآن؛ يرجى المحاولة مجدداً.'),
          'error'
        );
      } finally {
        cloudInflightChatIdsRef.current.delete(messageId);
      }
    },
    [
      chatStoreRef,
      cloudStateRef,
      cloudUserRef,
      hasVaultAccountMismatchRef,
      isOnlineRef,
      onActionFeedbackRef,
      setChatStore,
    ]
  );

  const clearSeenChatIds = useCallback(() => {
    seenIncomingChatIdsRef.current.clear();
  }, []);

  const resetOlderMessages = useCallback(() => {
    setOlderMessages([]);
    setHasMoreCloudOlder(false);
  }, []);

  return {
    failedCloudChatIds,
    setFailedCloudChatIds,
    olderMessages,
    hasMoreOlderMessages: hasMoreCloudOlder || hasMoreArchiveOlder,
    isLoadingOlderMessages,
    handleLoadOlderMessages,
    handleRetryCloudChatMessage,
    clearSeenChatIds,
    resetOlderMessages,
  };
}
