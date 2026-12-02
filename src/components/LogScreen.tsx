import React, { useEffect, useMemo, useState } from 'react';
import {
  loadInteractiveContentPack,
  loadMagazineContentPack,
  type LoadedInteractivePack,
  type LoadedMagazinePack,
} from '../data/contentPacks';
import type {
  ChatCardRef,
  ChatDiscussInput,
  GameMode,
  GameProgress,
  GameRealm,
  ModeProgressRegistry,
  SpecialMemoryItem,
} from '../data/types';
import type { KeepsakeCardSpec } from '../utils/keepsakeCanvas';
import type { CreateSpecialMemoryInput } from '../game/chatMemories';
import {
  getOverallProgress,
  getQuestionsViewProgress,
  getRealmProgress,
  toArabicDigits,
  type RealmProgressSummary,
} from '../game/engine';
import {
  getModeDefinition,
  MODE_REGISTRY,
  type ModeMetricsContext,
} from '../game/modeRegistry';
import { useHasNativeNearby } from '../sync/usePlatformCapabilities';
import { useActionLock } from '../utils/useActionLock';
import type { InteractiveModeId } from './InteractiveModeScreen';
import {
  LogInteractivePanel,
  type InteractiveLogTabId,
} from './log/LogInteractivePanel';
import { LogMemoriesPanel } from './log/LogMemoriesPanel';
import { LogQuestionsPanel, type LogFilter } from './log/LogQuestionsPanel';

export type ModeLogTab = keyof ModeProgressRegistry | 'memories';

interface LogScreenProps {
  realms: GameRealm[];
  modes?: GameMode[];
  progress: GameProgress;
  initialRealmId?: string;
  initialSetId?: string | null;
  initialTab?: ModeLogTab | null;
  onInitialTabHandled?: () => void;
  updatedSetIds?: string[];
  seenReactionsMap?: Record<string, number>;
  onMarkReactionsSeen?: (entries: Array<[string, number]>) => void;
  onMarkSetSeen?: (setId: string) => void;
  onResetSet: (setId: string) => void;
  onEditSet?: (realmId: string, setId: string) => void;
  onToggleTonightHighlight?: (realmId: string, setId: string, questionId: string) => void;
  onOpenKeepsakeSpec?: (spec: KeepsakeCardSpec, plainText: string, filename: string) => void;
  onOpenMemoryKeepsake?: (memory: SpecialMemoryItem) => void;
  onDiscussInChat?: (input: ChatDiscussInput) => void;
  onOpenCardRef?: (cardRef: ChatCardRef) => void;
  onSaveMemory?: (input: CreateSpecialMemoryInput) => void;
  onDeleteMemory?: (memoryId: string) => void;
  onExploreRealms?: () => void;
  onOpenMagazine?: (issueId?: string) => void;
  onOpenInteractiveMode?: (modeId: InteractiveModeId) => void;
  onRemoveFavoriteCard?: (cardId: string) => void;
  onRemoveFavoriteTopic?: (topicId: string) => void;
  onToggleChallengeComplete?: (challengeId: string) => void;
  onOpenSyncModal?: () => void;
  onTapFeedback?: () => void;
  motionEnabled: boolean;
  transitionClassName?: string;
}

/**
 * شاشة السجل الموحّدة — تستعرض سجلات الأنماط المفعّلة أو ذات النشاط عبر ModeRegistry،
 * بالإضافة إلى تبويب «الذكريات» الخاص باللحظات الموثّقة بين الزوجين.
 */
export function LogScreen({
  realms,
  modes: _modes = [],
  progress,
  initialRealmId,
  initialSetId,
  initialTab = null,
  onInitialTabHandled,
  updatedSetIds = [],
  seenReactionsMap = {},
  onMarkReactionsSeen,
  onMarkSetSeen,
  onResetSet,
  onEditSet,
  onToggleTonightHighlight,
  onOpenKeepsakeSpec,
  onOpenMemoryKeepsake,
  onDiscussInChat,
  onOpenCardRef,
  onSaveMemory,
  onDeleteMemory,
  onExploreRealms,
  onOpenMagazine,
  onOpenInteractiveMode,
  onRemoveFavoriteCard,
  onRemoveFavoriteTopic,
  onToggleChallengeComplete,
  onOpenSyncModal,
  onTapFeedback,
  motionEnabled,
  transitionClassName = 'ad-anim-screen-curtain',
}: LogScreenProps) {
  const isHusband = progress.role === 'husband';
  const viewProgress = useMemo(() => getQuestionsViewProgress(progress), [progress]);
  const hasNativeNearby = useHasNativeNearby();
  const { runLocked } = useActionLock(450);

  const [interactivePack, setInteractivePack] = useState<LoadedInteractivePack | null>(null);
  const [magazinePack, setMagazinePack] = useState<LoadedMagazinePack | null>(null);

  useEffect(() => {
    let active = true;
    void loadInteractiveContentPack().then((loaded) => {
      if (active) {
        setInteractivePack(loaded);
      }
    });
    void loadMagazineContentPack().then((loaded) => {
      if (active) {
        setMagazinePack(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const realmSummaryMap = useMemo(() => {
    const map = new Map<string, RealmProgressSummary>();
    for (const r of realms) {
      map.set(r.id, getRealmProgress(viewProgress, r));
    }
    return map;
  }, [realms, viewProgress]);

  const [activeModeTab, setActiveModeTab] = useState<ModeLogTab>(() => initialTab ?? 'questions');
  const [selectedRealmId, setSelectedRealmId] = useState<string>(() => {
    if (initialRealmId && realms.some((r) => r.id === initialRealmId)) {
      return initialRealmId;
    }
    const firstWithAnswers = realms.find(
      (r) => (realmSummaryMap.get(r.id)?.answeredQuestions ?? 0) > 0
    );
    return (firstWithAnswers ?? realms[0])?.id ?? '';
  });
  const [activeFilter, setActiveFilter] = useState<LogFilter>('all');
  const [expandedSetId, setExpandedSetId] = useState<string | null>(() => initialSetId ?? null);
  const [confirmResetSetId, setConfirmResetSetId] = useState<string | null>(null);

  useEffect(() => {
    if (initialTab) {
      setActiveModeTab(initialTab);
      onInitialTabHandled?.();
    }
  }, [initialTab, onInitialTabHandled]);

  useEffect(() => {
    if (initialRealmId && realms.some((r) => r.id === initialRealmId)) {
      setSelectedRealmId(initialRealmId);
    }
    setExpandedSetId(initialSetId ?? null);
    setConfirmResetSetId(null);
  }, [initialRealmId, initialSetId, realms]);

  const overall = useMemo(
    () => getOverallProgress(viewProgress, realms),
    [viewProgress, realms]
  );

  const metricsCtx = useMemo<ModeMetricsContext>(
    () => ({
      questionsPercent: overall.percent,
      questionsAnswered: overall.answeredQuestions,
      questionsTotal: overall.totalQuestions,
      questionsCompletedSets: overall.completedSets,
      totalSets: overall.totalSets,
      realmsCount: realms.length,
    }),
    [overall, realms.length]
  );

  const logCounts = useMemo<Record<LogFilter, number>>(() => {
    let withAnswers = 0;
    let completed = 0;
    for (const r of realms) {
      const summary = realmSummaryMap.get(r.id);
      if (!summary) continue;
      if (summary.answeredQuestions > 0) withAnswers += 1;
      if (summary.isRealmCompleted) completed += 1;
    }
    return {
      all: realms.length,
      'with-answers': withAnswers,
      completed,
    };
  }, [realms, realmSummaryMap]);

  const filteredRealms = useMemo(() => {
    if (activeFilter === 'all') return realms;
    return realms.filter((r) => {
      const summary = realmSummaryMap.get(r.id);
      if (!summary) return false;
      if (activeFilter === 'completed') return summary.isRealmCompleted;
      return summary.answeredQuestions > 0;
    });
  }, [realms, realmSummaryMap, activeFilter]);

  const filteredRealm =
    filteredRealms.find((r) => r.id === selectedRealmId) ?? filteredRealms[0] ?? null;
  const frProgress = filteredRealm
    ? (realmSummaryMap.get(filteredRealm.id) ?? getRealmProgress(viewProgress, filteredRealm))
    : null;

  const handleSelectRealm = (realmId: string) => {
    setSelectedRealmId(realmId);
    setExpandedSetId(null);
    setConfirmResetSetId(null);
  };

  const memoriesCount = progress.specialMemories?.length ?? 0;

  const visibleTabs = useMemo(() => {
    const modeTabs: Array<{ id: ModeLogTab; modeId: string; label: string }> =
      MODE_REGISTRY.map((def) => ({
        id: def.progressKey,
        modeId: def.id,
        label: def.logTabLabel,
      }));
    modeTabs.push({
      id: 'memories',
      modeId: 'memories',
      label:
        memoriesCount > 0 ? `الذكريات (${toArabicDigits(memoriesCount)})` : 'الذكريات',
    });
    return modeTabs;
  }, [memoriesCount]);

  const activeTabDef = useMemo(
    () =>
      activeModeTab === 'memories'
        ? null
        : MODE_REGISTRY.find((def) => def.progressKey === activeModeTab) ??
          getModeDefinition('mode-questions'),
    [activeModeTab]
  );

  return (
    <section
      className={`flex-1 min-h-0 flex flex-col justify-between px-5 pt-safe overflow-hidden ${
        motionEnabled ? transitionClassName : ''
      }`}
      aria-label="السجل"
    >
      {/* Clean Root Tab Masthead */}
      <header className="shrink-0">
        <div className="flex items-center gap-2.5 min-h-[44px] pl-badge-safe min-w-0">
          <h1 className="font-display-ar text-[1.6rem] font-bold text-[#360D21] leading-none shrink-0">
            السجل
          </h1>
          <span className="text-[11px] font-semibold text-[#5E364A] tabular-nums-ar truncate">
            {activeModeTab === 'memories' ? (
              memoriesCount === 1
                ? 'ذكرى خاصة واحدة موثّقة'
                : memoriesCount === 2
                  ? 'ذكرتان خاصتان موثّقتان'
                  : memoriesCount > 2
                    ? `${toArabicDigits(memoriesCount)} ذكريات خاصة موثّقة`
                    : 'ألبوم اللحظات الخاصة'
            ) : activeModeTab === 'questions' && isHusband ? (
              <span className="inline-flex items-center gap-1.5">
                <span>اختيارات {progress.partnerSnapshot.partnerName}</span>
                <span aria-hidden="true" className="text-[#C87899]">
                  |
                </span>
                <span>
                  {toArabicDigits(overall.answeredQuestions)} من{' '}
                  {toArabicDigits(overall.totalQuestions)}
                </span>
              </span>
            ) : (
              activeTabDef?.getLogHeaderSummary(progress, metricsCtx, toArabicDigits) ?? ''
            )}
          </span>
        </div>
        <div
          aria-hidden="true"
          className="mt-1.5 h-px w-full bg-gradient-to-l from-transparent via-[#D6286C]/30 to-transparent"
        />
      </header>

      {/* Multi-Mode Switcher (driven by MODE_REGISTRY + الذكريات) + Content */}
      <div className="flex-1 min-h-0 flex flex-col justify-start py-2 gap-2">
        {visibleTabs.length > 1 && (
          <div
            role="tablist"
            aria-label="أنماط السجل"
            className="shrink-0 p-1 ad-cut-tile ad-surface-blush border border-[#EFCBD7] flex flex-wrap items-center gap-1"
          >
            {visibleTabs.map((tab) => {
              const isActive = activeModeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    onTapFeedback?.();
                    setActiveModeTab(tab.id);
                  }}
                  className={`flex-1 min-w-[30%] min-h-[44px] px-2.5 ad-cut-chip text-[11px] sm:text-xs active:scale-[0.98] transition-[background-color,color,transform] duration-150 cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-gradient-to-b from-[#45122B] to-[#300A1D] text-white font-bold shadow-[inset_0_1px_0_rgba(255,212,229,0.2),0_4px_10px_rgba(54,13,33,0.18)]'
                      : 'text-[#5E364A] hover:text-[#360D21] hover:bg-white/60 font-semibold'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {activeModeTab === 'memories' ? (
          <LogMemoriesPanel
            progress={progress}
            motionEnabled={motionEnabled}
            runLocked={runLocked}
            onSaveMemory={(input) => onSaveMemory?.(input)}
            onDeleteMemory={(memoryId) => onDeleteMemory?.(memoryId)}
            onOpenMemoryKeepsake={onOpenMemoryKeepsake}
            onDiscussInChat={onDiscussInChat}
            onOpenCardRef={onOpenCardRef}
            onTapFeedback={onTapFeedback}
          />
        ) : activeModeTab !== 'questions' ? (
          <LogInteractivePanel
            activeModeTab={activeModeTab as InteractiveLogTabId}
            progress={progress}
            magazineIssues={magazinePack?.issues ?? []}
            cardsDeck={interactivePack?.cards ?? []}
            dialogueTopics={interactivePack?.dialogueTopics ?? []}
            eveningChallenges={interactivePack?.eveningChallenges ?? []}
            hasNativeNearby={hasNativeNearby}
            motionEnabled={motionEnabled}
            runLocked={runLocked}
            onDiscussInChat={onDiscussInChat}
            onSaveMemory={onSaveMemory}
            onDeleteMemory={onDeleteMemory}
            onOpenMagazine={onOpenMagazine}
            onOpenInteractiveMode={onOpenInteractiveMode}
            onRemoveFavoriteCard={onRemoveFavoriteCard}
            onRemoveFavoriteTopic={onRemoveFavoriteTopic}
            onToggleChallengeComplete={onToggleChallengeComplete}
            onOpenSyncModal={onOpenSyncModal}
            onTapFeedback={onTapFeedback}
          />
        ) : (
          <LogQuestionsPanel
            progress={progress}
            viewProgress={viewProgress}
            isHusband={isHusband}
            hasNativeNearby={hasNativeNearby}
            logCounts={logCounts}
            activeFilter={activeFilter}
            setActiveFilter={setActiveFilter}
            filteredRealms={filteredRealms}
            filteredRealm={filteredRealm}
            realmSummaryMap={realmSummaryMap}
            frProgress={frProgress}
            expandedSetId={expandedSetId}
            setExpandedSetId={setExpandedSetId}
            confirmResetSetId={confirmResetSetId}
            setConfirmResetSetId={setConfirmResetSetId}
            updatedSetIds={updatedSetIds}
            seenReactionsMap={seenReactionsMap}
            onMarkReactionsSeen={onMarkReactionsSeen}
            motionEnabled={motionEnabled}
            runLocked={runLocked}
            onSelectRealm={handleSelectRealm}
            onMarkSetSeen={onMarkSetSeen}
            onResetSet={onResetSet}
            onEditSet={onEditSet}
            onToggleTonightHighlight={onToggleTonightHighlight}
            onOpenKeepsakeSpec={onOpenKeepsakeSpec}
            onDiscussInChat={onDiscussInChat}
            onSaveMemory={onSaveMemory}
            onDeleteMemory={onDeleteMemory}
            onExploreRealms={onExploreRealms}
            onOpenSyncModal={onOpenSyncModal}
            onTapFeedback={onTapFeedback}
          />
        )}
      </div>
    </section>
  );
}
