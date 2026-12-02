import {
  DARE_CARDS_DECK,
  DIALOGUE_TOPICS,
  EVENING_CHALLENGES,
} from '../data/interactiveModes';
import {
  TOTAL_MAGAZINE_ISSUES,
  TOTAL_MAGAZINE_PAGES,
} from '../data/magazineIssues';
import type { GameProgress, ModeProgressRegistry } from '../data/types';

export type ModeKey = keyof ModeProgressRegistry;

export interface ModeMetricsContext {
  questionsPercent: number;
  questionsAnswered: number;
  questionsTotal: number;
  questionsCompletedSets: number;
  totalSets: number;
  realmsCount: number;
}

export interface ModeDefinition {
  id:
    | 'mode-magazine'
    | 'mode-questions'
    | 'mode-cards'
    | 'mode-dialogue'
    | 'mode-challenges';
  progressKey: ModeKey;
  logTabLabel: string;
  accentHexFallback: string;
  getPercent: (progress: GameProgress, ctx: ModeMetricsContext) => number;
  isActive: (progress: GameProgress, ctx: ModeMetricsContext) => boolean;
  getRoundsCompleted: (progress: GameProgress, ctx: ModeMetricsContext) => number;
  getSavedEntriesCount: (
    progress: GameProgress,
    questionsSelectionsCount: number
  ) => number;
  getHeaderStats: (
    progress: GameProgress,
    ctx: ModeMetricsContext,
    formatSets: (count: number) => string,
    toArabic: (n: number) => string
  ) => [string, string];
  getPrimaryMetricLabel: (
    progress: GameProgress,
    ctx: ModeMetricsContext,
    toArabic: (n: number) => string
  ) => string;
  getLogHeaderSummary: (
    progress: GameProgress,
    ctx: ModeMetricsContext,
    toArabic: (n: number) => string
  ) => string;
  hasLogActivity: (progress: GameProgress) => boolean;
}

export function getUniqueDrawnCardsCount(
  cards: Pick<ModeProgressRegistry['cards'], 'drawnCount' | 'drawnCardIds'>,
  deckLength = DARE_CARDS_DECK.length || 30
): number {
  const uniqueIdsCount = cards.drawnCardIds?.length ?? 0;
  if (uniqueIdsCount > 0) {
    return Math.min(uniqueIdsCount, deckLength);
  }
  return Math.min(Math.max(0, cards.drawnCount), deckLength);
}

export const MODE_REGISTRY: readonly ModeDefinition[] = [
  {
    id: 'mode-magazine',
    progressKey: 'magazine',
    logTabLabel: 'المجلة',
    accentHexFallback: '#C2185B',
    getPercent: (progress) => {
      const mag = progress.modeProgress.magazine;
      const explored = mag?.exploredPageIds.length ?? 0;
      const completed = mag?.completedIssueIds.length ?? 0;
      if (explored <= 0 && completed <= 0) return 0;
      const pct = Math.round((Math.min(explored, TOTAL_MAGAZINE_PAGES) / TOTAL_MAGAZINE_PAGES) * 100);
      return Math.min(100, Math.max(pct, completed > 0 ? Math.round((completed / TOTAL_MAGAZINE_ISSUES) * 100) : pct));
    },
    isActive: (progress) => {
      const mag = progress.modeProgress.magazine;
      return Boolean(
        mag &&
          (mag.exploredPageIds.length > 0 ||
            mag.completedIssueIds.length > 0 ||
            mag.favoriteIssueIds.length > 0)
      );
    },
    getRoundsCompleted: (progress) => progress.modeProgress.magazine?.completedIssueIds.length ?? 0,
    getSavedEntriesCount: (progress) => progress.modeProgress.magazine?.favoriteIssueIds.length ?? 0,
    getHeaderStats: (progress, _ctx, _formatSets, toArabic) => [
      `${toArabic(TOTAL_MAGAZINE_ISSUES)} أعداد مصوّرة`,
      `${toArabic(progress.modeProgress.magazine?.completedIssueIds.length ?? 0)} مكتملة`,
    ],
    getPrimaryMetricLabel: (progress, _ctx, toArabic) => {
      const explored = progress.modeProgress.magazine?.exploredPageIds.length ?? 0;
      return `${toArabic(Math.min(explored, TOTAL_MAGAZINE_PAGES))} من ${toArabic(TOTAL_MAGAZINE_PAGES)} صفحة تفاعلية`;
    },
    getLogHeaderSummary: (progress, _ctx, toArabic) => {
      const completed = progress.modeProgress.magazine?.completedIssueIds.length ?? 0;
      return `${toArabic(completed)} من ${toArabic(TOTAL_MAGAZINE_ISSUES)} أعداد`;
    },
    hasLogActivity: (progress) => {
      const mag = progress.modeProgress.magazine;
      return Boolean(
        mag &&
          (mag.exploredPageIds.length > 0 ||
            mag.completedIssueIds.length > 0 ||
            mag.favoriteIssueIds.length > 0)
      );
    },
  },
  {
    id: 'mode-questions',
    progressKey: 'questions',
    logTabLabel: 'نمط الأسئلة',
    accentHexFallback: '#D6286C',
    getPercent: (_progress, ctx) => ctx.questionsPercent,
    isActive: (_progress, ctx) => ctx.questionsAnswered > 0,
    getRoundsCompleted: (_progress, ctx) => ctx.questionsCompletedSets,
    getSavedEntriesCount: (_progress, questionsSelectionsCount) => questionsSelectionsCount,
    getHeaderStats: (_progress, ctx, formatSets, toArabic) => [
      `${toArabic(ctx.realmsCount)} عالماً`,
      formatSets(ctx.totalSets),
    ],
    getPrimaryMetricLabel: (_progress, ctx, toArabic) =>
      `${toArabic(ctx.questionsAnswered)} من ${toArabic(ctx.questionsTotal)} سؤال`,
    getLogHeaderSummary: (progress, ctx, toArabic) =>
      progress.role === 'husband'
        ? `اختيارات ${progress.partnerSnapshot.partnerName} | ${toArabic(ctx.questionsAnswered)} من ${toArabic(ctx.questionsTotal)}`
        : `${toArabic(ctx.questionsAnswered)} من ${toArabic(ctx.questionsTotal)} سؤال`,
    hasLogActivity: () => true,
  },
  {
    id: 'mode-cards',
    progressKey: 'cards',
    logTabLabel: 'بطاقات الجرأة',
    accentHexFallback: '#B4226A',
    getPercent: (progress) => {
      const { cards } = progress.modeProgress;
      const deckTotal = DARE_CARDS_DECK.length || 30;
      const uniqueDrawn = getUniqueDrawnCardsCount(cards, deckTotal);
      if (uniqueDrawn <= 0 && cards.sessionsCompleted <= 0) return 0;
      const sessionTarget = 3;
      const totalUnits = deckTotal + sessionTarget * 2;
      const earnedUnits =
        Math.min(uniqueDrawn, deckTotal) + Math.min(cards.sessionsCompleted, sessionTarget) * 2;
      return Math.min(100, Math.round((earnedUnits / totalUnits) * 100));
    },
    isActive: (progress) =>
      getUniqueDrawnCardsCount(progress.modeProgress.cards) > 0 ||
      progress.modeProgress.cards.drawnCount > 0 ||
      progress.modeProgress.cards.sessionsCompleted > 0,
    getRoundsCompleted: (progress) => progress.modeProgress.cards.sessionsCompleted,
    getSavedEntriesCount: (progress) => progress.modeProgress.cards.favoriteCardIds.length,
    getHeaderStats: (progress, _ctx, _formatSets, toArabic) => [
      `${toArabic(progress.modeProgress.cards.sessionsCompleted)} جولات مكتملة`,
      `${toArabic(progress.modeProgress.cards.favoriteCardIds.length)} مفضلة`,
    ],
    getPrimaryMetricLabel: (progress, _ctx, toArabic) => {
      const deckTotal = DARE_CARDS_DECK.length || 30;
      const uniqueDrawn = getUniqueDrawnCardsCount(progress.modeProgress.cards, deckTotal);
      return `${toArabic(uniqueDrawn)} من ${toArabic(deckTotal)} بطاقة`;
    },
    getLogHeaderSummary: (progress, _ctx, toArabic) => {
      const deckTotal = DARE_CARDS_DECK.length || 30;
      const uniqueDrawn = getUniqueDrawnCardsCount(progress.modeProgress.cards, deckTotal);
      return `${toArabic(uniqueDrawn)} من ${toArabic(deckTotal)} بطاقة`;
    },
    hasLogActivity: (progress) =>
      progress.modeProgress.cards.sessionsCompleted > 0 ||
      progress.modeProgress.cards.drawnCount > 0 ||
      (progress.modeProgress.cards.drawnCardIds?.length ?? 0) > 0 ||
      progress.modeProgress.cards.favoriteCardIds.length > 0,
  },
  {
    id: 'mode-dialogue',
    progressKey: 'dialogue',
    logTabLabel: 'همسات الحوار',
    accentHexFallback: '#C42264',
    getPercent: (progress) => {
      const { discussedTopicIds, sessionsCompleted } = progress.modeProgress.dialogue;
      const totalTopics = DIALOGUE_TOPICS.length || 20;
      if (discussedTopicIds.length === 0 && sessionsCompleted <= 0) return 0;
      const topicPct = Math.round(
        (Math.min(discussedTopicIds.length, totalTopics) / totalTopics) * 100
      );
      if (topicPct === 0 && sessionsCompleted > 0) {
        return Math.min(20, sessionsCompleted * 10);
      }
      return Math.min(100, topicPct);
    },
    isActive: (progress) =>
      progress.modeProgress.dialogue.discussedTopicIds.length > 0 ||
      progress.modeProgress.dialogue.sessionsCompleted > 0,
    getRoundsCompleted: (progress) => progress.modeProgress.dialogue.sessionsCompleted,
    getSavedEntriesCount: (progress) => progress.modeProgress.dialogue.favoriteTopicIds.length,
    getHeaderStats: (progress, _ctx, _formatSets, toArabic) => [
      `${toArabic(progress.modeProgress.dialogue.sessionsCompleted)} أمسيات`,
      `${toArabic(progress.modeProgress.dialogue.favoriteTopicIds.length)} مفضلة`,
    ],
    getPrimaryMetricLabel: (progress, _ctx, toArabic) =>
      `${toArabic(progress.modeProgress.dialogue.discussedTopicIds.length)} محاور مناقشة`,
    getLogHeaderSummary: (progress, _ctx, toArabic) =>
      `${toArabic(progress.modeProgress.dialogue.discussedTopicIds.length)} حوارات`,
    hasLogActivity: (progress) =>
      progress.modeProgress.dialogue.sessionsCompleted > 0 ||
      progress.modeProgress.dialogue.discussedTopicIds.length > 0 ||
      progress.modeProgress.dialogue.favoriteTopicIds.length > 0,
  },
  {
    id: 'mode-challenges',
    progressKey: 'challenges',
    logTabLabel: 'تحديات المساء',
    accentHexFallback: '#A61C57',
    getPercent: (progress) => {
      const { completedChallengeIds, sessionsCompleted } = progress.modeProgress.challenges;
      const totalChallenges = EVENING_CHALLENGES.length || 16;
      if (completedChallengeIds.length === 0 && sessionsCompleted <= 0) return 0;
      const challengePct = Math.round(
        (Math.min(completedChallengeIds.length, totalChallenges) / totalChallenges) * 100
      );
      if (challengePct === 0 && sessionsCompleted > 0) {
        return Math.min(20, sessionsCompleted * 10);
      }
      return Math.min(100, challengePct);
    },
    isActive: (progress) =>
      progress.modeProgress.challenges.completedChallengeIds.length > 0 ||
      progress.modeProgress.challenges.sessionsCompleted > 0,
    getRoundsCompleted: (progress) => progress.modeProgress.challenges.sessionsCompleted,
    getSavedEntriesCount: (progress) =>
      progress.modeProgress.challenges.completedChallengeIds.length,
    getHeaderStats: (progress, _ctx, _formatSets, toArabic) => [
      `${toArabic(progress.modeProgress.challenges.sessionsCompleted)} جولات`,
      `${toArabic(progress.modeProgress.challenges.completedChallengeIds.length)} منجزة`,
    ],
    getPrimaryMetricLabel: (progress, _ctx, toArabic) =>
      `${toArabic(progress.modeProgress.challenges.completedChallengeIds.length)} تحديات منجزة`,
    getLogHeaderSummary: (progress, _ctx, toArabic) =>
      `${toArabic(progress.modeProgress.challenges.completedChallengeIds.length)} تحديات`,
    hasLogActivity: (progress) =>
      progress.modeProgress.challenges.sessionsCompleted > 0 ||
      progress.modeProgress.challenges.completedChallengeIds.length > 0,
  },
];

const MODE_REGISTRY_BY_ID = new Map<string, ModeDefinition>(
  MODE_REGISTRY.map((entry) => [entry.id, entry])
);

export function getModeDefinition(modeId: string): ModeDefinition | undefined {
  return MODE_REGISTRY_BY_ID.get(modeId);
}
