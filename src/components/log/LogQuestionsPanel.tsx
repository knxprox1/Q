import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bluetooth,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Cloud,
  Download,
  Heart,
  MessageCircleHeart,
  Moon,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  ChatDiscussInput,
  GameProgress,
  GameRealm,
} from '../../data/types';
import type { KeepsakeCardSpec } from '../../utils/keepsakeCanvas';
import {
  findMatchingMemory,
  type CreateSpecialMemoryInput,
} from '../../game/chatMemories';
import {
  evaluatePredictionAlignment,
  getPartnerPredictionStats,
  getQuestionReactionKey,
  getRealmKeepsakeSummary,
  getRealmProgress,
  getSetProgress,
  hasHardBoundarySelection,
  resolveDominantToneTag,
  toArabicDigits,
  type RealmProgressSummary,
} from '../../game/engine';
import { sortSelectedBySafetyPriority } from '../../game/reflection';
import { PARTNER_REACTION_OPTIONS } from '../question/QuestionCardParts';
import {
  CornerRoseFiligree,
  RoseDivider,
  RoseRingProgress,
} from '../RoseFiligree';
import {
  FilterTabStrip,
  InlineConfirmBox,
  PartnerSyncBanner,
} from '../SharedUI';

export type LogFilter = 'all' | 'with-answers' | 'completed';

const LOG_FILTER_OPTIONS: { id: LogFilter; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'with-answers', label: 'بها إجابات' },
  { id: 'completed', label: 'مكتملة' },
];

interface LogQuestionsPanelProps {
  progress: GameProgress;
  viewProgress: GameProgress;
  isHusband: boolean;
  hasNativeNearby: boolean;
  logCounts: Record<LogFilter, number>;
  activeFilter: LogFilter;
  setActiveFilter: (filter: LogFilter) => void;
  filteredRealms: GameRealm[];
  filteredRealm: GameRealm | null;
  realmSummaryMap: Map<string, RealmProgressSummary>;
  frProgress: RealmProgressSummary | null;
  expandedSetId: string | null;
  setExpandedSetId: React.Dispatch<React.SetStateAction<string | null>>;
  confirmResetSetId: string | null;
  setConfirmResetSetId: React.Dispatch<React.SetStateAction<string | null>>;
  updatedSetIds: string[];
  seenReactionsMap?: Record<string, number>;
  onMarkReactionsSeen?: (entries: Array<[string, number]>) => void;
  motionEnabled: boolean;
  runLocked: (fn: () => void) => void;
  onSelectRealm: (realmId: string) => void;
  onMarkSetSeen?: (setId: string) => void;
  onResetSet: (setId: string) => void;
  onEditSet?: (realmId: string, setId: string) => void;
  onToggleTonightHighlight?: (realmId: string, setId: string, questionId: string) => void;
  onOpenKeepsakeSpec?: (spec: KeepsakeCardSpec, plainText: string, filename: string) => void;
  onDiscussInChat?: (input: ChatDiscussInput) => void;
  onSaveMemory?: (input: CreateSpecialMemoryInput) => void;
  onDeleteMemory?: (memoryId: string) => void;
  onExploreRealms?: () => void;
  onOpenSyncModal?: () => void;
  onTapFeedback?: () => void;
}

export function LogQuestionsPanel({
  progress,
  viewProgress,
  isHusband,
  hasNativeNearby,
  logCounts,
  activeFilter,
  setActiveFilter,
  filteredRealms,
  filteredRealm,
  realmSummaryMap,
  frProgress,
  expandedSetId,
  setExpandedSetId,
  confirmResetSetId,
  setConfirmResetSetId,
  updatedSetIds,
  seenReactionsMap = {},
  onMarkReactionsSeen,
  motionEnabled,
  runLocked,
  onSelectRealm,
  onMarkSetSeen,
  onResetSet,
  onEditSet,
  onToggleTonightHighlight,
  onOpenKeepsakeSpec,
  onDiscussInChat,
  onSaveMemory,
  onDeleteMemory,
  onExploreRealms,
  onOpenSyncModal,
  onTapFeedback,
}: LogQuestionsPanelProps) {
  const confirmResetRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!confirmResetSetId) return;
    const el = confirmResetRefs.current[confirmResetSetId];
    if (el) {
      el.scrollIntoView({
        behavior: motionEnabled ? 'smooth' : 'auto',
        block: 'nearest',
      });
    }
  }, [confirmResetSetId, motionEnabled]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const searchedRealms = useMemo(() => {
    if (!normalizedQuery) return filteredRealms;
    return filteredRealms.filter((realm) => {
      if (realm.title.toLowerCase().includes(normalizedQuery)) return true;
      return realm.sets.some((set) => {
        if (set.title.toLowerCase().includes(normalizedQuery)) return true;
        const setAnswers = viewProgress.answersBySet[set.id] ?? {};
        return set.questions.some((q) => {
          if (q.prompt.toLowerCase().includes(normalizedQuery)) return true;
          const pickedIds = setAnswers[q.id] ?? [];
          return q.options.some(
            (opt) => pickedIds.includes(opt.id) && opt.label.toLowerCase().includes(normalizedQuery)
          );
        });
      });
    });
  }, [filteredRealms, normalizedQuery, viewProgress.answersBySet]);

  const activeRealm =
    searchedRealms.find((r) => r.id === filteredRealm?.id) ?? searchedRealms[0] ?? null;

  const resolvedFrProgress =
    activeRealm && (!frProgress || activeRealm.id !== filteredRealm?.id)
      ? (realmSummaryMap.get(activeRealm.id) ?? getRealmProgress(viewProgress, activeRealm))
      : frProgress;

  const realmPredStats = useMemo(
    () => (activeRealm ? getPartnerPredictionStats(progress, activeRealm) : null),
    [progress, activeRealm]
  );

  return (
    <>
      {isHusband && progress.partnerSnapshot.lastSyncedAt === null && onOpenSyncModal && (
        <PartnerSyncBanner
          compact
          partnerName={progress.partnerSnapshot.partnerName}
          onPress={() => {
            onTapFeedback?.();
            onOpenSyncModal();
          }}
        />
      )}

      <div className="relative shrink-0 flex items-center">
        <Search
          className="pointer-events-none absolute right-3 w-4 h-4 text-[#9E194D]/70"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="بحث في الأسئلة والإجابات..."
          aria-label="بحث في سجل الأسئلة"
          className="w-full min-h-[44px] ps-11 pe-9 ad-cut-chip bg-white/95 border border-[#EFCBD7] text-xs text-[#360D21] placeholder:text-[#5E364A]/80 focus:outline-none focus:border-[#D6286C]"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="مسح البحث"
            className="absolute left-0.5 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#5E364A] hover:text-[#D6286C] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <FilterTabStrip
        tabs={LOG_FILTER_OPTIONS.map((f) => ({
          id: f.id,
          label: f.label,
          count: logCounts[f.id],
        }))}
        activeId={activeFilter}
        onChange={(id) => {
          setActiveFilter(id);
          setExpandedSetId(null);
          setConfirmResetSetId(null);
        }}
        ariaLabel="تصفية سجل الأسئلة"
        showEdgeFade
      />

      {searchedRealms.length === 0 || !activeRealm || !resolvedFrProgress ? (
        <div className="flex-1 flex items-center justify-center px-4 pb-nav-dock">
          <div className="w-full ad-cut-card bg-white/90 border border-dashed border-[#E8AFC3] p-6 text-center flex flex-col items-center gap-3">
            <div className="flex flex-col items-center gap-1.5">
              <p className="text-sm font-bold text-[#360D21]">
                {normalizedQuery
                  ? 'لا توجد أسئلة أو إجابات مطابقة للبحث'
                  : isHusband
                    ? `لا توجد إجابات متزامنة من ${progress.partnerSnapshot.partnerName} ضمن هذا التصنيف بعد`
                    : 'لا توجد عوالم ضمن هذا التصنيف بعد'}
              </p>
              <p className="text-xs text-[#5E364A] leading-relaxed">
                {normalizedQuery
                  ? 'جرّب كلمة بحث أخرى أو امسح مربع البحث لاستعراض جميع العوالم.'
                  : isHusband
                    ? hasNativeNearby
                      ? 'اقترن بجهاز الشريكة عبر البلوتوث أو الواي فاي المباشر أو السحابة المشفّرة لعرض اختياراتها داخل الأسئلة وفي السجل.'
                      : 'اربط حسابك سحابياً بجهاز الشريكة لعرض اختياراتها داخل الأسئلة وفي السجل.'
                    : 'ابدئي بالإجابة على الأسئلة في أحد العوالم لتظهر تفاصيل تقدمكِ هنا.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {normalizedQuery && (
                <button
                  type="button"
                  onClick={() => {
                    onTapFeedback?.();
                    setSearchQuery('');
                  }}
                  className="min-h-[44px] px-3.5 ad-cut-chip bg-[#D6286C] text-white text-xs font-bold hover:brightness-95 active:scale-[0.97] transition-[filter,transform] duration-150 cursor-pointer"
                >
                  مسح البحث
                </button>
              )}
              {activeFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => {
                    onTapFeedback?.();
                    setActiveFilter('all');
                  }}
                  className="min-h-[44px] px-3.5 ad-cut-chip bg-[#FCEEF3] text-[#7B1E48] text-xs font-bold hover:bg-[#FADCE7] active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer"
                >
                  عرض جميع العوالم
                </button>
              )}
              {isHusband && onOpenSyncModal ? (
                <button
                  type="button"
                  onClick={() => {
                    onTapFeedback?.();
                    onOpenSyncModal();
                  }}
                  className="min-h-[44px] px-4 ad-cut-chip bg-[#D6286C] text-white text-xs font-bold flex items-center gap-1.5 hover:brightness-95 active:scale-[0.98] transition-[transform,filter] duration-150 cursor-pointer shadow-xs"
                >
                  {hasNativeNearby ? (
                    <Bluetooth className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>مزامنة اختيارات الشريكة</span>
                </button>
              ) : (
                onExploreRealms && (
                  <button
                    type="button"
                    onClick={() =>
                      runLocked(() => {
                        onTapFeedback?.();
                        onExploreRealms();
                      })
                    }
                    className="min-h-[44px] px-4 ad-cut-chip bg-[#D6286C] text-white text-xs font-bold flex items-center gap-1 hover:brightness-95 active:scale-[0.98] transition-[transform,filter] duration-150 cursor-pointer shadow-xs"
                  >
                    <span>استكشاف العوالم</span>
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="shrink-0 flex items-center gap-1.5 overflow-x-auto snap-x snap-mandatory ad-no-scrollbar pb-0.5">
            {searchedRealms.map((r) => {
              const isSelected = r.id === activeRealm.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={(e) => {
                    onSelectRealm(r.id);
                    e.currentTarget.scrollIntoView({
                      behavior: motionEnabled ? 'smooth' : 'auto',
                      inline: 'nearest',
                      block: 'nearest',
                    });
                  }}
                  aria-pressed={isSelected}
                  style={
                    isSelected
                      ? { backgroundColor: r.accentHex, borderColor: r.accentHex }
                      : undefined
                  }
                  className={`shrink-0 snap-start min-h-[44px] px-3 ad-cut-chip text-xs border active:scale-[0.97] transition-[background-color,border-color,color,transform] duration-150 whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_12px_rgba(148,22,74,0.18)]'
                      : 'ad-surface-porcelain-soft border-[#EFCBD7] text-[#5E364A] hover:border-[#D6286C]/50'
                  }`}
                >
                  {r.romanNumeral} · {r.title}
                </button>
              );
            })}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto ad-no-scrollbar pb-nav-dock">
            <div
              key={activeRealm.id}
              className={`flex flex-col justify-start gap-2.5 ${
                motionEnabled ? 'ad-anim-content-swap' : ''
              }`}
            >
              {/* Structured Realm Summary Folio */}
              <div className="relative shrink-0 ad-cut-card ad-surface-porcelain border border-[#F1CEDB] p-4 flex flex-col gap-2.5 shadow-[0_12px_28px_rgba(214,40,108,0.1),inset_0_1px_0_rgba(255,255,255,0.96)] overflow-hidden">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-20"
                  style={{
                    background: `radial-gradient(ellipse 80% 90% at 50% 0%, ${activeRealm.accentHex}18 0%, transparent 72%)`,
                  }}
                />
                <CornerRoseFiligree
                  position="top-right"
                  color={activeRealm.accentHex}
                  className="w-6 h-6 opacity-25"
                />
                <CornerRoseFiligree
                  position="bottom-left"
                  color={activeRealm.accentHex}
                  className="w-6 h-6 opacity-25"
                />
                <div className="relative z-10 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span
                      className="font-display-ar text-xs font-bold block tabular-nums-ar"
                      style={{ color: activeRealm.accentHex }}
                    >
                      العالم {toArabicDigits(activeRealm.order)}
                    </span>
                    <h2 className="font-display-ar text-xl font-bold text-[#360D21] truncate leading-snug py-0.5">
                      {activeRealm.title}
                    </h2>
                  </div>
                  <RoseRingProgress
                    percent={resolvedFrProgress.percent}
                    size={52}
                    strokeWidth={4}
                    accentHex={activeRealm.accentHex}
                    label={`${toArabicDigits(resolvedFrProgress.percent)}٪`}
                  />
                </div>

                <div className="relative z-10">
                  <RoseDivider color={activeRealm.accentHex} />
                </div>

                <p className="relative z-10 text-xs text-[#5E364A] leading-relaxed line-clamp-2">
                  {activeRealm.description}
                </p>

                <div className="relative z-10 flex items-center justify-between pt-2 border-t border-[#F7DCE6] text-xs">
                  <span className="text-[#5E364A]">مستويات الجرأة المكتملة</span>
                  <span className="font-bold text-[#360D21] tabular-nums-ar">
                    {toArabicDigits(resolvedFrProgress.completedSets)} من{' '}
                    {toArabicDigits(resolvedFrProgress.totalSets)}
                  </span>
                </div>

                {realmPredStats && realmPredStats.total > 0 && (
                  <div className="relative z-10 flex items-center justify-between text-[11px]">
                    <span className="text-[#5E364A]">توقّعات القرب</span>
                    <span className="font-bold text-[#9E194D] tabular-nums-ar">
                      {toArabicDigits(realmPredStats.exact)} تطابق ·{' '}
                      {toArabicDigits(realmPredStats.partial)} تقارب ·{' '}
                      {toArabicDigits(realmPredStats.discovery)} اكتشاف
                    </span>
                  </div>
                )}

                {resolvedFrProgress.answeredQuestions > 0 && (onDiscussInChat || onOpenKeepsakeSpec) && (
                  <div className="relative z-10 flex flex-col gap-1.5">
                    {onDiscussInChat && (
                      <button
                        type="button"
                        onClick={() =>
                          runLocked(() => {
                            onTapFeedback?.();
                            const keepsake = getRealmKeepsakeSummary(
                              progress,
                              activeRealm,
                              progress.partnerSnapshot.partnerName
                            );
                            onDiscussInChat({
                              text: keepsake.shareText,
                              cardRef: {
                                kind: 'realm-keepsake',
                                title: activeRealm.title,
                                subtitle: `${toArabicDigits(resolvedFrProgress.answeredQuestions)} أسئلة مجابة · ${toArabicDigits(resolvedFrProgress.percent)}٪`,
                                badge: `العالم ${toArabicDigits(activeRealm.order)}`,
                                accentHex: activeRealm.accentHex,
                                realmId: activeRealm.id,
                              },
                            });
                          })
                        }
                        className="w-full min-h-[44px] px-3 ad-cut-tile ad-surface-porcelain-soft border border-[#EFCBD7] hover:border-[#D6286C] text-xs font-bold text-[#9E194D] flex items-center justify-center gap-1.5 active:scale-[0.985] transition-[border-color,transform] duration-150 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#D6286C] shrink-0" aria-hidden="true" />
                        <span>
                          {resolvedFrProgress.answeredQuestions > 5
                            ? 'مشاركة خلاصة المحور في الدردشة (أبرز ٥ اختيارات)'
                            : 'مشاركة خلاصة المحور في الدردشة'}
                        </span>
                      </button>
                    )}
                    {onOpenKeepsakeSpec && (
                      <button
                        type="button"
                        onClick={() =>
                          runLocked(() => {
                            onTapFeedback?.();
                            const keepsake = getRealmKeepsakeSummary(
                              progress,
                              activeRealm,
                              progress.partnerSnapshot.partnerName
                            );
                            let dateLabel = '';
                            try {
                              dateLabel = new Intl.DateTimeFormat('ar-EG', {
                                day: 'numeric',
                                month: 'long',
                                year: 'numeric',
                              }).format(new Date());
                            } catch {
                              dateLabel = '';
                            }
                            const spec: KeepsakeCardSpec = {
                              kindLabel: 'ميثاق تفاهم بصري',
                              title: activeRealm.title,
                              subtitle: `${toArabicDigits(resolvedFrProgress.answeredQuestions)} أسئلة مجابة · ${toArabicDigits(resolvedFrProgress.percent)}٪`,
                              coupleLabel: `${progress.playerName} و ${progress.partnerSnapshot.partnerName}`,
                              dateLabel,
                              accentHex: activeRealm.accentHex,
                              items: keepsake.entries.slice(0, 5).map((entry) => ({
                                label: `${entry.setTitle} · س${toArabicDigits(entry.questionNumber)}`,
                                value: entry.selectedLabels.join(' · '),
                              })),
                              footerNote: 'من ألبوم ليالي الورد الخاص',
                            };
                            onOpenKeepsakeSpec(
                              spec,
                              keepsake.shareText,
                              `layali-charter-${activeRealm.id}.png`
                            );
                          })
                        }
                        className="w-full min-h-[44px] px-3 ad-cut-tile bg-[#FFF4F8] border border-[#F1AFC8] hover:border-[#D6286C] text-xs font-bold text-[#360D21] flex items-center justify-center gap-1.5 active:scale-[0.985] transition-[border-color,transform] duration-150 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#D6286C] shrink-0" aria-hidden="true" />
                        <span>بطاقة ميثاق بصرية</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Expandable Saved-Answers Tiers (Stays inside LogScreen) */}
              {activeRealm.sets.map((set) => {
                const summary = getSetProgress(viewProgress, set);
                const isExpanded = expandedSetId === set.id;
                const isConfirmingReset = !isHusband && confirmResetSetId === set.id;
                const isUpdatedSyncSet = isHusband && updatedSetIds.includes(set.id);
                const setAnswers = viewProgress.answersBySet[set.id] ?? {};
                const unseenEntriesInSet: Array<[string, number]> = !isHusband
                  ? set.questions.flatMap((q) => {
                      const key = getQuestionReactionKey(set.id, q.id);
                      const rec = progress.questionReactions?.[key];
                      if (rec && rec.updatedAt > (seenReactionsMap[key] ?? 0)) {
                        return [[key, rec.updatedAt] as [string, number]];
                      }
                      return [];
                    })
                  : [];
                const hasUnseenWifeReaction = unseenEntriesInSet.length > 0;

                return (
                  <div
                    key={set.id}
                    className="ad-cut-tile ad-surface-porcelain border border-[#EFCBD7] p-3.5 flex flex-col gap-2.5 shrink-0"
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmResetSetId(null);
                          if (isUpdatedSyncSet) {
                            onMarkSetSeen?.(set.id);
                          }
                          if (!isHusband && unseenEntriesInSet.length > 0) {
                            onMarkReactionsSeen?.(unseenEntriesInSet);
                          }
                          setExpandedSetId((prev) => (prev === set.id ? null : set.id));
                        }}
                        aria-expanded={isExpanded}
                        className="flex-1 min-h-[44px] text-right min-w-0 cursor-pointer active:scale-[0.99] transition-transform duration-150 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            {summary.isCompleted && (
                              <CheckCircle2
                                className="w-4 h-4 shrink-0"
                                style={{ color: activeRealm.accentHex }}
                                aria-hidden="true"
                              />
                            )}
                            <span className="text-sm font-bold text-[#360D21] truncate">
                              {set.title}
                            </span>
                            {isUpdatedSyncSet ? (
                              <span className="text-[11px] font-bold text-[#D6286C] shrink-0">
                                · تحديث جديد
                              </span>
                            ) : hasUnseenWifeReaction ? (
                              <span className="text-[11px] font-bold text-[#D6286C] shrink-0">
                                · انطباع جديد
                              </span>
                            ) : null}
                            <span
                              className="text-[11px] font-semibold shrink-0"
                              style={{
                                color: summary.isCompleted ? activeRealm.accentHex : '#5E364A',
                              }}
                            >
                              ·{' '}
                              {isHusband
                                ? summary.status === 'completed'
                                  ? 'تمت إجابتها'
                                  : summary.status === 'in-progress'
                                    ? 'جزئي'
                                    : 'لم تُجب'
                                : summary.status === 'completed'
                                  ? 'مكتمل'
                                  : summary.status === 'in-progress'
                                    ? 'قيد الاستكمال'
                                    : 'لم يبدأ'}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#5E364A] mt-0.5 tabular-nums-ar">
                            {toArabicDigits(summary.answeredQuestions)} من{' '}
                            {toArabicDigits(summary.totalQuestions)} أسئلة —{' '}
                            {toArabicDigits(summary.totalSelectionsCount)} اختيارات محفوظة
                          </p>
                        </div>

                        <span className="w-8 h-8 ad-cut-chip bg-[#FFF4F8] border border-[#F4D9E3] text-[#5E364A] flex items-center justify-center shrink-0">
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>
                      </button>

                      {!isHusband && summary.answeredQuestions > 0 && !isConfirmingReset && (
                        <button
                          type="button"
                          onClick={() => setConfirmResetSetId(set.id)}
                          aria-label={`إعادة ضبط ${set.title}`}
                          className="min-w-[44px] min-h-[44px] ad-cut-chip bg-[#FCEEF3] text-[#5E364A] hover:text-[#D6286C] active:scale-95 flex items-center justify-center transition-[color,transform] duration-150 cursor-pointer shrink-0"
                        >
                          <RotateCcw className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {/* Inline Two-Step Set Reset Confirmation (Wife Only) */}
                    {isConfirmingReset && (
                      <InlineConfirmBox
                        containerRef={(el) => {
                          confirmResetRefs.current[set.id] = el;
                        }}
                        variant="destructive"
                        message={`مسح جميع إجابات مستوى «${set.title}»؟`}
                        confirmLabel="تأكيد المسح"
                        cancelLabel="تراجع"
                        onConfirm={() => {
                          onResetSet(set.id);
                          setConfirmResetSetId(null);
                          setExpandedSetId((prev) => (prev === set.id ? null : prev));
                        }}
                        onCancel={() => setConfirmResetSetId(null)}
                      />
                    )}

                    <div className="h-1.5 w-full rounded-full bg-[#FCE8F0] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-[width] duration-300"
                        style={{
                          width: `${summary.percent}%`,
                          backgroundColor: activeRealm.accentHex,
                        }}
                      />
                    </div>

                    {/* Expandable Saved Answers Breakdown + Explicit Open/Continue CTA */}
                    {isExpanded && (
                      <div
                        className={`pt-2 border-t border-[#F6DCE6] flex flex-col ${
                          motionEnabled ? 'ad-anim-drawer' : ''
                        }`}
                      >
                        <div className="divide-y divide-[#F6DCE6]">
                          {set.questions.map((q, qIdx) => {
                            const pickedIds = setAnswers[q.id] ?? [];
                            const pickedLabels = q.options
                              .filter((opt) => pickedIds.includes(opt.id))
                              .map((opt) => opt.label);
                            const reactionKey = getQuestionReactionKey(set.id, q.id);
                            const reactionRec = progress.questionReactions?.[reactionKey];
                            const reactionLabel = reactionRec
                              ? PARTNER_REACTION_OPTIONS.find((r) => r.id === reactionRec.reaction)
                                  ?.label
                              : undefined;
                            const isReactionNew =
                              !isHusband &&
                              reactionRec !== undefined &&
                              reactionRec.updatedAt > (seenReactionsMap[reactionKey] ?? 0);
                            const predRec = progress.partnerPredictions?.[reactionKey];
                            const predLabels = predRec
                              ? q.options
                                  .filter((opt) => predRec.guessedOptionIds.includes(opt.id))
                                  .map((opt) => opt.label)
                              : [];
                            const predAlignment =
                              pickedIds.length > 0 && predRec
                                ? evaluatePredictionAlignment(pickedIds, predRec.guessedOptionIds)
                                : null;
                            const predAlignmentLabel =
                              predAlignment === 'exact'
                                ? 'تطابق تام'
                                : predAlignment === 'partial'
                                  ? 'تقارب جميل'
                                  : predAlignment === 'discovery'
                                    ? 'اكتشاف جديد'
                                    : null;

                            if (
                              normalizedQuery &&
                              !activeRealm.title.toLowerCase().includes(normalizedQuery) &&
                              !set.title.toLowerCase().includes(normalizedQuery) &&
                              !q.prompt.toLowerCase().includes(normalizedQuery) &&
                              !pickedLabels.some((lbl) =>
                                lbl.toLowerCase().includes(normalizedQuery)
                              )
                            ) {
                              return null;
                            }

                            const pickedOptions = q.options.filter((opt) =>
                              pickedIds.includes(opt.id)
                            );
                            const orderedPicked = sortSelectedBySafetyPriority(pickedOptions);
                            const isBoundary =
                              orderedPicked.length > 0 && hasHardBoundarySelection(orderedPicked);
                            const isOuterOnlyBoundary =
                              isBoundary &&
                              orderedPicked.every(
                                (opt) => !opt.isHardBoundary || opt.scopedBoundary === 'outer-only'
                              );
                            const hasPartnerBehaviorDriver = orderedPicked.some(
                              (opt) => opt.boundaryDriver === 'partner_behavior'
                            );
                            const hasRevisableBoundary =
                              !isBoundary && orderedPicked.some((opt) => opt.revisable === true);
                            const dominantTone =
                              orderedPicked.length > 0
                                ? resolveDominantToneTag(orderedPicked)
                                : undefined;
                            const primaryPartnerTip = isHusband
                              ? orderedPicked.find((opt) => Boolean(opt.partnerTip))?.partnerTip
                              : undefined;
                            const pbPartnerTip = isHusband
                              ? orderedPicked.find(
                                  (opt) => opt.boundaryDriver === 'partner_behavior' && Boolean(opt.partnerTip)
                                )?.partnerTip
                              : undefined;
                            const firstPartnerTip =
                              primaryPartnerTip && pbPartnerTip && primaryPartnerTip !== pbPartnerTip
                                ? `${primaryPartnerTip} ${pbPartnerTip}`
                                : primaryPartnerTip;
                            const suppressDare = isBoundary || hasPartnerBehaviorDriver;

                            return (
                              <div key={q.id} className="py-2.5 first:pt-1.5 text-right">
                                <p className="text-[11px] font-semibold text-[#360D21] leading-snug">
                                  <span
                                    className="tabular-nums-ar ml-1"
                                    style={{ color: activeRealm.accentHex }}
                                  >
                                    {toArabicDigits(qIdx + 1)}.
                                  </span>
                                  {q.prompt}
                                </p>
                                <p className="text-[11px] text-[#5E364A] mt-1 leading-relaxed">
                                  {pickedLabels.length > 0
                                    ? pickedLabels.join(' · ')
                                    : isHusband
                                      ? `لم تختر ${progress.partnerSnapshot.partnerName} إجابة بعد`
                                      : 'لم تُسجَّل إجابة لهذا السؤال بعد'}
                                </p>
                                {isBoundary && (
                                  <p className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-extrabold text-[#9E194D] bg-[#FFF5F9] border border-[#E0A7BE] rounded-lg px-2 py-0.5">
                                    <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                                    <span>
                                      {isOuterOnlyBoundary
                                        ? isHusband
                                          ? 'مسار لعب خارجي فقط — يُمنع الدخول'
                                          : 'حدّ خارجي محفوظ — دون دخول'
                                        : isHusband
                                          ? 'حدّ أمان حقيقي — احترام وتوقّف فوري'
                                          : 'حدّ أمان موثّق ومقدّس'}
                                    </span>
                                  </p>
                                )}
                                {isHusband && hasPartnerBehaviorDriver && (!isBoundary || isOuterOnlyBoundary) && (
                                  <p className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-bold text-[#9A3D28] bg-[#FFF4EC] border border-[#E0A78B] rounded-lg px-2 py-0.5">
                                    <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                                    <span>تنبيه إيقاع وأسلوب — تدرّج وتهيئة أطول</span>
                                  </p>
                                )}
                                {hasRevisableBoundary && (
                                  <p className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-bold text-[#6E2748] bg-[#FFF8FB] border border-[#EBC5D6] rounded-lg px-2 py-0.5">
                                    <Heart className="w-3 h-3 shrink-0" aria-hidden="true" />
                                    <span>قيد شرطي مرن قابل للمراجعة عبر الوقت</span>
                                  </p>
                                )}
                                {!isBoundary && !hasPartnerBehaviorDriver && isHusband && dominantTone === 'hesitation' && (
                                  <p className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-bold text-[#9A3D28] bg-[#FFF6EE] border border-[#E5B89E] rounded-lg px-2 py-0.5">
                                    <Heart className="w-3 h-3 shrink-0" aria-hidden="true" />
                                    <span>سرّ دافئ · مفتاح تمهيد صبور</span>
                                  </p>
                                )}
                                {firstPartnerTip && (
                                  <p className="mt-1 text-[10.5px] font-medium text-[#6B3B52] leading-snug">
                                    توجيه رفيق: {firstPartnerTip}
                                  </p>
                                )}
                                {!isHusband && !suppressDare && pickedIds.length > 0 && q.tonightMicroDare && (
                                  <p className="mt-1 text-[10.5px] font-medium text-[#9A3D28] leading-snug">
                                    خطوة الليلة: {q.tonightMicroDare}
                                  </p>
                                )}
                                {predLabels.length > 0 && (
                                  <p className="mt-1 text-[10.5px] text-[#5E364A] leading-relaxed">
                                    <span className="font-bold text-[#360D21]">
                                      {isHusband ? 'توقّعك: ' : 'توقّع الشريك: '}
                                    </span>
                                    <span>{predLabels.join(' · ')}</span>
                                    {predAlignmentLabel && (
                                      <span
                                        className={`mr-1.5 font-bold ${
                                          predAlignment === 'exact'
                                            ? 'text-[#0E7A50]'
                                            : predAlignment === 'partial'
                                              ? 'text-[#9E194D]'
                                              : 'text-[#8C3B00]'
                                        }`}
                                      >
                                        · {predAlignmentLabel}
                                      </span>
                                    )}
                                  </p>
                                )}
                                {reactionLabel && (
                                  <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#B4226A]">
                                    <Heart className="w-3 h-3 fill-current" aria-hidden="true" />
                                    <span>
                                      {isHusband
                                        ? `انطباعك: ${reactionLabel}`
                                        : `انطباع الشريك: ${reactionLabel}`}
                                    </span>
                                    {isReactionNew && (
                                      <span className="px-1.5 py-0.5 rounded-full bg-[#D6286C] text-white text-[9.5px]">
                                        جديد
                                      </span>
                                    )}
                                  </p>
                                )}
                                {pickedLabels.length > 0 && (onDiscussInChat || onSaveMemory || (!isHusband && onToggleTonightHighlight)) && (() => {
                                  const existingMem = findMatchingMemory(
                                    progress.specialMemories,
                                    {
                                      sourceKind: 'question',
                                      setId: set.id,
                                      questionId: q.id,
                                    }
                                  );
                                  const isTonightHighlighted =
                                    progress.tonightHighlight?.realmId === activeRealm.id &&
                                    progress.tonightHighlight?.setId === set.id &&
                                    progress.tonightHighlight?.questionId === q.id;
                                  const questionCardRef = {
                                    kind: 'question' as const,
                                    title: q.prompt,
                                    subtitle: pickedLabels.join(' · '),
                                    badge: `${activeRealm.title} · ${set.title}`,
                                    accentHex: activeRealm.accentHex,
                                    realmId: activeRealm.id,
                                    setId: set.id,
                                    questionId: q.id,
                                    questionNumber: qIdx + 1,
                                  };
                                  return (
                                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                      {!isHusband && onToggleTonightHighlight && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            runLocked(() => {
                                              onTapFeedback?.();
                                              onToggleTonightHighlight(activeRealm.id, set.id, q.id);
                                            })
                                          }
                                          aria-pressed={isTonightHighlighted}
                                          className={`min-h-[44px] px-3 ad-cut-chip border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 ${
                                            isTonightHighlighted
                                              ? 'bg-[#FFE7F1] border-[#D6286C] text-[#9E194D]'
                                              : 'bg-white border-[#EFCBD7] text-[#5E364A] hover:border-[#D6286C]'
                                          }`}
                                        >
                                          <Moon className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
                                          <span>
                                            {isTonightHighlighted ? 'مُهدى لليلة ✓' : 'إهداء لتوقّع الليلة'}
                                          </span>
                                        </button>
                                      )}
                                      {onDiscussInChat && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            runLocked(() => {
                                              onTapFeedback?.();
                                              const rxNote = reactionLabel
                                                ? ` (انطباع: ${reactionLabel})`
                                                : '';
                                              onDiscussInChat({
                                                text: `عن السؤال ${toArabicDigits(qIdx + 1)} في «${activeRealm.title} — ${set.title}»: ${pickedLabels.join(' · ')}${rxNote}`,
                                                cardRef: questionCardRef,
                                              });
                                            })
                                          }
                                          className="min-h-[44px] px-3 ad-cut-chip ad-surface-blush border border-[#F1AFC8] hover:border-[#D6286C] active:scale-[0.98] inline-flex items-center gap-1.5 text-[11px] font-bold text-[#9E194D] cursor-pointer transition-[border-color,transform] duration-150"
                                        >
                                          <MessageCircleHeart
                                            className="w-3.5 h-3.5 text-[#D6286C]"
                                            aria-hidden="true"
                                          />
                                          <span>مناقشة في الدردشة</span>
                                        </button>
                                      )}
                                      {onSaveMemory && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            runLocked(() => {
                                              onTapFeedback?.();
                                              if (existingMem && onDeleteMemory) {
                                                onDeleteMemory(existingMem.id);
                                                return;
                                              }
                                              onSaveMemory({
                                                id: `mem_q_${set.id}_${q.id}`,
                                                sourceKind: 'question',
                                                title: q.prompt,
                                                excerpt: pickedLabels.join(' · '),
                                                note: reactionLabel
                                                  ? `انطباع: ${reactionLabel}`
                                                  : undefined,
                                                accentHex: activeRealm.accentHex,
                                                cardRef: questionCardRef,
                                              });
                                            })
                                          }
                                          aria-pressed={Boolean(existingMem)}
                                          className={`min-h-[44px] px-3 ad-cut-chip border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 ${
                                            existingMem
                                              ? 'bg-[#D6286C] border-[#D6286C] text-white'
                                              : 'bg-white border-[#EFCBD7] text-[#5E364A] hover:border-[#D6286C]'
                                          }`}
                                        >
                                          {existingMem ? (
                                            <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                          ) : (
                                            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                                          )}
                                          <span>{existingMem ? 'موثّقة' : 'توثيق كذكرى'}</span>
                                        </button>
                                      )}
                                    </div>
                                  );
                                })()}
                              </div>
                            );
                          })}
                        </div>

                        {onEditSet && (
                          <button
                            type="button"
                            onClick={() =>
                              runLocked(() => {
                                if (isUpdatedSyncSet) {
                                  onMarkSetSeen?.(set.id);
                                }
                                onEditSet(activeRealm.id, set.id);
                              })
                            }
                            style={{
                              borderColor: activeRealm.accentHex,
                              color: activeRealm.accentHex,
                            }}
                            className="mt-2 w-full min-h-[44px] ad-cut-tile ad-surface-porcelain-soft border text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#FFF6F9] active:scale-[0.99] transition-[background-color,transform] duration-150 cursor-pointer"
                          >
                            <span>
                              {isHusband
                                ? 'عرض الأسئلة محددة باختياراتها'
                                : summary.isCompleted
                                  ? 'مراجعة البطاقات والقصاصات'
                                  : summary.answeredQuestions > 0
                                    ? 'استكمال الأسئلة المتبقية'
                                    : 'ابدئي هذا المستوى'}
                            </span>
                            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </>
  );
}
