import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadStageContentPack, type StageTierNumber } from './data/contentPacks';
import { createEmptyRealmsFromCatalog, GAME_MODES } from './data/realmCatalogMeta';
import {
  getDailyWhisperSuggestion,
  getEveningThreadRecommendations,
  type EveningThreadRecommendation,
} from './data/interactiveModes';
import type {
  ChatCardRef,
  ChatDiscussInput,
  ChatMediaAttachment,
  ChatMessage,
  ChatReplyRef,
  DareCardStatusType,
  DeviceRole,
  GameProgress,
  GameRealm,
  GameSettings,
  NightlyVibeMood,
  PartnerReactionType,
  RealityCheckInOutcome,
  ScreenId,
  SpecialMemoryItem,
  ThemeMode,
} from './data/types';
import {
  deleteSpecialMemory,
  findMatchingMemory,
  normalizeChatDiscussInput,
  saveSpecialMemory,
  toggleChatMessageLike,
  type CreateSpecialMemoryInput,
} from './game/chatMemories';
import {
  acknowledgePartnerGreenlight,
  completeCardsSession,
  completeChallengesSession,
  completeDialogueSession,
  completeEveningChallenge,
  computePartnerConnectionStatus,
  confirmQuestionAnswer,
  createInitialModeProgress,
  createInitialPartnerSnapshot,
  createInitialProgress,
  deferQuestionForLater,
  dismissSmartAnchor,
  getNextIncompleteRealm,
  getNextIncompleteSetInRealm,
  getNextMonotonicQuestionTimestamp,
  getNextUnansweredQuestionIndex,
  getPartnerPredictionStats,
  getPartnerReviewTarget,
  getQuestionReactionKey,
  getQuestionsViewProgress,
  getRealmKeepsakeSummary,
  getRealmProgress,
  getRecommendedRealmId,
  getResumeTarget,
  getSetProgress,
  hasHardBoundarySelection,
  lockInitialDeviceRole,
  markCovenantShownOnce,
  markDialogueTopicDiscussed,
  markMagazinePageExplored,
  markRealmWhisperSeen,
  recordCardDraw,
  recordEvolutionSnapshot,
  recordRealityCheckIn,
  resetSetProgress,
  resolveDominantToneTag,
  resolveStageLight,
  revealMagazineScratch,
  setDareCardStatus,
  setMagazineMoodChoice,
  setPartnerPrediction,
  setQuestionReaction,
  setSessionMomentMood,
  setTonightQuestionHighlight,
  switchDeviceRole,
  toggleEveningChallengeComplete,
  toggleFavoriteCard,
  toggleFavoriteDialogueTopic,
  toggleFavoriteMagazineIssue,
} from './game/engine';
import { loadCloudSyncModule } from './sync/cloudClientLoader';
import { nocturnalAudio } from './utils/sound';
import { BackNavigationProvider } from './utils/backNavigation';
import {
  clearChatStoreCompletely,
  clearLocalChatHistory,
  createInitialChatStore,
  createLocalChatMessage,
  mergeIncomingChatMessage,
} from './utils/chatStorage';
import {
  archiveChatMessagesToIdb,
  clearArchivedChatMessagesFromIdb,
  clearArchivedChatMessagesUpToFromIdb,
  loadArchivedChatMessagesFromIdb,
} from './utils/indexedDbArchive';
import {
  decryptLocalBackupEnvelope,
  encryptLocalBackupEnvelope,
} from './utils/localBackup';
import {
  clearChatDraft,
  clearAllSessionDrafts,
  clearQuestionDraftsForSet,
  clearSeenReactions,
  loadLastSelectedModeId,
  loadSeenReactionTimestamps,
  markReactionsSeen,
} from './utils/sessionDrafts';
import { useBackStack } from './hooks/useBackStack';
import { usePersistedStores } from './hooks/usePersistedStores';
import { usePrivacyLock } from './hooks/usePrivacyLock';
import { useNearbySyncController } from './hooks/useNearbySyncController';
import { useCloudSyncController } from './hooks/useCloudSyncController';
import { useToastQueue } from './hooks/useToastQueue';
import { usePrefersReducedMotion } from './utils/usePrefersReducedMotion';
import { PhoneStage } from './components/PhoneStage';
import { HomeScreen } from './components/HomeScreen';
import { BottomNavDock } from './components/BottomNavDock';
import { PartnerConnectionBadge } from './components/PartnerConnectionBadge';
import { FeedbackToastHost } from './components/FeedbackToastHost';
import {
  PinSetupModal,
  PrivacyCurtainOverlay,
  PrivacyLockScreen,
} from './components/PrivacyLockOverlay';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';
import { EveningRitualModal } from './components/EveningRitualModal';
import { KeepsakeCharterModal } from './components/KeepsakeCharterModal';
import type { KeepsakeCardSpec } from './utils/keepsakeCanvas';
import type { InteractiveModeId } from './components/InteractiveModeScreen';
import type { ModeLogTab } from './components/LogScreen';
import { PARTNER_REACTION_OPTIONS } from './components/question/QuestionCardParts';

const SCREEN_HIERARCHY_DEPTH: Record<ScreenId, number> = {
  home: 0,
  modes: 1,
  chat: 1,
  log: 1,
  profile: 1,
  magazine: 2,
  realms: 2,
  interactive: 2,
  question: 3,
  completion: 4,
};

const ROOT_TAB_SCREENS = new Set<ScreenId>(['modes', 'chat', 'log', 'profile']);

function StageRouteFallback({ motionEnabled }: { motionEnabled: boolean }) {
  return (
    <div
      role="status"
      aria-label="جاري تحميل الشاشة"
      className="flex-1 min-h-0 flex flex-col items-center justify-center gap-2.5 px-6 text-center"
    >
      <span className="w-10 h-10 rounded-full border border-[#F1AFC8] bg-white/85 flex items-center justify-center shadow-xs">
        <span
          className={`w-4 h-4 rounded-full border-2 border-[#F1AFC8] border-t-[#D6286C] ${
            motionEnabled ? 'animate-spin' : ''
          }`}
        />
      </span>
      <span className="text-xs font-semibold text-[#5E364A]">لحظة واحدة...</span>
    </div>
  );
}

function SyncModalLoadingFallback({ motionEnabled }: { motionEnabled: boolean }) {
  return (
    <div
      role="status"
      aria-label="جاري فتح نافذة المزامنة"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E0A14]/45 backdrop-blur-xs p-5"
    >
      <div className="ad-cut-card bg-[#FFFDFD] border border-[#F1AFC8] px-6 py-5 shadow-2xl flex flex-col items-center gap-3 text-center">
        <span className="w-10 h-10 rounded-full border border-[#F1AFC8] bg-[#FFF4F8] flex items-center justify-center">
          <span
            className={`w-4 h-4 rounded-full border-2 border-[#F1AFC8] border-t-[#D6286C] ${
              motionEnabled ? 'animate-spin' : ''
            }`}
          />
        </span>
        <span className="text-xs font-bold text-[#3A1627]">جارٍ تحضير نافذة المزامنة...</span>
      </div>
    </div>
  );
}

const RoleOnboardingScreen = lazy(() =>
  import('./components/RoleOnboardingScreen').then((m) => ({ default: m.RoleOnboardingScreen }))
);
const ModesScreen = lazy(() =>
  import('./components/ModesScreen').then((m) => ({ default: m.ModesScreen }))
);
const RealmsScreen = lazy(() =>
  import('./components/RealmsScreen').then((m) => ({ default: m.RealmsScreen }))
);
const QuestionScreen = lazy(() =>
  import('./components/QuestionScreen').then((m) => ({ default: m.QuestionScreen }))
);
const CompletionScreen = lazy(() =>
  import('./components/CompletionScreen').then((m) => ({ default: m.CompletionScreen }))
);
const LogScreen = lazy(() =>
  import('./components/LogScreen').then((m) => ({ default: m.LogScreen }))
);
const ProfileScreen = lazy(() =>
  import('./components/ProfileScreen').then((m) => ({ default: m.ProfileScreen }))
);
const ChatRoomScreen = lazy(() =>
  import('./components/ChatRoomScreen').then((m) => ({ default: m.ChatRoomScreen }))
);
const MagazineScreen = lazy(() =>
  import('./components/MagazineScreen').then((m) => ({ default: m.MagazineScreen }))
);
const InteractiveModeScreen = lazy(() =>
  import('./components/InteractiveModeScreen').then((m) => ({ default: m.InteractiveModeScreen }))
);
const PartnerSyncModal = lazy(() =>
  import('./components/PartnerSyncModal').then((m) => ({ default: m.PartnerSyncModal }))
);

function areQuestionMapsEqual(
  a: Record<string, string[]>,
  b: Record<string, string[]>
): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const qId of keysA) {
    const arrA = a[qId];
    const arrB = b[qId];
    if (!arrB || arrA.length !== arrB.length) return false;
    for (let i = 0; i < arrA.length; i += 1) {
      if (arrA[i] !== arrB[i]) return false;
    }
  }
  return true;
}

export default function App() {
  const { toasts, pushToast, dismissToast } = useToastQueue();
  const {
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
  } = usePersistedStores({ pushToast });

  const [screen, setScreen] = useState<ScreenId>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'modes';
      }
    }
    return 'home';
  });

  const [realms, setRealms] = useState<GameRealm[]>(() => createEmptyRealmsFromCatalog());
  const loadedStagesRef = useRef<Set<StageTierNumber>>(new Set());
  const realmById = useMemo(() => new Map(realms.map((r) => [r.id, r])), [realms]);
  const setLookup = useMemo(() => {
    const map = new Map<string, { realm: GameRealm; set: GameRealm['sets'][number] }>();
    for (const realm of realms) {
      for (const set of realm.sets) {
        map.set(set.id, { realm, set });
      }
    }
    return map;
  }, [realms]);

  const ensureStageLoaded = useCallback(async (stage: StageTierNumber) => {
    if (loadedStagesRef.current.has(stage)) return;
    loadedStagesRef.current.add(stage);
    try {
      const stageRealms = await loadStageContentPack(stage);
      const stageMap = new Map(stageRealms.map((r) => [r.id, r]));
      setRealms((prev) => prev.map((r) => stageMap.get(r.id) ?? r));
    } catch {
      loadedStagesRef.current.delete(stage);
    }
  }, []);

  const [activeRealmId, setActiveRealmId] = useState<string>(() => realms[0]?.id ?? 'a01');
  const [activeSetId, setActiveSetId] = useState<string>(() => realms[0]?.sets[0]?.id ?? 'a01s1');
  const [activeInteractiveModeId, setActiveInteractiveModeId] =
    useState<InteractiveModeId>('mode-cards');
  const [roundStartQuestionIndex, setRoundStartQuestionIndex] = useState<number>(0);
  const [openRealmSheetOnArrival, setOpenRealmSheetOnArrival] = useState<boolean>(false);
  const [logInitialSetId, setLogInitialSetId] = useState<string | null>(null);
  const [questionReturnScreen, setQuestionReturnScreen] = useState<ScreenId>('realms');
  const [isQuestionSessionActive, setIsQuestionSessionActive] = useState<boolean>(false);
  const [isQuestionTransitioning, setIsQuestionTransitioning] = useState<boolean>(false);
  const [isSelfReviewSession, setIsSelfReviewSession] = useState<boolean>(false);
  const [allowInitialAnsweredJump, setAllowInitialAnsweredJump] = useState<boolean>(false);
  const [appModal, setAppModal] = useState<'none' | 'settings' | 'sync'>('none');
  const [isEveningRitualOpen, setIsEveningRitualOpen] = useState<boolean>(false);
  const [keepsakeModalData, setKeepsakeModalData] = useState<{
    spec: KeepsakeCardSpec;
    plainText: string;
    filename: string;
  } | null>(null);
  const [hasOpenedSyncModal, setHasOpenedSyncModal] = useState<boolean>(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState<boolean>(false);

  const prefersReducedMotion = usePrefersReducedMotion();
  const effectiveMotion = progress.settings.motionEnabled && !prefersReducedMotion;
  const prevScreenRef = useRef<ScreenId>(screen);

  useEffect(() => {
    if (appModal === 'sync') {
      setHasOpenedSyncModal(true);
    }
  }, [appModal]);

  useEffect(() => {
    prevScreenRef.current = screen;
  }, [screen]);

  const [chatDraftPrefill, setChatDraftPrefill] = useState<string | null>(null);
  const [pendingChatAttachment, setPendingChatAttachment] = useState<ChatCardRef | null>(null);
  const [replyingToMessage, setReplyingToMessage] = useState<ChatReplyRef | null>(null);
  const [targetInteractiveItemId, setTargetInteractiveItemId] = useState<string | null>(null);
  const [targetMagazineIssueId, setTargetMagazineIssueId] = useState<string | null>(null);
  const [logInitialTab, setLogInitialTab] = useState<ModeLogTab | null>(null);
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const [seenReactionsMap, setSeenReactionsMap] = useState<Record<string, number>>(() =>
    loadSeenReactionTimestamps()
  );

  const handleMarkReactionsSeen = useCallback((entries: Array<[string, number]>) => {
    if (entries.length === 0) return;
    setSeenReactionsMap((prev) => {
      const next = markReactionsSeen(entries);
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(next);
      if (
        prevKeys.length === nextKeys.length &&
        nextKeys.every((key) => prev[key] === next[key])
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  const [questionLeaveRequest, setQuestionLeaveRequest] = useState<{
    nonce: number;
    onConfirmLeave: () => void;
  } | null>(null);

  const roleConfiguredRef = useRef<boolean>(progress.roleConfigured);
  roleConfiguredRef.current = progress.roleConfigured;
  const screenRef = useRef<ScreenId>(screen);
  screenRef.current = screen;
  const hasUnsavedQuestionRef = useRef<boolean>(false);

  const activeRealm = realmById.get(activeRealmId) ?? realms[0];
  const activeSetEntry = setLookup.get(activeSetId);
  const activeSet =
    activeSetEntry && activeSetEntry.realm.id === activeRealm.id
      ? activeSetEntry.set
      : activeRealm.sets[0];

  const triggerHaptic = useCallback(
    (pattern: 'light' | 'confirm' | 'success' | 'error' = 'light') => {
      if (
        progressRef.current.settings.hapticsEnabled &&
        typeof navigator !== 'undefined' &&
        'vibrate' in navigator
      ) {
        try {
          const vibePattern: number | number[] =
            pattern === 'success'
              ? [12, 45, 22]
              : pattern === 'error'
                ? [25, 35, 25]
                : pattern === 'confirm'
                  ? 14
                  : 10;
          navigator.vibrate(vibePattern);
        } catch {
          // Ignore if unsupported
        }
      }
    },
    [progressRef]
  );

  const playTapFeedback = useCallback(() => {
    nocturnalAudio.playSelect(progressRef.current.settings.soundEnabled);
    triggerHaptic('light');
  }, [progressRef, triggerHaptic]);

  const appModalRef = useRef(appModal);
  appModalRef.current = appModal;
  const lastLiveAnswerToastAtRef = useRef<number>(0);

  const markUpdatedSetsFromDiff = useCallback(
    (
      prevAnswers: Record<string, Record<string, string[]>>,
      nextAnswers: Record<string, Record<string, string[]>>
    ) => {
      const changed: string[] = [];
      for (const [setId, nextQMap] of Object.entries(nextAnswers)) {
        const prevQMap = prevAnswers[setId] ?? {};
        if (!areQuestionMapsEqual(prevQMap, nextQMap)) {
          changed.push(setId);
        }
      }
      if (changed.length > 0) {
        setUpdatedSyncSetIds((prev) => Array.from(new Set([...prev, ...changed])));
        if (
          progressRef.current.role === 'husband' &&
          progressRef.current.partnerSnapshot.lastSyncedAt !== null &&
          screenRef.current !== 'question' &&
          appModalRef.current === 'none'
        ) {
          const now = Date.now();
          if (now - lastLiveAnswerToastAtRef.current >= 4500) {
            lastLiveAnswerToastAtRef.current = now;
            pushToast({
              message: `وصلت اختيارات محدّثة من ${progressRef.current.partnerSnapshot.partnerName}`,
              tone: 'info',
              durationMs: 3200,
              dedupeKey: 'wife-live-update',
              actionLabel: 'استعراض',
              onAction: () => {
                setLogInitialSetId(changed[0] ?? null);
                setScreen('log');
              },
            });
          }
        }
      }
    },
    [pushToast]
  );

  const clearUpdatedSyncSetId = useCallback((setId: string) => {
    setUpdatedSyncSetIds((prev) => (prev.includes(setId) ? prev.filter((id) => id !== setId) : prev));
  }, []);

  // Bridge refs for non-circular lifecycle coordination between PrivacyLock, BackStack, and CloudSync
  const collapseOverlaysRef = useRef<() => void>(() => {});
  const syncOnlineStateRef = useRef<(online: boolean) => void>(() => {});

  const privacy = usePrivacyLock({
    progressRef,
    privacyCurtainEnabled: progress.settings.privacyCurtainEnabled,
    onCollapseOverlays: () => collapseOverlaysRef.current(),
    onSyncOnlineState: (online) => syncOnlineStateRef.current(online),
    setAppModal,
    triggerHaptic,
    onPinFeedback: (action) => {
      if (action === 'created') {
        pushToast({
          message: 'تم تفعيل قفل التطبيق بالرمز الشخصي',
          tone: 'success',
          durationMs: 3000,
          dedupeKey: 'pin-feedback',
        });
      } else if (action === 'changed') {
        pushToast({
          message: 'تم تغيير الرمز الشخصي بنجاح',
          tone: 'success',
          durationMs: 3000,
          dedupeKey: 'pin-feedback',
        });
      } else {
        pushToast({
          message: 'تم إلغاء قفل الرمز الشخصي',
          tone: 'info',
          durationMs: 3000,
          dedupeKey: 'pin-feedback',
        });
      }
    },
  });

  const backStack = useBackStack({
    screen,
    setScreen,
    screenRef,
    activeRealmId,
    activeSetId,
    activeInteractiveModeId,
    logInitialSetId,
    questionReturnScreen,
    setActiveRealmId,
    setActiveSetId,
    setActiveInteractiveModeId,
    setLogInitialSetId,
    setQuestionReturnScreen,
    setIsQuestionSessionActive,
    setIsQuestionTransitioning,
    setIsSelfReviewSession,
    appModal,
    setAppModal,
    isLockedRef: privacy.isLockedRef,
    roleConfiguredRef,
    realmById,
  });
  collapseOverlaysRef.current = backStack.collapseOverlaysOnLock;

  const nearby = useNearbySyncController({
    progress,
    setProgress,
    progressRef,
    screenRef,
    chatStore,
    setChatStore,
    chatStoreRef,
    setUnreadChatCount,
    setUpdatedSyncSetIds,
    markUpdatedSetsFromDiff,
    setAppModal,
    isSyncModalOpen: appModal === 'sync',
    triggerHaptic,
    setLookup,
    onUnexpectedDisconnect: () => {
      pushToast({
        message: 'انقطع الاتصال القريب مع الجهاز الآخر',
        tone: 'warning',
        durationMs: 5500,
        dedupeKey: 'nearby-disconnect',
        actionLabel: 'إعادة الربط',
        onAction: () => setAppModal('sync'),
      });
    },
    onRemoteChatCleared: () => {
      pushToast({
        message: 'تم مسح سجل المحادثة من الجهاز الآخر',
        tone: 'info',
        durationMs: 3200,
        dedupeKey: 'remote-chat-clear',
      });
    },
    onPartnerReaction: (setId, _questionId, reaction) => {
      if (!reaction) return;
      const label =
        PARTNER_REACTION_OPTIONS.find((item) => item.id === reaction)?.label ?? 'إعجاب';
      const setTitle = setLookup.get(setId)?.set.title;
      pushToast({
        message: setTitle
          ? `انطباع ${progressRef.current.partnerSnapshot.partnerName} على «${setTitle}»: ${label}`
          : `وصل انطباع ${progressRef.current.partnerSnapshot.partnerName}: «${label}»`,
        tone: 'info',
        durationMs: 3200,
        dedupeKey: 'partner-reaction-live',
      });
    },
  });

  const cloud = useCloudSyncController({
    progress,
    setProgress,
    progressRef,
    screenRef,
    isLocked: privacy.isLocked,
    chatStore,
    setChatStore,
    chatStoreRef,
    setUnreadChatCount,
    markUpdatedSetsFromDiff,
    setAppModal,
    syncModalOpen: appModal === 'sync',
    onIncomingChatNotification: () => {
      nocturnalAudio.playSelect(progressRef.current.settings.soundEnabled);
      triggerHaptic();
    },
    onRemoteChatCleared: () => {
      pushToast({
        message: 'تم مسح سجل المحادثة من الجهاز الآخر',
        tone: 'info',
        durationMs: 3200,
        dedupeKey: 'remote-chat-clear',
      });
    },
    onPartnerJoined: () => {
      pushToast({
        message:
          progressRef.current.role === 'husband'
            ? 'انضمت الشريكة إلى الخزنة السحابية المشتركة بنجاح'
            : 'انضم الشريك إلى الخزنة السحابية المشتركة بنجاح',
        tone: 'success',
        durationMs: 3200,
        dedupeKey: 'partner-joined',
      });
    },
    onActionFeedback: (message, tone) => {
      pushToast({
        message,
        tone,
        durationMs: tone === 'error' || tone === 'warning' ? 5000 : 3000,
      });
    },
  });
  syncOnlineStateRef.current = cloud.setIsOnline;

  useEffect(() => {
    if (screen === 'chat') {
      setUnreadChatCount(0);
    }
  }, [screen]);

  const handleStartFromHome = useCallback(() => {
    nocturnalAudio.playConfirm(progressRef.current.settings.soundEnabled);
    triggerHaptic();
    backStack.navigateTo('modes');
  }, [triggerHaptic, backStack]);

  const resumeTargetRef = useRef<ReturnType<typeof getResumeTarget>>(null);
  const handleStartLevelDirectlyRef = useRef<
    (
      realmId: string,
      setId: string,
      returnTo?: ScreenId,
      navOptions?: { replace?: boolean }
    ) => void
  >(() => {});

  // Keyboard support on Home screen (Enter / Space) without double-firing focused controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        !progress.roleConfigured ||
        privacy.isLocked ||
        privacy.pinModalMode !== null ||
        screen !== 'home' ||
        appModal !== 'none'
      ) {
        return;
      }
      if (
        e.target instanceof HTMLElement &&
        e.target.closest('button, a, input, textarea, select')
      ) {
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const target = resumeTargetRef.current;
        if (target) {
          handleStartLevelDirectlyRef.current(target.realm.id, target.set.id, 'home');
        } else {
          handleStartFromHome();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    progress.roleConfigured,
    privacy.isLocked,
    privacy.pinModalMode,
    screen,
    appModal,
    handleStartFromHome,
  ]);

  const handleViewSetInLog = useCallback(
    (realmId: string, setId?: string) => {
      playTapFeedback();
      setIsQuestionSessionActive(false);
      setIsSelfReviewSession(false);
      setActiveRealmId(realmId);
      setLogInitialSetId(setId ?? null);
      backStack.navigateTo('log', {
        collapseToRoot: true,
        realmId,
        logSetId: setId ?? null,
      });
    },
    [playTapFeedback, backStack]
  );

  const handleReviewCompletedSet = useCallback(
    (
      realmId: string,
      setId: string,
      returnTo: ScreenId = 'realms',
      navOptions?: { replace?: boolean }
    ) => {
      const realm = realmById.get(realmId) ?? realms[0];
      const setEntry = setLookup.get(setId);
      const targetSet =
        setEntry && setEntry.realm.id === realm.id ? setEntry.set : realm.sets[0];
      const tier = Math.min(6, Math.max(1, realm.readinessTier ?? 1)) as StageTierNumber;
      void ensureStageLoaded(tier);
      nocturnalAudio.playConfirm(progressRef.current.settings.soundEnabled);
      triggerHaptic();
      setActiveRealmId(realm.id);
      setActiveSetId(targetSet.id);
      setRoundStartQuestionIndex(0);
      setAllowInitialAnsweredJump(false);
      setQuestionReturnScreen(returnTo);
      setIsSelfReviewSession(true);
      setIsQuestionSessionActive(true);
      backStack.navigateTo('question', {
        replace: navOptions?.replace,
        realmId: realm.id,
        setId: targetSet.id,
        questionReturnScreen: returnTo,
      });
    },
    [realmById, realms, setLookup, ensureStageLoaded, triggerHaptic, backStack, progressRef]
  );

  const handleStartLevelDirectly = useCallback(
    (
      realmId: string,
      setId: string,
      returnTo: ScreenId = 'realms',
      navOptions?: { replace?: boolean }
    ) => {
      const realm = realmById.get(realmId) ?? realms[0];
      const setEntry = setLookup.get(setId);
      const targetSet =
        setEntry && setEntry.realm.id === realm.id ? setEntry.set : realm.sets[0];
      const tier = Math.min(6, Math.max(1, realm.readinessTier ?? 1)) as StageTierNumber;
      void ensureStageLoaded(tier);
      setIsSelfReviewSession(false);
      setAllowInitialAnsweredJump(false);

      if (progress.role === 'husband') {
        clearUpdatedSyncSetId(targetSet.id);
        nocturnalAudio.playConfirm(progress.settings.soundEnabled);
        triggerHaptic();
        setActiveRealmId(realm.id);
        setActiveSetId(targetSet.id);
        setRoundStartQuestionIndex(0);
        setQuestionReturnScreen(returnTo);
        setIsQuestionSessionActive(true);
        backStack.navigateTo('question', {
          replace: navOptions?.replace,
          realmId: realm.id,
          setId: targetSet.id,
          questionReturnScreen: returnTo,
        });
        return;
      }

      if (getSetProgress(progress, targetSet).isCompleted) {
        handleReviewCompletedSet(realm.id, targetSet.id, returnTo, navOptions);
        return;
      }
      const nextIdx = getNextUnansweredQuestionIndex(
        progress.answersBySet[targetSet.id],
        targetSet
      );
      nocturnalAudio.playConfirm(progress.settings.soundEnabled);
      triggerHaptic();
      setActiveRealmId(realm.id);
      setActiveSetId(targetSet.id);
      setRoundStartQuestionIndex(nextIdx);
      setQuestionReturnScreen(returnTo);
      setIsQuestionSessionActive(true);
      backStack.navigateTo('question', {
        replace: navOptions?.replace,
        realmId: realm.id,
        setId: targetSet.id,
        questionReturnScreen: returnTo,
      });
    },
    [
      realmById,
      realms,
      setLookup,
      ensureStageLoaded,
      progress,
      triggerHaptic,
      backStack,
      handleReviewCompletedSet,
      clearUpdatedSyncSetId,
    ]
  );
  handleStartLevelDirectlyRef.current = handleStartLevelDirectly;

  useEffect(() => {
    const tier = Math.min(6, Math.max(1, activeRealm.readinessTier ?? 1)) as StageTierNumber;
    void ensureStageLoaded(tier);
  }, [activeRealm.readinessTier, ensureStageLoaded]);

  useEffect(() => {
    let cancelled = false;
    const tiers: StageTierNumber[] = [1, 2, 3, 4, 5, 6];
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      for (const tier of tiers) {
        void ensureStageLoaded(tier);
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [ensureStageLoaded]);

  const handleConfirmQuestion = (questionId: string, selectedOptions: string[]) => {
    triggerHaptic();
    const nextUpdatedAt = getNextMonotonicQuestionTimestamp(
      progressRef.current.modeProgress.questions.updatedAt
    );
    const questionObj = activeSet.questions.find((q) => q.id === questionId);
    const prevSelected = progressRef.current.answersBySet[activeSet.id]?.[questionId] ?? [];
    setProgress((prev) => {
      let updated = confirmQuestionAnswer(
        prev,
        activeSet.id,
        questionId,
        selectedOptions,
        activeSet.questions.length,
        nextUpdatedAt
      );
      if (questionObj && prevSelected.length > 0) {
        const prevOpts = questionObj.options.filter((o) => prevSelected.includes(o.id));
        const nextOpts = questionObj.options.filter((o) => selectedOptions.includes(o.id));
        const fromTone = resolveDominantToneTag(prevOpts);
        const toTone = resolveDominantToneTag(nextOpts);
        if (fromTone && toTone && fromTone !== toTone) {
          updated = recordEvolutionSnapshot(updated, {
            axisId: activeRealm.id,
            questionId,
            fromTones: [fromTone],
            toTones: [toTone],
            shiftNote: `تحول النبض في ${activeRealm.title}`,
            recordedAt: nextUpdatedAt,
          });
        }
      }
      return updated;
    });
    cloud.markCloudUploadPending();
    if (
      progressRef.current.role === 'wife' &&
      nearby.busRef.current?.getState().status === 'connected'
    ) {
      void nearby.busRef.current.emitLiveEvent({
        type: 'QUESTION_ANSWERED_LIVE',
        realmId: activeRealm.id,
        setId: activeSet.id,
        questionId,
        selectedIds: selectedOptions,
        updatedAt: nextUpdatedAt,
      });
    }
  };

  const handleCompleteSet = () => {
    playTapFeedback();
    setAllowInitialAnsweredJump(false);
    setIsQuestionSessionActive(false);
    backStack.navigateTo('completion', { replace: true });
  };

  const handleReplaySet = () => {
    nocturnalAudio.playConfirm(progress.settings.soundEnabled);
    triggerHaptic();
    const nextUpdatedAt = getNextMonotonicQuestionTimestamp(
      progressRef.current.modeProgress.questions.updatedAt
    );
    clearQuestionDraftsForSet(activeSet.id);
    setProgress((prev) => resetSetProgress(prev, activeSet.id, nextUpdatedAt));
    cloud.markCloudUploadPending();
    if (
      progressRef.current.role === 'wife' &&
      nearby.busRef.current?.getState().status === 'connected'
    ) {
      void nearby.busRef.current.emitLiveEvent({
        type: 'SET_RESET_LIVE',
        setId: activeSet.id,
        updatedAt: nextUpdatedAt,
      });
    }
    setRoundStartQuestionIndex(0);
    setAllowInitialAnsweredJump(false);
    setIsSelfReviewSession(false);
    setIsQuestionSessionActive(true);
    backStack.navigateTo('question', {
      replace: screenRef.current === 'completion',
      realmId: activeRealm.id,
      setId: activeSet.id,
    });
  };

  const handleReplaySpecificSet = useCallback(
    (realmId: string, setId: string) => {
      const realm = realmById.get(realmId) ?? realms[0];
      const setEntry = setLookup.get(setId);
      const targetSet =
        setEntry && setEntry.realm.id === realm.id ? setEntry.set : realm.sets[0];
      const tier = Math.min(6, Math.max(1, realm.readinessTier ?? 1)) as StageTierNumber;
      void ensureStageLoaded(tier);
      nocturnalAudio.playConfirm(progress.settings.soundEnabled);
      triggerHaptic();
      const nextUpdatedAt = getNextMonotonicQuestionTimestamp(
        progressRef.current.modeProgress.questions.updatedAt
      );
      clearQuestionDraftsForSet(targetSet.id);
      setProgress((prev) => resetSetProgress(prev, targetSet.id, nextUpdatedAt));
      cloud.markCloudUploadPending();
      if (
        progressRef.current.role === 'wife' &&
        nearby.busRef.current?.getState().status === 'connected'
      ) {
        void nearby.busRef.current.emitLiveEvent({
          type: 'SET_RESET_LIVE',
          setId: targetSet.id,
          updatedAt: nextUpdatedAt,
        });
      }
      setActiveRealmId(realm.id);
      setActiveSetId(targetSet.id);
      setRoundStartQuestionIndex(0);
      setAllowInitialAnsweredJump(false);
      setQuestionReturnScreen('realms');
      setIsSelfReviewSession(false);
      setIsQuestionSessionActive(true);
      backStack.navigateTo('question', {
        realmId: realm.id,
        setId: targetSet.id,
        questionReturnScreen: 'realms',
      });
    },
    [
      realmById,
      realms,
      setLookup,
      ensureStageLoaded,
      progress.settings.soundEnabled,
      triggerHaptic,
      backStack,
      cloud,
      nearby.busRef,
      progressRef,
      setProgress,
    ]
  );

  const handleStartNextSet = (nextSetId: string) => {
    handleStartLevelDirectly(activeRealm.id, nextSetId, questionReturnScreen, {
      replace: screenRef.current === 'completion',
    });
  };

  const handleStartNextRealm = (nextRealmId: string) => {
    const nextRealm = realmById.get(nextRealmId) ?? realms[0];
    nocturnalAudio.playConfirm(progress.settings.soundEnabled);
    triggerHaptic();
    setActiveRealmId(nextRealm.id);
    setOpenRealmSheetOnArrival(true);
    backStack.navigateTo('realms', {
      replace: screenRef.current === 'completion',
      realmId: nextRealm.id,
    });
  };

  const handleToggleSetting = (key: keyof GameSettings) => {
    const nextValue = !progress.settings[key];
    if (key === 'soundEnabled') {
      if (nextValue) {
        nocturnalAudio.playConfirm(true);
      }
    } else {
      nocturnalAudio.playSelect(progress.settings.soundEnabled);
    }
    if (
      key === 'hapticsEnabled' &&
      nextValue &&
      typeof navigator !== 'undefined' &&
      'vibrate' in navigator
    ) {
      try {
        navigator.vibrate(10);
      } catch {
        // Ignore if unsupported
      }
    } else if (key !== 'hapticsEnabled') {
      triggerHaptic();
    }
    setProgress((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        [key]: nextValue,
      },
    }));
  };

  const handleChangeThemeMode = useCallback(
    (mode: ThemeMode) => {
      nocturnalAudio.playSelect(progressRef.current.settings.soundEnabled);
      triggerHaptic();
      setProgress((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          themeMode: mode,
        },
      }));
    },
    [progressRef, setProgress, triggerHaptic]
  );

  const handleResetAll = () => {
    nocturnalAudio.playDeselect(progress.settings.soundEnabled);
    triggerHaptic();
    setUpdatedSyncSetIds([]);
    setLogInitialSetId(null);
    setLogInitialTab(null);
    setPendingChatAttachment(null);
    setReplyingToMessage(null);
    setTargetInteractiveItemId(null);
    setTargetMagazineIssueId(null);
    setIsEveningRitualOpen(false);
    setKeepsakeModalData(null);
    setAllowInitialAnsweredJump(false);
    setIsSelfReviewSession(false);
    setIsQuestionSessionActive(false);
    setActiveRealmId(realms[0]?.id ?? 'a01');
    setActiveSetId(realms[0]?.sets[0]?.id ?? 'a01s1');

    if (progressRef.current.role === 'husband') {
      setProgress((prev) => ({
        ...prev,
        modeProgress: createInitialModeProgress(),
        partnerSnapshot: createInitialPartnerSnapshot('husband'),
      }));
      return;
    }

    const nextUpdatedAt = getNextMonotonicQuestionTimestamp(
      progressRef.current.modeProgress.questions.updatedAt
    );
    clearAllSessionDrafts();
    clearSeenReactions();
    setSeenReactionsMap({});
    setChatDraft('');
    setProgress((prev) => ({
      ...createInitialProgress(prev.role, prev.roleConfigured),
      deviceId: prev.deviceId,
      playerName: prev.playerName,
      settings: prev.settings,
      partnerSnapshot: prev.partnerSnapshot,
      modeProgress: {
        ...createInitialModeProgress(),
        questions: {
          updatedAt: nextUpdatedAt,
        },
      },
    }));
    cloud.markCloudUploadPending();
    if (nearby.busRef.current?.getState().status === 'connected') {
      void nearby.busRef.current.emitLiveEvent({
        type: 'ALL_RESET_LIVE',
        updatedAt: nextUpdatedAt,
      });
    }
  };

  const handleLockInitialRole = useCallback(
    (chosenRole: DeviceRole, customName: string) => {
      nocturnalAudio.playConfirm(progressRef.current.settings.soundEnabled);
      triggerHaptic();
      setProgress((prev) => lockInitialDeviceRole(prev, chosenRole, customName));
      if (
        !cloud.pendingInviteCode &&
        nearby.busRef.current?.getState().status !== 'connected' &&
        !cloud.isCloudVaultLinked
      ) {
        pushToast({
          message:
            chosenRole === 'husband'
              ? 'تم تفعيل نسخة الزوج — يمكنك ربط الجهاز بالشريكة الآن'
              : 'تم تفعيل نسخة الزوجة — يمكنكِ ربط الجهاز بالشريك الآن',
          tone: 'info',
          durationMs: 4200,
          dedupeKey: 'post-onboarding-sync',
          actionLabel: 'ربط الآن',
          onAction: () => setAppModal('sync'),
        });
      }
    },
    [
      triggerHaptic,
      cloud.pendingInviteCode,
      cloud.isCloudVaultLinked,
      nearby.busRef,
      pushToast,
    ]
  );

  const handleSwitchDeviceRole = useCallback(
    async (targetRole: DeviceRole) => {
      nocturnalAudio.playConfirm(progressRef.current.settings.soundEnabled);
      triggerHaptic();
      await nearby.handleDisconnectNearby();
      await cloud.resetCloudOnRoleSwitch(progressRef.current.role);
      cancelPendingChatPersist();
      clearChatStoreCompletely();
      clearAllSessionDrafts();
      clearSeenReactions();
      setSeenReactionsMap({});
      setChatStore(createInitialChatStore());
      setUnreadChatCount(0);
      setChatDraft('');
      setUpdatedSyncSetIds([]);
      setLogInitialSetId(null);
      setLogInitialTab(null);
      setChatDraftPrefill(null);
      setPendingChatAttachment(null);
      setReplyingToMessage(null);
      setTargetInteractiveItemId(null);
      setTargetMagazineIssueId(null);
      setActiveRealmId(realms[0]?.id ?? 'a01');
      setActiveSetId(realms[0]?.sets[0]?.id ?? 'a01s1');
      setActiveInteractiveModeId('mode-cards');
      setQuestionReturnScreen('realms');
      setOpenRealmSheetOnArrival(false);
      setIsEveningRitualOpen(false);
      setKeepsakeModalData(null);
      setAllowInitialAnsweredJump(false);
      setIsSelfReviewSession(false);
      setIsQuestionSessionActive(false);
      setProgress((prev) => switchDeviceRole(prev, targetRole));
      pushToast({
        message:
          targetRole === 'husband'
            ? 'تم التحويل إلى نسخة الزوج بنجاح'
            : 'تم التحويل إلى نسخة الزوجة بنجاح',
        tone: 'success',
        durationMs: 3200,
        dedupeKey: 'role-switched',
      });
    },
    [
      nearby,
      cloud,
      cancelPendingChatPersist,
      clearChatStoreCompletely,
      setChatStore,
      setChatDraft,
      setUpdatedSyncSetIds,
      setProgress,
      progressRef,
      triggerHaptic,
      pushToast,
      realms,
    ]
  );

  const handleOpenInteractiveMode = useCallback(
    (modeId: InteractiveModeId) => {
      playTapFeedback();
      setActiveInteractiveModeId(modeId);
      backStack.navigateTo('interactive', { interactiveModeId: modeId });
    },
    [playTapFeedback, backStack]
  );

  const handleOpenMagazine = useCallback(
    (issueId?: string) => {
      playTapFeedback();
      setTargetMagazineIssueId(issueId ?? null);
      backStack.navigateTo('magazine');
    },
    [playTapFeedback, backStack]
  );

  const handleReactToQuestion = useCallback(
    (questionId: string, reaction: PartnerReactionType) => {
      triggerHaptic('confirm');
      const now = Date.now();
      const key = getQuestionReactionKey(activeSet.id, questionId);
      const isClearing = progressRef.current.questionReactions?.[key]?.reaction === reaction;
      setProgress((prev) => setQuestionReaction(prev, activeSet.id, questionId, reaction, now));
      cloud.markSharedStateUploadPending(now);
      if (nearby.busRef.current?.getState().status === 'connected') {
        void nearby.busRef.current.emitLiveEvent({
          type: 'PARTNER_REACTION',
          setId: activeSet.id,
          questionId,
          reaction: isClearing ? null : reaction,
          updatedAt: now,
        });
      }
    },
    [triggerHaptic, activeSet.id, nearby.busRef, cloud, setProgress, progressRef]
  );

  const handleSetPartnerPrediction = useCallback(
    (questionId: string, guessedOptionIds: string[]) => {
      if (progressRef.current.role !== 'husband') return;
      triggerHaptic('confirm');
      const now = Date.now();
      setProgress((prev) =>
        setPartnerPrediction(prev, activeSet.id, questionId, guessedOptionIds, now)
      );
      cloud.markSharedStateUploadPending(now);
      if (nearby.busRef.current?.getState().status === 'connected') {
        void nearby.busRef.current.emitLiveEvent({
          type: 'PARTNER_PREDICTION',
          setId: activeSet.id,
          questionId,
          guessedOptionIds,
          updatedAt: now,
        });
      }
    },
    [triggerHaptic, activeSet.id, nearby.busRef, cloud, setProgress, progressRef]
  );

  const handleDiscussInChat = useCallback(
    (input: ChatDiscussInput) => {
      playTapFeedback();
      const payload = normalizeChatDiscussInput(input);
      setIsQuestionSessionActive(false);
      setIsSelfReviewSession(false);
      setReplyingToMessage(null);
      if (payload.cardRef) {
        setPendingChatAttachment(payload.cardRef);
        setChatDraftPrefill(null);
      } else {
        setPendingChatAttachment(null);
        if (payload.text) {
          setChatDraftPrefill(payload.text);
        }
      }
      backStack.navigateTo('chat', {
        collapseToRoot: true,
      });
    },
    [playTapFeedback, backStack]
  );

  const handleSendChatMessage = useCallback(
    (
      text: string,
      options?: {
        cardRef?: ChatCardRef;
        replyTo?: ChatReplyRef;
        media?: ChatMediaAttachment;
      }
    ) => {
      const cleanText = text.trim();
      if (!cleanText && !options?.media && !options?.cardRef) return;
      const current = progressRef.current;
      const isCloudReady = Boolean(
        cloud.cloudUserRef.current &&
          cloud.cloudStateRef.current.vaultId &&
          cloud.cloudStateRef.current.vaultKey &&
          !cloud.hasVaultAccountMismatchRef.current &&
          current.settings.cloudAutoSyncEnabled
      );
      const msg = createLocalChatMessage({
        senderRole: current.role,
        senderName: current.playerName,
        senderDeviceId: current.deviceId,
        text: cleanText,
        cardRef: options?.cardRef,
        replyTo: options?.replyTo,
        media: options?.media,
        needsCloudUpload: isCloudReady,
        needsNearbyAck: nearby.busRef.current?.getState().status === 'connected',
      });
      setChatStore((prev) => mergeIncomingChatMessage(prev, msg));
      setPendingChatAttachment(null);
      setReplyingToMessage(null);
      nocturnalAudio.playConfirm(current.settings.soundEnabled);
      triggerHaptic();

      if (nearby.busRef.current?.getState().status === 'connected') {
        nearby.nearbySentChatIdsRef.current.add(msg.id);
        void nearby.busRef.current.emitLiveEvent({
          type: 'CHAT_MESSAGE',
          messageId: msg.id,
          senderName: msg.senderName,
          text: msg.text,
          cardRef: msg.cardRef,
          replyTo: msg.replyTo,
          ...(msg.media ? { media: msg.media } : {}),
          createdAt: msg.createdAt,
        });
      }
    },
    [cloud.cloudUserRef, cloud.cloudStateRef, cloud.hasVaultAccountMismatchRef, nearby.busRef, nearby.nearbySentChatIdsRef, triggerHaptic]
  );

  const handleToggleChatLike = useCallback(
    (messageId: string) => {
      const now = Date.now();
      const prevProgress = progressRef.current;
      const nextProgress = toggleChatMessageLike(prevProgress, messageId, now);
      if (nextProgress === prevProgress) return;
      const rec = nextProgress.chatMessageLikes?.[messageId];
      const liked = Boolean(rec?.[prevProgress.role]);
      const updatedAt =
        (prevProgress.role === 'wife' ? rec?.wifeUpdatedAt : rec?.husbandUpdatedAt) ?? now;
      setProgress((prev) => toggleChatMessageLike(prev, messageId, updatedAt));
      cloud.markSharedStateUploadPending(updatedAt);
      if (nearby.busRef.current?.getState().status === 'connected') {
        void nearby.busRef.current.emitLiveEvent({
          type: 'CHAT_LIKE',
          messageId,
          liked,
          updatedAt,
        });
      }
    },
    [cloud, nearby.busRef, progressRef, setProgress]
  );

  const handleSaveMemory = useCallback(
    (input: CreateSpecialMemoryInput): SpecialMemoryItem | undefined => {
      const now = Date.now();
      const result = saveSpecialMemory(progressRef.current, input, now);
      if (!result.added) return undefined;
      setProgress((prev) => saveSpecialMemory(prev, input, result.memory.createdAt).progress);
      cloud.markSharedStateUploadPending(result.memory.createdAt);
      if (nearby.busRef.current?.getState().status === 'connected') {
        void nearby.busRef.current.emitLiveEvent({
          type: 'MEMORY_SAVED',
          memory: result.memory,
          updatedAt: result.memory.createdAt,
        });
      }
      return result.memory;
    },
    [cloud, nearby.busRef, progressRef, setProgress]
  );

  const handleDeleteMemory = useCallback(
    (memoryId: string) => {
      const now = Date.now();
      const nextProgress = deleteSpecialMemory(progressRef.current, memoryId, now);
      if (nextProgress === progressRef.current) return;
      const updatedAt = nextProgress.memoriesUpdatedAt ?? now;
      setProgress((prev) => deleteSpecialMemory(prev, memoryId, updatedAt));
      cloud.markSharedStateUploadPending(updatedAt);
      if (nearby.busRef.current?.getState().status === 'connected') {
        void nearby.busRef.current.emitLiveEvent({
          type: 'MEMORY_DELETED',
          memoryId,
          deletedAt: updatedAt,
        });
      }
    },
    [cloud, nearby.busRef, progressRef, setProgress]
  );

  const handleSaveChatMessageAsMemory = useCallback(
    (msg: ChatMessage) => {
      const existing = findMatchingMemory(progressRef.current.specialMemories, {
        messageId: msg.id,
      });
      if (existing) {
        handleDeleteMemory(existing.id);
        pushToast({
          message: 'تمت إزالة الرسالة من سجل الذكريات',
          tone: 'info',
          durationMs: 2600,
          dedupeKey: 'memory-toggle',
        });
        return;
      }
      handleSaveMemory({
        id: `mem_chat_${msg.id}`,
        sourceKind: 'chat',
        title: msg.cardRef?.title ?? `همسة من ${msg.senderName}`,
        excerpt: msg.text,
        note: msg.replyTo ? `رد على ${msg.replyTo.senderName}` : undefined,
        accentHex: msg.cardRef?.accentHex ?? '#D6286C',
        cardRef: msg.cardRef,
      });
      pushToast({
        message: 'تم توثيق الرسالة في سجل الذكريات الخاصة',
        tone: 'success',
        durationMs: 2800,
        dedupeKey: 'memory-toggle',
      });
    },
    [handleDeleteMemory, handleSaveMemory, progressRef, pushToast]
  );

  const handleOpenCardRef = useCallback(
    (cardRef: ChatCardRef) => {
      playTapFeedback();
      if (cardRef.kind === 'memory') {
        setLogInitialSetId(null);
        setLogInitialTab('memories');
        backStack.navigateTo('log', { collapseToRoot: true });
        return;
      }
      if (cardRef.kind === 'magazine' || cardRef.modeId === 'mode-magazine') {
        setTargetMagazineIssueId(cardRef.itemId ?? null);
        backStack.navigateTo('magazine');
        return;
      }
      if (
        (cardRef.kind === 'card' ||
          cardRef.kind === 'dialogue' ||
          cardRef.kind === 'challenge') &&
        cardRef.modeId
      ) {
        setActiveInteractiveModeId(cardRef.modeId);
        setTargetInteractiveItemId(cardRef.itemId ?? null);
        backStack.navigateTo('interactive', { interactiveModeId: cardRef.modeId });
        return;
      }
      if (cardRef.kind === 'realm-keepsake' && cardRef.realmId) {
        setLogInitialTab('questions');
        setActiveRealmId(cardRef.realmId);
        setLogInitialSetId(cardRef.setId ?? null);
        backStack.navigateTo('log', {
          collapseToRoot: true,
          realmId: cardRef.realmId,
          logSetId: cardRef.setId ?? null,
        });
        return;
      }
      if (cardRef.kind === 'question' && cardRef.realmId && cardRef.setId) {
        const realm = realmById.get(cardRef.realmId) ?? realms[0];
        const setEntry = setLookup.get(cardRef.setId);
        const targetSet =
          setEntry && setEntry.realm.id === realm.id ? setEntry.set : realm.sets[0];
        const tier = Math.min(6, Math.max(1, realm.readinessTier ?? 1)) as StageTierNumber;
        void ensureStageLoaded(tier);
        const targetIndex = Math.max(
          0,
          Math.min((cardRef.questionNumber ?? 1) - 1, Math.max(0, targetSet.questions.length - 1))
        );
        const targetQuestion = targetSet.questions[targetIndex];
        const alreadyAnsweredLocally = Boolean(
          targetQuestion && (progressRef.current.answersBySet[targetSet.id]?.[targetQuestion.id]?.length ?? 0) > 0
        );
        setActiveRealmId(realm.id);
        setActiveSetId(targetSet.id);
        setRoundStartQuestionIndex(targetIndex);
        setAllowInitialAnsweredJump(true);
        setQuestionReturnScreen('log');
        setIsSelfReviewSession(progressRef.current.role !== 'husband' && alreadyAnsweredLocally);
        setIsQuestionSessionActive(true);
        backStack.navigateTo('question', {
          realmId: realm.id,
          setId: targetSet.id,
          questionReturnScreen: 'log',
        });
      }
    },
    [backStack, ensureStageLoaded, playTapFeedback, progressRef, realmById, realms, setLookup]
  );

  const handleSetDareCardStatus = useCallback(
    (cardId: string, status: DareCardStatusType | null) => {
      const now = Date.now();
      triggerHaptic('confirm');
      const existing = progressRef.current.modeProgress.cards.cardStatusById?.[cardId]?.status;
      const resolvedStatus = status === null || existing === status ? null : status;
      setProgress((prev) => setDareCardStatus(prev, cardId, status, now));
      cloud.markSharedStateUploadPending(now);
      if (nearby.busRef.current?.getState().status === 'connected') {
        if (resolvedStatus) {
          void nearby.busRef.current.emitLiveEvent({
            type: 'CARD_STATUS',
            cardId,
            status: resolvedStatus,
            timestamp: now,
          });
        } else {
          window.setTimeout(() => {
            void nearby.busRef.current?.sendSharedStateNow();
          }, 0);
        }
      }
    },
    [cloud, nearby.busRef, progressRef, setProgress, triggerHaptic]
  );

  const handleChallengeTimerEvent = useCallback(
    (challengeId: string, action: 'start' | 'pause' | 'complete', durationSec: number) => {
      const now = Date.now();
      if (action === 'complete') {
        setProgress((prev) => completeEveningChallenge(prev, challengeId, now));
        cloud.markSharedStateUploadPending(now);
      }
      if (nearby.busRef.current?.getState().status === 'connected') {
        void nearby.busRef.current.emitLiveEvent({
          type: 'CHALLENGE_TIMER',
          challengeId,
          action,
          durationSec,
          startedAt: now,
        });
      }
    },
    [cloud, nearby.busRef, setProgress]
  );

  const handleToggleTonightHighlight = useCallback(
    (realmId: string, setId: string, questionId: string) => {
      if (progressRef.current.role !== 'wife') return;
      triggerHaptic('confirm');
      const now = Date.now();
      const currentHl = progressRef.current.tonightHighlight;
      const isClearing =
        currentHl?.realmId === realmId &&
        currentHl?.setId === setId &&
        currentHl?.questionId === questionId;
      const nextPayload = isClearing ? null : { realmId, setId, questionId };
      const safeNow = Math.max(now, (progressRef.current.tonightHighlightUpdatedAt ?? 0) + 1);
      setProgress((prev) => setTonightQuestionHighlight(prev, nextPayload, safeNow));
      cloud.markSharedStateUploadPending(safeNow);
      if (nearby.busRef.current?.getState().status === 'connected') {
        void nearby.busRef.current.emitLiveEvent({
          type: 'TONIGHT_HIGHLIGHT',
          highlight: nextPayload
            ? {
                ...nextPayload,
                updatedAt: safeNow,
                giftedByRole: 'wife',
              }
            : null,
          updatedAt: safeNow,
        });
      }
      pushToast({
        message: isClearing
          ? 'تم إلغاء تثبيت سؤال الليلة'
          : 'تم إهداء السؤال لشريككِ في شاشة الليلة',
        tone: isClearing ? 'info' : 'success',
        durationMs: 2800,
        dedupeKey: 'tonight-highlight',
      });
    },
    [cloud, nearby.busRef, progressRef, pushToast, setProgress, triggerHaptic]
  );

  const handleOpenMemoryKeepsake = useCallback(
    (memory: SpecialMemoryItem) => {
      const coupleLabel = `${progressRef.current.playerName} و ${progressRef.current.partnerSnapshot.partnerName}`;
      let dateLabel = '';
      try {
        dateLabel = new Intl.DateTimeFormat('ar-EG', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }).format(new Date(memory.createdAt));
      } catch {
        dateLabel = '';
      }
      const spec: KeepsakeCardSpec = {
        kindLabel: 'بطاقة ذكرى خاصة',
        title: memory.title,
        subtitle: memory.cardRef?.badge,
        coupleLabel,
        dateLabel,
        accentHex: memory.accentHex ?? '#D6286C',
        items: [
          {
            label: 'تفاصيل اللحظة',
            value: memory.excerpt,
          },
          ...(memory.note
            ? [
                {
                  label: 'ملاحظة',
                  value: memory.note,
                },
              ]
            : []),
        ],
        footerNote: 'من ألبوم ليالي الورد الخاص',
      };
      const plainText = [memory.title, memory.excerpt, memory.note]
        .filter(Boolean)
        .join('\n—\n');
      setKeepsakeModalData({
        spec,
        plainText,
        filename: `layali-memory-${memory.id}.png`,
      });
    },
    [progressRef]
  );

  const handleOpenQuestionAtIndex = useCallback(
    (realmId: string, setId: string, questionIndex: number, returnTo: ScreenId = 'home') => {
      const realm = realmById.get(realmId) ?? realms[0];
      const setEntry = setLookup.get(setId);
      const targetSet =
        setEntry && setEntry.realm.id === realm.id ? setEntry.set : realm.sets[0];
      const tier = Math.min(6, Math.max(1, realm.readinessTier ?? 1)) as StageTierNumber;
      void ensureStageLoaded(tier);
      const safeIndex = Math.max(0, Math.min(questionIndex, Math.max(0, targetSet.questions.length - 1)));
      const targetQuestion = targetSet.questions[safeIndex];
      const alreadyAnsweredLocally = Boolean(
        targetQuestion &&
          (progressRef.current.answersBySet[targetSet.id]?.[targetQuestion.id]?.length ?? 0) > 0
      );
      nocturnalAudio.playConfirm(progressRef.current.settings.soundEnabled);
      triggerHaptic();
      setActiveRealmId(realm.id);
      setActiveSetId(targetSet.id);
      setRoundStartQuestionIndex(safeIndex);
      setAllowInitialAnsweredJump(true);
      setQuestionReturnScreen(returnTo);
      setIsSelfReviewSession(progressRef.current.role !== 'husband' && alreadyAnsweredLocally);
      setIsQuestionSessionActive(true);
      backStack.navigateTo('question', {
        realmId: realm.id,
        setId: targetSet.id,
        questionReturnScreen: returnTo,
      });
    },
    [backStack, ensureStageLoaded, progressRef, realmById, realms, setLookup, triggerHaptic]
  );

  const handleClearChat = useCallback(async (): Promise<
    'cleared-all' | 'cleared-local-queued' | 'cleared-local'
  > => {
    nocturnalAudio.playDeselect(progressRef.current.settings.soundEnabled);
    triggerHaptic();
    const clearedAt = Date.now();
    const user = cloud.cloudUserRef.current;
    const currentCloud = cloud.cloudStateRef.current;
    const isCloudLinkedNow = Boolean(
      user && currentCloud.vaultId && !cloud.hasVaultAccountMismatchRef.current
    );
    const shouldQueueCloudClear = isCloudLinkedNow && !cloud.isOnlineRef.current;
    const wasNearbyConnected = nearby.busRef.current?.getState().status === 'connected';

    cloud.setFailedCloudChatIds([]);
    cloud.resetOlderMessages();
    setChatStore((prev) =>
      clearLocalChatHistory(prev, clearedAt, {
        pendingCloudClearAt: shouldQueueCloudClear ? clearedAt : null,
        pendingCloudClearVaultId: shouldQueueCloudClear ? currentCloud.vaultId : null,
      })
    );
    void clearArchivedChatMessagesUpToFromIdb(clearedAt);
    clearChatDraft();
    setChatDraft('');
    setUnreadChatCount(0);
    if (isCloudLinkedNow) {
      cloud.markSharedStateUploadPending(clearedAt);
    }
    if (wasNearbyConnected) {
      void nearby.busRef.current?.emitLiveEvent({
        type: 'CHAT_CLEAR',
        clearedAt,
      });
    }
    if (isCloudLinkedNow && currentCloud.vaultId && cloud.isOnlineRef.current) {
      try {
        const { clearCloudChatMessages } = await loadCloudSyncModule();
        await clearCloudChatMessages(currentCloud.vaultId, clearedAt);
        return 'cleared-all';
      } catch {
        // Persist pending clear watermark scoped to active vault so cloud deletion retries on reconnect
        const vaultIdSnapshot = currentCloud.vaultId;
        setChatStore((prev) => ({
          ...prev,
          pendingCloudClearAt: prev.pendingCloudClearAt
            ? Math.max(prev.pendingCloudClearAt, clearedAt)
            : clearedAt,
          pendingCloudClearVaultId: vaultIdSnapshot,
        }));
        return 'cleared-local-queued';
      }
    }
    if (shouldQueueCloudClear) {
      return 'cleared-local-queued';
    }
    if (wasNearbyConnected) {
      return 'cleared-all';
    }
    return 'cleared-local';
  }, [cloud, nearby.busRef, triggerHaptic, progressRef, setChatStore, setChatDraft]);

  const handleForgotPinWipeAll = useCallback(() => {
    nocturnalAudio.playDeselect(progressRef.current.settings.soundEnabled);
    const prevRole = progressRef.current.role;

    wipeAllPersistedStores();
    clearSeenReactions();
    setSeenReactionsMap({});
    void nearby.handleDisconnectNearby();
    privacy.wipeSecurityState();
    cloud.wipeCloudOnForgotPin(prevRole);
    backStack.resetStackToHome();

    hasUnsavedQuestionRef.current = false;
    setQuestionLeaveRequest(null);
    setUnreadChatCount(0);
    setChatDraftPrefill(null);
    setPendingChatAttachment(null);
    setReplyingToMessage(null);
    setTargetInteractiveItemId(null);
    setTargetMagazineIssueId(null);
    setIsEveningRitualOpen(false);
    setKeepsakeModalData(null);
    setAllowInitialAnsweredJump(false);
    setActiveRealmId(realms[0]?.id ?? 'a01');
    setActiveSetId(realms[0]?.sets[0]?.id ?? 'a01s1');
    setActiveInteractiveModeId('mode-cards');
    setRoundStartQuestionIndex(0);
    setOpenRealmSheetOnArrival(false);
    setLogInitialSetId(null);
    setLogInitialTab(null);
    setQuestionReturnScreen('realms');
    setIsQuestionSessionActive(false);
    setIsQuestionTransitioning(false);
    setIsSelfReviewSession(false);
    screenRef.current = 'home';
    setScreen('home');
    setAppModal('none');
  }, [backStack, cloud, nearby, privacy, progressRef, realms, wipeAllPersistedStores]);

  const handleExportEncryptedBackup = useCallback(
    async (passphrase: string) => {
      const archived = await loadArchivedChatMessagesFromIdb(
        Date.now() + 1,
        2000,
        chatStoreRef.current.clearedAt
      ).catch(() => []);
      const mergedMap = new Map(chatStoreRef.current.messages.map((m) => [m.id, m]));
      for (const msg of archived) {
        if (!mergedMap.has(msg.id)) {
          mergedMap.set(msg.id, msg);
        }
      }
      const combinedStore = {
        ...chatStoreRef.current,
        messages: Array.from(mergedMap.values()).sort(
          (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)
        ),
      };
      const envelope = await encryptLocalBackupEnvelope(
        progressRef.current,
        combinedStore,
        passphrase
      );
      const blob = new Blob([JSON.stringify(envelope, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const stamp = new Date(envelope.exportedAt).toISOString().slice(0, 10);
      link.href = url;
      link.download = `layali-alward-backup-${stamp}.layali.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      return {
        answeredCount: envelope.stats.answeredCount,
        chatMessagesCount: envelope.stats.chatMessagesCount,
      };
    },
    [chatStoreRef, progressRef]
  );

  const handleImportEncryptedBackup = useCallback(
    async (rawJsonText: string, passphrase: string) => {
      const restored = await decryptLocalBackupEnvelope(rawJsonText, passphrase);
      const prevRole = progressRef.current.role;

      await nearby.handleDisconnectNearby();
      if (restored.progress.role !== prevRole) {
        await cloud.resetCloudOnRoleSwitch(prevRole);
      }

      await clearArchivedChatMessagesFromIdb();
      if (restored.archivedChatMessages.length > 0) {
        await archiveChatMessagesToIdb(restored.archivedChatMessages);
      }

      cloud.resetOlderMessages();
      cloud.setFailedCloudChatIds([]);
      clearAllSessionDrafts();
      clearSeenReactions();
      setSeenReactionsMap({});
      setChatDraft('');
      setUnreadChatCount(0);
      setUpdatedSyncSetIds([]);
      setLogInitialSetId(null);
      setLogInitialTab(null);
      setPendingChatAttachment(null);
      setReplyingToMessage(null);
      setTargetInteractiveItemId(null);
      setTargetMagazineIssueId(null);

      setProgress(restored.progress);
      setChatStore(restored.chatStore);

      if (restored.progress.role === prevRole) {
        cloud.markCloudUploadPending();
        cloud.markSharedStateUploadPending(Date.now());
      }

      pushToast({
        message: 'تمت استعادة النسخة الاحتياطية المشفّرة بنجاح',
        tone: 'success',
        durationMs: 3200,
        dedupeKey: 'backup-restored',
      });
      return {
        answeredCount: restored.stats.answeredCount,
        chatMessagesCount: restored.stats.chatMessagesCount,
      };
    },
    [cloud, nearby, progressRef, pushToast, setChatDraft, setChatStore, setProgress, setUpdatedSyncSetIds]
  );

  const viewProgress = useMemo(() => getQuestionsViewProgress(progress), [progress]);
  const currentSetSummary = useMemo(
    () => getSetProgress(viewProgress, activeSet),
    [viewProgress, activeSet]
  );
  const currentRealmSummary = useMemo(
    () => getRealmProgress(viewProgress, activeRealm),
    [viewProgress, activeRealm]
  );
  const nextSetInRealm = useMemo(
    () => getNextIncompleteSetInRealm(viewProgress, activeRealm, activeSet.id),
    [viewProgress, activeRealm, activeSet.id]
  );
  const nextIncompleteRealm = useMemo(
    () => getNextIncompleteRealm(viewProgress, realms, activeRealm.id),
    [viewProgress, realms, activeRealm.id]
  );

  const activeInteractiveMode = useMemo(
    () =>
      GAME_MODES.find((m) => m.id === activeInteractiveModeId) ??
      GAME_MODES.find((m) => m.id === 'mode-cards') ??
      GAME_MODES[0],
    [activeInteractiveModeId]
  );

  const accentHex =
    !progress.roleConfigured ||
    screen === 'home' ||
    screen === 'chat' ||
    screen === 'log' ||
    screen === 'profile'
      ? '#D6286C'
      : screen === 'magazine'
        ? (GAME_MODES.find((m) => m.id === 'mode-magazine')?.accentHex ?? '#D6286C')
        : screen === 'interactive'
          ? activeInteractiveMode.accentHex
          : activeRealm.accentHex;

  const resumeTarget = useMemo(
    () => getResumeTarget(viewProgress, realms, updatedSyncSetIds),
    [viewProgress, realms, updatedSyncSetIds]
  );
  const homeResumeTarget = useMemo(
    () =>
      progress.role === 'husband'
        ? getPartnerReviewTarget(viewProgress, realms, updatedSyncSetIds)
        : resumeTarget,
    [progress.role, viewProgress, realms, updatedSyncSetIds, resumeTarget]
  );
  resumeTargetRef.current = homeResumeTarget;

  const interactiveResumeModeId = useMemo<InteractiveModeId | null>(() => {
    if (homeResumeTarget) return null;
    const lastMode = loadLastSelectedModeId();
    if (
      lastMode === 'mode-cards' ||
      lastMode === 'mode-dialogue' ||
      lastMode === 'mode-challenges'
    ) {
      return lastMode;
    }
    const { cards, dialogue, challenges } = progress.modeProgress;
    if (cards.drawnCount > 0 || cards.sessionsCompleted > 0) return 'mode-cards';
    if (dialogue.discussedTopicIds.length > 0 || dialogue.sessionsCompleted > 0) {
      return 'mode-dialogue';
    }
    if (challenges.completedChallengeIds.length > 0 || challenges.sessionsCompleted > 0) {
      return 'mode-challenges';
    }
    return null;
  }, [homeResumeTarget, progress.modeProgress, screen]);

  const interactiveResumeMode = useMemo(
    () =>
      interactiveResumeModeId
        ? GAME_MODES.find((m) => m.id === interactiveResumeModeId) ?? null
        : null,
    [interactiveResumeModeId]
  );

  const { wifeUnseenReactionSetIds, wifeUnseenReactionCount } = useMemo(() => {
    if (progress.role !== 'wife' || !progress.questionReactions) {
      return { wifeUnseenReactionSetIds: [] as string[], wifeUnseenReactionCount: 0 };
    }
    const setIds = new Set<string>();
    let count = 0;
    for (const [key, rec] of Object.entries(progress.questionReactions)) {
      if (rec && rec.updatedAt > (seenReactionsMap[key] ?? 0)) {
        count += 1;
        const setId = key.split('::')[0];
        if (setId) setIds.add(setId);
      }
    }
    return {
      wifeUnseenReactionSetIds: Array.from(setIds),
      wifeUnseenReactionCount: count,
    };
  }, [progress.role, progress.questionReactions, seenReactionsMap]);

  const tonightHighlightTarget = useMemo(() => {
    const hl = progress.tonightHighlight;
    if (!hl) return null;
    const realm = realmById.get(hl.realmId);
    const setEntry = setLookup.get(hl.setId);
    if (!realm || !setEntry || setEntry.realm.id !== realm.id) return null;
    const questionIndex = setEntry.set.questions.findIndex((q) => q.id === hl.questionId);
    if (questionIndex < 0) return null;
    return {
      realmId: realm.id,
      setId: setEntry.set.id,
      questionIndex,
      meta: {
        realmTitle: realm.title,
        setTitle: setEntry.set.title,
        questionNumber: questionIndex + 1,
        note: hl.note,
      },
    };
  }, [progress.tonightHighlight, realmById, setLookup]);

  const dailyWhisper = useMemo(
    () => getDailyWhisperSuggestion(progress, realms, updatedSyncSetIds),
    [progress, realms, updatedSyncSetIds]
  );
  const recommendedRealmId = useMemo(
    () => getRecommendedRealmId(viewProgress, realms, updatedSyncSetIds),
    [viewProgress, realms, updatedSyncSetIds]
  );
  const currentKeepsake = useMemo(
    () =>
      getRealmKeepsakeSummary(
        progress,
        activeRealm,
        progress.partnerSnapshot.partnerName
      ),
    [progress, activeRealm]
  );
  const completionPredictionStats = useMemo(
    () => getPartnerPredictionStats(progress, activeRealm),
    [progress, activeRealm]
  );
  const completionEveningThread = useMemo(
    () =>
      getEveningThreadRecommendations(progress, realms, {
        activeRealmId: activeRealm.id,
        limit: 1,
      })[0] ?? null,
    [progress, realms, activeRealm.id]
  );
  const interactiveEveningThread = useMemo(
    () =>
      getEveningThreadRecommendations(progress, realms, {
        excludeModeId: activeInteractiveModeId,
        limit: 1,
      })[0] ?? null,
    [progress, realms, activeInteractiveModeId]
  );

  const contextWhispers = useMemo(() => {
    const prompts: string[] = [];
    if (progress.role === 'husband' && updatedSyncSetIds.length > 0) {
      const updatedEntry = setLookup.get(updatedSyncSetIds[0]);
      if (updatedEntry) {
        prompts.push(
          `قرأتُ اختياراتكِ في «${updatedEntry.realm.title} — ${updatedEntry.set.title}» وأعجبني ذوقكِ`
        );
      }
    }
    const planTogetherEntry = Object.entries(progress.questionReactions ?? {}).find(
      ([, rec]) => rec.reaction === 'plan-together'
    );
    if (planTogetherEntry) {
      const setId = planTogetherEntry[0].split('::')[0] ?? '';
      const entry = setLookup.get(setId);
      if (entry) {
        prompts.push(`نرتّب لتجربة فكرة «نجرّبها معاً» من عالم «${entry.realm.title}» الليلة؟`);
      }
    }
    const predStats = getPartnerPredictionStats(progress);
    if (predStats.discovery > 0) {
      prompts.push('فاجأتني بعض اختياراتكِ في تحدي التوقّع — أحببتُ اكتشاف جانب جديد منكِ');
    }
    const topThread = getEveningThreadRecommendations(progress, realms, { limit: 1 })[0];
    if (topThread) {
      prompts.push(`ما رأيكِ أن ننتقل إلى «${topThread.title}»؟`);
    }
    if (currentRealmSummary.answeredQuestions > 0) {
      prompts.push(`نكمل الحديث حول محور «${activeRealm.title}» الليلة؟`);
    }
    if (progress.modeProgress.cards.drawnCount > 0) {
      prompts.push('نسحب بطاقة جديدة من بطاقات الجرأة الآن؟');
    }
    return Array.from(new Set(prompts)).slice(0, 4);
  }, [
    progress,
    realms,
    setLookup,
    updatedSyncSetIds,
    currentRealmSummary.answeredQuestions,
    activeRealm.title,
  ]);

  const handleOpenEveningThread = useCallback(
    (thread: EveningThreadRecommendation) => {
      playTapFeedback();
      setIsQuestionSessionActive(false);
      setIsSelfReviewSession(false);
      setActiveInteractiveModeId(thread.modeId);
      setTargetInteractiveItemId(thread.itemId);
      backStack.navigateTo('interactive', { interactiveModeId: thread.modeId });
    },
    [playTapFeedback, backStack]
  );

  const handleOpenDailyWhisper = useCallback(() => {
    playTapFeedback();
    if (dailyWhisper.kind === 'interactive') {
      const targetMode: InteractiveModeId =
        dailyWhisper.modeId === 'mode-dialogue' || dailyWhisper.modeId === 'mode-challenges'
          ? dailyWhisper.modeId
          : 'mode-cards';
      setActiveInteractiveModeId(targetMode);
      setTargetInteractiveItemId(dailyWhisper.itemId ?? null);
      backStack.navigateTo('interactive', { interactiveModeId: targetMode });
      return;
    }
    const targetRealmId = dailyWhisper.realmId ?? recommendedRealmId;
    setActiveRealmId(targetRealmId);
    if (dailyWhisper.setId) {
      const hasPartnerAnswers =
        Object.keys(progress.partnerSnapshot.answersBySet[dailyWhisper.setId] ?? {}).length > 0;
      if (progress.role === 'wife' || hasPartnerAnswers) {
        handleStartLevelDirectly(targetRealmId, dailyWhisper.setId, 'home');
        return;
      }
    }
    backStack.navigateTo('realms', { realmId: targetRealmId });
  }, [
    playTapFeedback,
    dailyWhisper,
    recommendedRealmId,
    progress.role,
    progress.partnerSnapshot.answersBySet,
    handleStartLevelDirectly,
    backStack,
  ]);

  const combinedChatMessages = useMemo(() => {
    if (cloud.olderMessages.length === 0) return chatStore.messages;
    const seenIds = new Set(chatStore.messages.map((m) => m.id));
    const uniqueOlder = cloud.olderMessages.filter(
      (m) => !seenIds.has(m.id) && m.createdAt > chatStore.clearedAt
    );
    if (uniqueOlder.length === 0) return chatStore.messages;
    return [...uniqueOlder, ...chatStore.messages].sort(
      (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)
    );
  }, [cloud.olderMessages, chatStore.messages, chatStore.clearedAt]);

  const connectionStatus = useMemo(
    () =>
      computePartnerConnectionStatus({
        nearbyStatus: nearby.busState.status,
        isCloudLinked: cloud.isCloudVaultLinked,
        isOnline: cloud.isOnline,
        cloudAutoSyncEnabled: progress.settings.cloudAutoSyncEnabled,
        cloudStatus: cloud.cloudStatus,
        cloudPartnerJoined: cloud.cloudPartnerJoined,
      }),
    [
      nearby.busState.status,
      cloud.isCloudVaultLinked,
      cloud.isOnline,
      progress.settings.cloudAutoSyncEnabled,
      cloud.cloudStatus,
      cloud.cloudPartnerJoined,
    ]
  );



  const themeMode: ThemeMode = progress.settings.themeMode ?? 'auto';
  const phoneStageLight =
    screen === 'realms' || screen === 'question' || screen === 'completion'
      ? resolveStageLight(activeRealm, themeMode)
      : themeMode === 'candlelight'
        ? 'plum'
        : 'pearl';
  const isDarkAtmosphere =
    themeMode === 'candlelight' || (phoneStageLight === 'plum' && themeMode !== 'silk');

  const answeredQuestionIds = useMemo(() => {
    const ids = new Set<string>();
    for (const qMap of Object.values(viewProgress.answersBySet)) {
      for (const [qId, picks] of Object.entries(qMap)) {
        if (picks.length > 0) ids.add(qId);
      }
    }
    return ids;
  }, [viewProgress.answersBySet]);

  const hasSafetyFoundation = useMemo(
    () =>
      realms
        .filter((r) => r.readinessTier === 1)
        .some((r) => r.sets.some((s) => Object.keys(viewProgress.answersBySet[s.id] ?? {}).length > 0)),
    [realms, viewProgress.answersBySet]
  );

  const handleWarmDetour = useCallback(() => {
    const sanctuaryRealm =
      realmById.get('a03') ?? realmById.get('a04') ?? realmById.get('a23') ?? realms[0];
    if (!sanctuaryRealm) return;
    const targetSet =
      sanctuaryRealm.sets.find((s) => s.questions.length > 0) ?? sanctuaryRealm.sets[0];
    if (!targetSet) return;
    nocturnalAudio.playSelect(progressRef.current.settings.soundEnabled);
    triggerHaptic('light');
    setActiveRealmId(sanctuaryRealm.id);
    setActiveSetId(targetSet.id);
    setRoundStartQuestionIndex(0);
    setAllowInitialAnsweredJump(false);
    setIsSelfReviewSession(false);
    setIsQuestionSessionActive(true);
    backStack.navigateTo('question', {
      replace: true,
      realmId: sanctuaryRealm.id,
      setId: targetSet.id,
      questionReturnScreen,
    });
    pushToast({
      message: 'انتقلتِ إلى مساحة احتواء هادئة',
      tone: 'info',
      durationMs: 2800,
      dedupeKey: 'warm-detour',
    });
  }, [backStack, progressRef, pushToast, questionReturnScreen, realmById, realms, triggerHaptic]);

  if (!progress.roleConfigured) {
    return (
      <BackNavigationProvider value={backStack.backNavApi}>
        <PhoneStage
          accentHex={accentHex}
          stageLight={phoneStageLight}
          themeMode={themeMode}
          motionEnabled={effectiveMotion}
          animationsPaused={privacy.isAppInBackground}
        >
          <PartnerConnectionBadge
            role={progress.role}
            status={connectionStatus}
            darkMode={isDarkAtmosphere}
            motionEnabled={effectiveMotion}
            onTapFeedback={playTapFeedback}
          />
          <FeedbackToastHost toasts={toasts} onDismiss={dismissToast} darkMode={isDarkAtmosphere} />
          <Suspense fallback={<StageRouteFallback motionEnabled={effectiveMotion} />}>
            <RoleOnboardingScreen
              hasPendingInvite={Boolean(cloud.pendingInviteCode)}
              onConfirmRole={handleLockInitialRole}
              onOpenPrivacyPolicy={() => setIsPrivacyModalOpen(true)}
              onTapFeedback={playTapFeedback}
              motionEnabled={effectiveMotion}
            />
          </Suspense>
          <PrivacyPolicyModal
            isOpen={isPrivacyModalOpen}
            onClose={() => setIsPrivacyModalOpen(false)}
            motionEnabled={effectiveMotion}
          />
        </PhoneStage>
      </BackNavigationProvider>
    );
  }

  const isRootTabScreen =
    screen === 'modes' || screen === 'chat' || screen === 'log' || screen === 'profile';

  const prevScreen = prevScreenRef.current;
  const screenTransitionClass = (() => {
    if (!effectiveMotion || prevScreen === screen) return 'ad-anim-screen-curtain';
    if (ROOT_TAB_SCREENS.has(prevScreen) && ROOT_TAB_SCREENS.has(screen)) {
      return 'ad-anim-screen-curtain';
    }
    const prevDepth = SCREEN_HIERARCHY_DEPTH[prevScreen] ?? 0;
    const nextDepth = SCREEN_HIERARCHY_DEPTH[screen] ?? 0;
    if (nextDepth > prevDepth) return 'ad-anim-screen-forward';
    if (nextDepth < prevDepth) return 'ad-anim-screen-back';
    return 'ad-anim-screen-curtain';
  })();

  return (
    <BackNavigationProvider value={backStack.backNavApi}>
      <PhoneStage
        accentHex={accentHex}
        stageLight={phoneStageLight}
        themeMode={themeMode}
        motionEnabled={effectiveMotion}
        animationsPaused={privacy.isAppInBackground}
        suppressAtmosphere={screen === 'home'}
      >
        <PartnerConnectionBadge
          role={progress.role}
          status={connectionStatus}
          darkMode={isDarkAtmosphere}
          motionEnabled={effectiveMotion}
          onTapFeedback={playTapFeedback}
          onOpenSync={() => setAppModal('sync')}
        />
        <FeedbackToastHost
          toasts={toasts}
          onDismiss={dismissToast}
          darkMode={isDarkAtmosphere}
        />
        {screen === 'home' && (
          <HomeScreen
            role={progress.role}
            partnerName={progress.partnerSnapshot.partnerName}
            hasPartnerSync={progress.partnerSnapshot.lastSyncedAt !== null}
            resumeTarget={homeResumeTarget}
            interactiveResumeLabel={
              interactiveResumeMode ? `استكمال ${interactiveResumeMode.title}` : null
            }
            dailyWhisper={dailyWhisper}
            tonightHighlightMeta={tonightHighlightTarget?.meta ?? null}
            unseenReactionCount={wifeUnseenReactionCount}
            onStart={handleStartFromHome}
            onResume={
              homeResumeTarget
                ? () =>
                    handleStartLevelDirectly(
                      homeResumeTarget.realm.id,
                      homeResumeTarget.set.id,
                      'home'
                    )
                : undefined
            }
            onResumeInteractive={
              interactiveResumeMode
                ? () => handleOpenInteractiveMode(interactiveResumeMode.id as InteractiveModeId)
                : undefined
            }
            onOpenDailyWhisper={handleOpenDailyWhisper}
            onOpenTonightHighlight={
              tonightHighlightTarget
                ? () =>
                    handleOpenQuestionAtIndex(
                      tonightHighlightTarget.realmId,
                      tonightHighlightTarget.setId,
                      tonightHighlightTarget.questionIndex,
                      'home'
                    )
                : undefined
            }
            onOpenPartnerPulse={
              wifeUnseenReactionCount > 0
                ? () => {
                    playTapFeedback();
                    const firstSetId = wifeUnseenReactionSetIds[0] ?? null;
                    const firstEntry = firstSetId ? setLookup.get(firstSetId) : undefined;
                    if (firstEntry) {
                      setActiveRealmId(firstEntry.realm.id);
                    }
                    setLogInitialSetId(firstSetId);
                    setLogInitialTab('questions');
                    backStack.navigateTo('log', {
                      collapseToRoot: true,
                      realmId: firstEntry?.realm.id,
                      logSetId: firstSetId,
                    });
                  }
                : undefined
            }
            onOpenEveningRitual={() => {
              playTapFeedback();
              setIsEveningRitualOpen(true);
            }}
            onOpenSync={() => {
              playTapFeedback();
              setAppModal('sync');
            }}
            onSealTap={() => {
              nocturnalAudio.playCrownTap(progressRef.current.settings.soundEnabled);
              triggerHaptic('confirm');
              setAppModal('sync');
            }}
            motionEnabled={effectiveMotion}
            transitionClassName={screenTransitionClass}
          />
        )}

        <Suspense fallback={<StageRouteFallback motionEnabled={effectiveMotion} />}>
          {screen === 'modes' && (
            <ModesScreen
              modes={GAME_MODES}
              realms={realms}
              progress={progress}
              onOpenMagazine={() => handleOpenMagazine()}
              onExploreRealms={() => backStack.navigateTo('realms')}
              onOpenInteractiveMode={handleOpenInteractiveMode}
              onOpenEveningRitual={() => setIsEveningRitualOpen(true)}
              onBack={() => backStack.goBackTo('home', { replaceIfFallback: true })}
              onTapFeedback={playTapFeedback}
              motionEnabled={effectiveMotion}
              transitionClassName={screenTransitionClass}
            />
          )}

          {screen === 'magazine' && (() => {
            const magazineMode = GAME_MODES.find((m) => m.id === 'mode-magazine') ?? GAME_MODES[0];
            const magazineParent = backStack.getParentScreen();
            const returnToLog = magazineParent === 'log';
            const returnToChat = magazineParent === 'chat';
            return (
              <MagazineScreen
                mode={magazineMode}
                progress={progress}
                initialIssueId={targetMagazineIssueId}
                onInitialIssueHandled={() => setTargetMagazineIssueId(null)}
                onBack={() =>
                  backStack.goBackTo(returnToLog ? 'log' : returnToChat ? 'chat' : 'modes', {
                    replaceIfFallback: true,
                  })
                }
                onExploreRealms={() => backStack.navigateTo('realms')}
                onExplorePage={(issueId, pageId, issuePageIds) => {
                  setProgress((prev) =>
                    markMagazinePageExplored(prev, issueId, pageId, issuePageIds, Date.now())
                  );
                }}
                onToggleFavoriteIssue={(issueId) => {
                  setProgress((prev) => toggleFavoriteMagazineIssue(prev, issueId, Date.now()));
                }}
                onRevealScratch={(scratchId) => {
                  triggerHaptic('confirm');
                  setProgress((prev) => revealMagazineScratch(prev, scratchId, Date.now()));
                }}
                onSelectMoodChoice={(issueId, choiceId) => {
                  triggerHaptic('confirm');
                  setProgress((prev) => setMagazineMoodChoice(prev, issueId, choiceId, Date.now()));
                }}
                onDiscussInChat={handleDiscussInChat}
                onTapFeedback={playTapFeedback}
                motionEnabled={effectiveMotion}
                transitionClassName={screenTransitionClass}
              />
            );
          })()}

          {screen === 'interactive' && (() => {
            const interactiveParent = backStack.getParentScreen();
            const returnToLog = interactiveParent === 'log';
            return (
              <InteractiveModeScreen
                mode={activeInteractiveMode}
                progress={progress}
                isNearbyConnected={nearby.busState.status === 'connected'}
                liveChallengeTimer={nearby.liveChallengeTimer}
                onBack={() =>
                  backStack.goBackTo(returnToLog ? 'log' : 'modes', {
                    replaceIfFallback: true,
                  })
                }
                onRecordCardDraw={(cardId) => {
                  const now = Date.now();
                  setProgress((prev) => recordCardDraw(prev, cardId, now));
                  cloud.markSharedStateUploadPending(now);
                  if (nearby.busRef.current?.getState().status === 'connected') {
                    void nearby.busRef.current.emitLiveEvent({
                      type: 'CARD_DRAWN',
                      deckId: 'default',
                      cardId,
                      drawnBy: progressRef.current.role,
                      timestamp: now,
                    });
                  }
                }}
                onSetCardStatus={handleSetDareCardStatus}
                onToggleFavoriteCard={(cardId) => {
                  const now = Date.now();
                  setProgress((prev) => toggleFavoriteCard(prev, cardId, now));
                  cloud.markSharedStateUploadPending(now);
                  if (nearby.busRef.current?.getState().status === 'connected') {
                    window.setTimeout(() => {
                      void nearby.busRef.current?.sendSharedStateNow();
                    }, 0);
                  }
                }}
                onMarkTopicDiscussed={(topicId) => {
                  const now = Date.now();
                  setProgress((prev) => markDialogueTopicDiscussed(prev, topicId, now));
                  cloud.markSharedStateUploadPending(now);
                  if (nearby.busRef.current?.getState().status === 'connected') {
                    void nearby.busRef.current.emitLiveEvent({
                      type: 'DIALOGUE_TOPIC',
                      topicId,
                      action: 'open',
                      timestamp: now,
                    });
                  }
                }}
                onToggleFavoriteTopic={(topicId) => {
                  const now = Date.now();
                  setProgress((prev) => toggleFavoriteDialogueTopic(prev, topicId, now));
                  cloud.markSharedStateUploadPending(now);
                  if (nearby.busRef.current?.getState().status === 'connected') {
                    void nearby.busRef.current.emitLiveEvent({
                      type: 'DIALOGUE_TOPIC',
                      topicId,
                      action: 'favorite',
                      timestamp: now,
                    });
                  }
                }}
                onCompleteChallenge={(challengeId) => {
                  const now = Date.now();
                  setProgress((prev) => completeEveningChallenge(prev, challengeId, now));
                  cloud.markSharedStateUploadPending(now);
                  if (nearby.busRef.current?.getState().status === 'connected') {
                    void nearby.busRef.current.emitLiveEvent({
                      type: 'CHALLENGE_TIMER',
                      challengeId,
                      action: 'complete',
                      durationSec: 0,
                      startedAt: now,
                    });
                  }
                }}
                onChallengeTimerEvent={handleChallengeTimerEvent}
                onCompleteSession={(modeId) => {
                  const now = Date.now();
                  nocturnalAudio.playComplete(progress.settings.soundEnabled);
                  triggerHaptic('success');
                  setProgress((prev) =>
                    modeId === 'mode-cards'
                      ? completeCardsSession(prev, now)
                      : modeId === 'mode-dialogue'
                        ? completeDialogueSession(prev, now)
                        : completeChallengesSession(prev, now)
                  );
                  cloud.markSharedStateUploadPending(now);
                  if (nearby.busRef.current?.getState().status === 'connected') {
                    window.setTimeout(() => {
                      void nearby.busRef.current?.sendSharedStateNow();
                    }, 0);
                  }
                  pushToast({
                    message: 'تم توثيق هذه الجولة في السجل بنجاح',
                    tone: 'success',
                    durationMs: 3200,
                    dedupeKey: 'interactive-session-complete',
                  });
                }}
                onDiscussInChat={handleDiscussInChat}
                onSaveMemory={handleSaveMemory}
                onDeleteMemory={handleDeleteMemory}
                initialItemId={targetInteractiveItemId}
                onInitialItemHandled={() => setTargetInteractiveItemId(null)}
                eveningThread={interactiveEveningThread}
                onOpenEveningThread={handleOpenEveningThread}
                onTapFeedback={playTapFeedback}
                onTimerComplete={() => {
                  nocturnalAudio.playTimerEnd(progressRef.current.settings.soundEnabled);
                  triggerHaptic('success');
                }}
                motionEnabled={effectiveMotion}
                transitionClassName={screenTransitionClass}
              />
            );
          })()}

          {screen === 'realms' && (() => {
            const realmsParent = backStack.getParentScreen();
            const returnToLog = realmsParent === 'log';
            return (
              <RealmsScreen
                realms={realms}
                progress={progress}
                initialRealmId={activeRealmId}
                recommendedRealmId={recommendedRealmId}
                autoOpenSheet={openRealmSheetOnArrival}
                updatedSetIds={updatedSyncSetIds}
                unseenReactionSetIds={wifeUnseenReactionSetIds}
                onAutoOpenHandled={() => setOpenRealmSheetOnArrival(false)}
                onBack={() =>
                  backStack.goBackTo(returnToLog ? 'log' : 'modes', {
                    replaceIfFallback: true,
                  })
                }
                backLabel={returnToLog ? 'العودة إلى السجل' : 'العودة لأنماط اللعبة'}
                onSelectRealm={setActiveRealmId}
                onSelectLevel={(realmId, setId) =>
                  handleStartLevelDirectly(realmId, setId, 'realms')
                }
                onReplayCompletedSet={handleReplaySpecificSet}
                onReviewCompletedSet={(realmId, setId) =>
                  handleReviewCompletedSet(realmId, setId, 'realms')
                }
                onViewSetInLog={(realmId, setId) => handleViewSetInLog(realmId, setId)}
                onOpenSyncModal={() => setAppModal('sync')}
                onSelectSessionMood={(mood: NightlyVibeMood | null) => {
                  setProgress((prev) => setSessionMomentMood(prev, mood ?? undefined));
                }}
                onRecordRealityCheckIn={(setId: string, outcome: RealityCheckInOutcome) => {
                  const now = Date.now();
                  const axisId = setLookup.get(setId)?.realm.id ?? activeRealm.id;
                  setProgress((prev) =>
                    recordRealityCheckIn(prev, {
                      axisId,
                      setId,
                      outcome,
                      recordedAt: now,
                    })
                  );
                  pushToast({
                    message: 'تم حفظ متابعة خطوة الليلة في السجل',
                    tone: 'success',
                    durationMs: 2600,
                    dedupeKey: 'reality-checkin',
                  });
                }}
                onTapFeedback={playTapFeedback}
                themeMode={themeMode}
                motionEnabled={effectiveMotion}
                transitionClassName={screenTransitionClass}
              />
            );
          })()}

          {screen === 'question' &&
            (progress.role === 'husband' ||
              !currentSetSummary.isCompleted ||
              isQuestionSessionActive ||
              isSelfReviewSession) && (
              <QuestionScreen
                key={`${activeSet.id}-${progress.role}-${isSelfReviewSession ? 'review' : 'play'}`}
                realm={activeRealm}
                set={activeSet}
                savedAnswers={viewProgress.answersBySet[activeSet.id] ?? {}}
                initialQuestionIndex={roundStartQuestionIndex}
                allowInitialAnsweredJump={allowInitialAnsweredJump}
                isSelfReview={isSelfReviewSession && progress.role !== 'husband'}
                questionReactions={progress.questionReactions}
                partnerPredictions={progress.partnerPredictions}
                tonightHighlight={progress.tonightHighlight}
                onToggleTonightHighlight={
                  progress.role === 'wife'
                    ? (questionId) =>
                        handleToggleTonightHighlight(activeRealm.id, activeSet.id, questionId)
                    : undefined
                }
                seenReactionsMap={seenReactionsMap}
                onMarkReactionsSeen={handleMarkReactionsSeen}
                onReactToQuestion={
                  progress.role === 'husband' ? handleReactToQuestion : undefined
                }
                externalLeaveRequest={questionLeaveRequest}
                onClearExternalLeaveRequest={() => setQuestionLeaveRequest(null)}
                onUnsavedSelectionChange={(dirty) => {
                  hasUnsavedQuestionRef.current = dirty;
                }}
                onTransitioningChange={setIsQuestionTransitioning}
                partnerView={
                  progress.role === 'husband'
                    ? {
                        partnerName: progress.partnerSnapshot.partnerName,
                        partnerAnswers:
                          progress.partnerSnapshot.answersBySet[activeSet.id] ?? {},
                        partnerPredictions: progress.partnerPredictions,
                        onSetPartnerPrediction: handleSetPartnerPrediction,
                      }
                    : undefined
                }
                onConfirmAnswer={handleConfirmQuestion}
                onCelebrateLevelComplete={() => {
                  nocturnalAudio.playComplete(progress.settings.soundEnabled);
                  triggerHaptic('success');
                }}
                onGoToLog={() => handleViewSetInLog(activeRealm.id, activeSet.id)}
                onDiscussInChat={handleDiscussInChat}
                savedMemories={progress.specialMemories ?? []}
                onSaveMemory={handleSaveMemory}
                onDeleteMemory={handleDeleteMemory}
                onCompleteSet={handleCompleteSet}
                onExitRound={() => {
                  playTapFeedback();
                  setIsQuestionTransitioning(false);
                  setIsQuestionSessionActive(false);
                  setIsSelfReviewSession(false);
                  setAllowInitialAnsweredJump(false);
                  backStack.goBackTo(questionReturnScreen, { replaceIfFallback: true });
                }}
                onSelectSound={(added) => {
                  triggerHaptic('light');
                  if (added) {
                    nocturnalAudio.playSelect(progress.settings.soundEnabled);
                  } else {
                    nocturnalAudio.playDeselect(progress.settings.soundEnabled);
                  }
                }}
                onConfirmSound={() => {
                  triggerHaptic('confirm');
                  nocturnalAudio.playConfirm(progress.settings.soundEnabled);
                }}
                onRevealSound={() =>
                  nocturnalAudio.playReveal(progress.settings.soundEnabled)
                }
                onErrorSound={() => {
                  triggerHaptic('error');
                  nocturnalAudio.playError(progress.settings.soundEnabled);
                }}
                onReactionSound={() =>
                  nocturnalAudio.playReaction(progress.settings.soundEnabled)
                }
                showCovenantCard={progress.role === 'wife' && !progress.covenantShownOnce}
                onDismissCovenant={() => setProgress((prev) => markCovenantShownOnce(prev))}
                hasSafetyFoundation={hasSafetyFoundation}
                onDeferQuestion={(questionId) =>
                  setProgress((prev) => deferQuestionForLater(prev, questionId, Date.now()))
                }
                deferredQuestionIds={progress.deferredQuestionIds ?? {}}
                onAcknowledgeGreenlight={(targetId) =>
                  setProgress((prev) => acknowledgePartnerGreenlight(prev, targetId))
                }
                themeMode={themeMode}
                seenWhisperRealmIds={progress.seenWhisperRealmIds}
                onWhisperSeen={(realmId) =>
                  setProgress((prev) => markRealmWhisperSeen(prev, realmId))
                }
                dismissedSmartAnchorRealmIds={progress.dismissedSmartAnchorRealmIds}
                onDismissSmartAnchor={(realmId) =>
                  setProgress((prev) => dismissSmartAnchor(prev, realmId))
                }
                onWarmDetour={handleWarmDetour}
                answeredQuestionIds={answeredQuestionIds}
                motionEnabled={effectiveMotion}
                transitionClassName={screenTransitionClass}
              />
            )}

          {(screen === 'completion' ||
            (screen === 'question' &&
              progress.role !== 'husband' &&
              currentSetSummary.isCompleted &&
              !isQuestionSessionActive &&
              !isSelfReviewSession)) && (
            <CompletionScreen
              realm={activeRealm}
              set={activeSet}
              setSummary={currentSetSummary}
              realmSummary={currentRealmSummary}
              nextSetInRealm={nextSetInRealm}
              nextIncompleteRealm={nextIncompleteRealm}
              keepsake={currentKeepsake}
              predictionStats={completionPredictionStats}
              eveningThread={completionEveningThread}
              onOpenEveningThread={handleOpenEveningThread}
              onShareKeepsake={handleDiscussInChat}
              role={progress.role}
              partnerName={progress.partnerSnapshot.partnerName}
              readOnlyReview={isSelfReviewSession && progress.role !== 'husband'}
              hasHardBoundaryInSet={activeSet.questions.some((q) => {
                const picked = viewProgress.answersBySet[activeSet.id]?.[q.id] ?? [];
                return hasHardBoundarySelection(
                  q.options.filter((o) => picked.includes(o.id))
                );
              })}
              returnScreen={questionReturnScreen}
              themeMode={themeMode}
              onReplaySet={handleReplaySet}
              onViewInLog={() => handleViewSetInLog(activeRealm.id, activeSet.id)}
              onStartNextSet={handleStartNextSet}
              onStartNextRealm={handleStartNextRealm}
              onBackToRealms={() => {
                playTapFeedback();
                setIsSelfReviewSession(false);
                backStack.goBackTo('realms', { replaceIfFallback: true });
              }}
              onBackToOrigin={() => {
                playTapFeedback();
                setIsSelfReviewSession(false);
                backStack.goBackTo(questionReturnScreen, { replaceIfFallback: true });
              }}
              motionEnabled={effectiveMotion}
              transitionClassName={screenTransitionClass}
            />
          )}

          {screen === 'log' && (
              <LogScreen
              realms={realms}
              modes={GAME_MODES}
              progress={progress}
              initialRealmId={logInitialSetId ? activeRealmId : undefined}
              initialSetId={logInitialSetId}
              initialTab={logInitialTab}
              onInitialTabHandled={() => setLogInitialTab(null)}
              updatedSetIds={updatedSyncSetIds}
              seenReactionsMap={seenReactionsMap}
              onMarkReactionsSeen={handleMarkReactionsSeen}
              onMarkSetSeen={clearUpdatedSyncSetId}
              onResetSet={(setId) => {
                nocturnalAudio.playDeselect(progress.settings.soundEnabled);
                triggerHaptic();
                const nextUpdatedAt = getNextMonotonicQuestionTimestamp(
                  progressRef.current.modeProgress.questions.updatedAt
                );
                clearQuestionDraftsForSet(setId);
                setProgress((prev) => resetSetProgress(prev, setId, nextUpdatedAt));
                cloud.markCloudUploadPending();
                if (
                  progressRef.current.role === 'wife' &&
                  nearby.busRef.current?.getState().status === 'connected'
                ) {
                  void nearby.busRef.current.emitLiveEvent({
                    type: 'SET_RESET_LIVE',
                    setId,
                    updatedAt: nextUpdatedAt,
                  });
                }
              }}
              onEditSet={(realmId, setId) => {
                clearUpdatedSyncSetId(setId);
                setActiveRealmId(realmId);
                setLogInitialSetId(setId);
                const realm = realmById.get(realmId) ?? realms[0];
                const setEntry = setLookup.get(setId);
                const targetSet =
                  setEntry && setEntry.realm.id === realm.id ? setEntry.set : realm.sets[0];
                if (
                  progress.role !== 'husband' &&
                  getSetProgress(progress, targetSet).isCompleted
                ) {
                  handleReviewCompletedSet(realmId, setId, 'log');
                } else {
                  handleStartLevelDirectly(realmId, setId, 'log');
                }
              }}
              onToggleTonightHighlight={
                progress.role === 'wife' ? handleToggleTonightHighlight : undefined
              }
              onOpenKeepsakeSpec={(spec, plainText, filename) =>
                setKeepsakeModalData({ spec, plainText, filename })
              }
              onOpenMemoryKeepsake={handleOpenMemoryKeepsake}
              onDiscussInChat={handleDiscussInChat}
              onOpenCardRef={handleOpenCardRef}
              onSaveMemory={handleSaveMemory}
              onDeleteMemory={handleDeleteMemory}
              onExploreRealms={() => backStack.navigateTo('realms')}
              onOpenMagazine={handleOpenMagazine}
              onOpenInteractiveMode={handleOpenInteractiveMode}
              onRemoveFavoriteCard={(cardId) => {
                const now = Date.now();
                nocturnalAudio.playDeselect(progressRef.current.settings.soundEnabled);
                triggerHaptic();
                setProgress((prev) => toggleFavoriteCard(prev, cardId, now));
                cloud.markSharedStateUploadPending(now);
                if (nearby.busRef.current?.getState().status === 'connected') {
                  window.setTimeout(() => {
                    void nearby.busRef.current?.sendSharedStateNow();
                  }, 0);
                }
              }}
              onRemoveFavoriteTopic={(topicId) => {
                const now = Date.now();
                nocturnalAudio.playDeselect(progressRef.current.settings.soundEnabled);
                triggerHaptic();
                setProgress((prev) => toggleFavoriteDialogueTopic(prev, topicId, now));
                cloud.markSharedStateUploadPending(now);
                if (nearby.busRef.current?.getState().status === 'connected') {
                  void nearby.busRef.current.emitLiveEvent({
                    type: 'DIALOGUE_TOPIC',
                    topicId,
                    action: 'favorite',
                    timestamp: now,
                  });
                }
              }}
              onToggleChallengeComplete={(challengeId) => {
                const now = Date.now();
                nocturnalAudio.playSelect(progressRef.current.settings.soundEnabled);
                triggerHaptic();
                setProgress((prev) => toggleEveningChallengeComplete(prev, challengeId, now));
                cloud.markSharedStateUploadPending(now);
                if (nearby.busRef.current?.getState().status === 'connected') {
                  window.setTimeout(() => {
                    void nearby.busRef.current?.sendSharedStateNow();
                  }, 0);
                }
              }}
              onOpenSyncModal={() => setAppModal('sync')}
              onTapFeedback={playTapFeedback}
              motionEnabled={effectiveMotion}
              transitionClassName={screenTransitionClass}
            />
          )}

          {screen === 'profile' && (
            <ProfileScreen
              modes={GAME_MODES}
              realms={realms}
              progress={progress}
              busStatus={nearby.busState.status}
              connectionStatus={connectionStatus}
              pinEnabled={privacy.securityConfig.pinEnabled}
              lockOnBackground={privacy.securityConfig.lockOnBackground}
              isSettingsOpen={appModal === 'settings'}
              isPinModalOpen={privacy.pinModalMode !== null}
              onOpenSettings={() => setAppModal('settings')}
              onCloseSettings={() => setAppModal('none')}
              onUpdateName={(name) => {
                nocturnalAudio.playConfirm(progress.settings.soundEnabled);
                triggerHaptic();
                setProgress((prev) => {
                  const nextUpdatedAt =
                    prev.role === 'wife'
                      ? getNextMonotonicQuestionTimestamp(prev.modeProgress.questions.updatedAt)
                      : prev.modeProgress.questions.updatedAt;
                  return {
                    ...prev,
                    playerName: name,
                    modeProgress:
                      prev.role === 'wife'
                        ? {
                            ...prev.modeProgress,
                            questions: {
                              ...prev.modeProgress.questions,
                              updatedAt: nextUpdatedAt,
                            },
                          }
                        : prev.modeProgress,
                  };
                });
                cloud.markCloudUploadPending();
                window.setTimeout(() => {
                  void nearby.busRef.current?.sendHelloNow();
                }, 0);
              }}
              onToggleSetting={handleToggleSetting}
              onChangeThemeMode={handleChangeThemeMode}
              onSwitchRole={handleSwitchDeviceRole}
              onOpenPinSetup={(mode) => privacy.setPinModalMode(mode)}
              onToggleLockOnBackground={privacy.toggleLockOnBackground}
              onLockNow={privacy.lockAppCleanly}
              onResetAllProgress={handleResetAll}
              onExportBackup={handleExportEncryptedBackup}
              onImportBackup={handleImportEncryptedBackup}
              onOpenPrivacyPolicy={() => setIsPrivacyModalOpen(true)}
              onOpenLog={() => {
                setLogInitialSetId(null);
                backStack.navigateTo('log', { replace: true, logSetId: null });
              }}
              onOpenRealm={(realmId) => {
                setActiveRealmId(realmId);
                setOpenRealmSheetOnArrival(false);
                backStack.navigateTo('realms', { realmId });
              }}
              onOpenLogRealm={(realmId) => {
                setActiveRealmId(realmId);
                setLogInitialSetId(null);
                setLogInitialTab('questions');
                backStack.navigateTo('log', {
                  replace: true,
                  realmId,
                  logSetId: null,
                });
              }}
              onOpenSyncModal={() => setAppModal('sync')}
              onTapFeedback={playTapFeedback}
              motionEnabled={effectiveMotion}
              transitionClassName={screenTransitionClass}
            />
          )}

          {screen === 'chat' && (
            <ChatRoomScreen
              progress={progress}
              messages={combinedChatMessages}
              nearbyStatus={nearby.busState.status}
              nearbyPeerName={nearby.busState.peerName}
              cloudStatus={cloud.cloudStatus}
              isCloudLinked={cloud.isCloudVaultLinked}
              cloudPartnerJoined={cloud.cloudPartnerJoined}
              cloudAutoSyncEnabled={progress.settings.cloudAutoSyncEnabled}
              isOnline={cloud.isOnline}
              draftValue={chatDraft}
              onDraftChange={setChatDraft}
              prefillDraft={chatDraftPrefill}
              pendingAttachment={pendingChatAttachment}
              onClearPendingAttachment={() => setPendingChatAttachment(null)}
              replyingTo={replyingToMessage}
              onSetReplyingTo={setReplyingToMessage}
              contextWhispers={contextWhispers}
              failedCloudChatIds={cloud.failedCloudChatIds}
              hasMoreOlderMessages={cloud.hasMoreOlderMessages}
              isLoadingOlderMessages={cloud.isLoadingOlderMessages}
              onLoadOlderMessages={() => void cloud.handleLoadOlderMessages()}
              onRetryCloudMessage={cloud.handleRetryCloudChatMessage}
              onPrefillConsumed={() => setChatDraftPrefill(null)}
              onSendMessage={handleSendChatMessage}
              onToggleLikeMessage={handleToggleChatLike}
              onOpenCardRef={handleOpenCardRef}
              onSaveMessageAsMemory={handleSaveChatMessageAsMemory}
              onClearChat={handleClearChat}
              onOpenSyncModal={() => setAppModal('sync')}
              onTapFeedback={playTapFeedback}
              motionEnabled={effectiveMotion}
              transitionClassName={screenTransitionClass}
            />
          )}
        </Suspense>

        {(screen === 'modes' ||
          screen === 'magazine' ||
          screen === 'realms' ||
          screen === 'interactive' ||
          screen === 'chat' ||
          screen === 'log' ||
          screen === 'profile') && (
          <BottomNavDock
            activeScreen={screen}
            accentHex={accentHex}
            unreadChatCount={unreadChatCount}
            logUpdateCount={
              (progress.role === 'husband' ? updatedSyncSetIds.length : 0) +
              wifeUnseenReactionCount
            }
            motionEnabled={effectiveMotion}
            onGoHome={() => {
              playTapFeedback();
              backStack.goBackTo('home', { replaceIfFallback: true });
            }}
            onOpenModes={() => {
              playTapFeedback();
              backStack.navigateTo('modes', { replace: isRootTabScreen });
            }}
            onOpenChat={() => {
              playTapFeedback();
              backStack.navigateTo('chat', { replace: isRootTabScreen });
            }}
            onOpenLog={() => {
              playTapFeedback();
              setLogInitialSetId(null);
              backStack.navigateTo('log', { replace: isRootTabScreen, logSetId: null });
            }}
            onOpenProfile={() => {
              playTapFeedback();
              backStack.navigateTo('profile', { replace: isRootTabScreen });
            }}
          />
        )}

        {nearby.busRef.current && (hasOpenedSyncModal || appModal === 'sync') && (
          <Suspense
            fallback={
              appModal === 'sync' ? (
                <SyncModalLoadingFallback motionEnabled={effectiveMotion} />
              ) : null
            }
          >
            <PartnerSyncModal
              isOpen={appModal === 'sync'}
              skipBackOverlay
              progress={progress}
              busState={nearby.busState}
              nearbyPeers={nearby.nearbyPeers}
              pendingPairingRequest={nearby.pendingPairingRequest}
              isStartingNearby={nearby.isStartingNearby}
              connectingEndpointId={nearby.connectingEndpointId}
              nearbyError={nearby.nearbyError}
              onClearNearbyError={nearby.clearNearbyError}
              cloudUserEmail={cloud.cloudUser?.email ?? null}
              cloudUserName={cloud.cloudUser?.displayName ?? null}
              cloudState={cloud.cloudState}
              cloudStatus={cloud.cloudStatus}
              cloudPartnerJoined={cloud.cloudPartnerJoined}
              cloudError={cloud.cloudError}
              onClearCloudError={cloud.clearCloudError}
              cloudNotice={cloud.cloudNotice}
              serverExistingVaultId={cloud.serverExistingVaultId}
              initialInviteCode={cloud.pendingInviteCode}
              isOnline={cloud.isOnline}
              onStartNearbyDiscovery={nearby.handleStartNearbyDiscovery}
              onPairNearbyPeer={nearby.handlePairNearbyPeer}
              onAcceptPairing={nearby.handleAcceptPairing}
              onRejectPairing={nearby.handleRejectPairing}
              onUnpinPartnerDevice={nearby.handleUnpinPartnerDevice}
              onDismissCloudNotice={cloud.handleDismissCloudNotice}
              onManualSyncNow={async () => {
                const bus = nearby.busRef.current;
                if (!bus) return false;
                const primaryOk =
                  progressRef.current.role === 'wife'
                    ? await bus.sendSnapshotNow()
                    : await bus.sendHelloNow();
                const sharedOk = await bus.sendSharedStateNow();
                return primaryOk || sharedOk;
              }}
              onDisconnect={nearby.handleDisconnectNearby}
              onCloudSignIn={cloud.handleCloudSignIn}
              onCloudSignOut={cloud.handleCloudSignOut}
              onCreateCloudVault={cloud.handleCreateCloudVault}
              onJoinCloudVault={cloud.handleJoinCloudVault}
              onSwitchCloudVault={cloud.handleSwitchCloudVault}
              hasVaultAccountMismatch={cloud.hasVaultAccountMismatch}
              onClearMismatchedLocalVault={cloud.handleClearMismatchedLocalVault}
              onCloudSyncNow={cloud.handleCloudSyncNow}
              onUnlinkCloudVault={cloud.handleUnlinkCloudVault}
              onDismissPendingInvite={cloud.handleDismissPendingInvite}
              onOpenChat={() => {
                setAppModal('none');
                const goChat = () => {
                  setIsQuestionSessionActive(false);
                  setIsSelfReviewSession(false);
                  backStack.navigateTo('chat', { collapseToRoot: true });
                };
                window.setTimeout(() => {
                  if (screenRef.current === 'question' && hasUnsavedQuestionRef.current) {
                    setQuestionLeaveRequest({
                      nonce: Date.now(),
                      onConfirmLeave: goChat,
                    });
                    return;
                  }
                  goChat();
                }, 35);
              }}
              onClose={() => setAppModal('none')}
              onTapFeedback={playTapFeedback}
              motionEnabled={effectiveMotion}
            />
          </Suspense>
        )}

        <PinSetupModal
          isOpen={privacy.pinModalMode !== null}
          mode={privacy.pinModalMode ?? 'create'}
          role={progress.role}
          verifyCurrentPin={privacy.verifyCurrentPin}
          onSaveNewPin={privacy.saveNewPin}
          onDisablePin={privacy.disablePin}
          onClose={() => privacy.setPinModalMode(null)}
          motionEnabled={effectiveMotion}
        />

        <PrivacyPolicyModal
          isOpen={isPrivacyModalOpen}
          onClose={() => setIsPrivacyModalOpen(false)}
          motionEnabled={effectiveMotion}
        />

        <EveningRitualModal
          isOpen={isEveningRitualOpen}
          progress={progress}
          realms={realms}
          onClose={() => setIsEveningRitualOpen(false)}
          onOpenQuestion={(realmId, setId, questionIndex) =>
            handleOpenQuestionAtIndex(realmId, setId, questionIndex, screenRef.current)
          }
          onSavePrediction={(setId, questionId, guessedOptionIds) => {
            if (progressRef.current.role !== 'husband') return;
            triggerHaptic('confirm');
            const now = Date.now();
            setProgress((prev) =>
              setPartnerPrediction(prev, setId, questionId, guessedOptionIds, now)
            );
            cloud.markSharedStateUploadPending(now);
            if (nearby.busRef.current?.getState().status === 'connected') {
              void nearby.busRef.current.emitLiveEvent({
                type: 'PARTNER_PREDICTION',
                setId,
                questionId,
                guessedOptionIds,
                updatedAt: now,
              });
            }
          }}
          onMarkDialogueDiscussed={(topicId) => {
            const now = Date.now();
            setProgress((prev) => markDialogueTopicDiscussed(prev, topicId, now));
            cloud.markSharedStateUploadPending(now);
            if (nearby.busRef.current?.getState().status === 'connected') {
              void nearby.busRef.current.emitLiveEvent({
                type: 'DIALOGUE_TOPIC',
                topicId,
                action: 'open',
                timestamp: now,
              });
            }
          }}
          onSetCardStatus={(cardId, status) => handleSetDareCardStatus(cardId, status)}
          onCompleteChallenge={(challengeId) => handleChallengeTimerEvent(challengeId, 'complete', 0)}
          onSaveEveningMemory={(input) =>
            handleSaveMemory({
              sourceKind: 'custom',
              title: input.title,
              excerpt: input.excerpt,
              note: input.note,
              accentHex: input.accentHex,
            })
          }
          onOpenMemoryKeepsake={handleOpenMemoryKeepsake}
          onTapFeedback={playTapFeedback}
          motionEnabled={effectiveMotion}
        />

        <KeepsakeCharterModal
          isOpen={keepsakeModalData !== null}
          spec={keepsakeModalData?.spec ?? null}
          plainTextSummary={keepsakeModalData?.plainText ?? ''}
          filename={keepsakeModalData?.filename}
          onClose={() => setKeepsakeModalData(null)}
          onFeedback={(message, tone = 'info') =>
            pushToast({
              message,
              tone,
              durationMs: 2800,
              dedupeKey: 'keepsake-charter',
            })
          }
          motionEnabled={effectiveMotion}
        />

        {privacy.isLocked && privacy.securityConfig.pinEnabled && (
          <PrivacyLockScreen
            role={progress.role}
            playerName={progress.playerName}
            lockoutRemainingMs={privacy.lockoutRemainingMs}
            onSubmitPin={privacy.handleSubmitPinUnlock}
            onForgotPinWipeAll={handleForgotPinWipeAll}
            motionEnabled={effectiveMotion}
          />
        )}

        {privacy.isAppInBackground && progress.settings.privacyCurtainEnabled && (
          <PrivacyCurtainOverlay motionEnabled={effectiveMotion} />
        )}
      </PhoneStage>
    </BackNavigationProvider>
  );
}
