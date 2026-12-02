import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Flame,
  MessageCircleHeart,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import {
  pickSmartShuffleIndex,
  type DareCardItem,
  type DareCardTier,
} from '../../data/interactiveModes';
import type {
  CardStatusRecord,
  ChatDiscussInput,
  DareCardStatusType,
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

const CARD_TIER_FILTERS: { id: 'all' | DareCardTier; label: string }[] = [
  { id: 'all', label: 'كل الدرجات' },
  { id: 'gentle', label: 'هادئة' },
  { id: 'warm', label: 'متوسطة' },
  { id: 'velvet', label: 'عالية' },
];

const CARD_STATUS_ACTIONS: { id: DareCardStatusType; label: string }[] = [
  { id: 'accepted', label: 'نجرّبها معاً' },
  { id: 'completed', label: 'تمّت ✓' },
  { id: 'skipped', label: 'تأجيل' },
];

interface DareCardsActivityProps {
  mode: GameMode;
  cardsDeck: DareCardItem[];
  drawnCardIds?: string[];
  drawnByRole?: Record<string, DeviceRole>;
  favoriteCardIds: string[];
  favoriteByRole?: Record<string, DeviceRole>;
  cardStatusById?: Record<string, CardStatusRecord>;
  partnerName?: string;
  isNearbyConnected?: boolean;
  savedMemories?: SpecialMemoryItem[];
  initialItemId?: string | null;
  onInitialItemHandled?: () => void;
  isHusband: boolean;
  motionEnabled: boolean;
  onRecordCardDraw: (cardId: string) => void;
  onSetCardStatus?: (cardId: string, status: DareCardStatusType | null) => void;
  onToggleFavoriteCard: (cardId: string) => void;
  onDiscussInChat: (input: ChatDiscussInput) => void;
  onSaveMemory?: (input: CreateSpecialMemoryInput) => void;
  onDeleteMemory?: (memoryId: string) => void;
  onShowNotice: (message: string) => void;
  onTapFeedback?: () => void;
  onVelvetTierChange?: (isVelvet: boolean) => void;
}

export function DareCardsActivity({
  mode,
  cardsDeck,
  drawnCardIds = [],
  drawnByRole = {},
  favoriteCardIds,
  favoriteByRole = {},
  cardStatusById = {},
  partnerName = 'الشريك',
  isNearbyConnected = false,
  savedMemories = [],
  initialItemId = null,
  onInitialItemHandled,
  isHusband,
  motionEnabled,
  onRecordCardDraw,
  onSetCardStatus,
  onToggleFavoriteCard,
  onDiscussInChat,
  onSaveMemory,
  onDeleteMemory,
  onShowNotice,
  onTapFeedback,
  onVelvetTierChange,
}: DareCardsActivityProps) {
  const [cardTierFilter, setCardTierFilter] = useState<'all' | DareCardTier>(() => {
    const saved = loadInteractiveViewState('mode-cards').filter;
    return saved === 'gentle' || saved === 'warm' || saved === 'velvet' ? saved : 'all';
  });
  const [cardIndex, setCardIndex] = useState<number>(() =>
    loadInteractiveViewState('mode-cards').index ?? 0
  );
  const [isShuffleMode, setIsShuffleMode] = useState<boolean>(() =>
    Boolean(loadInteractiveViewState('mode-cards').isShuffle)
  );
  const [swipeDirection, setSwipeDirection] = useState<'next' | 'prev'>('next');
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const sessionVisitedByFilterRef = useRef<Map<string, Set<string>>>(new Map());

  useEffect(() => {
    saveInteractiveViewState('mode-cards', {
      filter: cardTierFilter,
      index: cardIndex,
      isShuffle: isShuffleMode,
    });
  }, [cardTierFilter, cardIndex, isShuffleMode]);

  useEffect(() => {
    if (!initialItemId || cardsDeck.length === 0) return;
    const matchIdx = cardsDeck.findIndex((c) => c.id === initialItemId);
    if (matchIdx >= 0) {
      setCardTierFilter('all');
      setCardIndex(matchIdx);
    }
    onInitialItemHandled?.();
  }, [initialItemId, cardsDeck, onInitialItemHandled]);

  const filteredCards = useMemo(
    () =>
      cardTierFilter === 'all'
        ? cardsDeck
        : cardsDeck.filter((c) => c.tier === cardTierFilter),
    [cardsDeck, cardTierFilter]
  );

  const safeIndex =
    filteredCards.length > 0 ? ((cardIndex % filteredCards.length) + filteredCards.length) % filteredCards.length : 0;
  const activeCard = filteredCards[safeIndex] ?? cardsDeck[0];

  useEffect(() => {
    if (!activeCard) return;
    let visited = sessionVisitedByFilterRef.current.get(cardTierFilter);
    if (!visited) {
      visited = new Set<string>();
      sessionVisitedByFilterRef.current.set(cardTierFilter, visited);
    }
    visited.add(activeCard.id);
  }, [activeCard, cardTierFilter]);

  useEffect(() => {
    onVelvetTierChange?.(false);
  }, [onVelvetTierChange]);

  if (!activeCard) return null;

  const myRole: DeviceRole = isHusband ? 'husband' : 'wife';
  const isCardFav = favoriteCardIds.includes(activeCard.id);
  const currentCardStatus = cardStatusById[activeCard.id];
  const drawnRole = drawnByRole[activeCard.id];
  const favRole = isCardFav ? favoriteByRole[activeCard.id] : undefined;
  const formatActor = (actor: DeviceRole) =>
    actor === myRole ? 'بواسطتك' : `بواسطة ${partnerName}`;
  const attributionParts: string[] = [];
  if (drawnRole) attributionParts.push(`سُحبت ${formatActor(drawnRole)}`);
  if (favRole) attributionParts.push(`في المفضلة ${formatActor(favRole)}`);
  if (currentCardStatus) {
    const statusText =
      currentCardStatus.status === 'accepted'
        ? 'نجرّبها معاً'
        : currentCardStatus.status === 'completed'
          ? 'تمّت'
          : 'مؤجّلة';
    attributionParts.push(`${statusText} ${formatActor(currentCardStatus.byRole)}`);
  }

  const handleDrawNextCard = () => {
    onTapFeedback?.();
    setSwipeDirection('next');
    const total = Math.max(1, filteredCards.length);
    let nextIdx = (safeIndex + 1) % total;
    if (isShuffleMode && total > 1) {
      const visited = sessionVisitedByFilterRef.current.get(cardTierFilter) ?? new Set<string>();
      visited.add(activeCard.id);
      const { nextIndex, resetSessionVisited } = pickSmartShuffleIndex({
        items: filteredCards,
        currentIndex: safeIndex,
        seenIds: drawnCardIds,
        sessionVisitedIds: visited,
      });
      if (resetSessionVisited) {
        sessionVisitedByFilterRef.current.set(cardTierFilter, new Set([activeCard.id]));
      }
      nextIdx = nextIndex;
    }
    const nextCard = filteredCards[nextIdx] ?? activeCard;
    setCardIndex(nextIdx);
    onRecordCardDraw(nextCard.id);
  };

  const handleDrawPrevCard = () => {
    onTapFeedback?.();
    setSwipeDirection('prev');
    const total = Math.max(1, filteredCards.length);
    const prevIdx = (safeIndex - 1 + total) % total;
    setCardIndex(prevIdx);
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
        handleDrawNextCard();
      } else {
        handleDrawPrevCard();
      }
    }
  };

  return (
    <>
      <div
        role="tablist"
        aria-label="مستوى جرأة البطاقات"
        className="shrink-0 grid grid-cols-4 gap-1 p-1 ad-cut-tile border transition-colors ad-surface-blush border-[#EFCBD7]"
      >
        {CARD_TIER_FILTERS.map((f) => {
          const isActive = cardTierFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                onTapFeedback?.();
                setSwipeDirection('next');
                setCardTierFilter(f.id);
                setCardIndex(0);
              }}
              className={`min-h-[44px] px-2 ad-cut-chip text-xs font-bold transition-[background-color,color,transform] duration-150 cursor-pointer ${
                isActive
                  ? 'bg-[#D6286C] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_4px_10px_rgba(214,40,108,0.22)]'
                  : 'text-[#5E364A] hover:text-[#360D21]'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Physical Stacked Card Deck Silhouette */}
      <div className="relative py-1.5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-2.5 -bottom-0.5 ad-cut-card border rotate-[1.6deg] bg-[#FADBE7] border-[#EFA8C4]/70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2.5 top-2 -bottom-0.5 ad-cut-card border -rotate-[1.6deg] bg-[#FFEAF2] border-[#EFA8C4]/80"
        />

        <div
          key={activeCard.id}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className={`relative z-10 ad-cut-card border p-5 sm:p-6 flex flex-col items-center text-center gap-3 overflow-hidden ${
            activeCard.tier === 'gentle'
              ? 'ad-surface-porcelain border-[#E9A7C2] text-[#360D21] shadow-[0_20px_48px_rgba(148,22,74,0.16),inset_0_1px_0_rgba(255,255,255,0.96)]'
              : 'bg-gradient-to-b from-[#FFFDFD] via-[#FFF6F9] to-[#FFEAF2] border-[#E798B8] text-[#360D21] shadow-[0_20px_48px_rgba(166,28,87,0.17),inset_0_1px_0_rgba(255,255,255,0.96)]'
          } ${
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
              background: `radial-gradient(ellipse 75% 85% at 50% 0%, ${activeCard.accentHex}16 0%, transparent 72%)`,
            }}
          />
          <CornerRoseFiligree
            position="top-right"
            color={activeCard.accentHex}
            className="w-8 h-8 opacity-30"
          />
          <CornerRoseFiligree
            position="bottom-left"
            color={activeCard.accentHex}
            className="w-8 h-8 opacity-30"
          />

          <div className="relative z-10 w-full flex items-center justify-between gap-2 text-[11px] font-bold">
            <span className="flex items-center gap-1.5 min-w-0">
              <Flame
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: activeCard.accentHex }}
                aria-hidden="true"
              />
              <span style={{ color: activeCard.accentHex }}>
                {activeCard.tierLabel} · {toArabicDigits(safeIndex + 1)} من{' '}
                {toArabicDigits(filteredCards.length)}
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

          <h2 className="relative z-10 font-display-ar text-2xl font-bold leading-snug text-[#360D21]">
            {activeCard.title}
          </h2>

          <div className="relative z-10 w-28">
            <RoseDivider color={activeCard.accentHex} />
          </div>

          <p className="relative z-10 text-sm sm:text-[15px] font-medium leading-[1.85] max-w-[30ch] text-[#45172E]">
            {activeCard.prompt}
          </p>

          <p className="relative z-10 w-full border-y py-2 px-3 text-xs leading-relaxed bg-gradient-to-r from-transparent via-[#FFF2F7]/85 to-transparent border-[#F1AFC8]/60 text-[#5E364A]">
            {activeCard.hint}
          </p>

          {(attributionParts.length > 0 || isNearbyConnected) && (
            <p className="relative z-10 text-[11px] font-semibold text-[#7B3556]">
              {attributionParts.length > 0
                ? attributionParts.join(' · ')
                : 'سحب البطاقة متزامن مع الشريك'}
            </p>
          )}

          {onSetCardStatus && (
            <div
              role="group"
              aria-label="حالة تنفيذ البطاقة"
              className="relative z-10 w-full grid grid-cols-3 gap-1.5"
            >
              {CARD_STATUS_ACTIONS.map((st) => {
                const isActive = currentCardStatus?.status === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      onTapFeedback?.();
                      onSetCardStatus(activeCard.id, st.id);
                      onShowNotice(
                        isActive
                          ? 'أُلغي تحديد حالة البطاقة'
                          : st.id === 'accepted'
                            ? 'تم الاتفاق على تجربة البطاقة معاً'
                            : st.id === 'completed'
                              ? 'تم توثيق تنفيذ البطاقة ✓'
                              : 'تم تأجيل البطاقة لوقت مناسب'
                      );
                    }}
                    className={`min-h-[44px] px-2 ad-cut-tile border text-[11px] font-bold cursor-pointer active:scale-[0.98] transition-[background-color,border-color,color,transform] duration-150 ${
                      isActive
                        ? 'bg-[#FFE7F1] border-[#D6286C] text-[#8E184B]'
                        : 'ad-surface-porcelain-soft border-[#EFCBD7] text-[#5E364A] hover:border-[#D6286C]'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="relative z-10 w-full grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onTapFeedback?.();
                onToggleFavoriteCard(activeCard.id);
                onShowNotice(isCardFav ? 'أُزيلت من البطاقات المفضلة' : 'حُفظت في البطاقات المفضلة');
              }}
              aria-pressed={isCardFav}
              className={`min-h-[44px] px-3 ad-cut-tile border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 ${
                isCardFav
                  ? 'bg-[#D6286C] border-[#D6286C] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.24)]'
                  : 'ad-surface-porcelain-soft border-[#EFCBD7] text-[#360D21] hover:border-[#D6286C]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isCardFav ? 'في المفضلة' : 'حفظ للمفضلة'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onDiscussInChat({
                  text: `من بطاقة الجرأة «${activeCard.title}»: ${activeCard.prompt}`,
                  cardRef: {
                    kind: 'card',
                    title: activeCard.title,
                    subtitle: activeCard.prompt,
                    badge: activeCard.tierLabel,
                    accentHex: activeCard.accentHex,
                    modeId: 'mode-cards',
                    itemId: activeCard.id,
                  },
                })
              }
              className="min-h-[44px] px-3 ad-cut-tile border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[border-color,transform] duration-150 ad-surface-porcelain-soft border-[#EFCBD7] text-[#7B1E48] hover:border-[#D6286C]"
            >
              <MessageCircleHeart className="w-3.5 h-3.5" aria-hidden="true" />
              <span>إرسال للدردشة</span>
            </button>
          </div>

          {onSaveMemory && (() => {
            const mem = findMatchingMemory(savedMemories, {
              sourceKind: 'card',
              itemId: activeCard.id,
            });
            const cardRef = {
              kind: 'card' as const,
              title: activeCard.title,
              subtitle: activeCard.prompt,
              badge: activeCard.tierLabel,
              accentHex: activeCard.accentHex,
              modeId: 'mode-cards' as const,
              itemId: activeCard.id,
            };
            return (
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  if (mem && onDeleteMemory) {
                    onDeleteMemory(mem.id);
                    onShowNotice('أُزيلت من سجل الذكريات');
                    return;
                  }
                  onSaveMemory({
                    id: `mem_card_${activeCard.id}`,
                    sourceKind: 'card',
                    title: activeCard.title,
                    excerpt: activeCard.prompt,
                    note: activeCard.hint,
                    accentHex: activeCard.accentHex,
                    cardRef,
                  });
                  onShowNotice('تم توثيق البطاقة كذكرى خاصة');
                }}
                aria-pressed={Boolean(mem)}
                className={`relative z-10 w-full min-h-[44px] px-3 ad-cut-tile border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 ${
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
                <span>{mem ? 'موثّقة في الذكريات' : 'توثيق كذكرى خاصة'}</span>
              </button>
            );
          })()}
        </div>
      </div>

      <div className="shrink-0 w-full flex items-center gap-2">
        <button
          type="button"
          onClick={handleDrawPrevCard}
          aria-label="البطاقة السابقة"
          className="min-w-[52px] min-h-[52px] px-3 ad-cut-tile border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition-[transform,border-color,color] duration-150 shrink-0 ad-surface-porcelain border-[#EFCBD7] hover:border-[#D6286C] text-[#5E364A] hover:text-[#360D21]"
        >
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
          <span>السابق</span>
        </button>

        <button
          type="button"
          onClick={handleDrawNextCard}
          style={{ backgroundColor: mode.accentHex }}
          className="ad-shimmer-btn flex-1 min-h-[52px] ad-cut-tile text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_12px_26px_rgba(180,34,106,0.28)] hover:brightness-95 active:scale-[0.98] transition-[transform,filter] duration-150 cursor-pointer"
        >
          <Shuffle className="w-4 h-4" aria-hidden="true" />
          <span>{isHusband ? 'سحب بطاقة جديدة لكما' : 'اسحبي بطاقة جديدة'}</span>
        </button>
      </div>
    </>
  );
}
