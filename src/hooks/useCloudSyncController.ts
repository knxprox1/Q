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
import type { DeviceRole, GameProgress, ScreenId } from '../data/types';
import {
  applyIncomingPartnerSnapshot,
  shouldAcceptPartnerSnapshotUpdate,
} from '../game/engine';
import { type AuthProviderAdapter } from '../sync/authAdapter';
import {
  getCapacitorLaunchUrl,
  isCapacitorNative,
  registerCapacitorAppUrlOpenListener,
} from '../sync/capacitorBridge';
import { loadAuthAdapterModule, loadCloudSyncModule } from '../sync/cloudClientLoader';
import type { CloudSyncStatus } from '../sync/cloudSync';
import {
  clearPendingCloudClearWatermark,
  type LocalChatStore,
} from '../utils/chatStorage';
import {
  clearCloudSyncState,
  createInitialCloudSyncState,
  extractInviteCodeFromUrl,
  loadCloudSyncState,
  parseCloudInviteCode,
  saveCloudSyncState,
  type LocalCloudSyncState,
} from '../utils/cloudCrypto';
import { formatCloudErrorMessage } from '../utils/cloudErrors';
import { useCloudChatSync } from './cloud/useCloudChatSync';
import { useCloudSharedStateSync } from './cloud/useCloudSharedStateSync';

const CLOUD_ACTIVE_HINT_KEY = 'layali_alward_cloud_active';

function hasCloudBootHint(state: LocalCloudSyncState, inviteCode: string | null): boolean {
  if (state.vaultId || state.accountUid || state.pendingProfileReset || inviteCode) {
    return true;
  }
  try {
    return (
      typeof window !== 'undefined' &&
      Boolean(window.localStorage?.getItem(CLOUD_ACTIVE_HINT_KEY))
    );
  } catch {
    return false;
  }
}

function setCloudActiveHint(active: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (active) {
      window.localStorage.setItem(CLOUD_ACTIVE_HINT_KEY, '1');
    } else {
      window.localStorage.removeItem(CLOUD_ACTIVE_HINT_KEY);
    }
  } catch {
    // Ignore storage hint errors cleanly
  }
}

interface UseCloudSyncControllerParams {
  progress: GameProgress;
  setProgress: Dispatch<SetStateAction<GameProgress>>;
  progressRef: MutableRefObject<GameProgress>;
  screenRef: MutableRefObject<ScreenId>;
  isLocked: boolean;
  chatStore: LocalChatStore;
  setChatStore: Dispatch<SetStateAction<LocalChatStore>>;
  chatStoreRef: MutableRefObject<LocalChatStore>;
  setUnreadChatCount: Dispatch<SetStateAction<number>>;
  markUpdatedSetsFromDiff: (
    prevAnswers: Record<string, Record<string, string[]>>,
    nextAnswers: Record<string, Record<string, string[]>>
  ) => void;
  setAppModal: Dispatch<SetStateAction<'none' | 'settings' | 'sync'>>;
  syncModalOpen?: boolean;
  authAdapter?: AuthProviderAdapter;
  onIncomingChatNotification?: (count: number) => void;
  onRemoteChatCleared?: () => void;
  onPartnerJoined?: () => void;
  onActionFeedback?: (
    message: string,
    tone: 'success' | 'info' | 'warning' | 'error'
  ) => void;
}

function extractInviteCodeFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  return extractInviteCodeFromUrl(window.location.href);
}

function scrubInviteFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const cleanUrl = new URL(window.location.href);
    let dirty = false;

    if (cleanUrl.searchParams.has('joinVault')) {
      cleanUrl.searchParams.delete('joinVault');
      dirty = true;
    }

    if (cleanUrl.hash && cleanUrl.hash.includes('joinVault=')) {
      const hashParams = new URLSearchParams(cleanUrl.hash.slice(1));
      if (hashParams.has('joinVault')) {
        hashParams.delete('joinVault');
        const nextHash = hashParams.toString();
        cleanUrl.hash = nextHash ? `#${nextHash}` : '';
        dirty = true;
      }
    }

    if (dirty) {
      window.history.replaceState(
        window.history.state,
        '',
        cleanUrl.pathname + cleanUrl.search + cleanUrl.hash
      );
    }
  } catch {
    // Ignore URL cleanup errors cleanly
  }
}

export function useCloudSyncController({
  progress,
  setProgress,
  progressRef,
  screenRef,
  isLocked,
  chatStore,
  setChatStore,
  chatStoreRef,
  setUnreadChatCount,
  markUpdatedSetsFromDiff,
  setAppModal,
  syncModalOpen = false,
  authAdapter: providedAuthAdapter,
  onIncomingChatNotification,
  onRemoteChatCleared,
  onPartnerJoined,
  onActionFeedback,
}: UseCloudSyncControllerParams) {
  const [resolvedAuthAdapter, setResolvedAuthAdapter] = useState<AuthProviderAdapter | null>(
    () => providedAuthAdapter ?? null
  );
  const [cloudUser, setCloudUser] = useState<User | null>(
    () => providedAuthAdapter?.getCurrentUser() ?? null
  );
  const [cloudState, setCloudState] = useState<LocalCloudSyncState>(() => loadCloudSyncState());
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>(() =>
    providedAuthAdapter?.getCurrentUser() ? 'unlinked' : 'signed-out'
  );
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudNotice, setCloudNotice] = useState<string | null>(null);
  const [serverExistingVaultId, setServerExistingVaultId] = useState<string | null>(null);
  const [cloudPartnerJoined, setCloudPartnerJoined] = useState<boolean>(false);
  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(() =>
    extractInviteCodeFromLocation()
  );
  const [cloudRuntimeRequested, setCloudRuntimeRequested] = useState<boolean>(() =>
    Boolean(providedAuthAdapter) ||
    syncModalOpen ||
    hasCloudBootHint(loadCloudSyncState(), extractInviteCodeFromLocation())
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const handledInviteAutoOpenRef = useRef<boolean>(false);
  const pendingProfileResetInflightRef = useRef<boolean>(false);
  const prevPartnerJoinedRef = useRef<boolean>(false);
  const vaultSnapshotInitializedRef = useRef<boolean>(false);
  const onIncomingChatNotificationRef = useRef(onIncomingChatNotification);
  onIncomingChatNotificationRef.current = onIncomingChatNotification;
  const onPartnerJoinedRef = useRef(onPartnerJoined);
  onPartnerJoinedRef.current = onPartnerJoined;
  const onActionFeedbackRef = useRef(onActionFeedback);
  onActionFeedbackRef.current = onActionFeedback;
  const cloudUserRef = useRef<User | null>(cloudUser);
  cloudUserRef.current = cloudUser;
  const cloudStateRef = useRef<LocalCloudSyncState>(cloudState);
  cloudStateRef.current = cloudState;
  const isOnlineRef = useRef<boolean>(isOnline);
  isOnlineRef.current = isOnline;

  const hasVaultAccountMismatch = Boolean(
    cloudUser &&
      cloudState.vaultId &&
      cloudState.accountUid &&
      cloudUser.uid !== cloudState.accountUid
  );
  const hasVaultAccountMismatchRef = useRef<boolean>(hasVaultAccountMismatch);
  hasVaultAccountMismatchRef.current = hasVaultAccountMismatch;

  const didMountCloudRef = useRef(false);
  const skipNextCloudPersistRef = useRef(false);

  const chatSync = useCloudChatSync({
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
  });
  const { clearSeenChatIds, resetOlderMessages } = chatSync;

  const sharedSync = useCloudSharedStateSync({
    cloudUser,
    cloudState,
    hasVaultAccountMismatch,
    isOnline,
    progress,
    progressRef,
    setProgress,
    chatClearedAt: chatStore.clearedAt,
    chatStoreRef,
    setChatStore,
    setUnreadChatCount,
    onRemoteChatCleared,
    onResetOlderMessages: resetOlderMessages,
  });

  useEffect(() => {
    if (!didMountCloudRef.current) {
      didMountCloudRef.current = true;
      return;
    }
    if (skipNextCloudPersistRef.current) {
      skipNextCloudPersistRef.current = false;
      return;
    }
    saveCloudSyncState(cloudState);
  }, [cloudState]);

  // Immediately scrub any #joinVault= / ?joinVault= secret from URL bar on boot or hash/deep-link navigation
  useEffect(() => {
    scrubInviteFromUrl();
    if (typeof window === 'undefined') return;

    const acceptIncomingUrl = (rawUrl: string) => {
      const incoming = extractInviteCodeFromUrl(rawUrl);
      if (incoming) {
        handledInviteAutoOpenRef.current = false;
        setPendingInviteCode(incoming);
        scrubInviteFromUrl();
      }
    };

    const onHashChange = () => {
      const incoming = extractInviteCodeFromLocation();
      if (incoming) {
        handledInviteAutoOpenRef.current = false;
        setPendingInviteCode(incoming);
        scrubInviteFromUrl();
      }
    };
    window.addEventListener('hashchange', onHashChange);

    void getCapacitorLaunchUrl().then((launchUrl) => {
      if (launchUrl) {
        acceptIncomingUrl(launchUrl);
      }
    });
    const unsubDeepLink = registerCapacitorAppUrlOpenListener(acceptIncomingUrl);

    return () => {
      window.removeEventListener('hashchange', onHashChange);
      unsubDeepLink();
    };
  }, []);

  const handleDismissPendingInvite = useCallback(() => {
    setPendingInviteCode(null);
    scrubInviteFromUrl();
  }, []);

  const handleDismissCloudNotice = useCallback(() => {
    setCloudNotice(null);
  }, []);

  const clearCloudError = useCallback(() => {
    setCloudError(null);
  }, []);

  // Auto-open PartnerSyncModal once when arriving via ?joinVault= invite link
  useEffect(() => {
    if (
      !pendingInviteCode ||
      handledInviteAutoOpenRef.current ||
      !progress.roleConfigured ||
      isLocked
    ) {
      return;
    }
    const parsedIncoming = parseCloudInviteCode(pendingInviteCode);
    if (parsedIncoming && cloudState.vaultId && parsedIncoming.vaultId === cloudState.vaultId) {
      handledInviteAutoOpenRef.current = true;
      handleDismissPendingInvite();
      return;
    }
    handledInviteAutoOpenRef.current = true;
    setAppModal('sync');
  }, [
    pendingInviteCode,
    progress.roleConfigured,
    isLocked,
    cloudState.vaultId,
    handleDismissPendingInvite,
    setAppModal,
  ]);

  const markCloudUploadPending = useCallback(() => {
    setCloudState((prev) => {
      if (!prev.vaultId || !prev.vaultKey || prev.pendingUpload) return prev;
      return { ...prev, pendingUpload: true };
    });
  }, []);

  // Track device internet connectivity
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncNetworkState = () => {
      setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    };
    window.addEventListener('online', syncNetworkState);
    window.addEventListener('offline', syncNetworkState);
    return () => {
      window.removeEventListener('online', syncNetworkState);
      window.removeEventListener('offline', syncNetworkState);
    };
  }, []);

  const ensureAuthAdapterLoaded = useCallback(async (): Promise<AuthProviderAdapter> => {
    if (resolvedAuthAdapter) return resolvedAuthAdapter;
    setCloudRuntimeRequested(true);
    const mod = await loadAuthAdapterModule();
    setResolvedAuthAdapter(mod.defaultAuthAdapter);
    return mod.defaultAuthAdapter;
  }, [resolvedAuthAdapter]);

  useEffect(() => {
    if (
      syncModalOpen ||
      pendingInviteCode ||
      cloudState.vaultId ||
      cloudState.accountUid ||
      cloudState.pendingProfileReset
    ) {
      setCloudRuntimeRequested(true);
    }
  }, [
    syncModalOpen,
    pendingInviteCode,
    cloudState.vaultId,
    cloudState.accountUid,
    cloudState.pendingProfileReset,
  ]);

  useEffect(() => {
    if (providedAuthAdapter) {
      setResolvedAuthAdapter(providedAuthAdapter);
      return;
    }
    if (!cloudRuntimeRequested || resolvedAuthAdapter) return;
    let cancelled = false;
    void loadAuthAdapterModule()
      .then((mod) => {
        if (!cancelled) {
          setResolvedAuthAdapter(mod.defaultAuthAdapter);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [providedAuthAdapter, cloudRuntimeRequested, resolvedAuthAdapter]);

  // Listen to Auth state (including redirect fallback) & ensure user profile document once runtime loads
  useEffect(() => {
    if (!resolvedAuthAdapter) return;
    let active = true;
    void resolvedAuthAdapter.consumeRedirectResult().catch((err) => {
      if (!active) return;
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      setCloudError(
        'تعذّر إتمام تسجيل الدخول بحساب Google بعد إعادة التوجيه؛ يرجى المحاولة مجدداً.'
      );
    });

    const unsubscribe = resolvedAuthAdapter.onAuthChange((user) => {
      setCloudUser(user);
      setCloudActiveHint(Boolean(user));
      if (!user) {
        setCloudStatus('signed-out');
        setCloudError(null);
        setServerExistingVaultId(null);
        clearSeenChatIds();
        return;
      }
      const curCloud = cloudStateRef.current;
      const isAccountMismatch = Boolean(
        curCloud.vaultId && curCloud.accountUid && user.uid !== curCloud.accountUid
      );
      if (progressRef.current.roleConfigured && navigator.onLine) {
        void loadCloudSyncModule()
          .then(({ ensureUserCloudProfile }) =>
            ensureUserCloudProfile(
              user,
              progressRef.current,
              isAccountMismatch ? null : curCloud.vaultId,
              { forceResetRole: curCloud.pendingProfileReset }
            )
          )
          .then((resolvedVaultId) => {
            if (cloudStateRef.current.pendingProfileReset) {
              setCloudState((prev) =>
                prev.pendingProfileReset ? { ...prev, pendingProfileReset: false } : prev
              );
            }
            if (!cloudStateRef.current.vaultId && resolvedVaultId) {
              setServerExistingVaultId(resolvedVaultId);
            } else {
              setServerExistingVaultId(null);
            }
          })
          .catch((err) => {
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
              formatCloudErrorMessage(err, 'تعذّر التحقق من ملف المزامنة السحابية حالياً.')
            );
          });
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [resolvedAuthAdapter, clearSeenChatIds, progressRef]);

  // Automatically reconcile pendingProfileReset once an already-signed-in user regains internet
  useEffect(() => {
    if (
      !isOnline ||
      !cloudUser ||
      !cloudState.pendingProfileReset ||
      !progress.roleConfigured ||
      pendingProfileResetInflightRef.current
    ) {
      return;
    }
    pendingProfileResetInflightRef.current = true;
    const targetVaultId = hasVaultAccountMismatchRef.current ? null : cloudState.vaultId;
    void loadCloudSyncModule()
      .then(({ ensureUserCloudProfile }) =>
        ensureUserCloudProfile(cloudUser, progressRef.current, targetVaultId, {
          forceResetRole: true,
        })
      )
      .then((resolvedVaultId) => {
        setCloudState((prev) =>
          prev.pendingProfileReset ? { ...prev, pendingProfileReset: false } : prev
        );
        if (!cloudStateRef.current.vaultId && resolvedVaultId) {
          setServerExistingVaultId(resolvedVaultId);
        } else {
          setServerExistingVaultId(null);
        }
      })
      .catch(() => {
        // Keep pendingProfileReset true to retry on next reconnect/auth refresh
      })
      .finally(() => {
        pendingProfileResetInflightRef.current = false;
      });
  }, [
    isOnline,
    cloudUser,
    cloudState.pendingProfileReset,
    cloudState.vaultId,
    progress.roleConfigured,
    progressRef,
  ]);

  // Auto-upload local encrypted changes whenever internet connection is available
  useEffect(() => {
    if (!cloudUser) {
      setCloudStatus('signed-out');
      return;
    }
    if (!cloudState.vaultId || !cloudState.vaultKey || hasVaultAccountMismatch) {
      setCloudStatus('unlinked');
      return;
    }
    if (!progress.settings.cloudAutoSyncEnabled) {
      setCloudStatus(cloudState.pendingUpload ? 'offline-pending' : 'synced');
      return;
    }
    if (!isOnline) {
      setCloudStatus('offline-pending');
      return;
    }

    const wifeNeedsUpload =
      progress.role === 'wife' &&
      (cloudState.pendingUpload ||
        (progress.modeProgress.questions.updatedAt ?? 0) >
          (cloudState.lastCloudSyncedAt ?? 0));

    if (!wifeNeedsUpload && !cloudState.pendingUpload) {
      setCloudStatus((prev) => (prev === 'syncing' ? prev : 'synced'));
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      setCloudStatus('syncing');
      setCloudError(null);
      void loadCloudSyncModule()
        .then(({ pushEncryptedSnapshotToCloud }) =>
          pushEncryptedSnapshotToCloud(
            cloudUser,
            progressRef.current,
            cloudState.vaultId!,
            cloudState.vaultKey!
          )
        )
        .then(() => {
          if (cancelled) return;
          setCloudState((prev) => ({
            ...prev,
            accountUid: prev.accountUid ?? cloudUser.uid,
            pendingUpload: false,
            lastCloudSyncedAt: Date.now(),
          }));
          setCloudStatus('synced');
        })
        .catch((err) => {
          if (cancelled) return;
          if (!navigator.onLine) {
            setCloudStatus('offline-pending');
            return;
          }
          setCloudStatus('error');
          setCloudError(
            formatCloudErrorMessage(err, 'تعذّر رفع التحديثات إلى الخزنة السحابية')
          );
        });
    }, 650);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    isOnline,
    cloudUser,
    cloudState.vaultId,
    cloudState.vaultKey,
    cloudState.pendingUpload,
    cloudState.lastCloudSyncedAt,
    hasVaultAccountMismatch,
    progress.settings.cloudAutoSyncEnabled,
    progress.role,
    progress.modeProgress.questions.updatedAt,
    progress.playerName,
    progressRef,
  ]);

  // Live Firestore subscription so both Wife and Husband track vault partner status & encrypted snapshots
  useEffect(() => {
    if (
      !cloudUser ||
      !cloudState.vaultId ||
      !cloudState.vaultKey ||
      hasVaultAccountMismatch ||
      !progress.roleConfigured ||
      !progress.settings.cloudAutoSyncEnabled
    ) {
      vaultSnapshotInitializedRef.current = false;
      prevPartnerJoinedRef.current = false;
      if (!cloudState.vaultId || hasVaultAccountMismatch) {
        setCloudPartnerJoined(false);
      }
      return;
    }

    vaultSnapshotInitializedRef.current = false;
    prevPartnerJoinedRef.current = false;

    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    const vaultId = cloudState.vaultId;
    const vaultKey = cloudState.vaultKey;

    void loadCloudSyncModule()
      .then(({ subscribeToCoupleCloudVault }) => {
        if (cancelled) return;
        unsubscribe = subscribeToCoupleCloudVault(
          vaultId,
          vaultKey,
          ({ vault, decryptedSnapshot }) => {
            const bothJoined = Boolean(vault.wifeUid && vault.husbandUid);
            if (vaultSnapshotInitializedRef.current && !prevPartnerJoinedRef.current && bothJoined) {
              onPartnerJoinedRef.current?.();
            }
            vaultSnapshotInitializedRef.current = true;
            prevPartnerJoinedRef.current = bothJoined;
            setCloudPartnerJoined(bothJoined);

            if (progressRef.current.role === 'wife') {
              if (!cloudStateRef.current.accountUid) {
                setCloudState((prev) =>
                  prev.accountUid === cloudUser.uid ? prev : { ...prev, accountUid: cloudUser.uid }
                );
              }
              const incomingHusbandName = vault.husbandName?.trim();
              const isMaskedDefault = incomingHusbandName === 'الشريك';
              if (incomingHusbandName) {
                setProgress((prev) => {
                  if (
                    (isMaskedDefault && prev.partnerSnapshot.partnerName.trim().length > 0) ||
                    prev.partnerSnapshot.partnerName === incomingHusbandName
                  ) {
                    return prev;
                  }
                  return {
                    ...prev,
                    partnerSnapshot: {
                      ...prev.partnerSnapshot,
                      partnerName: incomingHusbandName.slice(0, 24),
                    },
                  };
                });
              }
              if (isOnlineRef.current) {
                setCloudStatus('synced');
              }
              return;
            }

            if (progressRef.current.role === 'husband') {
              if (decryptedSnapshot) {
                const shouldApplyRevision = shouldAcceptPartnerSnapshotUpdate(
                  progressRef.current.partnerSnapshot,
                  decryptedSnapshot.updatedAt,
                  decryptedSnapshot.answersBySet,
                  decryptedSnapshot.completedSetIds
                );
                if (shouldApplyRevision) {
                  markUpdatedSetsFromDiff(
                    progressRef.current.partnerSnapshot.answersBySet,
                    decryptedSnapshot.answersBySet
                  );
                  setProgress((prev) => {
                    if (
                      !shouldAcceptPartnerSnapshotUpdate(
                        prev.partnerSnapshot,
                        decryptedSnapshot.updatedAt,
                        decryptedSnapshot.answersBySet,
                        decryptedSnapshot.completedSetIds
                      )
                    ) {
                      return prev;
                    }
                    return applyIncomingPartnerSnapshot(prev, {
                      partnerName:
                        decryptedSnapshot.playerName ||
                        vault.wifeName ||
                        prev.partnerSnapshot.partnerName,
                      answersBySet: decryptedSnapshot.answersBySet,
                      completedSetIds: decryptedSnapshot.completedSetIds,
                      pairedDeviceId:
                        vault.sourceDeviceId || prev.partnerSnapshot.pairedDeviceId,
                      pairedDeviceLabel:
                        decryptedSnapshot.playerName ||
                        vault.wifeName ||
                        prev.partnerSnapshot.pairedDeviceLabel,
                      syncedAt: decryptedSnapshot.updatedAt,
                    });
                  });
                  setCloudState((prev) => ({
                    ...prev,
                    accountUid: prev.accountUid ?? cloudUser.uid,
                    lastCloudSyncedAt: Date.now(),
                  }));
                } else {
                  setProgress((prev) => {
                    const nextName =
                      decryptedSnapshot.playerName || prev.partnerSnapshot.partnerName;
                    const nextDeviceId =
                      vault.sourceDeviceId || prev.partnerSnapshot.pairedDeviceId;
                    const nextDeviceLabel =
                      decryptedSnapshot.playerName || prev.partnerSnapshot.pairedDeviceLabel;
                    if (
                      nextName === prev.partnerSnapshot.partnerName &&
                      nextDeviceId === prev.partnerSnapshot.pairedDeviceId &&
                      nextDeviceLabel === prev.partnerSnapshot.pairedDeviceLabel
                    ) {
                      return prev;
                    }
                    return {
                      ...prev,
                      partnerSnapshot: {
                        ...prev.partnerSnapshot,
                        partnerName: nextName,
                        pairedDeviceId: nextDeviceId,
                        pairedDeviceLabel: nextDeviceLabel,
                      },
                    };
                  });
                  if (!cloudStateRef.current.accountUid) {
                    setCloudState((prev) => ({
                      ...prev,
                      accountUid: cloudUser.uid,
                    }));
                  }
                }
              } else {
                if (!cloudStateRef.current.accountUid) {
                  setCloudState((prev) => ({
                    ...prev,
                    accountUid: cloudUser.uid,
                  }));
                }
                const incomingWifeName = vault.wifeName?.trim();
                if (incomingWifeName) {
                  const isMaskedDefault = incomingWifeName === 'الشريكة';
                  setProgress((prev) =>
                    (isMaskedDefault && prev.partnerSnapshot.partnerName.trim().length > 0) ||
                    prev.partnerSnapshot.partnerName === incomingWifeName.slice(0, 24)
                      ? prev
                      : {
                          ...prev,
                          partnerSnapshot: {
                            ...prev.partnerSnapshot,
                            partnerName: incomingWifeName.slice(0, 24),
                          },
                        }
                  );
                }
              }
              if (isOnlineRef.current) {
                setCloudStatus('synced');
              }
            }
          },
          () => {
            setCloudPartnerJoined(false);
            setServerExistingVaultId(null);
            setCloudState((prev) => ({
              ...prev,
              vaultId: null,
              vaultKey: null,
              accountUid: null,
              lastCloudSyncedAt: null,
              pendingUpload: false,
            }));
            setCloudStatus(cloudUserRef.current ? 'unlinked' : 'signed-out');
            setCloudNotice(
              progressRef.current.role === 'husband'
                ? 'تم إنهاء الخزنة السحابية من قِبل الشريكة، ويمكنك إنشاء خزنة جديدة أو الانضمام برمز جديد مع بقاء إجاباتك المحفوظة محلياً.'
                : 'تم إنهاء الخزنة السحابية من قِبل الشريك، ويمكنكِ إنشاء خزنة جديدة أو الانضمام برمز جديد مع بقاء إجاباتكِ المحفوظة محلياً.'
            );
          },
          (err) => {
            if (!navigator.onLine) {
              setCloudStatus('offline-pending');
              return;
            }
            setCloudStatus('error');
            setCloudError(
              formatCloudErrorMessage(
                err,
                'تعذّر مزامنة الخزنة السحابية حالياً؛ يرجى المحاولة مجدداً.'
              )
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
    markUpdatedSetsFromDiff,
    progressRef,
    setProgress,
  ]);

  const handleCloudSignIn = useCallback(async () => {
    setCloudError(null);
    setCloudNotice(null);
    let activeAdapter: AuthProviderAdapter;
    try {
      activeAdapter = await ensureAuthAdapterLoaded();
    } catch {
      setCloudError('تعذّر تحميل وحدة المزامنة السحابية؛ تأكّد من اتصال الهاتف بالإنترنت وحاول مجدداً.');
      return;
    }

    try {
      const signedInUser = await activeAdapter.signInWithPopup();
      setCloudActiveHint(true);
      setCloudUser(signedInUser);
      const curCloud = cloudStateRef.current;
      const isAccountMismatch = Boolean(
        curCloud.vaultId && curCloud.accountUid && signedInUser.uid !== curCloud.accountUid
      );
      if (progressRef.current.roleConfigured) {
        const { ensureUserCloudProfile } = await loadCloudSyncModule();
        const existingVaultId = await ensureUserCloudProfile(
          signedInUser,
          progressRef.current,
          isAccountMismatch ? null : curCloud.vaultId,
          { forceResetRole: curCloud.pendingProfileReset }
        );
        if (curCloud.pendingProfileReset) {
          setCloudState((prev) =>
            prev.pendingProfileReset ? { ...prev, pendingProfileReset: false } : prev
          );
        }
        if (!curCloud.vaultId && existingVaultId && !curCloud.pendingProfileReset) {
          setServerExistingVaultId(existingVaultId);
        } else {
          setServerExistingVaultId(null);
        }
      }
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (
        code === 'auth/popup-blocked' &&
        typeof window !== 'undefined' &&
        !isCapacitorNative() &&
        window.self === window.top
      ) {
        await activeAdapter.signInWithRedirect();
        return;
      }
      const msg = isCapacitorNative()
        ? 'تعذّر تسجيل الدخول بحساب Google داخل تطبيق أندرويد؛ تأكّد من تفعيل خدمات Google على الهاتف أو استخدم المزامنة القريبة بدون إنترنت.'
        : code === 'auth/popup-blocked'
          ? 'المتصفح منع نافذة تسجيل الدخول؛ يرجى السماح بالنوافذ المنبثقة والمحاولة مجدداً.'
          : 'تعذّر تسجيل الدخول بحساب Google؛ تأكّد من اتصال الهاتف بالإنترنت وحاول مجدداً.';
      setCloudError(msg);
      return;
    }
  }, [ensureAuthAdapterLoaded, progressRef]);

  const handleCloudSignOut = useCallback(
    async (options?: { clearLocalVault?: boolean }) => {
      setCloudError(null);
      const activeAdapter = await ensureAuthAdapterLoaded();
      await activeAdapter.signOut();
      setCloudActiveHint(false);
      if (options?.clearLocalVault) {
        skipNextCloudPersistRef.current = true;
        clearCloudSyncState();
        setCloudState(createInitialCloudSyncState());
        setCloudPartnerJoined(false);
      }
      setCloudUser(null);
      setCloudStatus('signed-out');
    },
    [ensureAuthAdapterLoaded]
  );

  const handleCreateCloudVault = useCallback(async () => {
    const user = cloudUserRef.current;
    if (!user) {
      throw new Error('يرجى تسجيل الدخول بحساب Google أولاً.');
    }
    setCloudError(null);
    setCloudNotice(null);
    setServerExistingVaultId(null);
    setCloudStatus('syncing');
    const { createCoupleCloudVault } = await loadCloudSyncModule();
    const { vaultId, vaultKey } = await createCoupleCloudVault(user, progressRef.current);
    setCloudActiveHint(true);
    setCloudState((prev) => ({
      ...prev,
      vaultId,
      vaultKey,
      accountUid: user.uid,
      lastCloudSyncedAt: Date.now(),
      pendingUpload: false,
      pendingProfileReset: false,
    }));
    setCloudStatus(isOnlineRef.current ? 'synced' : 'offline-pending');
  }, [progressRef]);

  const handleJoinCloudVault = useCallback(
    async (inviteCode: string) => {
      const user = cloudUserRef.current;
      if (!user) {
        throw new Error('يرجى تسجيل الدخول بحساب Google أولاً.');
      }
      setCloudError(null);
      setCloudNotice(null);
      setServerExistingVaultId(null);
      setCloudStatus('syncing');
      const {
        fetchCoupleCloudVaultSnapshot,
        joinCoupleCloudVault,
        pushEncryptedSnapshotToCloud,
      } = await loadCloudSyncModule();
      const { vaultId, vaultKey } = await joinCoupleCloudVault(
        user,
        progressRef.current,
        inviteCode
      );
      setCloudActiveHint(true);
      setPendingInviteCode(null);
      scrubInviteFromUrl();
      setChatStore((prev) => clearPendingCloudClearWatermark(prev));
      const isWife = progressRef.current.role === 'wife';
      const localWifeAnswersCount = isWife
        ? Object.values(progressRef.current.answersBySet).reduce(
            (sum, qMap) => sum + Object.keys(qMap).length,
            0
          )
        : 0;

      if (isWife && localWifeAnswersCount === 0 && isOnlineRef.current) {
        let hydratedFromExisting = false;
        try {
          const existing = await fetchCoupleCloudVaultSnapshot(vaultId, vaultKey);
          const remoteSnap = existing?.decryptedSnapshot;
          if (remoteSnap && Object.keys(remoteSnap.answersBySet).length > 0) {
            hydratedFromExisting = true;
            setProgress((prev) => ({
              ...prev,
              answersBySet: remoteSnap.answersBySet,
              completedSetIds: remoteSnap.completedSetIds,
              modeProgress: {
                ...prev.modeProgress,
                questions: {
                  updatedAt: Math.max(
                    remoteSnap.updatedAt || Date.now(),
                    prev.modeProgress.questions.updatedAt ?? 0
                  ),
                },
              },
            }));
            setCloudState((prev) => ({
              ...prev,
              vaultId,
              vaultKey,
              accountUid: user.uid,
              lastCloudSyncedAt: Date.now(),
              pendingUpload: false,
              pendingProfileReset: false,
            }));
            setCloudNotice('تم استرجاع إجاباتكِ المحفوظة مسبقاً من الخزنة السحابية بأمان.');
          }
        } catch {
          // Fall through to standard join sync if pre-fetch fails
        }
        if (hydratedFromExisting) {
          setCloudStatus(isOnlineRef.current ? 'synced' : 'offline-pending');
          return;
        }
      }

      setCloudState((prev) => ({
        ...prev,
        vaultId,
        vaultKey,
        accountUid: user.uid,
        lastCloudSyncedAt: isWife ? prev.lastCloudSyncedAt : Date.now(),
        pendingUpload: isWife,
        pendingProfileReset: false,
      }));
      if (isWife && isOnlineRef.current) {
        await pushEncryptedSnapshotToCloud(user, progressRef.current, vaultId, vaultKey);
        setCloudState((prev) => ({
          ...prev,
          lastCloudSyncedAt: Date.now(),
          pendingUpload: false,
        }));
      }
      setCloudStatus(isOnlineRef.current ? 'synced' : 'offline-pending');
    },
    [progressRef, setChatStore, setProgress]
  );

  const handleSwitchCloudVault = useCallback(
    async (inviteCode: string) => {
      const user = cloudUserRef.current;
      if (!user) {
        throw new Error('يرجى تسجيل الدخول بحساب Google أولاً.');
      }
      if (!isOnlineRef.current) {
        throw new Error('يتطلب تبديل الخزنة اتصالاً بالإنترنت لحفظ بياناتك قبل المغادرة.');
      }
      if (hasVaultAccountMismatchRef.current) {
        throw new Error('الخزنة الحالية مرتبطة بحساب Google آخر؛ أزل الارتباط المحلي أولاً.');
      }
      const prevVaultId = cloudStateRef.current.vaultId;
      setCloudError(null);
      setCloudStatus('syncing');
      const {
        fetchCoupleCloudVaultSnapshot,
        joinCoupleCloudVault,
        pushEncryptedSnapshotToCloud,
        unlinkCoupleCloudVault,
      } = await loadCloudSyncModule();
      const { vaultId, vaultKey } = await joinCoupleCloudVault(
        user,
        progressRef.current,
        inviteCode
      );
      setCloudActiveHint(true);
      setPendingInviteCode(null);
      scrubInviteFromUrl();
      setChatStore((prev) => clearPendingCloudClearWatermark(prev));
      const isWife = progressRef.current.role === 'wife';
      const localWifeAnswersCount = isWife
        ? Object.values(progressRef.current.answersBySet).reduce(
            (sum, qMap) => sum + Object.keys(qMap).length,
            0
          )
        : 0;
      setCloudPartnerJoined(false);

      let hydratedFromExisting = false;
      if (isWife && localWifeAnswersCount === 0 && isOnlineRef.current) {
        try {
          const existing = await fetchCoupleCloudVaultSnapshot(vaultId, vaultKey);
          const remoteSnap = existing?.decryptedSnapshot;
          if (remoteSnap && Object.keys(remoteSnap.answersBySet).length > 0) {
            hydratedFromExisting = true;
            setProgress((prev) => ({
              ...prev,
              answersBySet: remoteSnap.answersBySet,
              completedSetIds: remoteSnap.completedSetIds,
              modeProgress: {
                ...prev.modeProgress,
                questions: {
                  updatedAt: Math.max(
                    remoteSnap.updatedAt || Date.now(),
                    prev.modeProgress.questions.updatedAt ?? 0
                  ),
                },
              },
            }));
            setCloudState((prev) => ({
              ...prev,
              vaultId,
              vaultKey,
              accountUid: user.uid,
              lastCloudSyncedAt: Date.now(),
              pendingUpload: false,
              pendingProfileReset: false,
            }));
            setCloudNotice('تم استرجاع إجاباتكِ المحفوظة مسبقاً من الخزنة الجديدة بأمان.');
          }
        } catch {
          // Fall through to standard push
        }
      }

      if (!hydratedFromExisting) {
        setCloudState((prev) => ({
          ...prev,
          vaultId,
          vaultKey,
          accountUid: user.uid,
          lastCloudSyncedAt: isWife ? prev.lastCloudSyncedAt : Date.now(),
          pendingUpload: isWife,
          pendingProfileReset: false,
        }));
        if (isWife && isOnlineRef.current) {
          await pushEncryptedSnapshotToCloud(user, progressRef.current, vaultId, vaultKey);
          setCloudState((prev) => ({
            ...prev,
            lastCloudSyncedAt: Date.now(),
            pendingUpload: false,
          }));
        }
      }
      if (prevVaultId && prevVaultId !== vaultId) {
        void unlinkCoupleCloudVault(user, progressRef.current.role, prevVaultId, {
          skipUserProfileReset: true,
        }).catch(() => {
          // Best-effort cleanup of previous vault after joining new vault succeeded
        });
      }
      setCloudStatus(isOnlineRef.current ? 'synced' : 'offline-pending');
    },
    [progressRef, setChatStore, setProgress]
  );

  const handleClearMismatchedLocalVault = useCallback(() => {
    setCloudError(null);
    setCloudPartnerJoined(false);
    setChatStore((prev) => clearPendingCloudClearWatermark(prev));
    clearCloudSyncState();
    setCloudState(createInitialCloudSyncState());
    setCloudStatus(cloudUserRef.current ? 'unlinked' : 'signed-out');
  }, [setChatStore]);

  const handleCloudSyncNow = useCallback(async (): Promise<boolean> => {
    const user = cloudUserRef.current;
    const currentCloud = cloudStateRef.current;
    if (!user) {
      setCloudError('يرجى تسجيل الدخول بحساب Google أولاً.');
      return false;
    }
    if (!currentCloud.vaultId || !currentCloud.vaultKey) {
      setCloudError('يتطلب التحديث اليدوي إنشاء خزنة سحابية أو الانضمام إليها أولاً.');
      return false;
    }
    if (hasVaultAccountMismatchRef.current) {
      setCloudError('الخزنة الحالية مرتبطة بحساب Google آخر؛ أزل الارتباط المحلي أو بدّل الحساب.');
      return false;
    }
    if (!isOnlineRef.current) {
      setCloudStatus('offline-pending');
      setCloudError('الهاتف غير متصل بالإنترنت حالياً؛ ستتم المزامنة تلقائياً فور عودة الاتصال.');
      return false;
    }
    setCloudError(null);
    setCloudStatus('syncing');
    try {
      const { pushEncryptedSnapshotToCloud } = await loadCloudSyncModule();
      await pushEncryptedSnapshotToCloud(
        user,
        progressRef.current,
        currentCloud.vaultId,
        currentCloud.vaultKey
      );
      setCloudState((prev) => ({
        ...prev,
        accountUid: prev.accountUid ?? user.uid,
        pendingUpload: false,
        lastCloudSyncedAt: Date.now(),
      }));
      setCloudStatus('synced');
      return true;
    } catch (err) {
      setCloudStatus('error');
      setCloudError(formatCloudErrorMessage(err, 'تعذّر إتمام المزامنة السحابية الآن'));
      return false;
    }
  }, [progressRef]);

  const handleUnlinkCloudVault = useCallback(async () => {
    const user = cloudUserRef.current;
    const currentCloud = cloudStateRef.current;
    setCloudError(null);
    setCloudNotice(null);
    try {
      if (user && currentCloud.vaultId && !hasVaultAccountMismatchRef.current) {
        const { unlinkCoupleCloudVault } = await loadCloudSyncModule();
        await unlinkCoupleCloudVault(user, progressRef.current.role, currentCloud.vaultId);
      }
      setCloudPartnerJoined(false);
      setServerExistingVaultId(null);
      setChatStore((prev) => clearPendingCloudClearWatermark(prev));
      setCloudState((prev) => ({
        ...prev,
        vaultId: null,
        vaultKey: null,
        accountUid: null,
        lastCloudSyncedAt: null,
        pendingUpload: false,
      }));
      setCloudStatus(user ? 'unlinked' : 'signed-out');
    } catch (err) {
      const msg = formatCloudErrorMessage(
        err,
        'تعذّر فك الربط السحابي الآن؛ تم الإبقاء على بيانات الخزنة المحلية لحمايتها.'
      );
      setCloudError(msg);
      throw err instanceof Error ? err : new Error(msg);
    }
  }, [progressRef, setChatStore]);

  const resetCloudOnRoleSwitch = useCallback(
    async (prevRole: DeviceRole) => {
      const user = cloudUserRef.current;
      const currentCloud = cloudStateRef.current;
      if (user && currentCloud.vaultId && isOnlineRef.current && !hasVaultAccountMismatchRef.current) {
        try {
          const { unlinkCoupleCloudVault } = await loadCloudSyncModule();
          await unlinkCoupleCloudVault(user, prevRole, currentCloud.vaultId);
        } catch {
          // Best-effort vault unlink
        }
      }
      let profileResetRemainsPending = !user || !isOnlineRef.current;
      if (user && isOnlineRef.current) {
        try {
          const { deleteUserCloudProfile } = await loadCloudSyncModule();
          await deleteUserCloudProfile(user);
          profileResetRemainsPending = false;
        } catch {
          profileResetRemainsPending = true;
        }
      }
      chatSync.clearSeenChatIds();
      chatSync.resetOlderMessages();
      setServerExistingVaultId(null);
      setCloudPartnerJoined(false);
      setCloudNotice(null);
      setCloudError(null);
      if (profileResetRemainsPending) {
        setCloudState({
          ...createInitialCloudSyncState(),
          pendingProfileReset: true,
        });
      } else {
        skipNextCloudPersistRef.current = true;
        clearCloudSyncState();
        setCloudState(createInitialCloudSyncState());
      }
      setCloudStatus(user ? 'unlinked' : 'signed-out');
    },
    [chatSync]
  );

  const wipeCloudOnForgotPin = useCallback(
    (prevRole: DeviceRole) => {
      const prevUser = cloudUserRef.current;
      const prevVaultId = cloudStateRef.current.vaultId;
      const prevMismatch = hasVaultAccountMismatchRef.current;
      const wasOnline = typeof navigator !== 'undefined' && navigator.onLine;

      skipNextCloudPersistRef.current = true;
      clearCloudSyncState();
      setCloudActiveHint(false);

      if (wasOnline && prevUser) {
        const cleanupCloud = async () => {
          const { deleteUserCloudProfile, unlinkCoupleCloudVault } = await loadCloudSyncModule();
          if (prevVaultId && !prevMismatch) {
            await unlinkCoupleCloudVault(prevUser, prevRole, prevVaultId).catch(() => {});
          }
          await deleteUserCloudProfile(prevUser).catch(() => {});
          const activeAdapter = resolvedAuthAdapter ?? (await loadAuthAdapterModule()).defaultAuthAdapter;
          await activeAdapter.signOut().catch(() => {});
        };
        void cleanupCloud();
      } else if (resolvedAuthAdapter) {
        void resolvedAuthAdapter.signOut().catch(() => {});
      }

      setCloudState(createInitialCloudSyncState());
      setCloudUser(null);
      setCloudStatus('signed-out');
      setCloudError(null);
      setCloudPartnerJoined(false);
      chatSync.setFailedCloudChatIds([]);
      chatSync.resetOlderMessages();
    },
    [resolvedAuthAdapter, chatSync]
  );

  const isCloudVaultLinked = Boolean(
    cloudUser && cloudState.vaultId && cloudState.vaultKey && !hasVaultAccountMismatch
  );

  return {
    cloudUser,
    cloudUserRef,
    cloudState,
    cloudStateRef,
    cloudStatus,
    cloudError,
    cloudNotice,
    serverExistingVaultId,
    cloudPartnerJoined,
    pendingInviteCode,
    isOnline,
    isOnlineRef,
    hasVaultAccountMismatch,
    hasVaultAccountMismatchRef,
    isCloudVaultLinked,
    failedCloudChatIds: chatSync.failedCloudChatIds,
    setFailedCloudChatIds: chatSync.setFailedCloudChatIds,
    olderMessages: chatSync.olderMessages,
    hasMoreOlderMessages: chatSync.hasMoreOlderMessages,
    isLoadingOlderMessages: chatSync.isLoadingOlderMessages,
    handleLoadOlderMessages: chatSync.handleLoadOlderMessages,
    resetOlderMessages: chatSync.resetOlderMessages,
    markCloudUploadPending,
    markSharedStateUploadPending: sharedSync.markSharedStateUploadPending,
    handleDismissPendingInvite,
    handleDismissCloudNotice,
    clearCloudError,
    handleCloudSignIn,
    handleCloudSignOut,
    handleCreateCloudVault,
    handleJoinCloudVault,
    handleSwitchCloudVault,
    handleClearMismatchedLocalVault,
    handleCloudSyncNow,
    handleUnlinkCloudVault,
    handleRetryCloudChatMessage: chatSync.handleRetryCloudChatMessage,
    resetCloudOnRoleSwitch,
    wipeCloudOnForgotPin,
    setIsOnline,
  };
}
