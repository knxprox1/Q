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
import type { GameProgress } from '../../data/types';
import { getSharedStateUpdatedAt, mergeIncomingSharedState } from '../../game/engine';
import { loadCloudSyncModule } from '../../sync/cloudClientLoader';
import { clearLocalChatHistory, type LocalChatStore } from '../../utils/chatStorage';
import type { LocalCloudSyncState } from '../../utils/cloudCrypto';
import { clearArchivedChatMessagesUpToFromIdb } from '../../utils/indexedDbArchive';

interface UseCloudSharedStateSyncParams {
  cloudUser: User | null;
  cloudState: LocalCloudSyncState;
  hasVaultAccountMismatch: boolean;
  isOnline: boolean;
  progress: GameProgress;
  progressRef: MutableRefObject<GameProgress>;
  setProgress: Dispatch<SetStateAction<GameProgress>>;
  chatClearedAt: number;
  chatStoreRef: MutableRefObject<LocalChatStore>;
  setChatStore: Dispatch<SetStateAction<LocalChatStore>>;
  setUnreadChatCount: Dispatch<SetStateAction<number>>;
  onRemoteChatCleared?: () => void;
  onResetOlderMessages?: () => void;
}

function isPermissionDeniedError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();
  return lower.includes('permission-denied') || lower.includes('missing or insufficient permissions');
}

export function useCloudSharedStateSync({
  cloudUser,
  cloudState,
  hasVaultAccountMismatch,
  isOnline,
  progress,
  progressRef,
  setProgress,
  chatClearedAt,
  chatStoreRef,
  setChatStore,
  setUnreadChatCount,
  onRemoteChatCleared,
  onResetOlderMessages,
}: UseCloudSharedStateSyncParams) {
  const [sharedPendingAt, setSharedPendingAt] = useState<number>(0);
  const [remoteChannelBlocked, setRemoteChannelBlocked] = useState<boolean>(false);
  const lastPushedSharedAtRef = useRef<number>(0);
  const lastReactionsUpdatedAtRef = useRef<number>(0);
  const onRemoteChatClearedRef = useRef(onRemoteChatCleared);
  onRemoteChatClearedRef.current = onRemoteChatCleared;
  const onResetOlderMessagesRef = useRef(onResetOlderMessages);
  onResetOlderMessagesRef.current = onResetOlderMessages;

  // Reset permission block flag when vault or user changes
  useEffect(() => {
    setRemoteChannelBlocked(false);
    lastPushedSharedAtRef.current = 0;
  }, [cloudUser?.uid, cloudState.vaultId]);

  const markSharedStateUploadPending = useCallback((updatedAt = Date.now()) => {
    lastReactionsUpdatedAtRef.current = Math.max(lastReactionsUpdatedAtRef.current, updatedAt);
    setSharedPendingAt((prev) => Math.max(prev, updatedAt));
  }, []);

  // Subscribe to partner's sharedState doc in Firestore
  useEffect(() => {
    if (
      remoteChannelBlocked ||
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
    const role = progress.role;

    void loadCloudSyncModule()
      .then(({ subscribeToVaultSharedStates }) => {
        if (cancelled) return;
        unsubscribe = subscribeToVaultSharedStates(
          vaultId,
          vaultKey,
          role,
          (incoming) => {
            setProgress((prev) => mergeIncomingSharedState(prev, incoming));
            const remoteClearAt = incoming.chatClearedAt ?? 0;
            if (remoteClearAt > chatStoreRef.current.clearedAt) {
              const hadVisibleMessages = chatStoreRef.current.messages.length > 0;
              setChatStore((prev) => clearLocalChatHistory(prev, remoteClearAt));
              void clearArchivedChatMessagesUpToFromIdb(remoteClearAt);
              onResetOlderMessagesRef.current?.();
              setUnreadChatCount(0);
              if (hadVisibleMessages) {
                onRemoteChatClearedRef.current?.();
              }
            }
          },
          (err) => {
            if (isPermissionDeniedError(err)) {
              // Graceful degradation when remote Firestore rules haven't deployed /sharedState/ yet
              setRemoteChannelBlocked(true);
            }
          }
        );
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [
    remoteChannelBlocked,
    cloudUser,
    cloudState.vaultId,
    cloudState.vaultKey,
    hasVaultAccountMismatch,
    progress.roleConfigured,
    progress.role,
    progress.settings.cloudAutoSyncEnabled,
    setProgress,
    chatStoreRef,
    setChatStore,
    setUnreadChatCount,
  ]);

  // Debounced upload of own interactive mode progress + reactions + chatClearedAt to /sharedState/{role}
  useEffect(() => {
    if (
      remoteChannelBlocked ||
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

    const computedAt = getSharedStateUpdatedAt(progress);
    const targetWatermark = Math.max(computedAt, sharedPendingAt, chatClearedAt);
    if (targetWatermark <= 0 || targetWatermark <= lastPushedSharedAtRef.current) {
      return;
    }

    let cancelled = false;
    const vaultId = cloudState.vaultId;
    const vaultKey = cloudState.vaultKey;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      void loadCloudSyncModule()
        .then(({ pushEncryptedSharedStateToCloud }) =>
          pushEncryptedSharedStateToCloud(
            cloudUser,
            progressRef.current,
            vaultId,
            vaultKey,
            Math.max(lastReactionsUpdatedAtRef.current, targetWatermark),
            chatStoreRef.current.clearedAt
          )
        )
        .then((pushedAt) => {
          if (cancelled) return;
          lastPushedSharedAtRef.current = Math.max(lastPushedSharedAtRef.current, pushedAt);
        })
        .catch((err) => {
          if (cancelled) return;
          if (isPermissionDeniedError(err)) {
            setRemoteChannelBlocked(true);
          }
        });
    }, 700);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    remoteChannelBlocked,
    isOnline,
    cloudUser,
    cloudState.vaultId,
    cloudState.vaultKey,
    hasVaultAccountMismatch,
    progress,
    sharedPendingAt,
    chatClearedAt,
    progressRef,
    chatStoreRef,
  ]);

  return {
    markSharedStateUploadPending,
  };
}
