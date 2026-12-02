import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  MessageCircleHeart,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Timer,
} from 'lucide-react';
import {
  pickSmartShuffleIndex,
  type EveningChallengeItem,
} from '../../data/interactiveModes';
import type {
  ChatDiscussInput,
  DeviceRole,
  GameMode,
  SpecialMemoryItem,
} from '../../data/types';
import type { LiveChallengeTimerState } from '../../hooks/useNearbySyncController';
import {
  findMatchingMemory,
  type CreateSpecialMemoryInput,
} from '../../game/chatMemories';
import { toArabicDigits } from '../../game/engine';
import { loadInteractiveViewState, saveInteractiveViewState } from '../../utils/sessionDrafts';
import { CornerRoseFiligree, RoseDivider } from '../RoseFiligree';

type ChallengeFilter = 'all' | 'todo' | 'done';

const CHALLENGE_FILTERS: { id: ChallengeFilter; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'todo', label: 'لم يُنجز' },
  { id: 'done', label: 'مُنجز' },
];

function formatTimerMMSS(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  const mm = mins < 10 ? `٠${toArabicDigits(mins)}` : toArabicDigits(mins);
  const ss = secs < 10 ? `٠${toArabicDigits(secs)}` : toArabicDigits(secs);
  return `${mm}:${ss}`;
}

interface EveningChallengesActivityProps {
  mode: GameMode;
  eveningChallenges: EveningChallengeItem[];
  completedChallengeIds: string[];
  completedByRole?: Record<string, DeviceRole>;
  role?: DeviceRole;
  partnerName?: string;
  isNearbyConnected?: boolean;
  liveChallengeTimer?: LiveChallengeTimerState | null;
  onChallengeTimerEvent?: (
    challengeId: string,
    action: 'start' | 'pause' | 'complete',
    durationSec: number
  ) => void;
  savedMemories?: SpecialMemoryItem[];
  initialItemId?: string | null;
  onInitialItemHandled?: () => void;
  motionEnabled: boolean;
  onCompleteChallenge: (challengeId: string) => void;
  onDiscussInChat: (input: ChatDiscussInput) => void;
  onSaveMemory?: (input: CreateSpecialMemoryInput) => void;
  onDeleteMemory?: (memoryId: string) => void;
  onShowNotice: (message: string) => void;
  onTapFeedback?: () => void;
  onTimerComplete?: () => void;
}

export function EveningChallengesActivity({
  mode,
  eveningChallenges,
  completedChallengeIds,
  completedByRole = {},
  role = 'wife',
  partnerName = 'الشريك',
  isNearbyConnected = false,
  liveChallengeTimer = null,
  onChallengeTimerEvent,
  savedMemories = [],
  initialItemId = null,
  onInitialItemHandled,
  motionEnabled,
  onCompleteChallenge,
  onDiscussInChat,
  onSaveMemory,
  onDeleteMemory,
  onShowNotice,
  onTapFeedback,
  onTimerComplete,
}: EveningChallengesActivityProps) {
  const [statusFilter, setStatusFilter] = useState<ChallengeFilter>(() => {
    const saved = loadInteractiveViewState('mode-challenges').filter;
    return saved === 'todo' || saved === 'done' ? saved : 'all';
  });
  const [challengeIndex, setChallengeIndex] = useState<number>(() =>
    loadInteractiveViewState('mode-challenges').index ?? 0
  );
  const [isShuffleMode, setIsShuffleMode] = useState<boolean>(() =>
    Boolean(loadInteractiveViewState('mode-challenges').isShuffle)
  );

  useEffect(() => {
    saveInteractiveViewState('mode-challenges', {
      filter: statusFilter,
      index: challengeIndex,
      isShuffle: isShuffleMode,
    });
  }, [statusFilter, challengeIndex, isShuffleMode]);

  useEffect(() => {
    if (!initialItemId || eveningChallenges.length === 0) return;
    const matchIdx = eveningChallenges.findIndex((c) => c.id === initialItemId);
    if (matchIdx >= 0) {
      setStatusFilter('all');
      setChallengeIndex(matchIdx);
    }
    onInitialItemHandled?.();
  }, [initialItemId, eveningChallenges, onInitialItemHandled]);

  const filteredChallenges = useMemo(() => {
    if (statusFilter === 'todo') {
      return eveningChallenges.filter((c) => !completedChallengeIds.includes(c.id));
    }
    if (statusFilter === 'done') {
      return eveningChallenges.filter((c) => completedChallengeIds.includes(c.id));
    }
    return eveningChallenges;
  }, [eveningChallenges, statusFilter, completedChallengeIds]);

  const safeIndex =
    filteredChallenges.length > 0
      ? ((challengeIndex % filteredChallenges.length) + filteredChallenges.length) %
        filteredChallenges.length
      : 0;
  const activeChallenge = filteredChallenges[safeIndex];

  const [remainingSec, setRemainingSec] = useState(activeChallenge?.durationSec ?? 60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [pendingNavAction, setPendingNavAction] = useState<(() => void) | null>(null);
  const [swipeDirection, setSwipeDirection] = useState<'next' | 'prev'>('next');
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const sessionVisitedByFilterRef = useRef<Map<ChallengeFilter, Set<string>>>(new Map());
  const timerIntervalRef = useRef<number | null>(null);
  const didNotifyTimerDoneRef = useRef(false);
  const lastAppliedTimerKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeChallenge) return;
    let visited = sessionVisitedByFilterRef.current.get(statusFilter);
    if (!visited) {
      visited = new Set<string>();
      sessionVisitedByFilterRef.current.set(statusFilter, visited);
    }
    visited.add(activeChallenge.id);
    setIsTimerRunning(false);
    setRemainingSec(activeChallenge.durationSec);
    setPendingNavAction(null);
    didNotifyTimerDoneRef.current = false;
  }, [activeChallenge, statusFilter]);

  // Apply live remote timer updates for the currently viewed challenge
  useEffect(() => {
    if (!liveChallengeTimer || !activeChallenge) return;
    if (liveChallengeTimer.challengeId !== activeChallenge.id) return;
    const key = `${liveChallengeTimer.challengeId}:${liveChallengeTimer.action}:${liveChallengeTimer.startedAt}`;
    if (lastAppliedTimerKeyRef.current === key) return;
    lastAppliedTimerKeyRef.current = key;

    if (liveChallengeTimer.action === 'start') {
      const elapsedSec = Math.max(0, Math.floor((Date.now() - liveChallengeTimer.startedAt) / 1000));
      const targetRem = Math.max(
        0,
        Math.min(activeChallenge.durationSec, liveChallengeTimer.durationSec - elapsedSec)
      );
      didNotifyTimerDoneRef.current = targetRem === 0;
      setRemainingSec(targetRem);
      setIsTimerRunning(targetRem > 0);
    } else if (liveChallengeTimer.action === 'pause') {
      setIsTimerRunning(false);
      if (liveChallengeTimer.durationSec >= 0) {
        setRemainingSec(
          Math.max(0, Math.min(activeChallenge.durationSec, liveChallengeTimer.durationSec))
        );
      }
    } else if (liveChallengeTimer.action === 'complete') {
      setIsTimerRunning(false);
      didNotifyTimerDoneRef.current = true;
      setRemainingSec(0);
    }
  }, [liveChallengeTimer, activeChallenge]);

  useEffect(() => {
    if (!isTimerRunning) {
      if (timerIntervalRef.current !== null) {
        window.clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
      return;
    }
    timerIntervalRef.current = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setIsTimerRunning(false);
          if (!didNotifyTimerDoneRef.current) {
            didNotifyTimerDoneRef.current = true;
            onTimerComplete?.();
            if (activeChallenge) {
              onChallengeTimerEvent?.(activeChallenge.id, 'complete', 0);
            }
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timerIntervalRef.current !== null) {
        window.clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
    };
  }, [isTimerRunning, onTimerComplete, onChallengeTimerEvent, activeChallenge]);

  const runWithTimerGuard = (action: () => void) => {
    onTapFeedback?.();
    if (isTimerRunning) {
      setPendingNavAction(() => action);
      return;
    }
    action();
  };

  const handleNextChallenge = () => {
    if (filteredChallenges.length === 0) return;
    runWithTimerGuard(() => {
      setSwipeDirection('next');
      const total = filteredChallenges.length;
      let nextIdx = (safeIndex + 1) % total;
      if (isShuffleMode && total > 1 && activeChallenge) {
        const visited = sessionVisitedByFilterRef.current.get(statusFilter) ?? new Set<string>();
        visited.add(activeChallenge.id);
        const { nextIndex, resetSessionVisited } = pickSmartShuffleIndex({
          items: filteredChallenges,
          currentIndex: safeIndex,
          seenIds: completedChallengeIds,
          sessionVisitedIds: visited,
        });
        if (resetSessionVisited) {
          sessionVisitedByFilterRef.current.set(statusFilter, new Set([activeChallenge.id]));
        }
        nextIdx = nextIndex;
      }
      setChallengeIndex(nextIdx);
    });
  };

  const handlePrevChallenge = () => {
    if (filteredChallenges.length === 0) return;
    runWithTimerGuard(() => {
      setSwipeDirection('prev');
      const total = filteredChallenges.length;
      setChallengeIndex((safeIndex - 1 + total) % total);
    });
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) {
        handleNextChallenge();
      } else {
        handlePrevChallenge();
      }
    }
  };

  return (
    <>
      <div
        role="tablist"
        aria-label="تصفية تحديات المساء"
        className="shrink-0 grid grid-cols-3 gap-1 p-1 ad-cut-tile ad-surface-blush border border-[#EFCBD7]"
      >
        {CHALLENGE_FILTERS.map((f) => {
          const isActive = statusFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() =>
                runWithTimerGuard(() => {
                  setSwipeDirection('next');
                  setStatusFilter(f.id);
                  setChallengeIndex(0);
                })
              }
              className={`min-h-[44px] px-2 ad-cut-chip text-xs font-bold transition-[background-color,color,transform] duration-150 cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-b from-[#45122B] to-[#300A1D] text-white shadow-[inset_0_1px_0_rgba(255,212,229,0.2),0_4px_10px_rgba(54,13,33,0.18)]'
                  : 'text-[#5E364A] hover:text-[#360D21]'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {pendingNavAction && (
        <div
          role="alertdialog"
          aria-label="تنبيه إيقاف المؤقت"
          className="ad-cut-tile bg-white border border-[#D6286C]/50 p-3 flex flex-col gap-2 text-right shadow-xs"
        >
          <p className="text-[11.5px] font-bold text-[#360D21]">
            المؤقت قيد التشغيل حالياً — هل تودّ إيقافه والانتقال؟
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                const fn = pendingNavAction;
                setIsTimerRunning(false);
                setPendingNavAction(null);
                fn();
              }}
              className="min-h-[44px] ad-cut-chip bg-[#D6286C] text-white text-xs font-bold cursor-pointer"
            >
              إيقاف والانتقال
            </button>
            <button
              type="button"
              onClick={() => setPendingNavAction(null)}
              className="min-h-[44px] ad-cut-chip ad-surface-porcelain-soft border border-[#EFCBD7] text-[#5E364A] text-xs font-bold cursor-pointer"
            >
              مواصلة المؤقت
            </button>
          </div>
        </div>
      )}

      {!activeChallenge ? (
        <div className="ad-cut-card ad-surface-porcelain border border-[#E9A7C2] p-6 flex flex-col items-center text-center gap-3">
          <p className="text-sm font-bold text-[#360D21]">
            {statusFilter === 'done'
              ? 'لم يُسجَّل إنجاز لأي تحدٍّ بعد'
              : 'اكتملت جميع تحديات المساء بنجاح!'}
          </p>
          <button
            type="button"
            onClick={() => {
              onTapFeedback?.();
              setStatusFilter('all');
              setChallengeIndex(0);
            }}
            className="min-h-[44px] px-4 ad-cut-chip bg-[#D6286C] text-white text-xs font-bold cursor-pointer"
          >
            عرض جميع التحديات
          </button>
        </div>
      ) : (
        (() => {
          const isChallengeDone = completedChallengeIds.includes(activeChallenge.id);
          const totalSec = Math.max(1, activeChallenge.durationSec);
          const progressRatio = Math.min(1, Math.max(0, remainingSec / totalSec));
          const ringRadius = 46;
          const ringCircumference = 2 * Math.PI * ringRadius;
          const ringDashOffset = ringCircumference * (1 - progressRatio);
          const isUrgentFinal10 = isTimerRunning && remainingSec > 0 && remainingSec <= 10;
          const timerStrokeColor = remainingSec === 0 ? '#9E194D' : activeChallenge.accentHex;

          return (
            <>
              <div
                key={activeChallenge.id}
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                className={`relative ad-cut-card ad-surface-porcelain border border-[#E9A7C2] p-5 sm:p-6 flex flex-col items-center text-center gap-3 overflow-hidden shadow-[0_20px_48px_rgba(148,22,74,0.16),inset_0_1px_0_rgba(255,255,255,0.96)] ${
                  motionEnabled
                    ? swipeDirection === 'prev'
                      ? 'ad-anim-card-prev'
                      : 'ad-anim-card-next'
                    : ''
                }`}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-24"
                  style={{
                    background: `radial-gradient(ellipse 75% 85% at 50% 0%, ${activeChallenge.accentHex}14 0%, transparent 72%)`,
                  }}
                />
                <CornerRoseFiligree position="top-right" color={activeChallenge.accentHex} className="w-8 h-8 opacity-30" />
                <CornerRoseFiligree position="bottom-left" color={activeChallenge.accentHex} className="w-8 h-8 opacity-30" />

                <div className="relative z-10 w-full flex items-center justify-between gap-2 text-[11px] font-bold">
                  <span className="flex items-center gap-1.5" style={{ color: activeChallenge.accentHex }}>
                    <Timer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      التحدي {toArabicDigits(safeIndex + 1)} من {toArabicDigits(filteredChallenges.length)}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onTapFeedback?.();
                      setIsShuffleMode((prev) => !prev);
                    }}
                    aria-pressed={isShuffleMode}
                    className={`min-h-[44px] px-3 ad-cut-chip border text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                      isShuffleMode
                        ? 'bg-[#D6286C] border-[#D6286C] text-white'
                        : 'bg-white/90 border-[#EFCBD7] text-[#5E364A]'
                    }`}
                  >
                    <Shuffle className="w-3 h-3" aria-hidden="true" />
                    <span>{isShuffleMode ? 'عشوائي' : 'تسلسلي'}</span>
                  </button>
                </div>

                <h2 className="relative z-10 font-display-ar text-2xl font-bold text-[#360D21] leading-snug">
                  {activeChallenge.title}
                </h2>

                <div className="relative z-10 w-28">
                  <RoseDivider color={activeChallenge.accentHex} />
                </div>

                <p className="relative z-10 text-sm sm:text-[15px] font-medium text-[#45172E] leading-[1.85] max-w-[30ch]">
                  {activeChallenge.prompt}
                </p>

                {/* Integrated Circular SVG Progress Ring Timer */}
                <div className="relative z-10 w-full border-t border-[#F4D9E3] pt-3.5 flex flex-col items-center gap-2.5">
                  <div
                    className={`relative w-28 h-28 flex items-center justify-center ${
                      motionEnabled && isUrgentFinal10 ? 'ad-timer-urgent' : ''
                    }`}
                  >
                    {remainingSec === 0 && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-1 rounded-full bg-[#D6286C]/12"
                      />
                    )}
                    <svg
                      viewBox="0 0 112 112"
                      className="w-full h-full -rotate-90"
                      aria-hidden="true"
                    >
                      <circle
                        cx="56"
                        cy="56"
                        r={ringRadius}
                        fill="rgba(255,255,255,0.72)"
                        stroke="#F4D3DF"
                        strokeWidth="6"
                      />
                      <circle
                        cx="56"
                        cy="56"
                        r={ringRadius}
                        fill="none"
                        stroke={timerStrokeColor}
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringDashOffset}
                        className="transition-[stroke-dashoffset,stroke] duration-1000 ease-linear"
                      />
                    </svg>
                    <span
                      dir="ltr"
                      className="absolute font-display-en text-2xl font-bold tracking-wider tabular-nums-ar"
                      style={{ color: timerStrokeColor }}
                    >
                      {formatTimerMMSS(remainingSec)}
                    </span>
                  </div>

                  {remainingSec === 0 && (
                    <div
                      role="status"
                      className="w-full ad-cut-tile bg-[#FFF5F9] border border-[#E88FB2] px-3 py-2 flex items-center justify-between gap-2 text-[11px] font-bold text-[#9E194D]"
                    >
                      <span>انتهى وقت التحدي!</span>
                      {!isChallengeDone && (
                        <button
                          type="button"
                          onClick={() => {
                            onTapFeedback?.();
                            onCompleteChallenge(activeChallenge.id);
                            onShowNotice('تم تسجيل إنجاز التحدي في السجل');
                          }}
                          className="min-h-[44px] px-3 ad-cut-chip bg-[#D6286C] hover:bg-[#B41957] text-white text-[11px] font-bold cursor-pointer transition-colors"
                        >
                          تأكيد الإنجاز
                        </button>
                      )}
                    </div>
                  )}

                  <p className="text-[11px] font-medium text-[#5E364A] max-w-[28ch]">
                    {activeChallenge.rewardNote}
                  </p>

                  {((isChallengeDone && completedByRole[activeChallenge.id]) ||
                    (isNearbyConnected && isTimerRunning)) && (
                    <p className="text-[11px] font-semibold text-[#7B3556]">
                      {isNearbyConnected && isTimerRunning
                        ? `المؤقت متزامن لحظياً مع ${partnerName}`
                        : completedByRole[activeChallenge.id] === role
                          ? 'أُنجز بواسطتك'
                          : `أُنجز بواسطة ${partnerName}`}
                    </p>
                  )}

                  <div className="flex items-center gap-2 w-full">
                    <button
                      type="button"
                      onClick={() => {
                        onTapFeedback?.();
                        if (remainingSec === 0) {
                          didNotifyTimerDoneRef.current = false;
                          setRemainingSec(activeChallenge.durationSec);
                          setIsTimerRunning(true);
                          onChallengeTimerEvent?.(
                            activeChallenge.id,
                            'start',
                            activeChallenge.durationSec
                          );
                        } else if (isTimerRunning) {
                          setIsTimerRunning(false);
                          onChallengeTimerEvent?.(activeChallenge.id, 'pause', remainingSec);
                        } else {
                          setIsTimerRunning(true);
                          onChallengeTimerEvent?.(activeChallenge.id, 'start', remainingSec);
                        }
                      }}
                      style={{ backgroundColor: activeChallenge.accentHex }}
                      className="flex-1 min-h-[44px] ad-cut-tile text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-95 active:scale-[0.98] cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_6px_14px_rgba(148,22,74,0.18)]"
                    >
                      {isTimerRunning ? (
                        <>
                          <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>إيقاف مؤقت</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                          <span>{remainingSec === 0 ? 'إعادة المؤقت' : 'بدء المؤقت'}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onTapFeedback?.();
                        setIsTimerRunning(false);
                        didNotifyTimerDoneRef.current = false;
                        setRemainingSec(activeChallenge.durationSec);
                        onChallengeTimerEvent?.(
                          activeChallenge.id,
                          'pause',
                          activeChallenge.durationSec
                        );
                      }}
                      aria-label="تصفير المؤقت"
                      className="min-w-[44px] min-h-[44px] ad-cut-tile ad-surface-blush border border-[#F1AFC8] text-[#7B1E48] flex items-center justify-center active:scale-95 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="relative z-10 w-full grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onTapFeedback?.();
                      setIsTimerRunning(false);
                      onCompleteChallenge(activeChallenge.id);
                      onShowNotice('تم تسجيل إنجاز التحدي في السجل');
                    }}
                    className={`min-h-[44px] px-3 ad-cut-tile border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] ${
                      isChallengeDone
                        ? 'bg-gradient-to-b from-[#45122B] to-[#300A1D] border-[#360D21] text-white shadow-[inset_0_1px_0_rgba(255,212,229,0.18)]'
                        : 'ad-surface-porcelain-soft border-[#EFCBD7] text-[#360D21] hover:border-[#D6286C]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isChallengeDone ? 'مُنجز في السجل' : 'تم الإنجاز'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onDiscussInChat({
                        text: `تحدي المساء المقترح «${activeChallenge.title}»: ${activeChallenge.prompt}`,
                        cardRef: {
                          kind: 'challenge',
                          title: activeChallenge.title,
                          subtitle: activeChallenge.prompt,
                          badge: 'تحدي المساء',
                          accentHex: activeChallenge.accentHex,
                          modeId: 'mode-challenges',
                          itemId: activeChallenge.id,
                        },
                      })
                    }
                    className="min-h-[44px] px-3 ad-cut-tile ad-surface-porcelain-soft border border-[#EFCBD7] hover:border-[#D6286C] text-xs font-bold text-[#7B1E48] flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98]"
                  >
                    <MessageCircleHeart className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>إرسال للدردشة</span>
                  </button>
                </div>

                {onSaveMemory && (() => {
                  const mem = findMatchingMemory(savedMemories, {
                    sourceKind: 'challenge',
                    itemId: activeChallenge.id,
                  });
                  const chalRef = {
                    kind: 'challenge' as const,
                    title: activeChallenge.title,
                    subtitle: activeChallenge.prompt,
                    badge: 'تحدي المساء',
                    accentHex: activeChallenge.accentHex,
                    modeId: 'mode-challenges' as const,
                    itemId: activeChallenge.id,
                  };
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        onTapFeedback?.();
                        if (mem && onDeleteMemory) {
                          onDeleteMemory(mem.id);
                          onShowNotice('أُزيل التحدي من سجل الذكريات');
                          return;
                        }
                        onSaveMemory({
                          id: `mem_challenge_${activeChallenge.id}`,
                          sourceKind: 'challenge',
                          title: activeChallenge.title,
                          excerpt: activeChallenge.prompt,
                          note: activeChallenge.rewardNote,
                          accentHex: activeChallenge.accentHex,
                          cardRef: chalRef,
                        });
                        onShowNotice('تم توثيق التحدي كذكرى خاصة');
                      }}
                      aria-pressed={Boolean(mem)}
                      className={`relative z-10 w-full min-h-[44px] px-3 ad-cut-tile border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] ${
                        mem
                          ? 'bg-[#D6286C] border-[#D6286C] text-white'
                          : 'bg-white/90 border-[#EFCBD7] text-[#5E364A] hover:border-[#D6286C]'
                      }`}
                    >
                      {mem ? (
                        <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
                      )}
                      <span>{mem ? 'موثّق في الذكريات' : 'توثيق كذكرى خاصة'}</span>
                    </button>
                  );
                })()}
              </div>

              <div className="shrink-0 w-full flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrevChallenge}
                  aria-label="التحدي السابق"
                  className="min-w-[52px] min-h-[52px] px-3 ad-cut-tile ad-surface-porcelain border border-[#EFCBD7] hover:border-[#D6286C] text-[#5E364A] hover:text-[#360D21] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition-[transform,border-color,color] duration-150 shrink-0"
                >
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  <span>السابق</span>
                </button>

                <button
                  type="button"
                  onClick={handleNextChallenge}
                  style={{ backgroundColor: mode.accentHex }}
                  className="ad-shimmer-btn flex-1 min-h-[52px] ad-cut-tile text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_12px_26px_rgba(166,28,87,0.28)] hover:brightness-95 active:scale-[0.98] transition-[transform,filter] duration-150 cursor-pointer"
                >
                  <Shuffle className="w-4 h-4" aria-hidden="true" />
                  <span>تحدي مساء مختلف</span>
                </button>
              </div>
            </>
          );
        })()
      )}
    </>
  );
}
