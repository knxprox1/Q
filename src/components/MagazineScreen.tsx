import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import {
  loadMagazineContentPack,
  type LoadedMagazinePack,
} from '../data/contentPacks';
import type {
  MagazineIssue,
  MagazinePageData,
  MagazinePageKind,
} from '../data/magazineIssues';
import type { ChatDiscussInput, GameMode, GameProgress } from '../data/types';
import {
  createInitialMagazineProgress,
  toArabicDigits,
} from '../game/engine';
import { useActionLock } from '../utils/useActionLock';
import { ArtworkFrame } from './ArtworkFrame';
import { BrandMark } from './BrandMark';
import { FantasyChapterView } from './magazine/FantasyChapterView';
import {
  MagazineBranchingStorySpread,
  MagazineCovenantContractSpread,
  MagazineCoverSpread,
  MagazineCurtainSpread,
  MagazineHotspotMapSpread,
  MagazineScratchSpread,
  MagazineSensoryPanelsSpread,
  MagazineWaxSealSpread,
  MagazineXRayLensSpread,
} from './magazine/MagazinePageWidgets';
import {
  ReaderErgonomicsBar,
  type ReaderTextScale,
} from './magazine/ReaderErgonomicsBar';
import {
  ArchCrownOrnament,
  CornerRoseFiligree,
  RealmMotifIcon,
  RoseDivider,
  RoseRingProgress,
} from './RoseFiligree';

type ShelfFilter = 'all' | 'unread' | 'favorites';

const PAGE_KIND_CHAPTER_LABEL: Record<MagazinePageKind, string> = {
  cover: 'الغلاف',
  'curtain-slider': 'الستار',
  'hotspot-map': 'الخريطة',
  'wax-seal': 'الختم',
  'sensory-panels': 'اللوحات',
  'xray-lens': 'الأشعة',
  'scratch-cards': 'الخدش',
  'branching-story': 'القصة',
  'covenant-contract': 'الميثاق',
};

const TRANSFORMATION_STAGES = [
  {
    id: 'stage-1',
    numberLabel: 'المرحلة ١',
    title: 'كسر الخجل والأساطير الموروثة',
    subtitle: 'تحرّر العقل والحوض من خوف العتمة واكتشاف الخريطة الحسية',
    issueIds: ['mag-01', 'mag-02', 'mag-03'],
  },
  {
    id: 'stage-2',
    numberLabel: 'المرحلة ٢',
    title: 'الصوت، التعرّي، والتشريح العصبي',
    subtitle: 'إسقاط القناع، حرارة اللسان والهمس، وقيادة جسدكِ بوضوح',
    issueIds: ['mag-04', 'mag-05', 'mag-06'],
  },
  {
    id: 'stage-3',
    numberLabel: 'المرحلة ٣',
    title: 'إزالة الفرامل والتدرّج الواعي',
    subtitle: 'تعطيل مخاوف التوتر، حرير الأدوار، وهندسة التدرّج الآمن',
    issueIds: ['mag-07', 'mag-08', 'mag-09'],
  },
  {
    id: 'stage-4',
    numberLabel: 'المرحلة ٤',
    title: 'السيادة، التسليم الحريري، والذروة المركّبة',
    subtitle: 'السيناريو الغامر، كشف الجسد أمام النور، وانفجار التزامن الحسّي',
    issueIds: ['mag-10', 'mag-11', 'mag-12'],
  },
] as const;

function getStationLabelForPage(idx: number, totalPages: number): string {
  if (idx <= 1) return 'المحطة ١ · الوعي وكسر القيود';
  if (idx >= totalPages - 1) return 'المحطة ٣ · طقس التنفيذ والهمسة';
  return 'المحطة ٢ · التشريح والخيال الحسّي';
}

interface MagazineScreenProps {
  mode: GameMode;
  progress: GameProgress;
  initialIssueId?: string | null;
  onInitialIssueHandled?: () => void;
  onBack: () => void;
  onExploreRealms?: () => void;
  onExplorePage: (issueId: string, pageId: string, issuePageIds: readonly string[]) => void;
  onToggleFavoriteIssue: (issueId: string) => void;
  onRevealScratch: (scratchId: string) => void;
  onSelectMoodChoice: (issueId: string, choiceId: string) => void;
  onDiscussInChat?: (input: ChatDiscussInput) => void;
  onTapFeedback?: () => void;
  motionEnabled: boolean;
  transitionClassName?: string;
}

export function MagazineScreen({
  mode,
  progress,
  initialIssueId = null,
  onInitialIssueHandled,
  onBack,
  onExploreRealms,
  onExplorePage,
  onToggleFavoriteIssue,
  onRevealScratch,
  onSelectMoodChoice,
  onDiscussInChat,
  onTapFeedback,
  motionEnabled,
  transitionClassName = 'ad-anim-screen-curtain',
}: MagazineScreenProps) {
  const { runLocked } = useActionLock(350);
  const magProgress = progress.modeProgress.magazine ?? createInitialMagazineProgress();

  const [pack, setPack] = useState<LoadedMagazinePack | null>(null);
  const [activeIssueId, setActiveIssueId] = useState<string | null>(() =>
    initialIssueId && initialIssueId !== 'fantasies' ? initialIssueId : null
  );
  const [showFantasyChapter, setShowFantasyChapter] = useState<boolean>(
    () => initialIssueId === 'fantasies'
  );
  const [pageIdx, setPageIdx] = useState<number>(0);
  const [continuousIssueMode, setContinuousIssueMode] = useState<boolean>(false);
  const [readerTextScale, setReaderTextScale] = useState<ReaderTextScale>('md');
  const [scrollProgressPct, setScrollProgressPct] = useState<number>(0);
  const [shelfFilter, setShelfFilter] = useState<ShelfFilter>('all');
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const continuousDispatchedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    void loadMagazineContentPack().then((loaded) => {
      if (active) setPack(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (initialIssueId === 'fantasies') {
      setShowFantasyChapter(true);
      setActiveIssueId(null);
      setPageIdx(0);
      setContinuousIssueMode(false);
      onInitialIssueHandled?.();
      return;
    }
    if (initialIssueId) {
      setShowFantasyChapter(false);
      setActiveIssueId(initialIssueId);
      setPageIdx(0);
      setContinuousIssueMode(false);
      onInitialIssueHandled?.();
    }
  }, [initialIssueId, onInitialIssueHandled]);

  const issues = useMemo(() => pack?.issues ?? [], [pack]);
  const fantasyChapters = useMemo(() => pack?.fantasyChapters ?? [], [pack]);
  const activeIssue: MagazineIssue | null = useMemo(
    () => (activeIssueId ? issues.find((i) => i.id === activeIssueId) ?? null : null),
    [issues, activeIssueId]
  );

  const activePage = activeIssue ? activeIssue.pages[pageIdx] ?? activeIssue.pages[0] : null;

  // Scroll reader top when page changes & track explored spread
  useEffect(() => {
    if (!activeIssue || !activePage || continuousIssueMode) return;
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    if (!magProgress.exploredPageIds.includes(activePage.id)) {
      onExplorePage(
        activeIssue.id,
        activePage.id,
        activeIssue.pages.map((p) => p.id)
      );
    }
  }, [activeIssue, activePage, continuousIssueMode, magProgress.exploredPageIds, onExplorePage]);

  // Mark all pages explored cleanly when continuous issue reading mode is enabled
  useEffect(() => {
    if (!activeIssue || !continuousIssueMode) return;
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    const issuePageIds = activeIssue.pages.map((p) => p.id);
    for (const pg of activeIssue.pages) {
      if (
        !magProgress.exploredPageIds.includes(pg.id) &&
        !continuousDispatchedRef.current.has(pg.id)
      ) {
        continuousDispatchedRef.current.add(pg.id);
        onExplorePage(activeIssue.id, pg.id, issuePageIds);
      }
    }
  }, [activeIssue, continuousIssueMode, magProgress.exploredPageIds, onExplorePage]);

  useEffect(() => {
    if (showFantasyChapter) {
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [showFantasyChapter]);

  const handleOpenIssue = useCallback(
    (issueId: string, startPage = 0) => {
      onTapFeedback?.();
      setShowFantasyChapter(false);
      setActiveIssueId(issueId);
      setPageIdx(startPage);
      setContinuousIssueMode(false);
    },
    [onTapFeedback]
  );

  const handleHeaderBack = () => {
    onTapFeedback?.();
    if (showFantasyChapter) {
      setShowFantasyChapter(false);
      return;
    }
    if (activeIssue) {
      setActiveIssueId(null);
      setPageIdx(0);
      setContinuousIssueMode(false);
      return;
    }
    onBack();
  };

  const nextIssue = useMemo(() => {
    if (!activeIssue || issues.length === 0) return null;
    const idx = issues.findIndex((i) => i.id === activeIssue.id);
    return idx >= 0 && idx + 1 < issues.length ? issues[idx + 1] : null;
  }, [activeIssue, issues]);

  const exploredSet = useMemo(
    () => new Set(magProgress.exploredPageIds),
    [magProgress.exploredPageIds]
  );
  const completedSet = useMemo(
    () => new Set(magProgress.completedIssueIds),
    [magProgress.completedIssueIds]
  );
  const favoriteSet = useMemo(
    () => new Set(magProgress.favoriteIssueIds),
    [magProgress.favoriteIssueIds]
  );

  const totalPagesCount = useMemo(
    () => issues.reduce((sum, item) => sum + item.pages.length, 0),
    [issues]
  );
  const overallExploredPct =
    totalPagesCount > 0
      ? Math.round((magProgress.exploredPageIds.length / totalPagesCount) * 100)
      : 0;

  const featuredIssue = useMemo(() => {
    if (issues.length === 0) return null;
    return issues.find((item) => !completedSet.has(item.id)) ?? issues[0];
  }, [issues, completedSet]);

  const featuredStage = useMemo(() => {
    if (!featuredIssue) return null;
    return (
      TRANSFORMATION_STAGES.find((st) =>
        (st.issueIds as readonly string[]).includes(featuredIssue.id)
      ) ?? null
    );
  }, [featuredIssue]);

  const filteredIssues = useMemo(() => {
    if (shelfFilter === 'favorites') {
      return issues.filter((item) => favoriteSet.has(item.id));
    }
    if (shelfFilter === 'unread') {
      return issues.filter((item) => !completedSet.has(item.id));
    }
    return issues;
  }, [issues, shelfFilter, favoriteSet, completedSet]);

  const activeAccent = activeIssue?.accentHex ?? mode.accentHex;

  const renderSpread = (page: MagazinePageData, issue: MagazineIssue) => {
    const issueHex = issue.accentHex;
    switch (page.kind) {
      case 'cover':
        return (
          <MagazineCoverSpread
            issue={issue}
            page={page}
            isCompleted={completedSet.has(issue.id)}
            hideStartButton={continuousIssueMode}
            onStartReading={() => {
              onTapFeedback?.();
              setPageIdx(1);
            }}
          />
        );
      case 'curtain-slider':
        return (
          <MagazineCurtainSpread
            page={page}
            accentHex={issueHex}
            motionEnabled={motionEnabled}
          />
        );
      case 'hotspot-map':
        return (
          <MagazineHotspotMapSpread
            page={page}
            accentHex={issueHex}
            onTapFeedback={onTapFeedback}
          />
        );
      case 'wax-seal':
        return (
          <MagazineWaxSealSpread
            issueTitle={issue.title}
            accentHex={issueHex}
            page={page}
            motionEnabled={motionEnabled}
            onDiscussWhisper={
              onDiscussInChat
                ? (whisperText, title, hex) =>
                    onDiscussInChat({
                      text: whisperText,
                      cardRef: {
                        kind: 'magazine',
                        title,
                        subtitle: whisperText,
                        badge: issue.numberArabic,
                        accentHex: hex,
                        modeId: 'mode-magazine',
                        itemId: issue.id,
                      },
                    })
                : undefined
            }
            onTapFeedback={onTapFeedback}
          />
        );
      case 'sensory-panels':
        return (
          <MagazineSensoryPanelsSpread
            page={page}
            accentHex={issueHex}
            selectedMoodId={magProgress.moodChoicesByIssue?.[issue.id]}
            onSelectMoodChoice={(choiceId) => onSelectMoodChoice(issue.id, choiceId)}
            onTapFeedback={onTapFeedback}
          />
        );
      case 'xray-lens':
        return (
          <MagazineXRayLensSpread page={page} onTapFeedback={onTapFeedback} />
        );
      case 'scratch-cards':
        return (
          <MagazineScratchSpread
            issueTitle={issue.title}
            accentHex={issueHex}
            page={page}
            revealedScratchIds={magProgress.revealedScratchIds ?? []}
            onRevealScratch={onRevealScratch}
            onDiscussWhisper={
              onDiscussInChat
                ? (whisperText, title, hex) =>
                    onDiscussInChat({
                      text: whisperText,
                      cardRef: {
                        kind: 'magazine',
                        title,
                        subtitle: whisperText,
                        badge: issue.numberArabic,
                        accentHex: hex,
                        modeId: 'mode-magazine',
                        itemId: issue.id,
                      },
                    })
                : undefined
            }
            onTapFeedback={onTapFeedback}
          />
        );
      case 'branching-story':
        return (
          <MagazineBranchingStorySpread
            issueTitle={issue.title}
            page={page}
            accentHex={issueHex}
            motionEnabled={motionEnabled}
            selectedEndingId={magProgress.moodChoicesByIssue?.[issue.id]}
            onReachEnding={(nodeId) => onSelectMoodChoice(issue.id, nodeId)}
            onDiscussWhisper={
              onDiscussInChat
                ? (whisperText, title, hex) =>
                    onDiscussInChat({
                      text: whisperText,
                      cardRef: {
                        kind: 'magazine',
                        title,
                        subtitle: whisperText,
                        badge: issue.numberArabic,
                        accentHex: hex,
                        modeId: 'mode-magazine',
                        itemId: issue.id,
                      },
                    })
                : undefined
            }
            onTapFeedback={onTapFeedback}
          />
        );
      case 'covenant-contract':
        return (
          <MagazineCovenantContractSpread
            issueTitle={issue.title}
            accentHex={issueHex}
            page={page}
            selectedRoleId={magProgress.moodChoicesByIssue?.[issue.id]}
            motionEnabled={motionEnabled}
            onSealCovenant={(roleId) => onSelectMoodChoice(issue.id, roleId)}
            onDiscussWhisper={
              onDiscussInChat
                ? (whisperText, title, hex) =>
                    onDiscussInChat({
                      text: whisperText,
                      cardRef: {
                        kind: 'magazine',
                        title,
                        subtitle: whisperText,
                        badge: issue.numberArabic,
                        accentHex: hex,
                        modeId: 'mode-magazine',
                        itemId: issue.id,
                      },
                    })
                : undefined
            }
            onTapFeedback={onTapFeedback}
          />
        );
    }
  };

  const renderIssueCard = (issue: MagazineIssue) => {
    const exploredInIssue = issue.pages.filter((p) => exploredSet.has(p.id)).length;
    const pct = Math.round((exploredInIssue / issue.pages.length) * 100);
    const isDone = completedSet.has(issue.id);
    const isFav = favoriteSet.has(issue.id);

    return (
      <article
        key={issue.id}
        className="relative overflow-hidden ad-cut-tile ad-surface-porcelain border border-[#F1CEDB] shadow-[0_8px_20px_rgba(148,22,74,0.09)] flex flex-col"
      >
        <div className="relative w-full aspect-[4/4.2] overflow-hidden bg-[#2A0817]">
          <ArtworkFrame
            src={issue.coverSrc}
            alt={issue.title}
            accentHex={issue.accentHex}
            motif={issue.motif}
            variant="thumb"
            loading="lazy"
            className="w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#240716]/90 via-[#240716]/20 to-[#240716]/30"
          />

          <div className="absolute top-2 inset-x-2 flex items-center justify-between">
            <span className="text-[10.5px] font-bold text-[#FFE0D4] drop-shadow">
              {issue.numberArabic}
            </span>
            <button
              type="button"
              onClick={() => {
                onTapFeedback?.();
                onToggleFavoriteIssue(issue.id);
              }}
              aria-pressed={isFav}
              aria-label={
                isFav
                  ? `إزالة ${issue.title} من المفضلة`
                  : `تفضيل ${issue.title}`
              }
              className={`min-w-[44px] min-h-[44px] -m-1.5 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                isFav ? 'text-[#FF9AC2]' : 'text-[#FFF4F8]/85 hover:text-white'
              }`}
            >
              {isFav ? (
                <BookmarkCheck className="w-4 h-4 drop-shadow" aria-hidden="true" />
              ) : (
                <Bookmark className="w-4 h-4 drop-shadow" aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="absolute bottom-2 inset-x-2.5 flex items-end justify-between gap-1">
            {isDone ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#FFE0D4]">
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                <span>مكتمل</span>
              </span>
            ) : (
              <span className="text-[10px] font-semibold text-[#FFD5E4] truncate">
                {issue.themeTag}
              </span>
            )}
            <span
              dir="ltr"
              className="font-display-en text-base font-bold text-[#FFE0D4] leading-none shrink-0"
            >
              {issue.romanNumeral}
            </span>
          </div>
        </div>

        <div className="flex-1 p-2.5 flex flex-col justify-between gap-2 text-right">
          <h3 className="font-display-ar text-[14px] font-bold text-[#360D21] leading-snug line-clamp-2 [text-wrap:balance]">
            {issue.title}
          </h3>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold text-[#5E364A] tabular-nums-ar">
              <span>
                {toArabicDigits(exploredInIssue)}/{toArabicDigits(issue.pages.length)}
              </span>
              <span style={{ color: issue.accentHex }}>
                {toArabicDigits(pct)}٪
              </span>
            </div>
            <div className="h-1 w-full rounded-full bg-[#FAD0E0] overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-300"
                style={{
                  width: `${pct}%`,
                  backgroundColor: issue.accentHex,
                }}
              />
            </div>

            <button
              type="button"
              onClick={() =>
                runLocked(() => {
                  const firstUnreadIdx = issue.pages.findIndex(
                    (p) => !exploredSet.has(p.id)
                  );
                  handleOpenIssue(
                    issue.id,
                    exploredInIssue > 0 && !isDone && firstUnreadIdx >= 0
                      ? firstUnreadIdx
                      : 0
                  );
                })
              }
              style={{
                backgroundImage: `linear-gradient(135deg, ${issue.accentHex} 0%, #8E184B 100%)`,
              }}
              className="w-full min-h-[44px] ad-cut-chip text-white text-[11.5px] font-bold flex items-center justify-center gap-1 shadow-[0_6px_14px_rgba(180,34,106,0.2)] active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
            >
              <span>
                {exploredInIssue > 0 && !isDone
                  ? 'متابعة التصفّح'
                  : 'تصفّح العدد'}
              </span>
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <section
      className={`flex-1 min-h-0 flex flex-col justify-between overflow-hidden ${
        motionEnabled ? transitionClassName : ''
      }`}
      aria-label="المجلة المصوّرة"
    >
      {/* Top Editorial Header */}
      <header className="shrink-0 px-3 sm:px-4 pt-safe ad-top-scrim">
        <div className="grid grid-cols-[minmax(5.5rem,1fr)_auto_minmax(5.5rem,1fr)] items-center gap-1 min-h-[44px]">
          <div className="justify-self-start flex items-center">
            <button
              type="button"
              onClick={handleHeaderBack}
              aria-label={
                showFantasyChapter || activeIssue
                  ? 'العودة لرف المجلة'
                  : 'العودة لأنماط اللعبة'
              }
              className="shrink-0 min-w-[44px] min-h-[44px] rounded-full ad-keycap border border-[#EFCBD7] flex items-center justify-center text-[#360D21] hover:text-[#D6286C] active:scale-95 transition-[color,transform] duration-150 cursor-pointer"
            >
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center justify-center min-w-0">
            <BrandMark />
          </div>

          <div className="justify-self-end flex items-center">
            {activeIssue ? (
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  onToggleFavoriteIssue(activeIssue.id);
                }}
                aria-pressed={favoriteSet.has(activeIssue.id)}
                aria-label={
                  favoriteSet.has(activeIssue.id)
                    ? `إزالة ${activeIssue.title} من المفضلة`
                    : `حفظ ${activeIssue.title} في المفضلة`
                }
                className={`min-w-[44px] min-h-[44px] rounded-full border flex items-center justify-center cursor-pointer transition-colors ${
                  favoriteSet.has(activeIssue.id)
                    ? 'bg-[#D6286C] border-[#D6286C] text-white shadow-[0_6px_16px_rgba(214,40,108,0.28)]'
                    : 'ad-keycap border-[#EFCBD7] text-[#5E364A] hover:text-[#D6286C]'
                }`}
              >
                {favoriteSet.has(activeIssue.id) ? (
                  <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Bookmark className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            ) : (
              <span className="w-[44px] h-[44px]" aria-hidden="true" />
            )}
          </div>
        </div>

        <div
          aria-hidden="true"
          className="mt-1 h-[2px] w-full bg-[#D6286C]/15 overflow-hidden rounded-full"
        >
          {(activeIssue || showFantasyChapter) && (
            <div
              className="h-full transition-[width] duration-150"
              style={{
                width: `${scrollProgressPct}%`,
                backgroundColor: activeAccent,
              }}
            />
          )}
        </div>
      </header>

      {/* Main Scrollable Content */}
      <div
        ref={scrollContainerRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          const maxScroll = el.scrollHeight - el.clientHeight;
          if (maxScroll <= 16) {
            setScrollProgressPct(0);
            return;
          }
          setScrollProgressPct(
            Math.max(0, Math.min(100, Math.round((el.scrollTop / maxScroll) * 100)))
          );
        }}
        className="flex-1 min-h-0 overflow-y-auto ad-no-scrollbar px-4 sm:px-5 py-3 flex flex-col gap-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        {!pack ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-2.5 py-12 text-center">
            <span className="w-8 h-8 rounded-full border-2 border-[#F1AFC8] border-t-[#D6286C] animate-spin" />
            <span className="text-xs font-semibold text-[#5E364A]">
              جارٍ تحضير صفحات المجلة...
            </span>
          </div>
        ) : showFantasyChapter ? (
          <FantasyChapterView
            chapters={fantasyChapters}
            moodChoicesByIssue={magProgress.moodChoicesByIssue}
            textScale={readerTextScale}
            onChangeTextScale={setReaderTextScale}
            onToggleFavoriteScene={(sceneId) => {
              const key = `fantasy-fav-${sceneId}`;
              const currentlyFav = magProgress.moodChoicesByIssue?.[key] === '1';
              onSelectMoodChoice(key, currentlyFav ? '0' : '1');
            }}
            onMarkSceneExplored={(sceneId) => {
              onSelectMoodChoice(`fantasy-seen-${sceneId}`, '1');
            }}
            onDiscussInChat={onDiscussInChat}
            onBackToMagazineShelf={() => {
              onTapFeedback?.();
              setShowFantasyChapter(false);
            }}
            onTapFeedback={onTapFeedback}
            motionEnabled={motionEnabled}
          />
        ) : !activeIssue ? (
          /* EDITORIAL 4-STAGE JOURNEY SHELF */
          <div className="flex flex-col gap-4">
            {/* Editorial Publication Masthead */}
            <div className="pt-1 pb-0.5 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1 text-right">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#9E194D]">
                    <span style={{ color: mode.accentHex }}>
                      <RealmMotifIcon motif={mode.motif} className="w-4 h-4" />
                    </span>
                    <span>{mode.statusLabel}</span>
                    <span aria-hidden="true" className="opacity-45">·</span>
                    <span className="tabular-nums-ar">٤ مراحل · {toArabicDigits(issues.length)} أعداد</span>
                  </div>
                  <h1 className="font-display-ar text-2xl font-extrabold text-[#360D21] leading-tight mt-0.5 [text-wrap:balance]">
                    {mode.title}
                  </h1>
                </div>

                <RoseRingProgress
                  percent={overallExploredPct}
                  size={56}
                  strokeWidth={4.5}
                  accentHex={mode.accentHex}
                  label={`${toArabicDigits(overallExploredPct)}٪`}
                />
              </div>

              <p className="text-xs text-[#5E364A] leading-relaxed">
                مساحتكِ السرية المتكاملة المكتوبة لكِ وحدكِ بلا أسئلة ولا اختبارات: رحلة من أربع مراحل متصاعدة تفكّك القيود، تشرح أعصاب جسدكِ، وتفتح أمامكِ باب خيالاتٍ مصوّر يقودكِ من التحفّظ إلى الجرأة المشتعلة في غرفتكِ.
              </p>

              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#7B1E48] pt-2 border-t border-[#D6286C]/15 tabular-nums-ar">
                <span>
                  أعداد مكتملة: {toArabicDigits(magProgress.completedIssueIds.length)} من{' '}
                  {toArabicDigits(issues.length)}
                </span>
                <span>
                  صفحات مستكشفة: {toArabicDigits(magProgress.exploredPageIds.length)} /{' '}
                  {toArabicDigits(totalPagesCount)}
                </span>
              </div>
            </div>

            {/* Dedicated Portal Card: Marital Fantasy Chapter */}
            {fantasyChapters.length > 0 && (
              <article className="relative overflow-hidden ad-cut-card border border-[#E89CB7] ad-surface-porcelain shadow-[0_12px_28px_rgba(148,22,74,0.12)] flex flex-col">
                <div className="relative w-full aspect-[16/8] overflow-hidden bg-[#240615]">
                  <ArtworkFrame
                    src="/src/assets/images/fantasy_mirror_glow_1796201160080.jpg"
                    alt="باب الخيالات الزوجية المصوّرة"
                    accentHex="#C41D5F"
                    variant="full"
                    className="w-full h-full object-cover object-center"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#240615]/92 via-[#240615]/40 to-[#240615]/30"
                  />
                  <div className="absolute top-2.5 inset-x-3.5 flex items-center justify-between text-[11px] font-bold text-[#FFE0D4]">
                    <span>باب خاص متكامل · بلا أسئلة</span>
                    <span className="tabular-nums-ar">
                      {toArabicDigits(fantasyChapters.length)} فصول ·{' '}
                      {toArabicDigits(
                        fantasyChapters.reduce((acc, ch) => acc + ch.scenes.length, 0)
                      )}{' '}
                      صورة خيالية
                    </span>
                  </div>
                  <div className="absolute bottom-2.5 inset-x-3.5 text-right">
                    <h2 className="font-display-ar text-lg font-extrabold text-white leading-snug drop-shadow [text-wrap:balance]">
                      باب الخيالات الزوجية المصوّرة
                    </h2>
                  </div>
                </div>
                <div className="p-3.5 flex items-center justify-between gap-3 text-right">
                  <p className="text-[11.5px] text-[#5E364A] leading-relaxed flex-1">
                    مشاهد سردية وبصرية متصلة موجهة لكِ وحدكِ داخل غرفتكِ مع زوجكِ: من التعرّي الواثق واللسان والزيت إلى العمق والتناغم المزدوج والختام الدافئ.
                  </p>
                  <button
                    type="button"
                    onClick={() => runLocked(() => {
                      onTapFeedback?.();
                      setShowFantasyChapter(true);
                    })}
                    style={{
                      backgroundImage: 'linear-gradient(135deg, #C41D5F 0%, #8E184B 100%)',
                    }}
                    className="shrink-0 min-h-[44px] px-4 ad-cut-tile text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-[0_8px_18px_rgba(180,34,106,0.24)] active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>فتح باب الخيالات</span>
                  </button>
                </div>
              </article>
            )}

            {/* Editorial Shelf Filter Bar */}
            <div
              role="tablist"
              aria-label="تصفية أعداد المجلة"
              className="grid grid-cols-3 gap-1.5 p-1 ad-cut-tile ad-surface-porcelain-soft border border-[#F1CEDB]"
            >
              {(
                [
                  { id: 'all', label: `الكل (${toArabicDigits(issues.length)})` },
                  {
                    id: 'unread',
                    label: `متبقية (${toArabicDigits(issues.length - completedSet.size)})`,
                  },
                  { id: 'favorites', label: `المفضلة (${toArabicDigits(favoriteSet.size)})` },
                ] as const
              ).map((tab) => {
                const selected = shelfFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => {
                      onTapFeedback?.();
                      setShelfFilter(tab.id);
                    }}
                    className={`min-h-[40px] px-2 ad-cut-chip text-[11.5px] font-bold transition-colors cursor-pointer whitespace-nowrap tabular-nums-ar ${
                      selected
                        ? 'bg-[#D6286C] text-white shadow-[0_4px_12px_rgba(214,40,108,0.22)]'
                        : 'text-[#5E364A] hover:text-[#360D21]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {shelfFilter === 'all' && featuredIssue ? (
              <div className="flex flex-col gap-5">
                {/* TIER 1: Crowned Current Step Spotlight */}
                {(() => {
                  const exploredInIssue = featuredIssue.pages.filter((p) =>
                    exploredSet.has(p.id)
                  ).length;
                  const pct = Math.round((exploredInIssue / featuredIssue.pages.length) * 100);
                  const isDone = completedSet.has(featuredIssue.id);
                  const isFav = favoriteSet.has(featuredIssue.id);

                  return (
                    <div className="flex flex-col">
                      <ArchCrownOrnament color={featuredIssue.accentHex} />
                      <article className="relative overflow-hidden ad-cut-card ad-surface-porcelain border border-[#EFCBD7] shadow-[0_14px_32px_rgba(148,22,74,0.13)] flex flex-col">
                        <div className="relative w-full aspect-[16/10] overflow-hidden bg-[#2A0817]">
                          <ArtworkFrame
                            src={featuredIssue.coverSrc}
                            alt={featuredIssue.title}
                            accentHex={featuredIssue.accentHex}
                            motif={featuredIssue.motif}
                            variant="full"
                            className="w-full h-full object-cover object-center"
                          />
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 bg-gradient-to-t from-[#240716]/90 via-[#240716]/25 to-[#240716]/35"
                          />

                          <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold tracking-wide text-[#FFE0D4] drop-shadow">
                              {featuredIssue.numberArabic} · خطوتكِ الحالية{featuredStage ? ` (${featuredStage.numberLabel})` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                onTapFeedback?.();
                                onToggleFavoriteIssue(featuredIssue.id);
                              }}
                              aria-pressed={isFav}
                              aria-label={
                                isFav
                                  ? `إزالة ${featuredIssue.title} من المفضلة`
                                  : `تفضيل ${featuredIssue.title}`
                              }
                              className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center cursor-pointer transition-colors border ${
                                isFav
                                  ? 'bg-[#D6286C] border-[#FFD0E2]/70 text-white'
                                  : 'bg-[#240716]/65 border-white/25 text-[#FFF4F8] hover:bg-[#3A0C24]/80'
                              }`}
                            >
                              {isFav ? (
                                <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                <Bookmark className="w-4 h-4" aria-hidden="true" />
                              )}
                            </button>
                          </div>

                          <div className="absolute bottom-3 inset-x-4 flex items-end justify-between gap-3 text-right">
                            <div className="min-w-0">
                              <span className="text-[11px] font-bold text-[#FFC8DC] block">
                                {featuredIssue.themeTag}
                              </span>
                              <h2 className="font-display-ar text-xl font-extrabold text-white leading-snug drop-shadow [text-wrap:balance]">
                                {featuredIssue.title}
                              </h2>
                            </div>
                            <span
                              dir="ltr"
                              className="font-display-en text-2xl font-bold text-[#FFE0D4] leading-none shrink-0 drop-shadow"
                            >
                              {featuredIssue.romanNumeral}
                            </span>
                          </div>
                        </div>

                        <div className="relative p-4 flex flex-col gap-3 text-right">
                          <CornerRoseFiligree
                            position="bottom-left"
                            color={featuredIssue.accentHex}
                            className="opacity-25"
                          />
                          <p className="text-xs text-[#5E364A] leading-relaxed">
                            {featuredIssue.subtitle}
                          </p>

                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between text-[11px] font-bold text-[#5E364A] tabular-nums-ar">
                              <span className="inline-flex items-center gap-1.5">
                                {isDone && (
                                  <CheckCircle2
                                    className="w-3.5 h-3.5 text-[#9E194D]"
                                    aria-hidden="true"
                                  />
                                )}
                                <span>
                                  {toArabicDigits(exploredInIssue)} من{' '}
                                  {toArabicDigits(featuredIssue.pages.length)} صفحات
                                </span>
                              </span>
                              <span style={{ color: featuredIssue.accentHex }}>
                                {toArabicDigits(pct)}٪
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-[#FAD0E0] overflow-hidden">
                              <div
                                className="h-full rounded-full transition-[width] duration-300"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: featuredIssue.accentHex,
                                }}
                              />
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              runLocked(() => {
                                const firstUnreadIdx = featuredIssue.pages.findIndex(
                                  (p) => !exploredSet.has(p.id)
                                );
                                handleOpenIssue(
                                  featuredIssue.id,
                                  exploredInIssue > 0 && !isDone && firstUnreadIdx >= 0
                                    ? firstUnreadIdx
                                    : 0
                                );
                              })
                            }
                            style={{
                              backgroundImage: `linear-gradient(135deg, ${featuredIssue.accentHex} 0%, #8E184B 100%)`,
                            }}
                            className={`w-full min-h-[46px] ad-cut-tile text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-[0_10px_22px_rgba(180,34,106,0.25)] active:scale-[0.98] transition-transform cursor-pointer ${
                              motionEnabled ? 'ad-shimmer-btn' : ''
                            }`}
                          >
                            <span>
                              {exploredInIssue > 0 && !isDone
                                ? 'متابعة التصفّح'
                                : 'تصفّح العدد'}
                            </span>
                            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </article>
                    </div>
                  );
                })()}

                {/* TIER 2: 4 Progressive Transformation Stages */}
                {TRANSFORMATION_STAGES.map((stage) => {
                  const stageIssuesAll = stage.issueIds
                    .map((id) => issues.find((iss) => iss.id === id))
                    .filter((iss): iss is MagazineIssue => Boolean(iss));
                  const stageCards = stageIssuesAll.filter((iss) => iss.id !== featuredIssue.id);
                  if (stageCards.length === 0) return null;
                  const stageDone = stageIssuesAll.filter((iss) => completedSet.has(iss.id)).length;

                  return (
                    <section key={stage.id} className="flex flex-col gap-2.5 text-right">
                      <div className="flex flex-col gap-1 border-b border-[#D6286C]/15 pb-2">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#9E194D] tabular-nums-ar">
                          <span>{stage.numberLabel}</span>
                          <span>
                            {toArabicDigits(stageDone)} من {toArabicDigits(stageIssuesAll.length)} مكتمل
                          </span>
                        </div>
                        <h3 className="font-display-ar text-base font-extrabold text-[#360D21] leading-snug [text-wrap:balance]">
                          {stage.title}
                        </h3>
                        <p className="text-[11.5px] text-[#5E364A] leading-relaxed">
                          {stage.subtitle}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        {stageCards.map((issue) => renderIssueCard(issue))}
                      </div>
                    </section>
                  );
                })}
              </div>
            ) : filteredIssues.length === 0 ? (
              <div className="ad-cut-card ad-surface-porcelain border border-[#F1CEDB] p-6 text-center flex flex-col items-center gap-2.5">
                <span className="font-display-ar text-base font-bold text-[#360D21]">
                  {shelfFilter === 'favorites'
                    ? 'لم تحفظي عدداً في المفضلة بعد'
                    : 'أتممتِ جميع الأعداد الاثني عشر بتألّق'}
                </span>
                <p className="text-xs text-[#5E364A] leading-relaxed max-w-xs">
                  {shelfFilter === 'favorites'
                    ? 'اضغطي على أيقونة الإشارة المرجعية فوق أي عدد لحفظه هنا للعودة السريعة.'
                    : 'يمكنكِ إعادة تصفّح أي عدد متى شئتِ أو الانتقال لاختبار التناغم في نمط الأسئلة.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onTapFeedback?.();
                    setShelfFilter('all');
                  }}
                  className="min-h-[44px] px-5 ad-cut-tile ad-keycap border border-[#EFCBD7] text-xs font-bold text-[#360D21] cursor-pointer"
                >
                  عرض جميع الأعداد
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {filteredIssues.map((issue) => renderIssueCard(issue))}
              </div>
            )}
          </div>
        ) : (
          /* ISSUE READER VIEW (Supports Page-by-Page & Unbroken Continuous Flow) */
          <div className={`flex flex-col gap-3.5 ad-reader-scale-${readerTextScale}`}>
            {/* Editorial Issue Chapter Rail & Ergonomics */}
            <div className="ad-cut-tile ad-surface-porcelain border border-[#F1CEDB] px-3 py-2.5 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#360D21] truncate">
                  {activeIssue.numberArabic} · {activeIssue.title}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onTapFeedback?.();
                    setContinuousIssueMode((prev) => !prev);
                  }}
                  className="shrink-0 min-h-[36px] px-2.5 ad-cut-chip ad-keycap border border-[#E89CB7] text-[11px] font-bold text-[#9E194D] hover:text-[#360D21] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{continuousIssueMode ? 'تصفّح صفحة بصفحة' : 'قراءة العدد متصلاً'}</span>
                </button>
              </div>

              <ReaderErgonomicsBar
                textScale={readerTextScale}
                onChangeTextScale={setReaderTextScale}
                accentHex={activeAccent}
                onTapFeedback={onTapFeedback}
              />

              {!continuousIssueMode && (
                <>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#7B1E48] tabular-nums-ar">
                    <span>{getStationLabelForPage(pageIdx, activeIssue.pages.length)}</span>
                    <span style={{ color: activeAccent }}>
                      صفحة {toArabicDigits(pageIdx + 1)} / {toArabicDigits(activeIssue.pages.length)}
                    </span>
                  </div>

                  <div
                    className="flex items-center gap-1.5 overflow-x-auto ad-no-scrollbar pb-0.5"
                    role="tablist"
                    aria-label="صفحات العدد"
                  >
                    {activeIssue.pages.map((pg, idx) => {
                      const isCurrent = idx === pageIdx;
                      const isVisited = exploredSet.has(pg.id);
                      const chapterName = PAGE_KIND_CHAPTER_LABEL[pg.kind];
                      return (
                        <button
                          key={pg.id}
                          type="button"
                          role="tab"
                          aria-selected={isCurrent}
                          aria-label={`صفحة ${toArabicDigits(idx + 1)}: ${chapterName}`}
                          onClick={() => {
                            onTapFeedback?.();
                            setPageIdx(idx);
                          }}
                          style={isCurrent ? { backgroundColor: activeAccent } : undefined}
                          className={`min-h-[38px] px-2.5 shrink-0 ad-cut-chip text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap tabular-nums-ar ${
                            isCurrent
                              ? 'text-white shadow-[0_4px_12px_rgba(214,40,108,0.22)]'
                              : isVisited
                                ? 'ad-keycap border border-[#E89CB7] text-[#360D21]'
                                : 'ad-surface-porcelain-soft border border-[#F1CEDB] text-[#5E364A]'
                          }`}
                        >
                          <span>{toArabicDigits(idx + 1)}.</span>
                          <span>{chapterName}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {continuousIssueMode ? (
              /* Unbroken Cohesive Reading Flow for the Entire Issue */
              <div className="flex flex-col gap-5">
                {activeIssue.pages.map((pg, idx) => {
                  const prevStation =
                    idx > 0
                      ? getStationLabelForPage(idx - 1, activeIssue.pages.length)
                      : null;
                  const station = getStationLabelForPage(idx, activeIssue.pages.length);
                  const showStationBanner = station !== prevStation;
                  return (
                    <div key={pg.id} className="flex flex-col gap-2.5">
                      {showStationBanner && (
                        <div className="flex items-center gap-2 pt-1 text-[11.5px] font-extrabold text-[#9E194D]">
                          <span className="shrink-0">{station}</span>
                          <RoseDivider color={activeAccent} />
                        </div>
                      )}
                      {renderSpread(pg, activeIssue)}
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Single Active Spread with Page-Turn Motion */
              <div
                key={activePage?.id}
                className={motionEnabled ? 'ad-anim-content-swap' : undefined}
              >
                {activePage && renderSpread(activePage, activeIssue)}
              </div>
            )}

            {/* End-of-Issue Completion Bridge */}
            {(continuousIssueMode || pageIdx === activeIssue.pages.length - 1) && (
              <div className="ad-cut-card ad-surface-blush border border-[#E89CB7] p-4 flex flex-col gap-2.5 text-center">
                <RoseDivider color={activeAccent} />
                <p className="font-display-ar text-base font-bold text-[#360D21]">
                  اكتمل {activeIssue.numberArabic}: «{activeIssue.title}»
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {nextIssue ? (
                    <button
                      type="button"
                      onClick={() => handleOpenIssue(nextIssue.id, 0)}
                      style={{
                        backgroundImage: `linear-gradient(135deg, ${nextIssue.accentHex} 0%, #8E184B 100%)`,
                      }}
                      className="flex-1 min-w-[160px] min-h-[46px] px-4 ad-cut-tile text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_8px_18px_rgba(180,34,106,0.22)]"
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>العدد التالي: {nextIssue.title}</span>
                    </button>
                  ) : (
                    onExploreRealms && (
                      <button
                        type="button"
                        onClick={() => {
                          onTapFeedback?.();
                          onExploreRealms();
                        }}
                        className="flex-1 min-w-[160px] min-h-[46px] px-4 ad-cut-tile bg-gradient-to-l from-[#D6286C] to-[#8E184B] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_8px_18px_rgba(180,34,106,0.22)]"
                      >
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>انتقلي الآن لنمط الأسئلة</span>
                      </button>
                    )
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onTapFeedback?.();
                      setActiveIssueId(null);
                      setPageIdx(0);
                      setContinuousIssueMode(false);
                    }}
                    className="min-h-[46px] px-4 ad-cut-tile ad-keycap border border-[#EFCBD7] text-[#360D21] text-xs font-bold cursor-pointer"
                  >
                    كل الأعداد
                  </button>
                </div>
              </div>
            )}

            {/* Page Navigation Footer */}
            {!continuousIssueMode ? (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={pageIdx === 0}
                  onClick={() => {
                    onTapFeedback?.();
                    setPageIdx((p) => Math.max(0, p - 1));
                  }}
                  className="min-h-[48px] px-4 ad-cut-tile ad-keycap border border-[#EFCBD7] text-[#360D21] disabled:opacity-40 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  <span>السابقة</span>
                </button>

                {pageIdx < activeIssue.pages.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      onTapFeedback?.();
                      setPageIdx((p) => Math.min(activeIssue.pages.length - 1, p + 1));
                    }}
                    style={{
                      backgroundImage: `linear-gradient(135deg, ${activeAccent} 0%, #8E184B 100%)`,
                    }}
                    className="flex-1 min-h-[48px] px-4 ad-cut-tile text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-[0_8px_20px_rgba(214,40,108,0.25)] active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    <span>الصفحة التالية</span>
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onTapFeedback?.();
                      setActiveIssueId(null);
                      setPageIdx(0);
                      setContinuousIssueMode(false);
                    }}
                    style={{
                      backgroundImage: 'linear-gradient(135deg, #521330 0%, #360D21 100%)',
                    }}
                    className="flex-1 min-h-[48px] px-4 ad-cut-tile border border-[#F1AFC8]/35 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_8px_18px_rgba(54,13,33,0.26)]"
                  >
                    <span>العودة لرف الأعداد</span>
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  setActiveIssueId(null);
                  setPageIdx(0);
                  setContinuousIssueMode(false);
                }}
                style={{
                  backgroundImage: 'linear-gradient(135deg, #521330 0%, #360D21 100%)',
                }}
                className="w-full min-h-[48px] px-4 ad-cut-tile border border-[#F1AFC8]/35 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_8px_18px_rgba(54,13,33,0.26)]"
              >
                <span>العودة لرف الأعداد</span>
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
