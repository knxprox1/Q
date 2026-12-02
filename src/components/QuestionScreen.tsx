import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  X,
  Check,
  ChevronLeft,
  Heart,
  LayoutGrid,
  BookOpen,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  ChatDiscussInput,
  GameQuestion,
  GameRealm,
  PartnerPredictionRecord,
  PartnerReactionType,
  QuestionReactionRecord,
  QuestionSet,
  SpecialMemoryItem,
  ThemeMode,
  TonightQuestionHighlight,
} from '../data/types';
import {
  findMatchingMemory,
  type CreateSpecialMemoryInput,
} from '../game/chatMemories';
import {
  canConfirmQuestion,
  evaluatePredictionAlignment,
  getNextUnansweredIndexAfter,
  getNextUnansweredQuestionIndex,
  getQuestionReactionKey,
  resolveStageLight,
  toArabicDigits,
  toggleOptionSelection,
} from '../game/engine';
import { buildAnswerQissasa, type AnswerQissasa } from '../game/reflection';
import { useBackOverlay } from '../utils/backNavigation';
import {
  clearQuestionDraft,
  loadQuestionDraft,
  saveQuestionDraft,
} from '../utils/sessionDrafts';
import { usePrefersReducedMotion } from '../utils/usePrefersReducedMotion';
import {
  CenterRoseScatterOverlay,
  RoseStarOrnament,
} from './RoseFiligree';
import {
  PARTNER_REACTION_OPTIONS,
  QissasaNoteCard,
  QuestionCardFace,
} from './question/QuestionCardParts';
import {
  QuestionProgressModal,
  UnsavedSelectionModal,
  type PendingNavAction,
} from './question/QuestionModals';

export interface PartnerQuestionView {
  partnerName: string;
  partnerAnswers: Record<string, string[]>;
  partnerPredictions?: Record<string, PartnerPredictionRecord>;
  onSetPartnerPrediction?: (questionId: string, guessedOptionIds: string[]) => void;
}

interface QuestionScreenProps {
  realm: GameRealm;
  set: QuestionSet;
  savedAnswers: Record<string, string[]>;
  initialQuestionIndex: number;
  allowInitialAnsweredJump?: boolean;
  partnerView?: PartnerQuestionView;
  isSelfReview?: boolean;
  questionReactions?: Record<string, QuestionReactionRecord>;
  partnerPredictions?: Record<string, PartnerPredictionRecord>;
  tonightHighlight?: TonightQuestionHighlight | null;
  onToggleTonightHighlight?: (questionId: string) => void;
  seenReactionsMap?: Record<string, number>;
  onMarkReactionsSeen?: (entries: Array<[string, number]>) => void;
  onReactToQuestion?: (questionId: string, reaction: PartnerReactionType) => void;
  externalLeaveRequest?: { nonce: number; onConfirmLeave: () => void } | null;
  onClearExternalLeaveRequest?: () => void;
  onUnsavedSelectionChange?: (hasUnsaved: boolean) => void;
  onTransitioningChange?: (transitioning: boolean) => void;
  onConfirmAnswer: (questionId: string, selectedOptions: string[]) => void;
  onCelebrateLevelComplete?: () => void;
  onGoToLog?: () => void;
  onDiscussInChat?: (input: ChatDiscussInput) => void;
  savedMemories?: SpecialMemoryItem[];
  onSaveMemory?: (input: CreateSpecialMemoryInput) => void;
  onDeleteMemory?: (memoryId: string) => void;
  onCompleteSet: () => void;
  onExitRound: () => void;
  onSelectSound: (selected: boolean) => void;
  onConfirmSound: () => void;
  onRevealSound?: () => void;
  onErrorSound?: () => void;
  onReactionSound?: () => void;
  showCovenantCard?: boolean;
  onDismissCovenant?: () => void;
  hasSafetyFoundation?: boolean;
  onDeferQuestion?: (questionId: string) => void;
  deferredQuestionIds?: Record<string, number>;
  onAcknowledgeGreenlight?: (targetId: string) => void;
  themeMode?: ThemeMode;
  seenWhisperRealmIds?: string[];
  onWhisperSeen?: (realmId: string) => void;
  dismissedSmartAnchorRealmIds?: string[];
  onDismissSmartAnchor?: (realmId: string) => void;
  onWarmDetour?: () => void;
  answeredQuestionIds?: ReadonlySet<string>;
  motionEnabled: boolean;
  transitionClassName?: string;
}

type TransitionKind = 'confirm' | 'skip' | 'jump';

interface ExitingSnapshot {
  key: string;
  question: GameQuestion;
  questionNumber: number;
  selectedIds: string[];
  kind: TransitionKind;
  scrollTop: number;
}

interface ExitingQissasaSnapshot {
  key: string;
  data: AnswerQissasa;
}



function formatSelectedCountArabic(count: number): string {
  if (count === 1) return 'تم تحديد خيار واحد';
  if (count === 2) return 'تم تحديد خيارين';
  if (count <= 10) return `تم تحديد ${toArabicDigits(count)} خيارات`;
  return `تم تحديد ${toArabicDigits(count)} خياراً`;
}

function formatRemainingArabic(count: number): string {
  if (count <= 1) return 'السؤال الأخير المتبقي';
  if (count === 2) return 'يتبقّى سؤالان';
  if (count <= 10) return `يتبقّى ${toArabicDigits(count)} أسئلة`;
  return `يتبقّى ${toArabicDigits(count)} سؤالاً`;
}



/**
 * شاشة السؤال — تتضمن خطوة «القصاصة الفنية» الفاصلة بعد إجابة كل سؤال:
 * سؤال ← ختم الإجابة وظهور قصاصة وصفية/تشخيصية تحكي الاختيار ← الانتقال للبطاقة التالية
 * مع مسار للأمام فقط وحفظ الأسئلة المجابة في السجل نهائياً.
 */
export function QuestionScreen({
  realm,
  set,
  savedAnswers,
  initialQuestionIndex,
  allowInitialAnsweredJump = false,
  partnerView,
  isSelfReview = false,
  questionReactions = {},
  partnerPredictions = {},
  tonightHighlight = null,
  onToggleTonightHighlight,
  seenReactionsMap = {},
  onMarkReactionsSeen,
  onReactToQuestion,
  externalLeaveRequest = null,
  onClearExternalLeaveRequest,
  onUnsavedSelectionChange,
  onTransitioningChange,
  onConfirmAnswer,
  onCelebrateLevelComplete,
  onGoToLog,
  onDiscussInChat,
  savedMemories = [],
  onSaveMemory,
  onDeleteMemory,
  onCompleteSet,
  onExitRound,
  onSelectSound,
  onConfirmSound,
  onRevealSound,
  onErrorSound,
  onReactionSound,
  showCovenantCard = false,
  onDismissCovenant,
  hasSafetyFoundation = true,
  onDeferQuestion,
  deferredQuestionIds = {},
  onAcknowledgeGreenlight,
  themeMode = 'auto',
  seenWhisperRealmIds = [],
  onWhisperSeen,
  dismissedSmartAnchorRealmIds = [],
  onDismissSmartAnchor,
  onWarmDetour,
  answeredQuestionIds,
  motionEnabled,
  transitionClassName = 'ad-anim-screen-curtain',
}: QuestionScreenProps) {
  const isPartnerView = Boolean(partnerView);
  const [allowEditInReview, setAllowEditInReview] = useState(false);
  const isReadOnly = isPartnerView || (isSelfReview && !allowEditInReview);
  const effectiveSavedAnswers = partnerView ? partnerView.partnerAnswers : savedAnswers;
  const effectivePredictions = partnerView?.partnerPredictions ?? partnerPredictions;

  const prefersReducedMotion = usePrefersReducedMotion();
  const effectiveMotion = motionEnabled && !prefersReducedMotion;

  const [questionIndex, setQuestionIndex] = useState(() => {
    const safeInitial = Math.min(
      Math.max(0, initialQuestionIndex),
      Math.max(0, set.questions.length - 1)
    );
    if (isReadOnly || allowInitialAnsweredJump) {
      return safeInitial;
    }
    const initialQ = set.questions[safeInitial];
    if (initialQ && (effectiveSavedAnswers[initialQ.id]?.length ?? 0) === 0) {
      return safeInitial;
    }
    return getNextUnansweredQuestionIndex(effectiveSavedAnswers, set);
  });

  const currentQuestion = set.questions[questionIndex];

  const resolveInitialSelection = (q: GameQuestion | undefined): string[] => {
    if (isReadOnly || !q) return [];
    const saved = effectiveSavedAnswers[q.id] ?? [];
    const storedDraft = loadQuestionDraft(set.id, q.id);
    if (storedDraft && storedDraft.length > 0 && (q.allowMultiple || saved.length === 0)) {
      const validIds = new Set(q.options.map((o) => o.id));
      const cleanDraft = storedDraft.filter((id) => validIds.has(id));
      if (cleanDraft.length > 0) return cleanDraft;
    }
    return saved;
  };

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    resolveInitialSelection(currentQuestion)
  );
  const [activeQissasa, setActiveQissasa] = useState<AnswerQissasa | null>(null);
  const [qissasaNextIndex, setQissasaNextIndex] = useState<number>(-1);
  const [exitingQissasa, setExitingQissasa] = useState<ExitingQissasaSnapshot | null>(null);
  const [exitingSnapshot, setExitingSnapshot] = useState<ExitingSnapshot | null>(null);
  const [hasSwitchedOnce, setHasSwitchedOnce] = useState(false);
  const [isCompletingOut, setIsCompletingOut] = useState(false);
  const [isExitingRound, setIsExitingRound] = useState(false);
  const [isTapLocked, setIsTapLocked] = useState(false);
  const [roseScatter, setRoseScatter] = useState<{
    key: number;
    variant: 'qissasa' | 'transition';
  } | null>(null);
  const [numberWhisper, setNumberWhisper] = useState<{
    key: number;
    number: number;
    delayed: boolean;
  } | null>(null);
  const [showProgressOverlay, setShowProgressOverlay] = useState(false);
  const [pendingNavAction, setPendingNavAction] = useState<PendingNavAction | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [evictedOptionId, setEvictedOptionId] = useState<string | null>(null);
  const [partnerInspectBypassByQId, setPartnerInspectBypassByQId] = useState<
    Record<string, boolean>
  >({});
  const [isRedoingPredictionByQId, setIsRedoingPredictionByQId] = useState<
    Record<string, boolean>
  >({});
  const [predictionDraftByQId, setPredictionDraftByQId] = useState<
    Record<string, string[]>
  >({});
  const [whisperDismissed, setWhisperDismissed] = useState(false);
  const [covenantDismissedLocal, setCovenantDismissedLocal] = useState(false);
  const [anchorDismissedLocal, setAnchorDismissedLocal] = useState(false);

  useEffect(() => {
    setWhisperDismissed(false);
    setAnchorDismissedLocal(false);
  }, [realm.id]);

  const stageScrollRef = useRef<HTMLDivElement | null>(null);
  const exitCleanupTimerRef = useRef<number | null>(null);
  const qissasaCleanupTimerRef = useRef<number | null>(null);
  const tapLockTimerRef = useRef<number | null>(null);
  const roseScatterTimerRef = useRef<number | null>(null);
  const whisperTimerRef = useRef<number | null>(null);
  const completeTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const evictedTimerRef = useRef<number | null>(null);
  const prevQuestionIdRef = useRef<string | undefined>(currentQuestion?.id);
  const prevPartnerAnswerRef = useRef<{ qId: string; key: string } | null>(null);
  const uniqueSeqRef = useRef(0);
  const nextUniqueId = () => {
    uniqueSeqRef.current += 1;
    return Date.now() * 1000 + (uniqueSeqRef.current % 1000);
  };

  const triggerCenterRoseScatter = (variant: 'qissasa' | 'transition') => {
    if (!effectiveMotion) return;
    if (roseScatterTimerRef.current !== null) {
      window.clearTimeout(roseScatterTimerRef.current);
      roseScatterTimerRef.current = null;
    }
    const duration = variant === 'qissasa' ? 2400 : 1450;
    setRoseScatter({ key: nextUniqueId(), variant });
    roseScatterTimerRef.current = window.setTimeout(() => {
      roseScatterTimerRef.current = null;
      setRoseScatter(null);
    }, duration);
  };

  const clearMotionTimers = () => {
    if (exitCleanupTimerRef.current !== null) {
      window.clearTimeout(exitCleanupTimerRef.current);
      exitCleanupTimerRef.current = null;
    }
    if (qissasaCleanupTimerRef.current !== null) {
      window.clearTimeout(qissasaCleanupTimerRef.current);
      qissasaCleanupTimerRef.current = null;
    }
    if (tapLockTimerRef.current !== null) {
      window.clearTimeout(tapLockTimerRef.current);
      tapLockTimerRef.current = null;
    }
    if (roseScatterTimerRef.current !== null) {
      window.clearTimeout(roseScatterTimerRef.current);
      roseScatterTimerRef.current = null;
    }
    if (whisperTimerRef.current !== null) {
      window.clearTimeout(whisperTimerRef.current);
      whisperTimerRef.current = null;
    }
    if (completeTimerRef.current !== null) {
      window.clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
    if (evictedTimerRef.current !== null) {
      window.clearTimeout(evictedTimerRef.current);
      evictedTimerRef.current = null;
    }
    setEvictedOptionId(null);
  };

  const triggerNumberWhisper = (questionNumber: number, delayed: boolean) => {
    if (whisperTimerRef.current !== null) {
      window.clearTimeout(whisperTimerRef.current);
      whisperTimerRef.current = null;
    }
    if (!effectiveMotion) {
      setNumberWhisper(null);
      return;
    }
    setNumberWhisper({ key: nextUniqueId(), number: questionNumber, delayed });
    whisperTimerRef.current = window.setTimeout(() => {
      whisperTimerRef.current = null;
      setNumberWhisper(null);
    }, delayed ? 740 : 660);
  };

  const showTransientNotice = (msg: string) => {
    setStatusMessage(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setStatusMessage(null);
      noticeTimerRef.current = null;
    }, 3000);
  };



  useEffect(() => {
    if (effectiveMotion && !activeQissasa) {
      triggerNumberWhisper(questionIndex + 1, false);
    }
    return () => {
      clearMotionTimers();
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!effectiveMotion && numberWhisper) {
      if (whisperTimerRef.current !== null) {
        window.clearTimeout(whisperTimerRef.current);
        whisperTimerRef.current = null;
      }
      setNumberWhisper(null);
    }
  }, [effectiveMotion, numberWhisper]);

  const anyOverlayOpen = showProgressOverlay || Boolean(pendingNavAction);

  useBackOverlay(anyOverlayOpen, 'question-modal', () => {
    setShowProgressOverlay(false);
    setPendingNavAction(null);
  });

  useBackOverlay(isReadOnly && Boolean(activeQissasa), 'partner-qissasa-modal', () => {
    if (!isBusy) {
      handleReadOnlyCloseQissasaToQuestion();
    }
  });

  useEffect(() => {
    if (anyOverlayOpen) {
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          setShowProgressOverlay(false);
          setPendingNavAction(null);
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }
    if (isReadOnly && activeQissasa && !isBusy) {
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          handleReadOnlyCloseQissasaToQuestion();
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }
    return undefined;
  }, [anyOverlayOpen, isReadOnly, activeQissasa]);

  useEffect(() => {
    if (!currentQuestion) return;
    if (prevQuestionIdRef.current !== currentQuestion.id) {
      prevQuestionIdRef.current = currentQuestion.id;
      setSelectedIds(resolveInitialSelection(currentQuestion));
      stageScrollRef.current?.scrollTo({ top: 0 });
    }
  }, [currentQuestion?.id, isReadOnly, effectiveSavedAnswers, set.id]);

  // Keep active Qissasa synced when Wife answers or Husband predictions update live
  useEffect(() => {
    if (!activeQissasa) return;
    const q = set.questions[activeQissasa.questionNumber - 1];
    if (!q) return;
    const latestIds = isPartnerView
      ? (partnerView?.partnerAnswers[q.id] ?? [])
      : (savedAnswers[q.id] ?? []);
    if (isPartnerView && latestIds.length === 0) {
      clearMotionTimers();
      setActiveQissasa(null);
      setExitingQissasa(null);
      showTransientNotice('تم تحديث أو مسح الإجابة من جهاز الشريكة');
      return;
    }
    const latestPredIds =
      effectivePredictions[getQuestionReactionKey(set.id, q.id)]?.guessedOptionIds ?? [];
    const prevIdsKey = activeQissasa.selectedOptions.map((o) => o.id).join('|');
    const nextIdsKey = latestIds.join('|');
    const prevPredKey =
      activeQissasa.predictionComparison?.guessedOptions.map((o) => o.id).join('|') ?? '';
    const nextPredKey = latestPredIds.join('|');
    if (prevIdsKey !== nextIdsKey || prevPredKey !== nextPredKey) {
      setActiveQissasa(
        buildAnswerQissasa({
          realm,
          set,
          question: q,
          questionNumber: activeQissasa.questionNumber,
          selectedIds: latestIds,
          guessedOptionIds: latestPredIds.length > 0 ? latestPredIds : undefined,
          isPartnerView,
          partnerName: partnerView?.partnerName,
        })
      );
    }
  }, [
    isPartnerView,
    partnerView?.partnerAnswers,
    partnerView?.partnerName,
    savedAnswers,
    effectivePredictions,
    activeQissasa,
    realm,
    set,
  ]);

  // Notify Husband live when Wife updates or clears the currently viewed question while outside Qissasa
  useEffect(() => {
    if (!isPartnerView || !currentQuestion) return;
    const latestIds = partnerView?.partnerAnswers[currentQuestion.id] ?? [];
    const nextKey = latestIds.join('|');
    const prev = prevPartnerAnswerRef.current;
    if (!prev || prev.qId !== currentQuestion.id) {
      prevPartnerAnswerRef.current = { qId: currentQuestion.id, key: nextKey };
      return;
    }
    if (prev.key !== nextKey) {
      prevPartnerAnswerRef.current = { qId: currentQuestion.id, key: nextKey };
      if (!activeQissasa) {
        showTransientNotice(
          latestIds.length === 0
            ? `تم مسح إجابة هذا السؤال من جهاز ${partnerView?.partnerName ?? 'الشريكة'}`
            : `تم تحديث اختيار ${partnerView?.partnerName ?? 'الشريكة'} في هذا السؤال`
        );
      }
    }
  }, [isPartnerView, currentQuestion, partnerView?.partnerAnswers, partnerView?.partnerName, activeQissasa]);

  // Mark Husband's partner reaction seen automatically when Wife views that question or Qissasa
  useEffect(() => {
    if (isPartnerView || !onMarkReactionsSeen) return;
    const viewedQId = activeQissasa
      ? set.questions[activeQissasa.questionNumber - 1]?.id
      : currentQuestion?.id;
    if (!viewedQId) return;
    const key = getQuestionReactionKey(set.id, viewedQId);
    const rec = questionReactions[key];
    if (rec && rec.updatedAt > (seenReactionsMap[key] ?? 0)) {
      onMarkReactionsSeen([[key, rec.updatedAt]]);
    }
  }, [
    isPartnerView,
    onMarkReactionsSeen,
    activeQissasa,
    currentQuestion?.id,
    set.id,
    set.questions,
    questionReactions,
    seenReactionsMap,
  ]);

  const totalQuestions = set.questions.length;
  const answeredCount = set.questions.filter(
    (q) => (effectiveSavedAnswers[q.id]?.length ?? 0) > 0
  ).length;
  const unansweredCount = Math.max(0, totalQuestions - answeredCount);
  const activeQuestionId = currentQuestion?.id ?? '';
  const readOnlyPickedIds =
    isReadOnly && currentQuestion ? (effectiveSavedAnswers[currentQuestion.id] ?? []) : [];
  const hasReadOnlyAnswer = readOnlyPickedIds.length > 0;
  const savedPrediction = currentQuestion
    ? effectivePredictions[getQuestionReactionKey(set.id, currentQuestion.id)]
    : undefined;
  const savedPredictionIds = savedPrediction?.guessedOptionIds ?? [];
  const hasSavedPrediction = savedPredictionIds.length > 0;
  const isPredictionBypassed = Boolean(
    activeQuestionId && partnerInspectBypassByQId[activeQuestionId]
  );
  const isRedoingPrediction = Boolean(
    activeQuestionId && isRedoingPredictionByQId[activeQuestionId]
  );
  const isPartnerPredicting =
    Boolean(currentQuestion) &&
    isPartnerView &&
    Boolean(partnerView?.onSetPartnerPrediction) &&
    ((!hasSavedPrediction && !isPredictionBypassed) || isRedoingPrediction);
  const predictionDraft = activeQuestionId ? (predictionDraftByQId[activeQuestionId] ?? []) : [];
  const canConfirmPrediction = currentQuestion
    ? canConfirmQuestion(predictionDraft, currentQuestion.minSelect)
    : false;
  const currentPredictionAlignment =
    hasReadOnlyAnswer && hasSavedPrediction
      ? evaluatePredictionAlignment(readOnlyPickedIds, savedPredictionIds)
      : null;

  const previouslySavedIds = currentQuestion
    ? (effectiveSavedAnswers[currentQuestion.id] ?? [])
    : [];
  const isEditingSavedAnswer = !isReadOnly && previouslySavedIds.length > 0;
  const isSelectionEqualToSaved =
    selectedIds.length === previouslySavedIds.length &&
    selectedIds.every((id) => previouslySavedIds.includes(id));
  const displayedSelectedIds = activeQissasa
    ? activeQissasa.selectedOptions.map((o) => o.id)
    : isPartnerPredicting
      ? predictionDraft
      : isReadOnly
        ? readOnlyPickedIds
        : selectedIds;
  const canConfirm = currentQuestion
    ? canConfirmQuestion(selectedIds, currentQuestion.minSelect)
    : false;
  const hasUnsavedSelection =
    Boolean(currentQuestion) &&
    !isReadOnly &&
    !activeQissasa &&
    selectedIds.length > 0 &&
    !isSelectionEqualToSaved;
  const isBusy = isTapLocked || isCompletingOut || isExitingRound;
  const isTransitioningOut = isExitingRound || isCompletingOut;

  const stageLightTone = resolveStageLight(realm, themeMode);
  const canShowCovenant = Boolean(
    currentQuestion && showCovenantCard && !covenantDismissedLocal && !isReadOnly
  );
  const canShowSmartAnchor = Boolean(
    currentQuestion &&
      (realm.readinessTier ?? 1) >= 5 &&
      !hasSafetyFoundation &&
      !isReadOnly &&
      !anchorDismissedLocal &&
      !dismissedSmartAnchorRealmIds.includes(realm.id)
  );
  const canShowWhisper = Boolean(
    currentQuestion &&
      realm.primingWhisper &&
      questionIndex === 0 &&
      !whisperDismissed &&
      !seenWhisperRealmIds.includes(realm.id) &&
      !isReadOnly &&
      !isSelfReview
  );
  const activeBanner: 'covenant' | 'smart-anchor' | 'whisper' | null = canShowCovenant
    ? 'covenant'
    : canShowSmartAnchor
      ? 'smart-anchor'
      : canShowWhisper
        ? 'whisper'
        : null;

  useEffect(() => {
    if (activeBanner !== 'whisper') return;
    const timer = window.setTimeout(() => {
      setWhisperDismissed(true);
      onWhisperSeen?.(realm.id);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [activeBanner, realm.id, onWhisperSeen]);

  useBackOverlay(
    hasUnsavedSelection && !pendingNavAction && !isBusy,
    'question-unsaved-guard',
    () => {
      setShowProgressOverlay(false);
      setPendingNavAction({ type: 'exit' });
    }
  );

  useEffect(() => {
    onUnsavedSelectionChange?.(hasUnsavedSelection);
    return () => {
      onUnsavedSelectionChange?.(false);
    };
  }, [hasUnsavedSelection, onUnsavedSelectionChange]);

  useEffect(() => {
    onTransitioningChange?.(isTransitioningOut);
    return () => {
      onTransitioningChange?.(false);
    };
  }, [isTransitioningOut, onTransitioningChange]);

  useEffect(() => {
    if (!externalLeaveRequest) return;
    setShowProgressOverlay(false);
    setPendingNavAction({
      type: 'external',
      onConfirmLeave: externalLeaveRequest.onConfirmLeave,
    });
    onClearExternalLeaveRequest?.();
  }, [externalLeaveRequest, onClearExternalLeaveRequest]);

  if (!currentQuestion) {
    return (
      <section
        data-stage-light={stageLightTone}
        data-theme-mode={themeMode}
        className={`relative flex-1 min-h-0 flex flex-col justify-between px-5 py-safe overflow-hidden transition-colors duration-500 ${
          effectiveMotion ? transitionClassName : ''
        }`}
        aria-label="محطة قيد التجهيز"
      >
        <div className="pt-safe flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onExitRound}
            aria-label="العودة للمحاور"
            className="min-w-[44px] min-h-[44px] rounded-full ad-surface-porcelain border border-[#EFCBD7] flex items-center justify-center text-[#360D21] hover:text-[#D6286C] active:scale-95 transition-[color,transform] cursor-pointer"
          >
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </button>
          <span className="text-xs font-bold text-[#5E364A]">
            {realm.title} · {set.title}
          </span>
          <span className="w-11" aria-hidden="true" />
        </div>

        <div className="my-auto mx-auto w-full max-w-[330px] ad-cut-card ad-surface-porcelain border border-[#F1AFC8] p-5 text-center flex flex-col items-center gap-3">
          <span
            className="w-11 h-11 rounded-full flex items-center justify-center bg-[#FFF3F7] border border-[#EFCBD7]"
            style={{ color: realm.accentHex }}
          >
            <Sparkles className="w-5 h-5" aria-hidden="true" />
          </span>
          <h2 className="font-display-ar text-lg font-bold text-[#360D21]">
            هذه النبضة مهيّأة ومغلّفة بالحرير
          </h2>
          <p className="text-xs leading-relaxed text-[#5E364A]">
            محطة «{set.title}» في محور «{realm.title}» جاهزة هيكلياً وستتفتح أسئلتها قريباً.
          </p>
          <button
            type="button"
            onClick={onExitRound}
            style={{ backgroundColor: realm.accentHex }}
            className="mt-1 min-h-[46px] px-5 ad-cut-tile text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-95 active:scale-[0.98]"
          >
            <span>العودة للمحاور</span>
            <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>

        <span aria-hidden="true" />
      </section>
    );
  }

  const getInitialSelectionForIndex = (idx: number): string[] => {
    return resolveInitialSelection(set.questions[idx]);
  };

  const transitionToQuestion = (nextIndex: number, kind: TransitionKind) => {
    clearMotionTimers();
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setStatusMessage(null);

    if (!effectiveMotion) {
      setExitingSnapshot(null);
      setExitingQissasa(null);
      setActiveQissasa(null);
      setNumberWhisper(null);
      setHasSwitchedOnce(true);
      setQuestionIndex(nextIndex);
      setSelectedIds(getInitialSelectionForIndex(nextIndex));
      stageScrollRef.current?.scrollTo({ top: 0 });
      return;
    }

    const snapshot: ExitingSnapshot = {
      key: `${currentQuestion.id}-${Date.now()}`,
      question: currentQuestion,
      questionNumber: questionIndex + 1,
      selectedIds: [...displayedSelectedIds],
      kind,
      scrollTop: stageScrollRef.current?.scrollTop ?? 0,
    };
    setExitingSnapshot(snapshot);

    setHasSwitchedOnce(true);
    setQuestionIndex(nextIndex);
    setSelectedIds(getInitialSelectionForIndex(nextIndex));
    setIsTapLocked(true);
    stageScrollRef.current?.scrollTo({ top: 0 });
    if (!isReadOnly) {
      triggerCenterRoseScatter('transition');
    }
    triggerNumberWhisper(nextIndex + 1, !isReadOnly);

    tapLockTimerRef.current = window.setTimeout(() => {
      tapLockTimerRef.current = null;
      setIsTapLocked(false);
    }, isReadOnly ? 180 : 460);

    exitCleanupTimerRef.current = window.setTimeout(() => {
      exitCleanupTimerRef.current = null;
      setExitingSnapshot(null);
    }, isReadOnly ? 260 : 520);
  };

  const handleToggleOption = (optionId: string) => {
    if (isPartnerPredicting) {
      if (isBusy || activeQissasa) return;
      const reachedCap =
        currentQuestion.allowMultiple &&
        typeof currentQuestion.maxSelect === 'number' &&
        currentQuestion.maxSelect > 0 &&
        !predictionDraft.includes(optionId) &&
        predictionDraft.length >= currentQuestion.maxSelect;
      const evictedId = reachedCap ? predictionDraft[0] ?? null : null;
      const nextDraft = toggleOptionSelection(
        predictionDraft,
        optionId,
        currentQuestion.allowMultiple,
        currentQuestion.maxSelect
      );
      onSelectSound(nextDraft.includes(optionId));
      setPredictionDraftByQId((prev) => ({
        ...prev,
        [currentQuestion.id]: nextDraft,
      }));
      if (reachedCap && currentQuestion.maxSelect) {
        if (evictedId) {
          if (evictedTimerRef.current !== null) {
            window.clearTimeout(evictedTimerRef.current);
          }
          setEvictedOptionId(evictedId);
          evictedTimerRef.current = window.setTimeout(() => {
            setEvictedOptionId(null);
            evictedTimerRef.current = null;
          }, 900);
        }
        showTransientNotice(
          `تم استبدال أقدم توقّع للالتزام بالحد الأقصى (${toArabicDigits(currentQuestion.maxSelect)})`
        );
      }
      return;
    }

    if (isReadOnly) {
      if (!isBusy && !activeQissasa) {
        showTransientNotice(
          isPartnerView
            ? 'وضع استعراض اختيارات الشريكة للقراءة فقط'
            : 'وضع مراجعة الإجابات المحفوظة للقراءة فقط'
        );
      }
      return;
    }
    if (isBusy || activeQissasa) return;
    const reachedCap =
      currentQuestion.allowMultiple &&
      typeof currentQuestion.maxSelect === 'number' &&
      currentQuestion.maxSelect > 0 &&
      !selectedIds.includes(optionId) &&
      selectedIds.length >= currentQuestion.maxSelect;
    const evictedId = reachedCap ? selectedIds[0] ?? null : null;

    const next = toggleOptionSelection(
      selectedIds,
      optionId,
      currentQuestion.allowMultiple,
      currentQuestion.maxSelect
    );
    const added = next.includes(optionId);
    onSelectSound(added);
    setSelectedIds(next);
    const savedForCurrent = effectiveSavedAnswers[currentQuestion.id] ?? [];
    const isSameAsSaved =
      next.length === savedForCurrent.length &&
      next.every((id) => savedForCurrent.includes(id));
    if (isSameAsSaved) {
      clearQuestionDraft(set.id, currentQuestion.id);
    } else {
      saveQuestionDraft(set.id, currentQuestion.id, next);
    }

    if (reachedCap && currentQuestion.maxSelect) {
      if (evictedId) {
        if (evictedTimerRef.current !== null) {
          window.clearTimeout(evictedTimerRef.current);
        }
        setEvictedOptionId(evictedId);
        evictedTimerRef.current = window.setTimeout(() => {
          setEvictedOptionId(null);
          evictedTimerRef.current = null;
        }, 900);
      }
      showTransientNotice(
        `تم استبدال أقدم اختيار للالتزام بالحد الأقصى (${toArabicDigits(currentQuestion.maxSelect)})`
      );
    }
  };

  const openQissasaForCurrentAnswer = (
    chosenIds: string[],
    targetNextIndex: number,
    overrideGuessedIds?: string[]
  ) => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setStatusMessage(null);

    const guessedOptionIds =
      overrideGuessedIds ??
      effectivePredictions[getQuestionReactionKey(set.id, currentQuestion.id)]
        ?.guessedOptionIds;

    const qissasa = buildAnswerQissasa({
      realm,
      set,
      question: currentQuestion,
      questionNumber: questionIndex + 1,
      selectedIds: chosenIds,
      guessedOptionIds,
      isPartnerView,
      partnerName: partnerView?.partnerName,
    });

    setExitingSnapshot(null);
    if (effectiveMotion) {
      setIsTapLocked(true);
      triggerCenterRoseScatter('qissasa');
      tapLockTimerRef.current = window.setTimeout(() => {
        tapLockTimerRef.current = null;
        setIsTapLocked(false);
      }, 320);
    }

    setNumberWhisper(null);
    setQissasaNextIndex(targetNextIndex);
    setActiveQissasa(qissasa);
    onRevealSound?.();
    setSelectedIds([]);
  };

  const handleConfirm = () => {
    if (isBusy || activeQissasa) return;
    if (!canConfirm) {
      if (onErrorSound) {
        onErrorSound();
      } else {
        onSelectSound(false);
      }
      const remaining = Math.max(1, currentQuestion.minSelect - selectedIds.length);
      if (selectedIds.length === 0) {
        showTransientNotice(
          currentQuestion.allowMultiple && currentQuestion.minSelect > 1
            ? `اختاري ${toArabicDigits(currentQuestion.minSelect)} خيارات للمتابعة`
            : 'اختاري خياراً واحداً على الأقل للمتابعة'
        );
      } else {
        showTransientNotice(
          remaining === 1
            ? 'تبقّى اختيار خيار واحد إضافي للمتابعة'
            : `تبقّى اختيار ${toArabicDigits(remaining)} خيارات إضافية للمتابعة`
        );
      }
      return;
    }
    onConfirmSound();
    clearMotionTimers();

    const mergedAnswers: Record<string, string[]> = {
      ...savedAnswers,
      [currentQuestion.id]: selectedIds,
    };
    const nextIdx = getNextUnansweredIndexAfter(mergedAnswers, set, questionIndex);

    clearQuestionDraft(set.id, currentQuestion.id);
    if (!isPartnerView && currentQuestion.isPartnerGreenlight) {
      onAcknowledgeGreenlight?.(currentQuestion.id);
    }
    onConfirmAnswer(currentQuestion.id, selectedIds);
    openQissasaForCurrentAnswer(selectedIds, nextIdx);
  };

  const triggerSmoothCompletion = () => {
    clearMotionTimers();
    if (!effectiveMotion) {
      onCompleteSet();
      return;
    }
    setIsCompletingOut(true);
    completeTimerRef.current = window.setTimeout(() => {
      completeTimerRef.current = null;
      onCompleteSet();
    }, 340);
  };

  const advanceAfterSealBurst = () => {
    if (!activeQissasa) return;

    if (qissasaNextIndex === -1) {
      onCelebrateLevelComplete?.();
      triggerSmoothCompletion();
      return;
    }

    if (!effectiveMotion) {
      setExitingQissasa(null);
      setActiveQissasa(null);
      setNumberWhisper(null);
      setHasSwitchedOnce(true);
      setQuestionIndex(qissasaNextIndex);
      setSelectedIds(getInitialSelectionForIndex(qissasaNextIndex));
      stageScrollRef.current?.scrollTo({ top: 0 });
      return;
    }

    setExitingQissasa({
      key: `qissasa-${activeQissasa.questionNumber}-${Date.now()}`,
      data: activeQissasa,
    });
    setActiveQissasa(null);
    setHasSwitchedOnce(true);
    setQuestionIndex(qissasaNextIndex);
    setSelectedIds(getInitialSelectionForIndex(qissasaNextIndex));
    setIsTapLocked(true);
    stageScrollRef.current?.scrollTo({ top: 0 });
    if (!isReadOnly) {
      triggerCenterRoseScatter('transition');
    }
    triggerNumberWhisper(qissasaNextIndex + 1, !isReadOnly);

    tapLockTimerRef.current = window.setTimeout(() => {
      tapLockTimerRef.current = null;
      setIsTapLocked(false);
    }, isReadOnly ? 180 : 460);

    qissasaCleanupTimerRef.current = window.setTimeout(() => {
      qissasaCleanupTimerRef.current = null;
      setExitingQissasa(null);
    }, isReadOnly ? 260 : 520);
  };

  const handleSubmitPartnerPrediction = () => {
    if (!isPartnerPredicting || isBusy || activeQissasa) return;
    if (!canConfirmPrediction) {
      if (onErrorSound) {
        onErrorSound();
      } else {
        onSelectSound(false);
      }
      showTransientNotice(
        currentQuestion.allowMultiple && currentQuestion.minSelect > 1
          ? `اختر ${toArabicDigits(currentQuestion.minSelect)} خيارات على الأقل لتثبيت توقّعك`
          : 'اختر خياراً واحداً على الأقل لتثبيت توقّعك'
      );
      return;
    }
    onConfirmSound();
    clearMotionTimers();
    const submittedGuess = [...predictionDraft];
    setPartnerInspectBypassByQId((prev) => ({
      ...prev,
      [currentQuestion.id]: false,
    }));
    setIsRedoingPredictionByQId((prev) => ({
      ...prev,
      [currentQuestion.id]: false,
    }));
    partnerView?.onSetPartnerPrediction?.(currentQuestion.id, submittedGuess);
    if (hasReadOnlyAnswer) {
      const targetNext = questionIndex < totalQuestions - 1 ? questionIndex + 1 : -1;
      openQissasaForCurrentAnswer(readOnlyPickedIds, targetNext, submittedGuess);
    } else {
      showTransientNotice('تم حفظ توقّعك السري — سيتكشف التطابق تلقائياً فور إجابتها');
    }
  };

  const handleBypassPartnerPrediction = () => {
    if (!isPartnerView || isBusy || activeQissasa) return;
    onSelectSound(true);
    setPartnerInspectBypassByQId((prev) => ({
      ...prev,
      [currentQuestion.id]: true,
    }));
    setIsRedoingPredictionByQId((prev) => ({
      ...prev,
      [currentQuestion.id]: false,
    }));
  };

  const handleStartRedoPrediction = () => {
    if (!isPartnerView || isBusy || activeQissasa) return;
    onSelectSound(true);
    setPartnerInspectBypassByQId((prev) => ({
      ...prev,
      [currentQuestion.id]: false,
    }));
    setPredictionDraftByQId((prev) => ({
      ...prev,
      [currentQuestion.id]: [...savedPredictionIds],
    }));
    setIsRedoingPredictionByQId((prev) => ({
      ...prev,
      [currentQuestion.id]: true,
    }));
  };

  const handleReadOnlyOpenQissasa = () => {
    if (!isReadOnly || !hasReadOnlyAnswer || isBusy || activeQissasa) return;
    if (!onRevealSound) {
      onConfirmSound();
    }
    clearMotionTimers();
    const targetNext = questionIndex < totalQuestions - 1 ? questionIndex + 1 : -1;
    openQissasaForCurrentAnswer(readOnlyPickedIds, targetNext);
  };

  const handleReadOnlyCloseQissasaToQuestion = () => {
    if (!isReadOnly || !activeQissasa || isBusy) return;
    clearMotionTimers();
    setActiveQissasa(null);
    setExitingQissasa(null);
    stageScrollRef.current?.scrollTo({ top: 0 });
  };

  const handleReadOnlyPrev = () => {
    if (!isReadOnly || isBusy || questionIndex <= 0) return;
    onSelectSound(true);
    setActiveQissasa(null);
    setExitingQissasa(null);
    transitionToQuestion(questionIndex - 1, 'jump');
  };

  const handleReadOnlyNext = () => {
    if (!isReadOnly || isBusy) return;
    if (questionIndex >= totalQuestions - 1) {
      onConfirmSound();
      triggerSmoothCompletion();
      return;
    }
    onSelectSound(true);
    setActiveQissasa(null);
    setExitingQissasa(null);
    transitionToQuestion(questionIndex + 1, 'skip');
  };

  const handleContinueFromQissasa = () => {
    if (!activeQissasa || isBusy) return;
    onConfirmSound();
    clearMotionTimers();

    if (isReadOnly && qissasaNextIndex === -1) {
      triggerSmoothCompletion();
      return;
    }

    advanceAfterSealBurst();
  };

  const triggerSmoothExit = () => {
    clearMotionTimers();
    if (!effectiveMotion) {
      onExitRound();
      return;
    }
    setIsExitingRound(true);
    completeTimerRef.current = window.setTimeout(() => {
      completeTimerRef.current = null;
      onExitRound();
    }, 380);
  };

  const executeNavAction = (action: PendingNavAction) => {
    if (action.type === 'external') {
      action.onConfirmLeave();
      return;
    }
    if (action.type === 'exit') {
      triggerSmoothExit();
      return;
    }
    if (action.type === 'skip') {
      transitionToQuestion(action.targetIndex, 'skip');
      return;
    }
    setShowProgressOverlay(false);
    setActiveQissasa(null);
    setExitingQissasa(null);
    transitionToQuestion(action.index, 'jump');
  };

  const requestNavAction = (action: PendingNavAction) => {
    if (isTransitioningOut || (isBusy && action.type !== 'exit')) {
      return;
    }
    if (action.type === 'jump' && !activeQissasa && action.index === questionIndex) {
      setShowProgressOverlay(false);
      return;
    }
    if (hasUnsavedSelection && !isBusy) {
      setShowProgressOverlay(false);
      setPendingNavAction(action);
      return;
    }
    executeNavAction(action);
  };

  const handleRequestExit = () => {
    requestNavAction({ type: 'exit' });
  };

  const handleSkip = () => {
    if (isReadOnly || unansweredCount <= 1 || isBusy || activeQissasa) return;
    const nextIdx = getNextUnansweredIndexAfter(effectiveSavedAnswers, set, questionIndex);
    if (nextIdx === -1 || nextIdx === questionIndex) return;
    requestNavAction({ type: 'skip', targetIndex: nextIdx });
  };

  const handleDeferForLater = () => {
    if (isReadOnly || !onDeferQuestion || isBusy || activeQissasa) return;
    onSelectSound(false);
    clearQuestionDraft(set.id, currentQuestion.id);
    setSelectedIds([]);
    onDeferQuestion(currentQuestion.id);
    if (unansweredCount > 1) {
      const nextIdx = getNextUnansweredIndexAfter(effectiveSavedAnswers, set, questionIndex);
      if (nextIdx !== -1 && nextIdx !== questionIndex) {
        transitionToQuestion(nextIdx, 'skip');
        showTransientNotice('تم تأجيل هذه النبضة لليلة أخرى بكل هدوء');
        return;
      }
    }
    showTransientNotice('تم تأجيل هذه النبضة لليلة أخرى');
    triggerSmoothExit();
  };

  const handleJumpToQuestion = (idx: number) => {
    const targetQuestion = set.questions[idx];
    if (!targetQuestion) return;
    requestNavAction({ type: 'jump', index: idx });
  };

  const optionCount = currentQuestion.options.length;
  const isCompactStack = optionCount >= 5;

  const questionCardDelayMs = hasSwitchedOnce ? 90 : 80;

  const outgoingStageAnimClass = !exitingSnapshot
    ? ''
    : exitingSnapshot.kind === 'skip'
      ? 'ad-anim-silk-skip-exit'
      : 'ad-anim-silk-exit';

  const headerQuestionNumber = activeQissasa
    ? activeQissasa.questionNumber
    : questionIndex + 1;

  const roundProgressPercent =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  const highlightHex = realm.accentHex;
  const buttonAccentHex = realm.accentHex;
  const interactionKind = currentQuestion.interactionKind ?? 'choice';
  const activeScaleIds = isPartnerPredicting
    ? predictionDraft
    : isReadOnly
      ? readOnlyPickedIds
      : selectedIds;
  const selectedScaleIndex =
    interactionKind === 'scale' && activeScaleIds.length > 0
      ? currentQuestion.options.findIndex((o) => o.id === activeScaleIds[0])
      : -1;
  const followUpAnswered = Boolean(
    currentQuestion.followUpToQuestionId &&
      (answeredQuestionIds?.has(currentQuestion.followUpToQuestionId) ||
        Boolean(effectiveSavedAnswers[currentQuestion.followUpToQuestionId]?.length))
  );
  const isBreathingGlow = Boolean(
    effectiveMotion && (stageLightTone === 'plum' || themeMode === 'candlelight')
  );

  return (
    <section
      data-stage-light={stageLightTone}
      data-theme-mode={themeMode}
      className={`relative flex-1 min-h-0 flex flex-col justify-between pb-[max(0.65rem,env(safe-area-inset-bottom))] overflow-hidden transition-colors duration-500 ${
        effectiveMotion
          ? isExitingRound || isCompletingOut
            ? 'ad-anim-screen-exit'
            : transitionClassName
          : ''
      }`}
      aria-label="تجربة الأسئلة"
    >
      {/* Top 2px Luminous Round Progress Hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 z-40 h-[2px] bg-[#F5C6D8]/45"
      >
        <div
          className="h-full transition-[width] duration-500 ease-out"
          style={{
            width: `${roundProgressPercent}%`,
            backgroundColor: highlightHex,
          }}
        />
      </div>

      {/* Floating Close & Round-Map Buttons + Centered Realm/Set Context (Anchored Static) */}
      <button
        type="button"
        disabled={isTransitioningOut}
        onClick={handleRequestExit}
        aria-label="الخروج من المستوى"
        className={`absolute top-[max(0.85rem,env(safe-area-inset-top))] right-3 sm:right-4 z-30 min-w-[44px] min-h-[44px] flex items-center justify-center group ${
          isTransitioningOut ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
        } ${effectiveMotion ? 'ad-anim-chrome-top' : ''}`}
      >
        <span className="w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center group-active:scale-95 transition-[transform,color,border-color] duration-150 bg-white/94 border-[#EFCBD7] text-[#5E364A] shadow-[inset_0_1px_0_rgba(255,255,255,0.96),0_6px_16px_rgba(214,40,108,0.14)] group-hover:text-[#D6286C] group-hover:border-[#D6286C]/50">
          <X className="w-5 h-5" aria-hidden="true" />
        </span>
      </button>

      {/* Protective Top Scrim ensuring floating header remains crisp over scrolled cards */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 z-15 h-[max(3.85rem,calc(env(safe-area-inset-top)+3.2rem))] ad-top-scrim"
      />

      {/* Centered Realm/Set Context & Clickable Round-Map Trigger (top-left corner reserved for PartnerConnectionBadge) */}
      <div
        className={`absolute top-[max(0.85rem,env(safe-area-inset-top))] inset-x-[7.5rem] sm:inset-x-[7.75rem] z-20 flex items-center justify-center ${
          effectiveMotion ? 'ad-anim-chrome-top' : ''
        }`}
      >
        <button
          type="button"
          disabled={isTransitioningOut}
          onClick={() => {
            if (!isTransitioningOut) {
              setShowProgressOverlay(true);
            }
          }}
          aria-label="عرض تقدم المستوى"
          className={`min-h-[44px] max-w-full px-2.5 sm:px-3 ad-cut-chip backdrop-blur-md border flex flex-col items-center justify-center gap-0 text-[11px] sm:text-xs leading-tight transition-[transform,filter,border-color] duration-150 ${
            isTransitioningOut
              ? 'opacity-60 cursor-not-allowed'
              : 'cursor-pointer hover:brightness-98 active:scale-[0.98]'
          } bg-white/85 border-[#EFCBD7]/85 text-[#5E364A] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_rgba(148,22,74,0.08)]`}
        >
          <span className="inline-flex items-center gap-1 max-w-full min-w-0">
            <LayoutGrid
              className="w-3.5 h-3.5 shrink-0 opacity-85"
              style={{ color: highlightHex }}
              aria-hidden="true"
            />
            <span className="font-semibold truncate">
              {realm.title} · {set.title}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 shrink-0">
            <RoseStarOrnament color={highlightHex} className="w-2.5 h-2.5" />
            <span
              className="font-bold tabular-nums-ar shrink-0"
              style={{ color: highlightHex }}
            >
              {`${toArabicDigits(headerQuestionNumber)} من ${toArabicDigits(totalQuestions)}`}
            </span>
          </span>
        </button>
      </div>

      {/* Dual-Layer Stage: Question Stage + Floating Qissasa Mini-Window Overlay */}
      <div className="relative flex-1 min-h-0">
        {effectiveMotion && roseScatter && roseScatter.variant === 'transition' && (
          <CenterRoseScatterOverlay
            scatterKey={roseScatter.key}
            variant="transition"
            accentHex={highlightHex}
            zIndexClass="z-20"
          />
        )}

        {/* رقم السؤال ينبثق بنعومة من وسط الشاشة ثم يتلاشى سريعاً قبيل اكتمال البطاقة */}
        {effectiveMotion && numberWhisper && !activeQissasa && (
          <div
            key={numberWhisper.key}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center px-6 text-center select-none"
          >
            <span
              className={`absolute w-52 h-52 rounded-full ${
                numberWhisper.delayed ? 'ad-anim-number-glow-delayed' : 'ad-anim-number-glow'
              }`}
              style={{
                background: `radial-gradient(circle, rgba(255,244,248,0.92) 0%, ${realm.accentHex}24 44%, transparent 72%)`,
              }}
            />
            <span
              className={`relative font-display-ar text-[4.75rem] sm:text-[5.5rem] font-bold leading-none tabular-nums-ar drop-shadow-[0_10px_28px_rgba(214,40,108,0.22)] ${
                numberWhisper.delayed ? 'ad-anim-number-whisper-delayed' : 'ad-anim-number-whisper'
              }`}
              style={{ color: highlightHex }}
            >
              {toArabicDigits(numberWhisper.number)}
            </span>
          </div>
        )}

        {/* Outgoing Answered / Skipped Question Stage — Velvet Mist Dissolve */}
        {exitingSnapshot && (() => {
          const exitCount = exitingSnapshot.question.options.length;
          const exitCompact = exitCount >= 5;

          return (
            <div
              key={exitingSnapshot.key}
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 z-20 px-4 sm:px-5 pt-[max(4rem,calc(env(safe-area-inset-top)+3.45rem))] ${outgoingStageAnimClass}`}
            >
              <div
                className="pt-1 flex flex-col gap-3.5 sm:gap-4"
                style={
                  exitingSnapshot.scrollTop > 0
                    ? { transform: `translateY(-${exitingSnapshot.scrollTop}px)` }
                    : undefined
                }
              >
                <QuestionCardFace
                  question={exitingSnapshot.question}
                  questionNumber={exitingSnapshot.questionNumber}
                  accentHex={realm.accentHex}
                  isCompactStack={exitCompact}
                  showDeckShadow
                  partnerMeta={
                    partnerView
                      ? {
                          partnerName: partnerView.partnerName,
                          hasAnswered: exitingSnapshot.selectedIds.length > 0,
                        }
                      : undefined
                  }
                />

                <div className={`flex flex-col ${exitCompact ? 'gap-2' : 'gap-2.5'}`}>
                  {exitingSnapshot.question.options.map((opt) => {
                    const wasSelected = exitingSnapshot.selectedIds.includes(opt.id);
                    return (
                      <div
                        key={opt.id}
                        style={
                          wasSelected
                            ? { borderColor: realm.accentHex }
                            : undefined
                        }
                        className={`ad-cut-tile border flex text-right ${
                          exitCompact
                            ? 'min-h-[45px] px-4 py-1.5 items-center justify-between gap-2.5'
                            : 'min-h-[52px] px-4 py-2.5 items-center justify-between gap-2.5'
                        } ${
                          wasSelected
                            ? 'bg-gradient-to-br from-[#FFD6E6] to-[#FFC2D9] shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_10px_22px_rgba(214,40,108,0.2)] -translate-y-0.5'
                            : 'ad-surface-porcelain-soft border-[#F1AFC8]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 w-full">
                          <span
                            aria-hidden="true"
                            style={
                              wasSelected
                                ? { backgroundColor: realm.accentHex }
                                : undefined
                            }
                            className={`w-2.5 h-2.5 rounded-full shrink-0 transition-colors ${
                              wasSelected
                                ? 'shadow-xs'
                                : 'bg-[#E5B8CB]'
                            }`}
                          />
                          <span
                            className={`flex-1 text-sm leading-snug ${
                              wasSelected
                                ? 'text-[#360D21] font-bold'
                                : 'text-[#5E364A] font-medium'
                            }`}
                          >
                            {opt.label}
                          </span>
                          <span
                            style={
                              wasSelected
                                ? { backgroundColor: realm.accentHex, borderColor: realm.accentHex }
                                : undefined
                            }
                            className={`w-5 h-5 shrink-0 flex items-center justify-center border ${
                              exitingSnapshot.question.allowMultiple ? 'rounded-md' : 'rounded-full'
                            } ${
                              wasSelected
                                ? 'text-white'
                                : 'border-[#D9AFC0] bg-white'
                            }`}
                          >
                            {wasSelected && <Check className="w-3.5 h-3.5 stroke-[2.6]" />}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Active Center Stage (Question Card & Choices remain visible underneath floating Qissasa) */}
        <div
          ref={stageScrollRef}
          aria-hidden={Boolean(activeQissasa)}
          className={`relative z-10 h-full overflow-y-auto overflow-x-hidden ad-no-scrollbar px-4 sm:px-5 pt-[max(4rem,calc(env(safe-area-inset-top)+3.45rem))] pb-2 ${
            activeQissasa ? 'pointer-events-none select-none' : ''
          }`}
        >
          <div key={currentQuestion.id} className="relative min-h-full">
              <div className="pt-1 flex flex-col gap-3.5 sm:gap-4 w-full">
                {activeBanner === 'covenant' && (
                  <div
                    role="region"
                    aria-label="ميثاق الصدق والدفء"
                    className="ad-cut-tile bg-white/95 border border-[#EBA8C3] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-right shadow-xs"
                  >
                    <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                      <span className="text-[11px] font-extrabold text-[#9E194D] inline-flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5 shrink-0 text-[#D6286C]" aria-hidden="true" />
                        <span>ميثاق الصدق والدفء</span>
                      </span>
                      <p className="text-[11px] font-medium leading-snug text-[#4E1630]">
                        لا توجد هنا إجابة صحيحة أو خاطئة؛ إجاباتكِ حتى في أقصى خجلكِ وتردّدكِ تفتح لزوجكِ نافذة صادقة ليحتويكِ بفهم أعمق.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSound(true);
                        setCovenantDismissedLocal(true);
                        onDismissCovenant?.();
                      }}
                      className="shrink-0 min-h-[44px] px-3 ad-cut-chip bg-[#D6286C] text-white text-[11px] font-bold hover:brightness-95 active:scale-95 cursor-pointer"
                    >
                      فهمت · لنبدأ
                    </button>
                  </div>
                )}

                {activeBanner === 'whisper' && realm.primingWhisper && (
                  <div
                    role="note"
                    aria-label="همسة تمهيدية للمحور"
                    className="ad-cut-tile bg-[#FFF5F9] border border-[#EFCBD7] px-3.5 py-2 flex items-center justify-between gap-2.5 text-right"
                  >
                    <p className="min-w-0 flex-1 text-[11px] font-semibold leading-snug text-[#5E2842]">
                      {realm.primingWhisper}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSound(true);
                        setWhisperDismissed(true);
                        onWhisperSeen?.(realm.id);
                      }}
                      className="shrink-0 min-h-[44px] px-3 ad-cut-chip bg-white border border-[#EFCBD7] text-[11px] font-bold text-[#8E184B] hover:border-[#D6286C] active:scale-95 cursor-pointer"
                    >
                      مستعدة
                    </button>
                  </div>
                )}

                {activeBanner === 'smart-anchor' && (
                  <div
                    role="note"
                    aria-label="مرساة الأمان"
                    className="ad-cut-tile bg-[#FFFDFB] border border-[#D497B0] px-3 py-2 flex items-center justify-between gap-2 text-right"
                  >
                    <div className="min-w-0 flex-1 flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 shrink-0 text-[#9E194D] mt-0.5" aria-hidden="true" />
                      <p className="text-[11px] font-semibold leading-snug text-[#4E1630]">
                        مرساة الأمان: هذه المحطة متقدمة في العمق؛ إيقاعكِ وحدودكِ هنا مقدّسان ولكِ حرية التمهّل أو التأجيل في أي لحظة.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSound(true);
                        setAnchorDismissedLocal(true);
                        onDismissSmartAnchor?.(realm.id);
                      }}
                      className="shrink-0 min-h-[44px] px-2.5 ad-cut-chip bg-white border border-[#EFCBD7] text-[10.5px] font-bold text-[#8E184B] hover:border-[#D6286C] active:scale-95 cursor-pointer"
                    >
                      فهمت · أحفظ حدودي
                    </button>
                  </div>
                )}

                {!isReadOnly && deferredQuestionIds[currentQuestion.id] && (
                  <div className="px-2 text-center text-[10.5px] font-semibold text-[#8E395E]">
                    نبضة مؤجّلة من ليلة سابقة — خذي وقتكِ فيها بكل هدوء
                  </div>
                )}

                <div
                  className={effectiveMotion ? 'ad-anim-question-open' : ''}
                  style={effectiveMotion ? { animationDelay: `${questionCardDelayMs}ms` } : undefined}
                >
                  <QuestionCardFace
                    question={currentQuestion}
                    questionNumber={questionIndex + 1}
                    accentHex={realm.accentHex}
                    isCompactStack={isCompactStack}
                    showDeckShadow
                    followUpAnswered={followUpAnswered}
                    breathingGlow={isBreathingGlow}
                    partnerMeta={
                      partnerView
                        ? {
                            partnerName: partnerView.partnerName,
                            hasAnswered: hasReadOnlyAnswer,
                            isPredicting: isPartnerPredicting,
                          }
                        : undefined
                    }
                  />
                </div>

                {isReadOnly ? (
                  <div className="border-y py-1.5 px-2 flex items-center justify-between gap-2 text-[11px] font-semibold bg-gradient-to-r from-transparent via-white/55 to-transparent border-[#EFCBD7]/75 text-[#5E364A]">
                    <span className="flex items-center gap-1.5 min-w-0 truncate">
                      {isPartnerPredicting ? (
                        <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: highlightHex }} aria-hidden="true" />
                      ) : (
                        <Lock className="w-3 h-3 shrink-0" style={{ color: highlightHex }} aria-hidden="true" />
                      )}
                      <span className="truncate">
                        {isPartnerPredicting
                          ? `تحدي التوقّع · خمّن اختيار ${partnerView?.partnerName ?? 'الشريكة'} أولاً`
                          : isPartnerView
                            ? `وضع استعراض اختيارات ${partnerView?.partnerName ?? 'الشريكة'} · للقراءة فقط`
                            : 'مراجعة إجاباتكِ المحفوظة · للقراءة فقط'}
                      </span>
                    </span>
                    {!isPartnerView && isSelfReview && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {onToggleTonightHighlight && (
                          <button
                            type="button"
                            onClick={() => {
                              const wasHighlighted =
                                tonightHighlight?.setId === set.id &&
                                tonightHighlight?.questionId === currentQuestion.id;
                              onSelectSound(!wasHighlighted);
                              onToggleTonightHighlight(currentQuestion.id);
                              showTransientNotice(
                                wasHighlighted
                                  ? 'أُلغي إهداء هذا السؤال لتوقّع الليلة'
                                  : 'تم إهداء هذا السؤال لتوقّع زوجك الليلة'
                              );
                            }}
                            aria-pressed={
                              tonightHighlight?.setId === set.id &&
                              tonightHighlight?.questionId === currentQuestion.id
                            }
                            className={`min-h-[44px] px-2.5 ad-cut-chip border text-[11px] font-bold flex items-center gap-1 cursor-pointer active:scale-95 ${
                              tonightHighlight?.setId === set.id &&
                              tonightHighlight?.questionId === currentQuestion.id
                                ? 'bg-[#8E184B] border-[#8E184B] text-white'
                                : 'bg-white border-[#EFCBD7] text-[#7B1E48] hover:border-[#D6286C]'
                            }`}
                          >
                            <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>
                              {tonightHighlight?.setId === set.id &&
                              tonightHighlight?.questionId === currentQuestion.id
                                ? 'مُهدى لليلة ✓'
                                : 'إهداء لليلة'}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSound(true);
                            setAllowEditInReview(true);
                            setSelectedIds(effectiveSavedAnswers[currentQuestion.id] ?? []);
                            showTransientNotice('يمكنكِ الآن تعديل إجابتكِ مباشرة دون مسح المستوى');
                          }}
                          className="shrink-0 min-h-[44px] px-3 ad-cut-chip bg-[#D6286C] text-white text-[11px] font-bold hover:brightness-95 active:scale-95 cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.24)]"
                        >
                          تعديل الإجابة
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  !isPartnerView &&
                  isSelfReview && (
                    <div className="border-y py-1.5 px-2 flex items-center justify-between gap-2 text-[11px] font-semibold bg-gradient-to-r from-transparent via-white/55 to-transparent border-[#EFCBD7]/75 text-[#5E364A]">
                      <span className="truncate">وضع تعديل الإجابة المحفوظة</span>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSound(false);
                          setAllowEditInReview(false);
                          setSelectedIds([]);
                        }}
                        className="shrink-0 min-h-[44px] px-3 ad-cut-chip border text-[11px] font-bold cursor-pointer bg-white border-[#EFCBD7] text-[#5E364A]"
                      >
                        إنهاء التعديل
                      </button>
                    </div>
                  )
                )}

                {!isPartnerView && (() => {
                  const wifeRxKey = getQuestionReactionKey(set.id, currentQuestion.id);
                  const wifeRx = questionReactions[wifeRxKey];
                  const wifeRxLabel = wifeRx
                    ? PARTNER_REACTION_OPTIONS.find((o) => o.id === wifeRx.reaction)?.label
                    : undefined;
                  const wifePredictionAlign =
                    isSelfReview && hasSavedPrediction
                      ? evaluatePredictionAlignment(previouslySavedIds, savedPredictionIds)
                      : null;
                  const wifePredictionLabel =
                    wifePredictionAlign === 'exact'
                      ? 'تطابق تام'
                      : wifePredictionAlign === 'partial'
                        ? 'تقارب جميل'
                        : wifePredictionAlign === 'discovery'
                          ? 'اكتشاف جديد'
                          : null;
                  if (!wifeRxLabel && !wifePredictionLabel) return null;
                  return (
                    <div className="ad-cut-tile border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold bg-[#FFF3F7] border-[#F1AFC8] text-[#9E194D]">
                      {wifeRxLabel && (
                        <span className="flex items-center gap-1.5">
                          <Heart className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                          <span>انطباع الشريك: {wifeRxLabel}</span>
                        </span>
                      )}
                      {wifePredictionLabel && (
                        <span className="flex items-center gap-1 text-[#7B1E48]">
                          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>توقّع الشريك: {wifePredictionLabel}</span>
                        </span>
                      )}
                    </div>
                  );
                })()}

                {isPartnerView && hasReadOnlyAnswer && !isPartnerPredicting && currentPredictionAlignment && (() => {
                  const guessedLabels = currentQuestion.options
                    .filter((o) => savedPredictionIds.includes(o.id))
                    .map((o) => o.label);
                  const alignBadge =
                    currentPredictionAlignment === 'exact'
                      ? 'تطابق تام'
                      : currentPredictionAlignment === 'partial'
                        ? 'تقارب جميل'
                        : 'اكتشاف جديد';
                  return (
                    <div className="ad-cut-tile border px-3 py-2 flex items-center justify-between gap-2 bg-[#FFF4F8] border-[#EFCBD7]">
                      <div className="min-w-0 flex flex-col gap-0.5 text-right">
                        <span className="text-[11px] font-extrabold text-[#9E194D] inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{alignBadge}</span>
                        </span>
                        {guessedLabels.length > 0 && (
                          <span className="text-[11px] text-[#5E364A] truncate">
                            توقّعك: {guessedLabels.join(' · ')}
                          </span>
                        )}
                      </div>
                      {partnerView?.onSetPartnerPrediction && (
                        <button
                          type="button"
                          onClick={handleStartRedoPrediction}
                          className="shrink-0 min-h-[44px] px-2.5 ad-cut-chip border text-[11px] font-bold cursor-pointer bg-white border-[#EFCBD7] text-[#7B1E48] hover:border-[#D6286C]"
                        >
                          تحديث التوقّع
                        </button>
                      )}
                    </div>
                  );
                })()}

                {isPartnerView && hasReadOnlyAnswer && !isPartnerPredicting && onReactToQuestion && (
                  <div className="flex items-center justify-between gap-1.5">
                    {PARTNER_REACTION_OPTIONS.map((item) => {
                      const currentRx =
                        questionReactions[getQuestionReactionKey(set.id, currentQuestion.id)]
                          ?.reaction;
                      const isActive = currentRx === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => {
                            if (onReactionSound) {
                              onReactionSound();
                            } else {
                              onSelectSound(true);
                            }
                            onReactToQuestion(currentQuestion.id, item.id);
                          }}
                          style={
                            isActive
                              ? {
                                  backgroundColor: realm.accentHex,
                                  borderColor: 'transparent',
                                }
                              : undefined
                          }
                          className={`flex-1 min-h-[44px] px-2 ad-cut-tile border text-[11px] font-bold flex items-center justify-center text-center cursor-pointer active:scale-[0.97] transition-[background-color,border-color,color,transform] duration-150 ${
                            isActive
                              ? 'text-white shadow-xs'
                              : 'bg-white/92 border-[#EFCBD7] text-[#5E364A] hover:border-[#D6286C]'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {isPartnerView && !hasReadOnlyAnswer && !isPartnerPredicting && (() => {
                  const guessedLabels = currentQuestion.options
                    .filter((o) => savedPredictionIds.includes(o.id))
                    .map((o) => o.label);
                  return (
                    <div className="flex flex-col gap-2">
                      {hasSavedPrediction && (
                        <div className="ad-cut-tile border px-3 py-2 flex items-center justify-between gap-2 bg-[#FFF4F8] border-[#EFCBD7]">
                          <div className="min-w-0 flex flex-col gap-0.5 text-right">
                            <span className="text-[11px] font-extrabold text-[#9E194D] inline-flex items-center gap-1">
                              <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>توقّعك السري محفوظ</span>
                            </span>
                            {guessedLabels.length > 0 && (
                              <span className="text-[11px] text-[#5E364A] truncate">
                                توقّعك: {guessedLabels.join(' · ')}
                              </span>
                            )}
                          </div>
                          {partnerView?.onSetPartnerPrediction && (
                            <button
                              type="button"
                              onClick={handleStartRedoPrediction}
                              className="shrink-0 min-h-[44px] px-2.5 ad-cut-chip border text-[11px] font-bold cursor-pointer bg-white border-[#EFCBD7] text-[#7B1E48] hover:border-[#D6286C]"
                            >
                              تحديث التوقّع
                            </button>
                          )}
                        </div>
                      )}
                      <div
                        role="status"
                        className={`ad-cut-tile border border-dashed px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-semibold bg-white/90 border-[#E8AFC3] text-[#5E364A] ${
                          effectiveMotion ? 'ad-anim-toast-in' : ''
                        }`}
                      >
                        <span className="min-w-0 text-right">
                          لم تختر {partnerView?.partnerName ?? 'الشريكة'} إجابة لهذا السؤال بعد
                        </span>
                        {!hasSavedPrediction && partnerView?.onSetPartnerPrediction && (
                          <button
                            type="button"
                            onClick={handleStartRedoPrediction}
                            className="shrink-0 min-h-[44px] px-2.5 ad-cut-chip border text-[11px] font-bold cursor-pointer bg-white border-[#EFCBD7] text-[#7B1E48] hover:border-[#D6286C]"
                          >
                            توقّع اختيارها
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Interactive Sensory Heat Slider + Expanded Reading Card for interactionKind === 'scale' */}
                {interactionKind === 'scale' && currentQuestion.options.length > 0 ? (
                  <div className="flex flex-col gap-2.5">
                    <div className="ad-cut-tile ad-surface-porcelain border border-[#F1C7D7] px-3 py-2.5 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#7A3555]">
                          مقياس الحرارة والنبض الحسي
                        </span>
                        <span className="text-[11px] font-extrabold tabular-nums-ar text-[#5E364A]">
                          {selectedScaleIndex >= 0
                            ? `${toArabicDigits(selectedScaleIndex + 1)} / ${toArabicDigits(currentQuestion.options.length)}`
                            : `٠ / ${toArabicDigits(currentQuestion.options.length)}`}
                        </span>
                      </div>

                      <div
                        role="radiogroup"
                        aria-label="مقياس النبض الحسي"
                        className="flex items-center gap-1.5"
                      >
                        {currentQuestion.options.map((stepOpt, idx) => {
                          const isCurrentStation = idx === selectedScaleIndex;
                          const isFilledStep =
                            selectedScaleIndex >= 0 ? idx <= selectedScaleIndex : false;
                          const heatColors = ['#FCE8F0', '#F9C6DA', '#EE88B0', '#D6286C', '#9E194D'];
                          const stepTone = heatColors[Math.min(idx, heatColors.length - 1)] ?? realm.accentHex;
                          const isHighHeat = idx >= 3;
                          return (
                            <button
                              key={stepOpt.id}
                              type="button"
                              role="radio"
                              aria-checked={isCurrentStation}
                              aria-label={stepOpt.label}
                              onClick={() => handleToggleOption(stepOpt.id)}
                              style={{
                                backgroundColor: isFilledStep ? stepTone : undefined,
                                borderColor: isCurrentStation ? realm.accentHex : undefined,
                              }}
                              className={`flex-1 min-h-[44px] ad-cut-chip border text-xs font-extrabold tabular-nums-ar flex items-center justify-center transition-[transform,background-color,border-color,box-shadow] duration-150 ${
                                isReadOnly && !isPartnerPredicting
                                  ? 'cursor-default'
                                  : 'active:scale-95 cursor-pointer'
                              } ${
                                isCurrentStation
                                  ? `${isHighHeat ? 'text-white' : 'text-[#360D21]'} ring-2 ring-[#D6286C]/35 shadow-sm scale-[1.03]`
                                  : isFilledStep
                                    ? `${isHighHeat ? 'text-white' : 'text-[#360D21]'} border-transparent`
                                    : 'ad-surface-porcelain-soft border-[#EFCBD7] text-[#5E364A] hover:border-[#D6286C]/70'
                              }`}
                            >
                              {toArabicDigits(idx + 1)}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between text-[10px] font-semibold text-[#5E364A] px-0.5">
                        <span>أهدأ بداية</span>
                        <span>أعلى حرارة</span>
                      </div>
                    </div>

                    {/* Expanded Reading Box for Active Scale Station */}
                    <div
                      className={`ad-cut-tile border px-4 py-3 text-right transition-colors duration-200 ${
                        selectedScaleIndex >= 0
                          ? 'ad-surface-porcelain border-[#D6286C]/55 shadow-[0_8px_20px_rgba(214,40,108,0.12)]'
                          : 'ad-surface-porcelain-soft border-dashed border-[#E8AFC3]'
                      }`}
                    >
                      {selectedScaleIndex >= 0 ? (
                        <div className="flex flex-col gap-1">
                          <span
                            className="text-[10.5px] font-extrabold tabular-nums-ar"
                            style={{ color: realm.accentHex }}
                          >
                            الدرجة {toArabicDigits(selectedScaleIndex + 1)} من {toArabicDigits(currentQuestion.options.length)}
                          </span>
                          <p className="text-sm font-bold leading-[1.64] text-[#360D21]">
                            {currentQuestion.options[selectedScaleIndex].label}
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs font-medium leading-relaxed text-[#5E364A] text-center">
                          المسي أي درجة على المقياس الحسي أعلاه لاستكشاف وصفها الكامل واختيار إيقاعكِ.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Cohesive Rose-Silk Choice List (choice, binary-triage, priority-rank) */
                  <div
                    role="group"
                    aria-label="خيارات الإجابة"
                    className={`flex flex-col ${isCompactStack ? 'gap-2' : 'gap-2.5'}`}
                  >
                    {currentQuestion.options.map((option, optionIdx) => {
                      const isSelected = displayedSelectedIds.includes(option.id);
                      const selectionOrder = isSelected ? displayedSelectedIds.indexOf(option.id) + 1 : 0;
                      const wasEvicted = evictedOptionId === option.id && !isSelected;
                      const optionNonInteractive = isReadOnly && !isPartnerPredicting;
                      const isTriage = interactionKind === 'binary-triage';
                      const isPriority = interactionKind === 'priority-rank';
                      const triageBorderColor =
                        isTriage && option.isHardBoundary
                          ? '#9E194D'
                          : isTriage && option.toneTag === 'hesitation'
                            ? '#D07A5B'
                            : isTriage
                              ? realm.accentHex
                              : undefined;
                      const triageBadgeLabel =
                        isTriage && option.isHardBoundary
                          ? '🛡️ حد أمان'
                          : isTriage && option.toneTag === 'hesitation'
                            ? '🕊️ تمهيد بطيء'
                            : isTriage
                              ? '🔥 حسم مباشر'
                              : null;

                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => handleToggleOption(option.id)}
                          aria-pressed={isSelected}
                          aria-disabled={optionNonInteractive}
                          style={{
                            ...(isSelected
                              ? { borderColor: realm.accentHex }
                              : triageBorderColor
                                ? { borderRightWidth: '3px', borderRightColor: triageBorderColor }
                                : undefined),
                            ...(effectiveMotion
                              ? { animationDelay: `${questionCardDelayMs + 35 + optionIdx * 24}ms` }
                              : undefined),
                          }}
                          className={`group relative text-right ad-cut-tile border ad-option-pill flex ${
                            optionNonInteractive
                              ? 'cursor-default'
                              : 'active:scale-[0.975] cursor-pointer'
                          } ${
                            effectiveMotion ? 'ad-anim-choice-item' : ''
                          } ${
                            isCompactStack
                              ? 'min-h-[45px] px-4 py-1.5 items-center justify-between gap-2.5'
                              : 'min-h-[52px] px-4 py-2.5 items-center justify-between gap-2.5'
                          } ${
                            wasEvicted
                              ? 'bg-[#FFF5F9] border-dashed border-[#D6286C] ring-1 ring-[#D6286C]/35'
                              : isSelected
                                ? 'bg-gradient-to-br from-[#FFD6E6] to-[#FFC2D9] shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_10px_22px_rgba(214,40,108,0.2)] -translate-y-0.5'
                                : isReadOnly
                                  ? 'bg-white/92 border-[#F1AFC8] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]'
                                  : 'ad-surface-porcelain-soft border-[#F1AFC8] hover:border-[#D6286C]/70'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 w-full">
                            {isPriority ? (
                              <span
                                style={
                                  isSelected
                                    ? { backgroundColor: realm.accentHex }
                                    : undefined
                                }
                                className={`min-w-[26px] h-[26px] px-1.5 rounded-full shrink-0 flex items-center justify-center text-[11px] font-extrabold tabular-nums-ar transition-colors ${
                                  isSelected
                                    ? 'text-white shadow-sm'
                                    : 'bg-[#FCEEF3] text-[#7A3555]'
                                }`}
                              >
                                {isSelected ? toArabicDigits(selectionOrder) : '•'}
                              </span>
                            ) : (
                              <span
                                aria-hidden="true"
                                style={
                                  isSelected
                                    ? { backgroundColor: realm.accentHex }
                                    : undefined
                                }
                                className={`w-2.5 h-2.5 rounded-full shrink-0 transition-colors ${
                                  isSelected
                                    ? 'scale-110 shadow-xs'
                                    : isReadOnly
                                      ? 'bg-[#E3B4C7]'
                                      : 'bg-[#E5B8CB] group-hover:bg-[#D6286C]'
                                }`}
                              />
                            )}

                            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                              {triageBadgeLabel && (
                                <span className="text-[10px] font-extrabold text-[#7B3556]">
                                  {triageBadgeLabel}
                                </span>
                              )}
                              <span
                                className={`text-sm leading-snug ${
                                  isSelected
                                    ? 'text-[#360D21] font-bold'
                                    : 'text-[#5E364A] font-medium'
                                }`}
                              >
                                {option.label}
                              </span>
                            </div>

                            {isPriority && isSelected && (
                              <span className="shrink-0 text-[10px] font-extrabold text-[#9E194D] bg-white/85 px-2 py-0.5 rounded-full">
                                {selectionOrder === 1 ? 'المفتاح ١' : `المفتاح ${toArabicDigits(selectionOrder)}`}
                              </span>
                            )}

                            <span
                              style={
                                isSelected
                                  ? { backgroundColor: realm.accentHex, borderColor: realm.accentHex }
                                  : undefined
                              }
                              className={`w-5 h-5 shrink-0 flex items-center justify-center transition-[transform,background-color,border-color] duration-150 border ${
                                currentQuestion.allowMultiple ? 'rounded-md' : 'rounded-full'
                              } ${
                                isSelected
                                  ? 'text-white'
                                  : 'border-[#D9AFC0] bg-white'
                              }`}
                              aria-hidden="true"
                            >
                              {isSelected &&
                                (currentQuestion.allowMultiple ? (
                                  <span className="text-[10px] font-extrabold leading-none tabular-nums-ar">
                                    {toArabicDigits(selectionOrder)}
                                  </span>
                                ) : (
                                  <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                                ))}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

      {/* Bottom Action Bar — Question Controls (dimmed behind floating Qissasa scrim when active) */}
      <footer
        aria-hidden={Boolean(activeQissasa)}
        className={`relative z-20 shrink-0 flex flex-col gap-1.5 px-4 sm:px-5 pt-2 border-t border-[#D6286C]/10 ${
          activeQissasa ? 'pointer-events-none select-none' : ''
        } ${effectiveMotion ? 'ad-anim-chrome-bottom' : ''}`}
      >
        {!activeQissasa && statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className={`ad-cut-tile backdrop-blur-md border px-3 py-1.5 text-[11px] font-semibold text-center shadow-xs flex items-center justify-center gap-1.5 bg-white/95 border-[#E9A7C2] text-[#360D21] ${
              effectiveMotion ? 'ad-anim-toast-in' : ''
            }`}
          >
            <RoseStarOrnament color={highlightHex} className="w-3 h-3 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {isPartnerPredicting ? (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs px-1">
              <span className="text-[#5E364A]">
                {predictionDraft.length > 0
                  ? formatSelectedCountArabic(predictionDraft.length)
                  : `خمّن اختيار ${partnerView?.partnerName ?? 'الشريكة'} ثم اكشف الإجابة`}
              </span>
              <span className="text-[11px] font-semibold tabular-nums-ar shrink-0 text-[#5E364A]">
                {toArabicDigits(answeredCount)} من {toArabicDigits(totalQuestions)} مُجاب
              </span>
            </div>

            <div className="flex items-center gap-2">
              {questionIndex > 0 && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleReadOnlyPrev}
                  className="min-h-[50px] px-3 ad-cut-tile border text-xs font-bold flex items-center justify-center active:scale-[0.98] transition-[border-color,transform] duration-150 cursor-pointer shrink-0 bg-white/95 border-[#EECCDA] text-[#360D21] hover:border-[#D6286C]"
                >
                  السابق
                </button>
              )}

              <button
                type="button"
                disabled={isBusy}
                aria-disabled={!canConfirmPrediction || isBusy}
                onClick={handleSubmitPartnerPrediction}
                style={canConfirmPrediction ? { backgroundColor: buttonAccentHex } : undefined}
                className={`flex-1 min-h-[50px] px-3 ad-cut-tile font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 text-center leading-tight transition-[transform,filter,background-color,border-color,color,box-shadow] duration-150 ${
                  canConfirmPrediction
                    ? `${!isBusy ? 'ad-shimmer-btn' : ''} text-white active:scale-[0.98] cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_10px_24px_rgba(214,40,108,0.26)] hover:brightness-95`
                    : 'bg-[#F9DCE7] text-[#6E3E56] border border-[#EBB8CC] cursor-not-allowed'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {hasReadOnlyAnswer ? 'تثبيت التوقّع وكشف اختيارها' : 'حفظ توقّعك السري'}
                </span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={handleBypassPartnerPrediction}
                className="min-h-[50px] px-3 ad-cut-tile border text-xs font-bold flex items-center justify-center active:scale-[0.98] transition-[border-color,transform] duration-150 cursor-pointer shrink-0 bg-white/95 border-[#EECCDA] text-[#5E364A] hover:text-[#D6286C] hover:border-[#D6286C]"
              >
                {hasReadOnlyAnswer ? 'كشف مباشر' : 'استعراض'}
              </button>
            </div>
          </div>
        ) : isReadOnly ? (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs px-1">
              <span className="text-[#5E364A]">
                {isPartnerView
                  ? hasReadOnlyAnswer
                    ? `عرض اختيار ${partnerView?.partnerName ?? 'الشريكة'}`
                    : `بانتظار إجابة ${partnerView?.partnerName ?? 'الشريكة'}`
                  : 'مراجعة إجاباتكِ المحفوظة'}
              </span>
              <span className="text-[11px] font-semibold tabular-nums-ar shrink-0 text-[#5E364A]">
                {toArabicDigits(answeredCount)} من {toArabicDigits(totalQuestions)} مُجاب
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isBusy || questionIndex <= 0}
                onClick={handleReadOnlyPrev}
                className="min-h-[50px] px-3.5 ad-cut-tile border text-xs font-bold flex items-center justify-center active:scale-[0.98] transition-[border-color,transform] duration-150 cursor-pointer shrink-0 disabled:opacity-45 disabled:cursor-not-allowed bg-white/95 border-[#EECCDA] text-[#360D21] hover:border-[#D6286C]"
              >
                السابق
              </button>

              {hasReadOnlyAnswer && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleReadOnlyOpenQissasa}
                  style={{ backgroundColor: buttonAccentHex }}
                  className="ad-shimmer-btn flex-1 min-h-[50px] px-3 ad-cut-tile text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-[0_10px_24px_rgba(214,40,108,0.26)] hover:brightness-95 active:scale-[0.98] transition-[transform,filter,box-shadow] duration-150 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isPartnerView ? 'عرض قصاصة اختيارها' : 'عرض قصاصة إجابتكِ'}</span>
                </button>
              )}

              <button
                type="button"
                disabled={isBusy}
                onClick={handleReadOnlyNext}
                style={!hasReadOnlyAnswer ? { backgroundColor: buttonAccentHex } : undefined}
                className={`${
                  hasReadOnlyAnswer
                    ? 'min-h-[50px] px-3.5 bg-white/95 border border-[#EECCDA] text-[#360D21] hover:border-[#D6286C]'
                    : 'flex-1 min-h-[50px] px-3 text-white shadow-[0_10px_24px_rgba(214,40,108,0.26)] hover:brightness-95'
                } ad-cut-tile text-xs sm:text-sm font-bold flex items-center justify-center gap-1 active:scale-[0.98] transition-[transform,filter,border-color,box-shadow] duration-150 cursor-pointer shrink-0 disabled:opacity-60`}
              >
                <span>
                  {questionIndex >= totalQuestions - 1
                    ? isPartnerView
                      ? 'إنهاء العرض'
                      : 'عرض الخلاصة'
                    : 'التالي'}
                </span>
                <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs px-1">
              <span className="text-[#5E364A]">
                {selectedIds.length > 0
                  ? currentQuestion.allowMultiple &&
                    typeof currentQuestion.maxSelect === 'number' &&
                    currentQuestion.maxSelect > 0
                    ? `${formatSelectedCountArabic(selectedIds.length)} (الحد الأقصى ${toArabicDigits(currentQuestion.maxSelect)})`
                    : formatSelectedCountArabic(selectedIds.length)
                  : currentQuestion.allowMultiple
                    ? currentQuestion.minSelect > 1
                      ? typeof currentQuestion.maxSelect === 'number' &&
                        currentQuestion.maxSelect > currentQuestion.minSelect
                        ? `اختاري من ${toArabicDigits(currentQuestion.minSelect)} إلى ${toArabicDigits(currentQuestion.maxSelect)} خيارات للمتابعة`
                        : `اختاري ${toArabicDigits(currentQuestion.minSelect)} خيارات على الأقل للمتابعة`
                      : typeof currentQuestion.maxSelect === 'number' &&
                          currentQuestion.maxSelect > 0
                        ? `اختاري حتى ${toArabicDigits(currentQuestion.maxSelect)} خيارات للمتابعة`
                        : 'اختاري خياراً واحداً أو أكثر للمتابعة'
                    : 'اختاري إجابة واحدة للمتابعة'}
              </span>

              <span className="text-[11px] font-semibold tabular-nums-ar shrink-0 text-[#5E364A]">
                {formatRemainingArabic(unansweredCount)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isBusy}
                aria-disabled={!canConfirm || isBusy}
                onClick={handleConfirm}
                style={canConfirm ? { backgroundColor: buttonAccentHex } : undefined}
                className={`flex-1 min-h-[52px] px-3 ad-cut-tile font-bold text-sm sm:text-base flex items-center justify-center gap-1.5 transition-[transform,filter,background-color,border-color,color,box-shadow] duration-150 ${
                  canConfirm
                    ? `${
                        !isBusy ? 'ad-shimmer-btn' : ''
                      } text-white active:scale-[0.98] cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_12px_26px_rgba(214,40,108,0.3)] hover:brightness-95`
                    : 'bg-[#F9DCE7] text-[#6E3E56] border border-[#EBB8CC] cursor-not-allowed'
                }`}
              >
                <span>
                  {isEditingSavedAnswer ? 'تحديث الإجابة' : 'اعتماد الإجابة'}
                </span>
                <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              {unansweredCount > 1 && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleSkip}
                  aria-label="تخطي السؤال مؤقتاً"
                  className="min-h-[52px] px-3.5 ad-cut-tile border text-xs font-bold flex items-center justify-center active:scale-[0.98] transition-[color,border-color,transform] duration-150 cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-not-allowed ad-surface-porcelain-soft border-[#EECCDA] text-[#5E364A] hover:text-[#D6286C] hover:border-[#D6286C]"
                >
                  تخطي
                </button>
              )}
            </div>

            {(onDeferQuestion || onWarmDetour) && (
              <div className="flex items-center gap-2">
                {onDeferQuestion && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleDeferForLater}
                    aria-label="تأجيل النبضة لليلة أخرى"
                    className="flex-1 min-h-[44px] px-2.5 ad-cut-chip border text-[11px] font-bold flex items-center justify-center active:scale-[0.98] transition-[color,border-color,transform] duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ad-surface-porcelain-soft border-[#EECCDA] text-[#5E364A] hover:text-[#D6286C] hover:border-[#D6286C]"
                  >
                    تأجيل لليلة أخرى
                  </button>
                )}

                {onWarmDetour && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      onSelectSound(true);
                      clearQuestionDraft(set.id, currentQuestion.id);
                      setSelectedIds([]);
                      onWarmDetour();
                    }}
                    aria-label="تغيير مسار لطيف"
                    className="flex-1 min-h-[44px] px-2.5 ad-cut-chip border text-[11px] font-bold flex items-center justify-center gap-1 active:scale-[0.98] transition-[color,border-color,transform] duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ad-surface-porcelain-soft border-[#EECCDA] text-[#7B1E48] hover:text-[#D6286C] hover:border-[#D6286C]"
                  >
                    <Heart className="w-3.5 h-3.5 shrink-0 text-[#D6286C]" aria-hidden="true" />
                    <span>تغيير مسار لطيف</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </footer>

      {/* Outgoing Floating Qissasa Mini-Window Dissolve */}
      {exitingQissasa && (
        <div
          key={exitingQissasa.key}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center px-4 py-4"
        >
          <div className="w-full max-w-[312px] sm:max-w-[324px] ad-anim-qissasa-dissolve">
            <QissasaNoteCard
              data={exitingQissasa.data}
              realm={realm}
              motionEnabled={false}
              partnerName={partnerView?.partnerName}
            />
          </div>
        </div>
      )}

      {/* Compact Floating Qissasa Mini-Window Modal */}
      {activeQissasa && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="القصاصة الفنية التفسيرية"
          onClick={isReadOnly && !isBusy ? handleReadOnlyCloseQissasaToQuestion : undefined}
          className={`absolute inset-0 z-30 flex flex-col items-center justify-center px-4 py-4 bg-[#2C091B]/34 backdrop-blur-[5px] ${
            effectiveMotion ? 'ad-anim-backdrop' : ''
          }`}
        >
          {effectiveMotion && roseScatter && roseScatter.variant === 'qissasa' && (
            <CenterRoseScatterOverlay
              scatterKey={roseScatter.key}
              variant="qissasa"
              accentHex={highlightHex}
              zIndexClass="z-0"
            />
          )}

          {statusMessage && (
            <div
              role="status"
              aria-live="polite"
              onClick={(e) => e.stopPropagation()}
              className={`relative z-20 mb-2.5 max-w-[312px] sm:max-w-[324px] ad-cut-tile backdrop-blur-md border px-3 py-1.5 text-[11px] font-semibold text-center shadow-md flex items-center justify-center gap-1.5 bg-white/95 border-[#E9A7C2] text-[#360D21] ${
                effectiveMotion ? 'ad-anim-toast-in' : ''
              }`}
            >
              <RoseStarOrnament color={highlightHex} className="w-3 h-3 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          <div
            key={`qissasa-${activeQissasa.questionNumber}`}
            onClick={(e) => e.stopPropagation()}
            className={`relative z-10 w-full max-w-[312px] sm:max-w-[324px] max-h-[84%] flex flex-col ${
              effectiveMotion ? 'ad-anim-qissasa-emerge' : ''
            }`}
          >
            {(() => {
              const qObj = set.questions[activeQissasa.questionNumber - 1];
              const rxKey = qObj ? getQuestionReactionKey(set.id, qObj.id) : '';
              const rxRec = rxKey ? questionReactions[rxKey] : undefined;
              const activeReaction = rxRec?.reaction;
              const activeReactionLabel = PARTNER_REACTION_OPTIONS.find(
                (o) => o.id === activeReaction
              )?.label;
              const partnerReactionDisplay =
                !isPartnerView && activeReactionLabel
                  ? {
                      label: activeReactionLabel,
                      isNew: Boolean(rxRec && rxRec.updatedAt > (seenReactionsMap[rxKey] ?? 0)),
                    }
                  : undefined;
              const questionCardRef = qObj
                ? {
                    kind: 'question' as const,
                    title: qObj.prompt,
                    subtitle: activeQissasa.choiceEcho,
                    badge: `${realm.title} · ${set.title}`,
                    accentHex: realm.accentHex,
                    realmId: realm.id,
                    setId: set.id,
                    questionId: qObj.id,
                    questionNumber: activeQissasa.questionNumber,
                  }
                : undefined;
              const savedMemory = qObj
                ? findMatchingMemory(savedMemories, {
                    sourceKind: 'question',
                    setId: set.id,
                    questionId: qObj.id,
                  })
                : undefined;
              const continueLabel =
                qissasaNextIndex === -1
                  ? isPartnerView || isSelfReview
                    ? 'عرض خلاصة المستوى'
                    : 'إنهاء المستوى والنتيجة'
                  : qissasaNextIndex !== questionIndex + 1
                    ? `السؤال التالي (س ${toArabicDigits(qissasaNextIndex + 1)})`
                    : 'السؤال التالي';

              return (
                <QissasaNoteCard
                  data={activeQissasa}
                  realm={realm}
                  motionEnabled={effectiveMotion}
                  isEntering
                  partnerName={partnerView?.partnerName}
                  currentReaction={activeReaction}
                  partnerReactionDisplay={partnerReactionDisplay}
                  onSelectReaction={
                    isPartnerView && qObj && onReactToQuestion
                      ? (reaction) => {
                          if (onReactionSound) {
                            onReactionSound();
                          } else {
                            onSelectSound(true);
                          }
                          onReactToQuestion(qObj.id, reaction);
                        }
                      : undefined
                  }
                  onDiscussInChat={
                    onDiscussInChat
                      ? () => {
                          const reactionNote = activeReactionLabel
                            ? ` (${isPartnerView ? 'انطباعي' : 'انطباع الشريك'}: ${activeReactionLabel})`
                            : '';
                          onDiscussInChat({
                            text: `عن السؤال ${toArabicDigits(activeQissasa.questionNumber)} في «${realm.title} — ${set.title}»: ${activeQissasa.choiceEcho}${reactionNote}`,
                            cardRef: questionCardRef,
                          });
                        }
                      : undefined
                  }
                  onSendChatSnippet={
                    !isPartnerView && onDiscussInChat
                      ? (snippetText) => onDiscussInChat({ text: snippetText })
                      : undefined
                  }
                  spokenConfessionText={
                    !isPartnerView && qObj?.choiceVariant === 'spoken-confession'
                      ? activeQissasa.choiceEcho
                      : undefined
                  }
                  isSavedAsMemory={Boolean(savedMemory)}
                  onSaveAsMemory={
                    onSaveMemory && qObj
                      ? () => {
                          onSelectSound(!savedMemory);
                          if (savedMemory && onDeleteMemory) {
                            onDeleteMemory(savedMemory.id);
                            showTransientNotice('تمت إزالة القصاصة من سجل الذكريات');
                            return;
                          }
                          onSaveMemory({
                            id: `mem_q_${set.id}_${qObj.id}`,
                            sourceKind: 'question',
                            title: qObj.prompt,
                            excerpt: activeQissasa.choiceEcho,
                            note: activeReactionLabel
                              ? `انطباع: ${activeReactionLabel}`
                              : activeQissasa.headline,
                            accentHex: realm.accentHex,
                            cardRef: questionCardRef,
                          });
                          showTransientNotice('تم توثيق هذه اللحظة في سجل الذكريات');
                        }
                      : undefined
                  }
                  isTonightHighlighted={Boolean(
                    qObj &&
                      tonightHighlight?.setId === set.id &&
                      tonightHighlight?.questionId === qObj.id
                  )}
                  onToggleTonightHighlight={
                    !isPartnerView && qObj && onToggleTonightHighlight
                      ? () => {
                          const wasHighlighted =
                            tonightHighlight?.setId === set.id &&
                            tonightHighlight?.questionId === qObj.id;
                          onSelectSound(!wasHighlighted);
                          onToggleTonightHighlight(qObj.id);
                          showTransientNotice(
                            wasHighlighted
                              ? 'أُلغي إهداء هذا السؤال لتوقّع الليلة'
                              : 'تم إهداء هذا السؤال لتوقّع زوجك الليلة'
                          );
                        }
                      : undefined
                  }
                  continueLabel={continueLabel}
                  continueDisabled={isBusy}
                  isReadOnly={isReadOnly}
                  onContinue={handleContinueFromQissasa}
                  onCloseToQuestion={
                    isReadOnly ? handleReadOnlyCloseQissasaToQuestion : undefined
                  }
                />
              );
            })()}
          </div>
        </div>
      )}

      <QuestionProgressModal
        isOpen={showProgressOverlay}
        onClose={() => setShowProgressOverlay(false)}
        set={set}
        effectiveSavedAnswers={effectiveSavedAnswers}
        questionIndex={questionIndex}
        hasActiveQissasa={Boolean(activeQissasa)}
        answeredCount={answeredCount}
        totalQuestions={totalQuestions}
        isPartnerView={isPartnerView}
        isSelfReview={isSelfReview}
        isReadOnly={isReadOnly}
        partnerName={partnerView?.partnerName}
        questionReactions={questionReactions}
        partnerPredictions={effectivePredictions}
        seenReactionsMap={seenReactionsMap}
        isVelvet={false}
        highlightHex={highlightHex}
        buttonAccentHex={buttonAccentHex}
        motionEnabled={effectiveMotion}
        onJumpToQuestion={handleJumpToQuestion}
      />

      <UnsavedSelectionModal
        pendingNavAction={pendingNavAction}
        selectedCount={selectedIds.length}
        canConfirm={canConfirm}
        isVelvet={false}
        highlightHex={highlightHex}
        buttonAccentHex={buttonAccentHex}
        motionEnabled={effectiveMotion}
        onConfirmAndProceed={(action) => {
          onConfirmSound();
          clearMotionTimers();
          clearQuestionDraft(set.id, currentQuestion.id);
          onConfirmAnswer(currentQuestion.id, selectedIds);
          setPendingNavAction(null);
          if (action.type === 'external') {
            action.onConfirmLeave();
            return;
          }
          if (action.type === 'exit') {
            triggerSmoothExit();
            return;
          }
          const mergedAnswers: Record<string, string[]> = {
            ...savedAnswers,
            [currentQuestion.id]: selectedIds,
          };
          const nextIdx = getNextUnansweredIndexAfter(mergedAnswers, set, questionIndex);
          const safeTarget = action.type === 'jump' ? action.index : nextIdx;
          openQissasaForCurrentAnswer(selectedIds, safeTarget);
        }}
        onProceedWithoutSaving={(action) => {
          clearQuestionDraft(set.id, currentQuestion.id);
          setPendingNavAction(null);
          executeNavAction(action);
        }}
        onCancel={() => setPendingNavAction(null)}
      />
    </section>
  );
}
