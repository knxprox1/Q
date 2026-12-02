import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  MessageCircleHeart,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import {
  pickSmartShuffleIndex,
  type DialogueTopicItem,
} from '../../data/interactiveModes';
import type {
  ChatDiscussInput,
  DeviceRole,
  GameMode,
  SpecialMemoryItem,
} from '../../data/types';
import {
  findMatchingMemory,
  type CreateSpecialMemoryInput,
} from '../../game/chatMemories';
import { toArabicDigits } from '../../game/engine';
import { loadInteractiveViewState, saveInteractiveViewState } from '../../utils/sessionDrafts';
import { CornerRoseFiligree, RoseDivider } from '../RoseFiligree';

type DialogueFilter = 'all' | 'undiscussed' | 'favorite';

const DIALOGUE_FILTERS: { id: DialogueFilter; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'undiscussed', label: 'غير مطروح' },
  { id: 'favorite', label: 'المفضلة' },
];

interface DialogueTopicsActivityProps {
  mode: GameMode;
  dialogueTopics: DialogueTopicItem[];
  discussedTopicIds: string[];
  discussedByRole?: Record<string, DeviceRole>;
  favoriteTopicIds: string[];
  favoriteByRole?: Record<string, DeviceRole>;
  role?: DeviceRole;
  partnerName?: string;
  isNearbyConnected?: boolean;
  savedMemories?: SpecialMemoryItem[];
  initialItemId?: string | null;
  onInitialItemHandled?: () => void;
  motionEnabled: boolean;
  onMarkTopicDiscussed: (topicId: string) => void;
  onToggleFavoriteTopic: (topicId: string) => void;
  onDiscussInChat: (input: ChatDiscussInput) => void;
  onSaveMemory?: (input: CreateSpecialMemoryInput) => void;
  onDeleteMemory?: (memoryId: string) => void;
  onShowNotice: (message: string) => void;
  onTapFeedback?: () => void;
}

export function DialogueTopicsActivity({
  mode,
  dialogueTopics,
  discussedTopicIds,
  discussedByRole = {},
  favoriteTopicIds,
  favoriteByRole = {},
  role = 'wife',
  partnerName = 'الشريك',
  isNearbyConnected = false,
  savedMemories = [],
  initialItemId = null,
  onInitialItemHandled,
  motionEnabled,
  onMarkTopicDiscussed,
  onToggleFavoriteTopic,
  onDiscussInChat,
  onSaveMemory,
  onDeleteMemory,
  onShowNotice,
  onTapFeedback,
}: DialogueTopicsActivityProps) {
  const [statusFilter, setStatusFilter] = useState<DialogueFilter>(() => {
    const saved = loadInteractiveViewState('mode-dialogue').filter;
    return saved === 'undiscussed' || saved === 'favorite' ? saved : 'all';
  });
  const [topicIndex, setTopicIndex] = useState<number>(() =>
    loadInteractiveViewState('mode-dialogue').index ?? 0
  );
  const [isShuffleMode, setIsShuffleMode] = useState<boolean>(() =>
    Boolean(loadInteractiveViewState('mode-dialogue').isShuffle)
  );
  const [swipeDirection, setSwipeDirection] = useState<'next' | 'prev'>('next');
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const sessionVisitedByFilterRef = useRef<Map<DialogueFilter, Set<string>>>(new Map());

  useEffect(() => {
    saveInteractiveViewState('mode-dialogue', {
      filter: statusFilter,
      index: topicIndex,
      isShuffle: isShuffleMode,
    });
  }, [statusFilter, topicIndex, isShuffleMode]);

  useEffect(() => {
    if (!initialItemId || dialogueTopics.length === 0) return;
    const matchIdx = dialogueTopics.findIndex((t) => t.id === initialItemId);
    if (matchIdx >= 0) {
      setStatusFilter('all');
      setTopicIndex(matchIdx);
    }
    onInitialItemHandled?.();
  }, [initialItemId, dialogueTopics, onInitialItemHandled]);

  const filteredTopics = useMemo(() => {
    if (statusFilter === 'undiscussed') {
      return dialogueTopics.filter((t) => !discussedTopicIds.includes(t.id));
    }
    if (statusFilter === 'favorite') {
      return dialogueTopics.filter((t) => favoriteTopicIds.includes(t.id));
    }
    return dialogueTopics;
  }, [dialogueTopics, statusFilter, discussedTopicIds, favoriteTopicIds]);

  const safeIndex =
    filteredTopics.length > 0 ? ((topicIndex % filteredTopics.length) + filteredTopics.length) % filteredTopics.length : 0;
  const activeTopic = filteredTopics[safeIndex];

  useEffect(() => {
    if (!activeTopic) return;
    let visited = sessionVisitedByFilterRef.current.get(statusFilter);
    if (!visited) {
      visited = new Set<string>();
      sessionVisitedByFilterRef.current.set(statusFilter, visited);
    }
    visited.add(activeTopic.id);
  }, [activeTopic, statusFilter]);

  const handleNextTopic = () => {
    if (filteredTopics.length === 0) return;
    onTapFeedback?.();
    setSwipeDirection('next');
    const total = filteredTopics.length;
    let nextIdx = (safeIndex + 1) % total;
    if (isShuffleMode && total > 1 && activeTopic) {
      const visited = sessionVisitedByFilterRef.current.get(statusFilter) ?? new Set<string>();
      visited.add(activeTopic.id);
      const { nextIndex, resetSessionVisited } = pickSmartShuffleIndex({
        items: filteredTopics,
        currentIndex: safeIndex,
        seenIds: discussedTopicIds,
        sessionVisitedIds: visited,
      });
      if (resetSessionVisited) {
        sessionVisitedByFilterRef.current.set(statusFilter, new Set([activeTopic.id]));
      }
      nextIdx = nextIndex;
    }
    setTopicIndex(nextIdx);
  };

  const handlePrevTopic = () => {
    if (filteredTopics.length === 0) return;
    onTapFeedback?.();
    setSwipeDirection('prev');
    const total = filteredTopics.length;
    setTopicIndex((safeIndex - 1 + total) % total);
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
        handleNextTopic();
      } else {
        handlePrevTopic();
      }
    }
  };

  return (
    <>
      <div
        role="tablist"
        aria-label="تصفية محاور الحوار"
        className="shrink-0 grid grid-cols-3 gap-1 p-1 ad-cut-tile ad-surface-blush border border-[#EFCBD7]"
      >
        {DIALOGUE_FILTERS.map((f) => {
          const isActive = statusFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                onTapFeedback?.();
                setSwipeDirection('next');
                setStatusFilter(f.id);
                setTopicIndex(0);
              }}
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

      {!activeTopic ? (
        <div className="ad-cut-card ad-surface-porcelain border border-[#E9A7C2] p-6 flex flex-col items-center text-center gap-3">
          <p className="text-sm font-bold text-[#360D21]">
            {statusFilter === 'favorite'
              ? 'لم تُحفظ محاور في المفضلة بعد'
              : 'تمت مناقشة جميع المحاور المتاحة!'}
          </p>
          <button
            type="button"
            onClick={() => {
              onTapFeedback?.();
              setStatusFilter('all');
              setTopicIndex(0);
            }}
            className="min-h-[44px] px-4 ad-cut-chip bg-[#D6286C] text-white text-xs font-bold cursor-pointer"
          >
            عرض جميع المحاور
          </button>
        </div>
      ) : (
        <>
          <div
            key={activeTopic.id}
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
                background: `radial-gradient(ellipse 75% 85% at 50% 0%, ${activeTopic.accentHex}14 0%, transparent 72%)`,
              }}
            />
            <CornerRoseFiligree position="top-right" color={activeTopic.accentHex} className="w-8 h-8 opacity-30" />
            <CornerRoseFiligree position="bottom-left" color={activeTopic.accentHex} className="w-8 h-8 opacity-30" />

            <div className="relative z-10 w-full flex items-center justify-between gap-2 text-[11px] font-bold">
              <span style={{ color: activeTopic.accentHex }}>
                {activeTopic.category} · {toArabicDigits(safeIndex + 1)} من{' '}
                {toArabicDigits(filteredTopics.length)}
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
              {activeTopic.title}
            </h2>

            <div className="relative z-10 w-28">
              <RoseDivider color={activeTopic.accentHex} />
            </div>

            <div className="relative z-10 px-2">
              <span
                aria-hidden="true"
                className="block font-display-ar text-3xl leading-none opacity-25 -mb-2 select-none"
                style={{ color: activeTopic.accentHex }}
              >
                «
              </span>
              <p className="text-sm sm:text-[15px] font-bold text-[#360D21] leading-[1.85] max-w-[30ch]">
                {activeTopic.prompt}
              </p>
            </div>

            <div className="relative z-10 w-full border-y border-[#F2D5DF] bg-gradient-to-r from-transparent via-[#FFF4F8]/80 to-transparent px-3.5 py-2.5 text-xs text-[#5E364A] leading-relaxed">
              <span className="font-bold text-[#9E194D] block mb-0.5">متابعة هادئة:</span>
              {activeTopic.followUp}
            </div>

            {(() => {
              const discActor = discussedTopicIds.includes(activeTopic.id)
                ? discussedByRole[activeTopic.id]
                : undefined;
              const favActor = favoriteTopicIds.includes(activeTopic.id)
                ? favoriteByRole[activeTopic.id]
                : undefined;
              const parts: string[] = [];
              if (discActor) {
                parts.push(
                  discActor === role
                    ? 'سُجّل كمناقش بواسطتك'
                    : `سُجّل كمناقش بواسطة ${partnerName}`
                );
              }
              if (favActor) {
                parts.push(
                  favActor === role
                    ? 'في المفضلة بواسطتك'
                    : `في المفضلة بواسطة ${partnerName}`
                );
              }
              if (parts.length === 0 && !isNearbyConnected) return null;
              return (
                <p className="relative z-10 text-[11px] font-semibold text-[#7B3556]">
                  {parts.length > 0 ? parts.join(' · ') : 'متزامن لحظياً مع الشريك'}
                </p>
              );
            })()}

            <div className="relative z-10 w-full grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  onMarkTopicDiscussed(activeTopic.id);
                  onShowNotice('تم تسجيل المحور ضمن حواراتكما');
                }}
                aria-pressed={discussedTopicIds.includes(activeTopic.id)}
                className={`min-h-[44px] px-3 ad-cut-tile border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 ${
                  discussedTopicIds.includes(activeTopic.id)
                    ? 'bg-gradient-to-b from-[#45122B] to-[#300A1D] border-[#360D21] text-white shadow-[inset_0_1px_0_rgba(255,212,229,0.18)]'
                    : 'ad-surface-porcelain-soft border-[#EFCBD7] text-[#360D21] hover:border-[#D6286C]'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{discussedTopicIds.includes(activeTopic.id) ? 'تمت مناقشته' : 'تم الحوار حوله'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  onToggleFavoriteTopic(activeTopic.id);
                  onShowNotice(
                    favoriteTopicIds.includes(activeTopic.id)
                      ? 'أُزيل المحور من المفضلة'
                      : 'حُفظ المحور في المفضلة'
                  );
                }}
                aria-pressed={favoriteTopicIds.includes(activeTopic.id)}
                className={`min-h-[44px] px-3 ad-cut-tile border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 ${
                  favoriteTopicIds.includes(activeTopic.id)
                    ? 'bg-[#D6286C] border-[#D6286C] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.24)]'
                    : 'ad-surface-porcelain-soft border-[#EFCBD7] text-[#7B1E48] hover:border-[#D6286C]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{favoriteTopicIds.includes(activeTopic.id) ? 'في المفضلة' : 'حفظ للمفضلة'}</span>
              </button>
            </div>

            <div className="relative z-10 w-full flex flex-col gap-2">
              <button
                type="button"
                onClick={() =>
                  onDiscussInChat({
                    text: `محور للحديث الليلة «${activeTopic.title}»: ${activeTopic.prompt}`,
                    cardRef: {
                      kind: 'dialogue',
                      title: activeTopic.title,
                      subtitle: activeTopic.prompt,
                      badge: activeTopic.category,
                      accentHex: activeTopic.accentHex,
                      modeId: 'mode-dialogue',
                      itemId: activeTopic.id,
                    },
                  })
                }
                className="w-full min-h-[44px] px-3 ad-cut-tile ad-surface-blush border border-[#F1AFC8] hover:border-[#D6286C] text-xs font-bold text-[#9E194D] flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98]"
              >
                <MessageCircleHeart className="w-3.5 h-3.5" aria-hidden="true" />
                <span>مناقشة هذا المحور في الدردشة</span>
              </button>

              {onSaveMemory && (() => {
                const mem = findMatchingMemory(savedMemories, {
                  sourceKind: 'dialogue',
                  itemId: activeTopic.id,
                });
                const topicRef = {
                  kind: 'dialogue' as const,
                  title: activeTopic.title,
                  subtitle: activeTopic.prompt,
                  badge: activeTopic.category,
                  accentHex: activeTopic.accentHex,
                  modeId: 'mode-dialogue' as const,
                  itemId: activeTopic.id,
                };
                return (
                  <button
                    type="button"
                    onClick={() => {
                      onTapFeedback?.();
                      if (mem && onDeleteMemory) {
                        onDeleteMemory(mem.id);
                        onShowNotice('أُزيل المحور من سجل الذكريات');
                        return;
                      }
                      onSaveMemory({
                        id: `mem_dialogue_${activeTopic.id}`,
                        sourceKind: 'dialogue',
                        title: activeTopic.title,
                        excerpt: activeTopic.prompt,
                        note: activeTopic.followUp,
                        accentHex: activeTopic.accentHex,
                        cardRef: topicRef,
                      });
                      onShowNotice('تم توثيق هذا المحور كذكرى خاصة');
                    }}
                    aria-pressed={Boolean(mem)}
                    className={`w-full min-h-[44px] px-3 ad-cut-tile border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] ${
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
          </div>

          <div className="shrink-0 w-full flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrevTopic}
              aria-label="المحور السابق"
              className="min-w-[52px] min-h-[52px] px-3 ad-cut-tile ad-surface-porcelain border border-[#EFCBD7] hover:border-[#D6286C] text-[#5E364A] hover:text-[#360D21] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition-[transform,border-color,color] duration-150 shrink-0"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
              <span>السابق</span>
            </button>

            <button
              type="button"
              onClick={handleNextTopic}
              style={{ backgroundColor: mode.accentHex }}
              className="ad-shimmer-btn flex-1 min-h-[52px] ad-cut-tile text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_12px_26px_rgba(196,34,100,0.28)] hover:brightness-95 active:scale-[0.98] transition-[transform,filter] duration-150 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>محور حوار آخر</span>
            </button>
          </div>
        </>
      )}
    </>
  );
}
