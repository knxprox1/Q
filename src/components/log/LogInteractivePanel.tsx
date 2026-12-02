import React, { useMemo } from 'react';
import {
  Bluetooth,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronLeft,
  Cloud,
  Trash2,
} from 'lucide-react';
import type {
  DareCardItem,
  DialogueTopicItem,
  EveningChallengeItem,
} from '../../data/interactiveModes';
import type { ChatDiscussInput, GameProgress } from '../../data/types';
import {
  findMatchingMemory,
  type CreateSpecialMemoryInput,
} from '../../game/chatMemories';
import type { MagazineIssue } from '../../data/magazineIssues';
import { TOTAL_MAGAZINE_ISSUES, TOTAL_MAGAZINE_PAGES } from '../../data/magazineIssues';
import { createInitialMagazineProgress, toArabicDigits } from '../../game/engine';
import { getUniqueDrawnCardsCount } from '../../game/modeRegistry';
import type { InteractiveModeId } from '../InteractiveModeScreen';
import { WhisperPetalIcon } from '../RoseFiligree';

export type InteractiveLogTabId = 'magazine' | 'cards' | 'dialogue' | 'challenges';

interface LogInteractivePanelProps {
  activeModeTab: InteractiveLogTabId;
  progress: GameProgress;
  magazineIssues?: MagazineIssue[];
  cardsDeck: DareCardItem[];
  dialogueTopics: DialogueTopicItem[];
  eveningChallenges: EveningChallengeItem[];
  hasNativeNearby: boolean;
  motionEnabled: boolean;
  runLocked: (fn: () => void) => void;
  onDiscussInChat?: (input: ChatDiscussInput) => void;
  onSaveMemory?: (input: CreateSpecialMemoryInput) => void;
  onDeleteMemory?: (memoryId: string) => void;
  onOpenMagazine?: (issueId?: string) => void;
  onOpenInteractiveMode?: (modeId: InteractiveModeId) => void;
  onRemoveFavoriteCard?: (cardId: string) => void;
  onRemoveFavoriteTopic?: (topicId: string) => void;
  onToggleChallengeComplete?: (challengeId: string) => void;
  onOpenSyncModal?: () => void;
  onTapFeedback?: () => void;
}

export function LogInteractivePanel({
  activeModeTab,
  progress,
  magazineIssues = [],
  cardsDeck,
  dialogueTopics,
  eveningChallenges,
  hasNativeNearby,
  motionEnabled,
  runLocked,
  onDiscussInChat,
  onSaveMemory,
  onDeleteMemory,
  onOpenMagazine,
  onOpenInteractiveMode,
  onRemoveFavoriteCard,
  onRemoveFavoriteTopic,
  onToggleChallengeComplete,
  onOpenSyncModal,
  onTapFeedback,
}: LogInteractivePanelProps) {
  const isHusband = progress.role === 'husband';
  const partnerName =
    progress.partnerSnapshot.partnerName || (isHusband ? 'الشريكة' : 'الشريك');
  const formatActor = (actorRole?: 'wife' | 'husband') => {
    if (!actorRole) return null;
    if (actorRole === progress.role) return isHusband ? 'بواسطتك' : 'بواسطتكِ';
    return `بواسطة ${partnerName}`;
  };
  const { cards, dialogue, challenges } = progress.modeProgress;
  const magazine = progress.modeProgress.magazine ?? createInitialMagazineProgress();
  const favoriteIssues = useMemo(
    () => magazineIssues.filter((iss) => magazine.favoriteIssueIds.includes(iss.id)),
    [magazineIssues, magazine.favoriteIssueIds]
  );

  const favoriteCards = useMemo(
    () => cardsDeck.filter((c) => cards.favoriteCardIds.includes(c.id)),
    [cardsDeck, cards.favoriteCardIds]
  );
  const statusOnlyCards = useMemo(
    () =>
      cardsDeck.filter(
        (c) =>
          !cards.favoriteCardIds.includes(c.id) &&
          (cards.cardStatusById?.[c.id]?.status === 'accepted' ||
            cards.cardStatusById?.[c.id]?.status === 'completed')
      ),
    [cardsDeck, cards.favoriteCardIds, cards.cardStatusById]
  );
  const discussedTopics = useMemo(
    () =>
      dialogueTopics.filter(
        (t) =>
          dialogue.discussedTopicIds.includes(t.id) || dialogue.favoriteTopicIds.includes(t.id)
      ),
    [dialogueTopics, dialogue.discussedTopicIds, dialogue.favoriteTopicIds]
  );
  const completedChallenges = useMemo(
    () => eveningChallenges.filter((c) => challenges.completedChallengeIds.includes(c.id)),
    [eveningChallenges, challenges.completedChallengeIds]
  );

  return (
    <div
      key={activeModeTab}
      className={`flex-1 min-h-0 overflow-y-auto ad-no-scrollbar flex flex-col gap-3 py-1 pb-nav-dock ${
        motionEnabled ? 'ad-anim-content-swap' : ''
      }`}
    >
      {activeModeTab === 'magazine' && (
        <div className="relative overflow-hidden ad-cut-card ad-surface-porcelain border border-[#F1CEDB] p-4 flex flex-col gap-3 shadow-[0_12px_28px_rgba(194,24,91,0.1),inset_0_1px_0_rgba(255,255,255,0.96)]">
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-[#C2185B]">سجل الخصوصية التفاعلية</span>
              <h2 className="font-display-ar text-xl font-bold text-[#360D21]">المجلة المصوّرة</h2>
            </div>
            <WhisperPetalIcon className="w-5 h-5 text-[#C2185B]" />
          </div>
          <div className="relative z-10 grid grid-cols-3 gap-2 border-y border-[#F4D9E3] py-2.5 text-center tabular-nums-ar">
            <div>
              <p className="text-base font-extrabold text-[#360D21]">
                {toArabicDigits(magazine.completedIssueIds.length)} /{' '}
                {toArabicDigits(TOTAL_MAGAZINE_ISSUES)}
              </p>
              <p className="text-[11px] text-[#5E364A]">أعداد مكتملة</p>
            </div>
            <div className="border-x border-[#F4D9E3]">
              <p className="text-base font-extrabold text-[#D6286C]">
                {toArabicDigits(magazine.exploredPageIds.length)} /{' '}
                {toArabicDigits(TOTAL_MAGAZINE_PAGES)}
              </p>
              <p className="text-[11px] text-[#5E364A]">صفحات مستكشفة</p>
            </div>
            <div>
              <p className="text-base font-extrabold text-[#360D21]">
                {toArabicDigits(magazine.favoriteIssueIds.length)}
              </p>
              <p className="text-[11px] text-[#5E364A]">أعداد مفضلة</p>
            </div>
          </div>
          {favoriteIssues.length > 0 ? (
            <div className="relative z-10 flex flex-col gap-1.5">
              <span className="text-[11px] font-bold text-[#5E364A]">
                الأعداد المحفوظة في مفضلتكِ:
              </span>
              {favoriteIssues.map((iss) => (
                <button
                  key={iss.id}
                  type="button"
                  onClick={() =>
                    runLocked(() => {
                      onTapFeedback?.();
                      onOpenMagazine?.(iss.id);
                    })
                  }
                  className="ad-cut-tile ad-surface-porcelain-soft border border-[#F1CEDB] hover:border-[#D6286C] p-3 flex items-center justify-between gap-2 text-right cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#360D21]">
                      {iss.numberArabic} · {iss.title}
                    </p>
                    <p className="text-[10.5px] text-[#5E364A] truncate">{iss.subtitle}</p>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-[#D6286C] shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          ) : (
            <p className="relative z-10 text-xs text-[#5E364A] leading-relaxed">
              تصفّحي الأعداد الاثني عشر المصوّرة واحفظي ما يلهمكِ هنا في خصوصية جهازكِ.
            </p>
          )}
          {onOpenMagazine && (
            <button
              type="button"
              onClick={() =>
                runLocked(() => {
                  onTapFeedback?.();
                  onOpenMagazine();
                })
              }
              className="relative z-10 w-full min-h-[46px] ad-cut-tile bg-gradient-to-b from-[#C2185B] to-[#8E184B] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-95 active:scale-[0.98] transition-[transform,filter] duration-150 cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_6px_14px_rgba(194,24,91,0.22)]"
            >
              <span>تصفّح المجلة المصوّرة</span>
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {activeModeTab === 'cards' && (
        <div className="relative overflow-hidden ad-cut-card ad-surface-porcelain border border-[#F1CEDB] p-4 flex flex-col gap-3 shadow-[0_12px_28px_rgba(214,40,108,0.1),inset_0_1px_0_rgba(255,255,255,0.96)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-20"
            style={{
              background: 'radial-gradient(ellipse 80% 90% at 50% 0%, rgba(184,50,101,0.12) 0%, transparent 72%)',
            }}
          />
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-[#B83265]">سجل النمط التفاعلي</span>
              <h2 className="font-display-ar text-xl font-bold text-[#360D21]">بطاقات الجرأة</h2>
            </div>
            <WhisperPetalIcon className="w-5 h-5 text-[#B83265]" />
          </div>
          <div className="relative z-10 grid grid-cols-3 gap-2 border-y border-[#F4D9E3] py-2.5 text-center tabular-nums-ar">
            <div>
              <p className="text-base font-extrabold text-[#360D21]">
                {toArabicDigits(cards.sessionsCompleted)}
              </p>
              <p className="text-[11px] text-[#5E364A]">جلسات مكتملة</p>
            </div>
            <div className="border-x border-[#F4D9E3]">
              <p className="text-base font-extrabold text-[#D6286C]">
                {toArabicDigits(getUniqueDrawnCardsCount(cards, cardsDeck.length))} /{' '}
                {toArabicDigits(cardsDeck.length)}
              </p>
              <p className="text-[11px] text-[#5E364A]">بطاقات مكتشفة</p>
            </div>
            <div>
              <p className="text-base font-extrabold text-[#360D21]">
                {toArabicDigits(cards.favoriteCardIds.length)}
              </p>
              <p className="text-[11px] text-[#5E364A]">بطاقات مفضلة</p>
            </div>
          </div>
          {favoriteCards.length > 0 ? (
            <div className="relative z-10 flex flex-col gap-1.5">
              <span className="text-[11px] font-bold text-[#5E364A]">
                البطاقات المحفوظة في المفضلة:
              </span>
              {favoriteCards.map((card) => {
                const statusRec = cards.cardStatusById?.[card.id];
                const statusLabel =
                  statusRec?.status === 'completed'
                    ? 'تمّت ✓'
                    : statusRec?.status === 'accepted'
                      ? 'نجرّبها معاً'
                      : statusRec?.status === 'skipped'
                        ? 'مؤجّلة'
                        : null;
                const actorLabel =
                  formatActor(statusRec?.byRole) ??
                  formatActor(cards.favoriteByRole?.[card.id]) ??
                  formatActor(cards.drawnByRole?.[card.id]);
                return (
                <div
                  key={card.id}
                  className="ad-cut-tile ad-surface-porcelain-soft border border-[#F1CEDB] p-3 flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#360D21]">{card.title}</p>
                      <p className="text-[10.5px] font-semibold text-[#9E194D]">
                        {card.tierLabel}
                        {statusLabel ? ` · ${statusLabel}` : ''}
                        {actorLabel ? ` · ${actorLabel}` : ''}
                      </p>
                      <p className="text-[11px] text-[#45172E] leading-relaxed mt-1">{card.prompt}</p>
                      {card.hint && (
                        <p className="text-[10.5px] text-[#5E364A] mt-0.5">{card.hint}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {onRemoveFavoriteCard && (
                      <button
                        type="button"
                        onClick={() => {
                          onTapFeedback?.();
                          onRemoveFavoriteCard(card.id);
                        }}
                        aria-label={`إزالة ${card.title} من المفضلة`}
                        className="min-h-[44px] px-2.5 ad-cut-chip bg-white border border-[#EFCBD7] text-[11px] font-semibold text-[#5E364A] hover:text-[#B92859] flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>إزالة</span>
                      </button>
                    )}
                    {onSaveMemory && (() => {
                      const mem = findMatchingMemory(progress.specialMemories, {
                        sourceKind: 'card',
                        itemId: card.id,
                      });
                      const cardRef = {
                        kind: 'card' as const,
                        title: card.title,
                        subtitle: card.prompt,
                        badge: card.tierLabel,
                        accentHex: card.accentHex,
                        modeId: 'mode-cards' as const,
                        itemId: card.id,
                      };
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            onTapFeedback?.();
                            if (mem && onDeleteMemory) {
                              onDeleteMemory(mem.id);
                              return;
                            }
                            onSaveMemory({
                              id: `mem_card_${card.id}`,
                              sourceKind: 'card',
                              title: card.title,
                              excerpt: card.prompt,
                              note: card.hint,
                              accentHex: card.accentHex,
                              cardRef,
                            });
                          }}
                          aria-pressed={Boolean(mem)}
                          className={`min-h-[44px] px-2.5 ad-cut-chip border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                            mem
                              ? 'bg-[#D6286C] border-[#D6286C] text-white'
                              : 'bg-white border-[#EFCBD7] text-[#5E364A] hover:border-[#D6286C]'
                          }`}
                        >
                          {mem ? (
                            <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{mem ? 'موثّقة' : 'توثيق كذكرى'}</span>
                        </button>
                      );
                    })()}
                    {onDiscussInChat && (
                      <button
                        type="button"
                        onClick={() => {
                          onTapFeedback?.();
                          onDiscussInChat({
                            text: `من بطاقات الجرأة (${card.tierLabel}): «${card.title}» — ${card.prompt}`,
                            cardRef: {
                              kind: 'card',
                              title: card.title,
                              subtitle: card.prompt,
                              badge: card.tierLabel,
                              accentHex: card.accentHex,
                              modeId: 'mode-cards',
                              itemId: card.id,
                            },
                          });
                        }}
                        className="min-h-[44px] px-3 ad-cut-chip ad-surface-blush border border-[#F1AFC8] text-[11px] font-bold text-[#9E194D] hover:border-[#D6286C] cursor-pointer"
                      >
                        مشاركة
                      </button>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          ) : (
            <p className="relative z-10 text-xs text-[#5E364A] leading-relaxed">
              اسحب البطاقات واحفظ ما ينال إعجابكما هنا للعودة إليه في أي أمسية.
            </p>
          )}
          {statusOnlyCards.length > 0 && (
            <div className="relative z-10 flex flex-col gap-1.5 border-t border-[#F4D9E3] pt-2.5">
              <span className="text-[11px] font-bold text-[#5E364A]">
                بطاقات قيد التجربة أو المنجزة:
              </span>
              {statusOnlyCards.map((card) => {
                const statusRec = cards.cardStatusById?.[card.id];
                const statusLabel =
                  statusRec?.status === 'completed' ? 'تمّت ✓' : 'نجرّبها معاً';
                const actorLabel = formatActor(statusRec?.byRole);
                return (
                  <div
                    key={card.id}
                    className="ad-cut-tile bg-white/90 border border-[#F1CEDB] p-2.5 flex flex-col gap-1"
                  >
                    <p className="text-xs font-bold text-[#360D21]">{card.title}</p>
                    <p className="text-[10.5px] font-semibold text-[#9E194D]">
                      {card.tierLabel} · {statusLabel}
                      {actorLabel ? ` · ${actorLabel}` : ''}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
          {onOpenInteractiveMode && (
            <button
              type="button"
              onClick={() =>
                runLocked(() => {
                  onTapFeedback?.();
                  onOpenInteractiveMode('mode-cards');
                })
              }
              className="relative z-10 w-full min-h-[46px] ad-cut-tile bg-gradient-to-b from-[#B83265] to-[#981F4E] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-95 active:scale-[0.98] transition-[transform,filter] duration-150 cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_6px_14px_rgba(184,50,101,0.22)]"
            >
              <span>بدء جولة بطاقات الجرأة</span>
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {activeModeTab === 'dialogue' && (
        <div className="relative overflow-hidden ad-cut-card ad-surface-porcelain border border-[#F1CEDB] p-4 flex flex-col gap-3 shadow-[0_12px_28px_rgba(156,26,82,0.1),inset_0_1px_0_rgba(255,255,255,0.96)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-20"
            style={{
              background: 'radial-gradient(ellipse 80% 90% at 50% 0%, rgba(156,26,82,0.12) 0%, transparent 72%)',
            }}
          />
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-[#9C1A52]">سجل النمط التفاعلي</span>
              <h2 className="font-display-ar text-xl font-bold text-[#360D21]">همسات الحوار</h2>
            </div>
            <WhisperPetalIcon className="w-5 h-5 text-[#9C1A52]" />
          </div>
          <div className="relative z-10 grid grid-cols-3 gap-2 border-y border-[#F4D9E3] py-2.5 text-center tabular-nums-ar">
            <div>
              <p className="text-base font-extrabold text-[#360D21]">
                {toArabicDigits(dialogue.sessionsCompleted)}
              </p>
              <p className="text-[11px] text-[#5E364A]">أمسيات حوار</p>
            </div>
            <div className="border-x border-[#F4D9E3]">
              <p className="text-base font-extrabold text-[#D6286C]">
                {toArabicDigits(dialogue.discussedTopicIds.length)}
              </p>
              <p className="text-[11px] text-[#5E364A]">محاور مطروحة</p>
            </div>
            <div>
              <p className="text-base font-extrabold text-[#360D21]">
                {toArabicDigits(dialogue.favoriteTopicIds.length)}
              </p>
              <p className="text-[11px] text-[#5E364A]">مفضلة</p>
            </div>
          </div>
          {discussedTopics.length > 0 ? (
            <div className="relative z-10 flex flex-col gap-1.5">
              <span className="text-[11px] font-bold text-[#5E364A]">المحاور المطروحة والمفضلة:</span>
              {discussedTopics.map((topic) => {
                const isFav = dialogue.favoriteTopicIds.includes(topic.id);
                const actorLabel =
                  formatActor(dialogue.favoriteByRole?.[topic.id]) ??
                  formatActor(dialogue.discussedByRole?.[topic.id]);
                return (
                  <div
                    key={topic.id}
                    className="ad-cut-tile ad-surface-porcelain-soft border border-[#F1CEDB] p-3 flex flex-col gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#360D21] flex items-center gap-1">
                        {isFav && (
                          <Bookmark
                            className="w-3 h-3 text-[#D6286C] shrink-0 fill-current"
                            aria-hidden="true"
                          />
                        )}
                        <span>{topic.title}</span>
                      </p>
                      <p className="text-[10.5px] font-semibold text-[#9C1A52]">
                        {topic.category}
                        {actorLabel ? ` · ${actorLabel}` : ''}
                      </p>
                      <p className="text-[11px] text-[#45172E] leading-relaxed mt-1">
                        {topic.prompt}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {isFav && onRemoveFavoriteTopic && (
                        <button
                          type="button"
                          onClick={() => {
                            onTapFeedback?.();
                            onRemoveFavoriteTopic(topic.id);
                          }}
                          aria-label={`إزالة ${topic.title} من المفضلة`}
                          className="min-h-[44px] px-2.5 ad-cut-chip bg-white border border-[#EFCBD7] text-[11px] font-semibold text-[#5E364A] hover:text-[#B92859] flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>إزالة من المفضلة</span>
                        </button>
                      )}
                      {onSaveMemory && (() => {
                        const mem = findMatchingMemory(progress.specialMemories, {
                          sourceKind: 'dialogue',
                          itemId: topic.id,
                        });
                        const topicRef = {
                          kind: 'dialogue' as const,
                          title: topic.title,
                          subtitle: topic.prompt,
                          badge: topic.category,
                          accentHex: topic.accentHex,
                          modeId: 'mode-dialogue' as const,
                          itemId: topic.id,
                        };
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              onTapFeedback?.();
                              if (mem && onDeleteMemory) {
                                onDeleteMemory(mem.id);
                                return;
                              }
                              onSaveMemory({
                                id: `mem_dialogue_${topic.id}`,
                                sourceKind: 'dialogue',
                                title: topic.title,
                                excerpt: topic.prompt,
                                note: topic.followUp,
                                accentHex: topic.accentHex,
                                cardRef: topicRef,
                              });
                            }}
                            aria-pressed={Boolean(mem)}
                            className={`min-h-[44px] px-2.5 ad-cut-chip border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                              mem
                                ? 'bg-[#D6286C] border-[#D6286C] text-white'
                                : 'bg-white border-[#EFCBD7] text-[#5E364A] hover:border-[#D6286C]'
                            }`}
                          >
                            {mem ? (
                              <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>{mem ? 'موثّقة' : 'توثيق كذكرى'}</span>
                          </button>
                        );
                      })()}
                      {onDiscussInChat && (
                        <button
                          type="button"
                          onClick={() => {
                            onTapFeedback?.();
                            onDiscussInChat({
                              text: `من همسات الحوار: «${topic.title}» — ${topic.prompt}`,
                              cardRef: {
                                kind: 'dialogue',
                                title: topic.title,
                                subtitle: topic.prompt,
                                badge: topic.category,
                                accentHex: topic.accentHex,
                                modeId: 'mode-dialogue',
                                itemId: topic.id,
                              },
                            });
                          }}
                          className="min-h-[44px] px-3 ad-cut-chip ad-surface-blush border border-[#F1AFC8] text-[11px] font-bold text-[#9E194D] hover:border-[#D6286C] cursor-pointer"
                        >
                          مناقشة
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="relative z-10 text-xs text-[#5E364A] leading-relaxed">
              تُحفظ هنا المحاور الحوارية المفتوحة والمميّزة للعودة إليها وإكمال النقاش في الدردشة.
            </p>
          )}
          {onOpenInteractiveMode && (
            <button
              type="button"
              onClick={() =>
                runLocked(() => {
                  onTapFeedback?.();
                  onOpenInteractiveMode('mode-dialogue');
                })
              }
              className="relative z-10 w-full min-h-[46px] ad-cut-tile bg-gradient-to-b from-[#9C1A52] to-[#7D1240] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-95 active:scale-[0.98] transition-[transform,filter] duration-150 cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_6px_14px_rgba(156,26,82,0.22)]"
            >
              <span>فتح همسات الحوار</span>
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {activeModeTab === 'challenges' && (
        <div className="relative overflow-hidden ad-cut-card ad-surface-porcelain border border-[#F1CEDB] p-4 flex flex-col gap-3 shadow-[0_12px_28px_rgba(201,35,99,0.1),inset_0_1px_0_rgba(255,255,255,0.96)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-20"
            style={{
              background: 'radial-gradient(ellipse 80% 90% at 50% 0%, rgba(201,35,99,0.12) 0%, transparent 72%)',
            }}
          />
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-[#C92363]">سجل النمط التفاعلي</span>
              <h2 className="font-display-ar text-xl font-bold text-[#360D21]">تحديات المساء</h2>
            </div>
            <WhisperPetalIcon className="w-5 h-5 text-[#C92363]" />
          </div>
          <div className="relative z-10 grid grid-cols-2 gap-2 border-y border-[#F4D9E3] py-2.5 text-center tabular-nums-ar">
            <div>
              <p className="text-base font-extrabold text-[#360D21]">
                {toArabicDigits(challenges.sessionsCompleted)}
              </p>
              <p className="text-[11px] text-[#5E364A]">جلسات مكتملة</p>
            </div>
            <div className="border-r border-[#F4D9E3]">
              <p className="text-base font-extrabold text-[#D6286C]">
                {toArabicDigits(challenges.completedChallengeIds.length)}
              </p>
              <p className="text-[11px] text-[#5E364A]">تحديات منجزة</p>
            </div>
          </div>
          {completedChallenges.length > 0 ? (
            <div className="relative z-10 flex flex-col gap-1.5">
              <span className="text-[11px] font-bold text-[#5E364A]">التحديات المنجزة:</span>
              {completedChallenges.map((chal) => {
                const actorLabel = formatActor(challenges.completedByRole?.[chal.id]);
                return (
                <div
                  key={chal.id}
                  className="ad-cut-tile ad-surface-porcelain-soft border border-[#F1CEDB] p-3 flex flex-col gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#360D21] flex items-center gap-1.5">
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-[#C92363] shrink-0"
                        aria-hidden="true"
                      />
                      <span>{chal.title}</span>
                    </p>
                    {actorLabel && (
                      <p className="text-[10.5px] font-semibold text-[#9E194D] mt-0.5">
                        تم التنفيذ {actorLabel}
                      </p>
                    )}
                    <p className="text-[11px] text-[#45172E] leading-relaxed mt-1">{chal.prompt}</p>
                    <p className="text-[10.5px] text-[#5E364A] mt-0.5">{chal.rewardNote}</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {onToggleChallengeComplete && (
                      <button
                        type="button"
                        onClick={() => {
                          onTapFeedback?.();
                          onToggleChallengeComplete(chal.id);
                        }}
                        aria-label={`إلغاء توثيق ${chal.title}`}
                        className="min-h-[44px] px-2.5 ad-cut-chip bg-white border border-[#EFCBD7] text-[11px] font-semibold text-[#5E364A] hover:text-[#B92859] flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>إلغاء الإنجاز</span>
                      </button>
                    )}
                    {onSaveMemory && (() => {
                      const mem = findMatchingMemory(progress.specialMemories, {
                        sourceKind: 'challenge',
                        itemId: chal.id,
                      });
                      const chalRef = {
                        kind: 'challenge' as const,
                        title: chal.title,
                        subtitle: chal.prompt,
                        badge: 'تحدي المساء',
                        accentHex: chal.accentHex,
                        modeId: 'mode-challenges' as const,
                        itemId: chal.id,
                      };
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            onTapFeedback?.();
                            if (mem && onDeleteMemory) {
                              onDeleteMemory(mem.id);
                              return;
                            }
                            onSaveMemory({
                              id: `mem_challenge_${chal.id}`,
                              sourceKind: 'challenge',
                              title: chal.title,
                              excerpt: chal.prompt,
                              note: chal.rewardNote,
                              accentHex: chal.accentHex,
                              cardRef: chalRef,
                            });
                          }}
                          aria-pressed={Boolean(mem)}
                          className={`min-h-[44px] px-2.5 ad-cut-chip border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                            mem
                              ? 'bg-[#D6286C] border-[#D6286C] text-white'
                              : 'bg-white border-[#EFCBD7] text-[#5E364A] hover:border-[#D6286C]'
                          }`}
                        >
                          {mem ? (
                            <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{mem ? 'موثّقة' : 'توثيق كذكرى'}</span>
                        </button>
                      );
                    })()}
                    {onDiscussInChat && (
                      <button
                        type="button"
                        onClick={() => {
                          onTapFeedback?.();
                          onDiscussInChat({
                            text: `تحدي المساء المنجز «${chal.title}»: ${chal.prompt}`,
                            cardRef: {
                              kind: 'challenge',
                              title: chal.title,
                              subtitle: chal.prompt,
                              badge: 'تحدي المساء',
                              accentHex: chal.accentHex,
                              modeId: 'mode-challenges',
                              itemId: chal.id,
                            },
                          });
                        }}
                        className="min-h-[44px] px-3 ad-cut-chip ad-surface-blush border border-[#F1AFC8] text-[11px] font-bold text-[#9E194D] hover:border-[#D6286C] cursor-pointer"
                      >
                        مشاركة
                      </button>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          ) : (
            <p className="relative z-10 text-xs text-[#5E364A] leading-relaxed">
              يُوثّق هذا السجل التحديات الثنائية المؤقتة التي أتممتماها معاً خلال أمسياتكما.
            </p>
          )}
          {onOpenInteractiveMode && (
            <button
              type="button"
              onClick={() =>
                runLocked(() => {
                  onTapFeedback?.();
                  onOpenInteractiveMode('mode-challenges');
                })
              }
              className="relative z-10 w-full min-h-[46px] ad-cut-tile bg-gradient-to-b from-[#C92363] to-[#A3164D] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-95 active:scale-[0.98] transition-[transform,filter] duration-150 cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_6px_14px_rgba(201,35,99,0.22)]"
            >
              <span>بدء تحديات المساء</span>
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {onOpenSyncModal && (
        <button
          type="button"
          onClick={() => {
            onTapFeedback?.();
            onOpenSyncModal();
          }}
          className="w-full min-h-[46px] px-4 ad-cut-tile ad-surface-porcelain border border-[#EFCBD7] hover:border-[#D6286C] active:scale-[0.98] transition-[border-color,transform] duration-150 text-xs font-bold text-[#7B1E48] flex items-center justify-center gap-2 cursor-pointer"
        >
          {hasNativeNearby ? (
            <Bluetooth className="w-4 h-4 text-[#D6286C]" aria-hidden="true" />
          ) : (
            <Cloud className="w-4 h-4 text-[#D6286C]" aria-hidden="true" />
          )}
          <span>
            {hasNativeNearby
              ? 'إدارة الاقتران القريب والمزامنة بدون نت'
              : 'إدارة المزامنة السحابية الآمنة'}
          </span>
        </button>
      )}
    </div>
  );
}
