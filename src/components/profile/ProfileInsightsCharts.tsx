import React, { useId, useMemo, useState } from 'react';
import {
  area,
  curveMonotoneX,
  line,
  max,
  scaleLinear,
} from 'd3';
import { ChevronLeft, ChevronRight, Compass, HeartHandshake, ShieldCheck, Sparkles } from 'lucide-react';
import { REALM_CLUSTERS } from '../../data/realmClusters';
import type { GameProgress, GameRealm, PartnerReactionType } from '../../data/types';
import {
  getBoundariesAndComfortSummary,
  getPartnerPredictionStats,
  getQuestionsViewProgress,
  getRealmProgress,
  getSetProgress,
  toArabicDigits,
} from '../../game/engine';

interface ProfileInsightsChartsProps {
  realms: GameRealm[];
  progress: GameProgress;
  isHusband: boolean;
  motionEnabled: boolean;
  onOpenRealm?: (realmId: string) => void;
  onOpenLogRealm?: (realmId: string) => void;
  onTapFeedback?: () => void;
}

interface RealmMetric {
  realm: GameRealm;
  index: number;
  percent: number;
  answered: number;
  total: number;
  completedSets: number;
  totalSets: number;
  reactionsCount: number;
}

interface ClusterMetric {
  id: string;
  label: string;
  rangeLabel: string;
  firstRealmId: string;
  percent: number;
  answered: number;
  total: number;
  reactionsCount: number;
  reactionCoveragePercent: number;
}

interface BoldnessMetric {
  id: string;
  label: string;
  percent: number;
  answered: number;
  total: number;
  reactionsCount: number;
}

const BOLDNESS_TIERS = [
  { id: 'tier-1', suffix: 's1', legacySuffix: '-set-1', indexLabel: '٠١', label: 'إذابة الكوابح' },
  { id: 'tier-2', suffix: 's2', legacySuffix: '-set-2', indexLabel: '٠٢', label: 'الغمر الحسي' },
  { id: 'tier-3', suffix: 's3', legacySuffix: '-set-3', indexLabel: '٠٣', label: 'تصعيد الكلام' },
  { id: 'tier-4', suffix: 's4', legacySuffix: '-set-4', indexLabel: '٠٤', label: 'الخيط المتشابك' },
  { id: 'tier-5', suffix: 's5', legacySuffix: '-set-5', indexLabel: '٠٥', label: 'الذروة وعهد الليلة' },
] as const;

const REACTION_LABELS: Record<PartnerReactionType, string> = {
  admired: 'أعجبني',
  'close-to-heart': 'قريب للقلب',
  'plan-together': 'نخطط له معاً',
};

const CURVE_WIDTH = 320;
const CURVE_HEIGHT = 128;
const CURVE_MARGIN = { top: 14, right: 16, bottom: 24, left: 16 };

const BAR_SVG_WIDTH = 280;
const BAR_SVG_HEIGHT = 12;

export function ProfileInsightsCharts({
  realms,
  progress,
  isHusband,
  motionEnabled,
  onOpenRealm,
  onOpenLogRealm,
  onTapFeedback,
}: ProfileInsightsChartsProps) {
  const gradientId = useId().replace(/:/g, '');
  const barGradId = `${gradientId}-bar`;
  const areaGradId = `${gradientId}-area`;

  const [detailTab, setDetailTab] = useState<'clusters' | 'boldness' | 'compass'>('clusters');

  const viewProgress = useMemo(() => getQuestionsViewProgress(progress), [progress]);

  const sortedRealms = useMemo(
    () => [...realms].sort((a, b) => a.order - b.order),
    [realms]
  );

  const reactionsBySetId = useMemo(() => {
    const map = new Map<string, number>();
    const countsByType: Record<PartnerReactionType, number> = {
      admired: 0,
      'close-to-heart': 0,
      'plan-together': 0,
    };
    const records = progress.questionReactions ?? {};
    for (const [key, rec] of Object.entries(records)) {
      if (!rec) continue;
      const setId = key.split('::')[0];
      if (setId) {
        map.set(setId, (map.get(setId) ?? 0) + 1);
      }
      if (rec.reaction in countsByType) {
        countsByType[rec.reaction] += 1;
      }
    }
    return { map, countsByType };
  }, [progress.questionReactions]);

  const realmMetrics = useMemo<RealmMetric[]>(() => {
    return sortedRealms.map((realm, index) => {
      const summary = getRealmProgress(viewProgress, realm);
      let reactionsCount = 0;
      for (const s of realm.sets) {
        reactionsCount += reactionsBySetId.map.get(s.id) ?? 0;
      }
      return {
        realm,
        index,
        percent: summary.percent,
        answered: summary.answeredQuestions,
        total: summary.totalQuestions,
        completedSets: summary.completedSets,
        totalSets: summary.totalSets,
        reactionsCount,
      };
    });
  }, [sortedRealms, viewProgress, reactionsBySetId.map]);

  const defaultSelectedIndex = useMemo(() => {
    const active = realmMetrics.reduce<RealmMetric | null>((best, cur) => {
      if (cur.answered === 0) return best;
      if (!best || cur.percent > best.percent) return cur;
      return best;
    }, null);
    return active?.index ?? 0;
  }, [realmMetrics]);

  const [manualIndex, setManualIndex] = useState<number | null>(null);
  const selectedIndex =
    manualIndex !== null && manualIndex >= 0 && manualIndex < realmMetrics.length
      ? manualIndex
      : defaultSelectedIndex;
  const selectedMetric = realmMetrics[selectedIndex] ?? realmMetrics[0];

  const totalAnsweredAll = useMemo(
    () => realmMetrics.reduce((sum, item) => sum + item.answered, 0),
    [realmMetrics]
  );
  const totalQuestionsAll = useMemo(
    () => realmMetrics.reduce((sum, item) => sum + item.total, 0),
    [realmMetrics]
  );
  const totalReactionsAll = useMemo(
    () => realmMetrics.reduce((sum, item) => sum + item.reactionsCount, 0),
    [realmMetrics]
  );
  const exploredRealmsCount = useMemo(
    () => realmMetrics.filter((item) => item.answered > 0).length,
    [realmMetrics]
  );

  // D3 Curve & Area geometry (RTL: Realm 1 on right -> Realm 20 on left)
  const curveGeometry = useMemo(() => {
    const n = Math.max(2, realmMetrics.length);
    const xScale = scaleLinear()
      .domain([0, n - 1])
      .range([CURVE_WIDTH - CURVE_MARGIN.right, CURVE_MARGIN.left]);

    const yScale = scaleLinear()
      .domain([0, 100])
      .range([CURVE_HEIGHT - CURVE_MARGIN.bottom, CURVE_MARGIN.top]);

    const areaGen = area<RealmMetric>()
      .x((d) => xScale(d.index))
      .y0(yScale(0))
      .y1((d) => yScale(d.percent))
      .curve(curveMonotoneX);

    const lineGen = line<RealmMetric>()
      .x((d) => xScale(d.index))
      .y((d) => yScale(d.percent))
      .curve(curveMonotoneX);

    const yTicks = [0, 50, 100].map((value) => ({
      value,
      y: yScale(value),
      label: `${toArabicDigits(value)}٪`,
    }));

    const xTickOrders = [1, 6, 12, 18, 24];
    const xTicks = realmMetrics
      .filter((item) => xTickOrders.includes(item.realm.order))
      .map((item) => ({
        order: item.realm.order,
        x: xScale(item.index),
        label: toArabicDigits(item.realm.order),
      }));

    const points = realmMetrics.map((item) => ({
      ...item,
      cx: xScale(item.index),
      cy: yScale(item.percent),
    }));

    const peakPercent = max(realmMetrics, (d) => d.percent) ?? 0;

    return {
      areaPath: areaGen(realmMetrics) ?? '',
      linePath: lineGen(realmMetrics) ?? '',
      yTicks,
      xTicks,
      points,
      peakPercent,
    };
  }, [realmMetrics]);

  // 4 Thematic Cluster metrics + D3 bar scale
  const clusterMetrics = useMemo<ClusterMetric[]>(() => {
    return REALM_CLUSTERS.map((cluster) => {
      const items = realmMetrics.filter((m) => cluster.orders.includes(m.realm.order));
      const answered = items.reduce((sum, item) => sum + item.answered, 0);
      const total = items.reduce((sum, item) => sum + item.total, 0);
      const reactionsCount = items.reduce((sum, item) => sum + item.reactionsCount, 0);
      const percent = total > 0 ? Math.round((answered / total) * 100) : 0;
      const reactionCoveragePercent =
        answered > 0 ? Math.min(100, Math.round((reactionsCount / answered) * 100)) : 0;
      const firstActive = items.find((i) => i.answered > 0) ?? items[0];
      const startOrder = cluster.orders[0] ?? 1;
      const endOrder = cluster.orders[cluster.orders.length - 1] ?? startOrder;

      return {
        id: cluster.id,
        label: cluster.title,
        rangeLabel: `${toArabicDigits(startOrder)}–${toArabicDigits(endOrder)}`,
        firstRealmId: firstActive?.realm.id ?? sortedRealms[0]?.id ?? '',
        percent,
        answered,
        total,
        reactionsCount,
        reactionCoveragePercent,
      };
    });
  }, [realmMetrics, sortedRealms]);

  const predictionStats = useMemo(
    () => getPartnerPredictionStats(progress),
    [progress]
  );

  const boundariesSummary = useMemo(
    () => getBoundariesAndComfortSummary(progress, sortedRealms),
    [progress, sortedRealms]
  );

  const interactiveStats = useMemo(() => {
    const cardsDrawn =
      progress.modeProgress.cards.drawnCardIds?.length ?? progress.modeProgress.cards.drawnCount;
    const cardsTried = Object.values(progress.modeProgress.cards.cardStatusById ?? {}).filter(
      (s) => s.status === 'accepted' || s.status === 'completed'
    ).length;
    const topicsCount = progress.modeProgress.dialogue.discussedTopicIds.length;
    const challengesCount = progress.modeProgress.challenges.completedChallengeIds.length;
    return { cardsDrawn, cardsTried, topicsCount, challengesCount };
  }, [progress.modeProgress]);

  // 5 Pulse Tier metrics + D3 band/linear scale
  const boldnessMetrics = useMemo<BoldnessMetric[]>(() => {
    return BOLDNESS_TIERS.map((tier) => {
      let answered = 0;
      let total = 0;
      let reactionsCount = 0;
      for (const realm of sortedRealms) {
        const set = realm.sets.find(
          (s) =>
            s.id.endsWith(tier.suffix) ||
            s.id.endsWith(tier.legacySuffix) ||
            s.indexLabel === tier.indexLabel
        );
        if (!set) continue;
        const summary = getSetProgress(viewProgress, set);
        answered += summary.answeredQuestions;
        total += summary.totalQuestions;
        reactionsCount += reactionsBySetId.map.get(set.id) ?? 0;
      }
      const percent = total > 0 ? Math.round((answered / total) * 100) : 0;
      return {
        id: tier.id,
        label: tier.label,
        percent,
        answered,
        total,
        reactionsCount,
      };
    });
  }, [sortedRealms, viewProgress, reactionsBySetId.map]);

  const livingDiscoveryCards = useMemo(() => {
    const realmById = new Map(sortedRealms.map((r) => [r.id, r]));
    const countAnsweredIn = (ids: string[]) =>
      ids.reduce((sum, id) => {
        const r = realmById.get(id);
        if (!r) return sum;
        return sum + getRealmProgress(viewProgress, r).answeredQuestions;
      }, 0);
    const checkIns = progress.realityCheckIns ?? [];
    const ignitedCount = checkIns.filter((c) => c.outcome === 'ignited').length;
    const evolutionCount = progress.evolutionSnapshots?.length ?? 0;

    return [
      {
        id: 'safety-body',
        title: 'بوصلة الأمان والذاكرة الجسدية',
        detail: `${toArabicDigits(countAnsweredIn(['a01', 'a02', 'a03', 'a04', 'a13']))} إجابة في ركائز الطمأنينة واللمس`,
        targetRealmId: 'a03',
      },
      {
        id: 'sensory-visual',
        title: 'طقوس التهيئة والمشهد البصري',
        detail: `${toArabicDigits(countAnsweredIn(['a06', 'a09', 'a10', 'a11']))} إشارة حول العطر والضوء والمرآة`,
        targetRealmId: 'a09',
      },
      {
        id: 'rhythm-positions',
        title: 'الإيقاع والحس الداخلي والأوضاع',
        detail: `${toArabicDigits(countAnsweredIn(['a13', 'a14', 'a15', 'a16']))} تفصيلة للإيقاع والزوايا`,
        targetRealmId: 'a15',
      },
      {
        id: 'language-polarity',
        title: 'السلّم اللغوي والقطبية',
        detail: `${toArabicDigits(countAnsweredIn(['a12', 'a17', 'a18', 'a19']))} علامة في النبرة والقيادة والتسليم`,
        targetRealmId: 'a19',
      },
      {
        id: 'evolution-curve',
        title: 'منحنى التحوّل عبر الزمن',
        detail:
          evolutionCount > 0 || ignitedCount > 0
            ? `${toArabicDigits(evolutionCount)} تحوّل نبض · ${toArabicDigits(ignitedCount)} تجربة مشتعلة`
            : 'تُوثَّق هنا تحولات انفتاحها عبر الأسابيع',
        targetRealmId: 'a20',
      },
      {
        id: 'sacred-boundaries',
        title: 'الحدود المقدّسة vs جمر الفضول',
        detail: `${toArabicDigits(boundariesSummary.boundariesSignals.length)} حدّ أمان · ${toArabicDigits(boundariesSummary.comfortSignals.length)} إشارة راحة`,
        targetRealmId: 'a03',
      },
    ];
  }, [sortedRealms, viewProgress, progress.realityCheckIns, progress.evolutionSnapshots, boundariesSummary]);

  const evolutionTimeline = useMemo(
    () =>
      [...(progress.evolutionSnapshots ?? [])]
        .slice(-5)
        .reverse()
        .map((snap) => ({
          ...snap,
          realmTitle: sortedRealms.find((r) => r.id === snap.axisId)?.title ?? snap.axisId,
        })),
    [progress.evolutionSnapshots, sortedRealms]
  );

  const barXScale = useMemo(
    () => scaleLinear().domain([0, 100]).range([0, BAR_SVG_WIDTH]).clamp(true),
    []
  );

  if (sortedRealms.length === 0) {
    return null;
  }

  const handleSelectRealmIndex = (idx: number) => {
    onTapFeedback?.();
    const wrapped = (idx + realmMetrics.length) % realmMetrics.length;
    setManualIndex(wrapped);
  };

  return (
    <section
      aria-label="رسوم تطور التفاهم والتقدم عبر العوالم"
      className="relative shrink-0 ad-cut-card ad-surface-porcelain border border-[#EECCDA] px-3.5 py-4 sm:px-5 sm:py-5 flex flex-col gap-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.96),0_14px_34px_rgba(214,40,108,0.1)]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xs sm:text-[13px] font-bold text-[#360D21]">
            تطور التفاهم والتقدم عبر العوالم
          </h3>
          <p className="text-[11px] text-[#5E364A] tabular-nums-ar mt-0.5 leading-snug">
            <span>{toArabicDigits(exploredRealmsCount)} من {toArabicDigits(realmMetrics.length)} عالماً نشطاً</span>
            <span aria-hidden="true"> · </span>
            <span>{toArabicDigits(totalAnsweredAll)} من {toArabicDigits(totalQuestionsAll)} سؤال</span>
            {totalReactionsAll > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="font-semibold text-[#9E194D]">
                  {toArabicDigits(totalReactionsAll)} انطباع
                </span>
              </>
            )}
          </p>
        </div>
      </div>

      {/* Chart 1: D3 Smooth Progression Curve across 24 Realms */}
      <div className="flex flex-col gap-2 border-t border-[#F4D9E3] pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[#4B1732]">
            منحنى التقدّم عبر المحاور الأربعة والعشرين
          </span>
          {curveGeometry.peakPercent > 0 && (
            <span className="text-[10.5px] font-semibold text-[#9E194D] tabular-nums-ar">
              أعلى إنجاز {toArabicDigits(curveGeometry.peakPercent)}٪
            </span>
          )}
        </div>

        <div className="w-full overflow-hidden ad-cut-tile bg-[#FFF9FB] border border-[#F4D9E3] px-2 pt-2 pb-1">
          <svg
            viewBox={`0 0 ${CURVE_WIDTH} ${CURVE_HEIGHT}`}
            className="w-full h-auto block select-none"
            role="img"
            aria-label={`رسم بياني لمنحنى التقدّم عبر ${toArabicDigits(realmMetrics.length)} عالماً`}
          >
            <defs>
              <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#D6286C" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#D6286C" stopOpacity="0.02" />
              </linearGradient>
              <linearGradient id={barGradId} x1="1" y1="0" x2="0" y2="0">
                <stop offset="0%" stopColor="#D6286C" />
                <stop offset="100%" stopColor="#E6558F" />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines */}
            {curveGeometry.yTicks.map((tick) => (
              <g key={tick.value}>
                <line
                  x1={CURVE_MARGIN.left}
                  x2={CURVE_WIDTH - CURVE_MARGIN.right}
                  y1={tick.y}
                  y2={tick.y}
                  stroke="#F1CEDB"
                  strokeWidth={tick.value === 0 ? 1.1 : 0.8}
                  strokeDasharray={tick.value === 0 ? undefined : '3 3'}
                />
                <text
                  x={CURVE_WIDTH - CURVE_MARGIN.right}
                  y={tick.y - 3}
                  textAnchor="end"
                  fontSize="8.5"
                  fill="#7B4D62"
                >
                  {tick.label}
                </text>
              </g>
            ))}

            {/* Area & Line paths generated by D3 */}
            <path d={curveGeometry.areaPath} fill={`url(#${areaGradId})`} />
            <path
              d={curveGeometry.linePath}
              fill="none"
              stroke="#D6286C"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className={motionEnabled ? 'transition-all duration-300' : undefined}
            />

            {/* X-axis realm number markers */}
            {curveGeometry.xTicks.map((tick) => (
              <text
                key={tick.order}
                x={tick.x}
                y={CURVE_HEIGHT - 6}
                textAnchor="middle"
                fontSize="9"
                fontWeight="600"
                fill="#5E364A"
              >
                {tick.label}
              </text>
            ))}

            {/* Interactive Realm Nodes */}
            {curveGeometry.points.map((pt) => {
              const isSelected = pt.index === selectedIndex;
              const hasProgress = pt.percent > 0;
              const hasReactions = pt.reactionsCount > 0;
              return (
                <g
                  key={pt.realm.id}
                  onClick={() => handleSelectRealmIndex(pt.index)}
                  className="cursor-pointer"
                >
                  <circle cx={pt.cx} cy={pt.cy} r={10} fill="transparent" />
                  {isSelected && (
                    <circle
                      cx={pt.cx}
                      cy={pt.cy}
                      r={6.5}
                      fill="none"
                      stroke="#D6286C"
                      strokeOpacity={0.45}
                      strokeWidth={2}
                      className={motionEnabled ? 'ad-node-pulse' : undefined}
                    />
                  )}
                  {hasReactions && (
                    <circle
                      cx={pt.cx}
                      cy={pt.cy}
                      r={4.8}
                      fill="none"
                      stroke="#B4226A"
                      strokeWidth={1.3}
                    />
                  )}
                  <circle
                    cx={pt.cx}
                    cy={pt.cy}
                    r={isSelected ? 3.8 : hasProgress ? 3 : 2}
                    fill={
                      isSelected
                        ? '#9E194D'
                        : hasProgress
                          ? '#D6286C'
                          : '#E5BACB'
                    }
                    stroke="#FFFFFF"
                    strokeWidth={1}
                  />
                </g>
              );
            })}
          </svg>

          {/* Accessible Selected Realm Inspector Strip */}
          {selectedMetric && (
            <div className="flex flex-col gap-1.5 border-t border-[#F4D9E3]/80 pt-1">
              <div className="flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => handleSelectRealmIndex(selectedIndex - 1)}
                  aria-label="العالم السابق في الرسم البياني"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#5E364A] hover:text-[#D6286C] active:scale-95 transition-transform cursor-pointer shrink-0"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <div className="min-w-0 flex-1 text-center px-1">
                  <p className="text-[11px] font-bold text-[#360D21] truncate">
                    {toArabicDigits(selectedMetric.realm.order)}. {selectedMetric.realm.title}
                  </p>
                  <p className="text-[10.5px] text-[#5E364A] tabular-nums-ar truncate">
                    <span>
                      {toArabicDigits(selectedMetric.answered)}/{toArabicDigits(selectedMetric.total)} سؤال
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-bold text-[#D6286C]">
                      {toArabicDigits(selectedMetric.percent)}٪
                    </span>
                    {selectedMetric.reactionsCount > 0 && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="font-semibold text-[#9E194D]">
                          {toArabicDigits(selectedMetric.reactionsCount)} انطباع
                        </span>
                      </>
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectRealmIndex(selectedIndex + 1)}
                  aria-label="العالم التالي في الرسم البياني"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#5E364A] hover:text-[#D6286C] active:scale-95 transition-transform cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {(onOpenRealm || onOpenLogRealm) && (
                <div className="grid grid-cols-2 gap-1.5 px-1 pb-1">
                  {onOpenRealm && (
                    <button
                      type="button"
                      onClick={() => {
                        onTapFeedback?.();
                        onOpenRealm(selectedMetric.realm.id);
                      }}
                      className="min-h-[44px] px-2.5 ad-cut-chip bg-white border border-[#EFCBD7] hover:border-[#D6286C] text-[11px] font-bold text-[#360D21] flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <span>فتح العالم</span>
                      <ChevronLeft className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
                    </button>
                  )}
                  {onOpenLogRealm && (
                    <button
                      type="button"
                      onClick={() => {
                        onTapFeedback?.();
                        onOpenLogRealm(selectedMetric.realm.id);
                      }}
                      className="min-h-[44px] px-2.5 ad-cut-chip bg-[#FFF4F8] border border-[#F1AFC8] hover:border-[#D6286C] text-[11px] font-bold text-[#9E194D] flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <span>سجل العالم</span>
                      <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Prediction Alignment & Interactive Modes Quick Pulse */}
      {(predictionStats.total > 0 ||
        interactiveStats.cardsDrawn > 0 ||
        interactiveStats.topicsCount > 0 ||
        interactiveStats.challengesCount > 0) && (
        <div className="grid grid-cols-2 gap-2 border-t border-[#F4D9E3] pt-3 tabular-nums-ar">
          <div className="ad-cut-tile bg-[#FFF9FB] border border-[#F4D9E3] p-2.5 flex flex-col gap-1">
            <span className="text-[10.5px] font-bold text-[#8E184B] flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
              <span>بوصلة التوقّع</span>
            </span>
            {predictionStats.total > 0 ? (
              <p className="text-[11px] text-[#360D21] font-semibold leading-snug">
                {toArabicDigits(predictionStats.exact)} تطابق · {toArabicDigits(predictionStats.partial)} تقارب ·{' '}
                {toArabicDigits(predictionStats.discovery)} اكتشاف
              </p>
            ) : (
              <p className="text-[10.5px] text-[#5E364A] leading-snug">
                {isHusband
                  ? 'خمّن اختيارات الشريكة لتنكشف دقة القرب'
                  : 'تظهر هنا دقة توقّعات الشريك'}
              </p>
            )}
          </div>

          <div className="ad-cut-tile bg-[#FFF9FB] border border-[#F4D9E3] p-2.5 flex flex-col gap-1">
            <span className="text-[10.5px] font-bold text-[#8E184B] flex items-center gap-1">
              <HeartHandshake className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
              <span>التفاعل المشترك</span>
            </span>
            <p className="text-[11px] text-[#360D21] font-semibold leading-snug">
              {toArabicDigits(interactiveStats.cardsDrawn)} بطاقة
              {interactiveStats.cardsTried > 0
                ? ` (${toArabicDigits(interactiveStats.cardsTried)} مختارة)`
                : ''}{' '}
              · {toArabicDigits(interactiveStats.topicsCount)} حوار ·{' '}
              {toArabicDigits(interactiveStats.challengesCount)} تحدي
            </p>
          </div>
        </div>
      )}

      {/* Chart 2: D3 Horizontal Comparison Bars + Boundaries & Comfort Compass */}
      <div className="flex flex-col gap-2.5 border-t border-[#F4D9E3] pt-3">
        <div
          role="tablist"
          aria-label="تفاصيل تطور التفاهم"
          className="grid grid-cols-3 gap-1 p-1 ad-cut-tile ad-surface-blush border border-[#EFCBD7]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={detailTab === 'clusters'}
            onClick={() => {
              onTapFeedback?.();
              setDetailTab('clusters');
            }}
            className={`min-h-[44px] px-1.5 ad-cut-chip text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
              detailTab === 'clusters'
                ? 'bg-gradient-to-b from-[#45122B] to-[#300A1D] text-white shadow-xs'
                : 'text-[#5E364A] hover:text-[#360D21]'
            }`}
          >
            المراحل الست
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={detailTab === 'boldness'}
            onClick={() => {
              onTapFeedback?.();
              setDetailTab('boldness');
            }}
            className={`min-h-[44px] px-1.5 ad-cut-chip text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
              detailTab === 'boldness'
                ? 'bg-gradient-to-b from-[#45122B] to-[#300A1D] text-white shadow-xs'
                : 'text-[#5E364A] hover:text-[#360D21]'
            }`}
          >
            النبضات الخمس
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={detailTab === 'compass'}
            onClick={() => {
              onTapFeedback?.();
              setDetailTab('compass');
            }}
            className={`min-h-[44px] px-1.5 ad-cut-chip text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
              detailTab === 'compass'
                ? 'bg-gradient-to-b from-[#45122B] to-[#300A1D] text-white shadow-xs'
                : 'text-[#5E364A] hover:text-[#360D21]'
            }`}
          >
            {isHusband ? 'خريطة الاكتشاف' : 'مرآة التحوّل'}
          </button>
        </div>

        {detailTab === 'clusters' ? (
          <div
            key="clusters"
            className={`flex flex-col gap-2 ${motionEnabled ? 'ad-anim-content-swap' : ''}`}
            role="tabpanel"
            aria-label="المراحل الست للتفاهم"
          >
            {clusterMetrics.map((cluster, idx) => {
              const barWidth = barXScale(cluster.percent);
              const reactionBarWidth = barXScale(cluster.reactionCoveragePercent);
              const content = (
                <>
                  <div className="flex items-baseline justify-between gap-2 text-[11px]">
                    <span className="font-bold text-[#360D21] truncate">
                      {cluster.label}{' '}
                      <span className="font-normal text-[#5E364A] tabular-nums-ar">
                        ({cluster.rangeLabel})
                      </span>
                    </span>
                    <span className="text-[#5E364A] tabular-nums-ar shrink-0">
                      {toArabicDigits(cluster.answered)}/{toArabicDigits(cluster.total)}
                      <span aria-hidden="true"> · </span>
                      <span className="font-bold text-[#D6286C]">
                        {toArabicDigits(cluster.percent)}٪
                      </span>
                      {cluster.reactionsCount > 0 && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-semibold text-[#9E194D]">
                            {toArabicDigits(cluster.reactionsCount)} انطباع
                          </span>
                        </>
                      )}
                    </span>
                  </div>

                  <svg
                    viewBox={`0 0 ${BAR_SVG_WIDTH} ${cluster.reactionsCount > 0 ? BAR_SVG_HEIGHT + 5 : BAR_SVG_HEIGHT}`}
                    className="w-full h-auto block"
                    role="img"
                    aria-label={`${cluster.label}: ${toArabicDigits(cluster.percent)}٪`}
                  >
                    <rect
                      x={0}
                      y={1}
                      width={BAR_SVG_WIDTH}
                      height={8}
                      rx={4}
                      fill="#FCE8F0"
                    />
                    {barWidth > 0 && (
                      <rect
                        x={BAR_SVG_WIDTH - barWidth}
                        y={1}
                        width={barWidth}
                        height={8}
                        rx={4}
                        fill="#D6286C"
                        className={motionEnabled ? 'ad-bar-reveal transition-all duration-300' : undefined}
                        style={motionEnabled ? { animationDelay: `${idx * 45}ms` } : undefined}
                      />
                    )}
                    {cluster.reactionsCount > 0 && reactionBarWidth > 0 && (
                      <rect
                        x={BAR_SVG_WIDTH - reactionBarWidth}
                        y={11}
                        width={reactionBarWidth}
                        height={3.5}
                        rx={1.75}
                        fill="#B4226A"
                        className={motionEnabled ? 'ad-bar-reveal' : undefined}
                        style={motionEnabled ? { animationDelay: `${idx * 45 + 60}ms` } : undefined}
                      />
                    )}
                  </svg>
                </>
              );

              if (onOpenRealm && cluster.firstRealmId) {
                return (
                  <button
                    key={cluster.id}
                    type="button"
                    onClick={() => {
                      onTapFeedback?.();
                      onOpenRealm(cluster.firstRealmId);
                    }}
                    className="w-full min-h-[44px] p-2 ad-cut-tile bg-[#FFF9FB] hover:border-[#D6286C] border border-[#F4D9E3] text-right flex flex-col justify-center gap-1 cursor-pointer transition-colors"
                  >
                    {content}
                  </button>
                );
              }

              return (
                <div key={cluster.id} className="flex flex-col gap-1">
                  {content}
                </div>
              );
            })}
          </div>
        ) : detailTab === 'boldness' ? (
          <div
            key="boldness"
            className={`flex flex-col gap-2.5 ${motionEnabled ? 'ad-anim-content-swap' : ''}`}
            role="tabpanel"
            aria-label="تدرّج الجرأة"
          >
            {boldnessMetrics.map((tier, idx) => {
              const barWidth = barXScale(tier.percent);
              const tierColors = ['#D6286C', '#C42264', '#B4226A', '#9E194D', '#7A123E'];
              const tierColor = tierColors[idx] ?? '#D6286C';
              return (
                <div key={tier.id} className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-2 text-[11px]">
                    <span className="font-bold text-[#360D21] truncate">{tier.label}</span>
                    <span className="text-[#5E364A] tabular-nums-ar shrink-0">
                      {toArabicDigits(tier.answered)}/{toArabicDigits(tier.total)}
                      <span aria-hidden="true"> · </span>
                      <span className="font-bold" style={{ color: tierColor }}>
                        {toArabicDigits(tier.percent)}٪
                      </span>
                      {tier.reactionsCount > 0 && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-semibold text-[#9E194D]">
                            {toArabicDigits(tier.reactionsCount)} انطباع
                          </span>
                        </>
                      )}
                    </span>
                  </div>

                  <svg
                    viewBox={`0 0 ${BAR_SVG_WIDTH} ${BAR_SVG_HEIGHT}`}
                    className="w-full h-auto block"
                    role="img"
                    aria-label={`${tier.label}: ${toArabicDigits(tier.percent)}٪`}
                  >
                    <rect
                      x={0}
                      y={2}
                      width={BAR_SVG_WIDTH}
                      height={8}
                      rx={4}
                      fill="#FCE8F0"
                    />
                    {barWidth > 0 && (
                      <rect
                        x={BAR_SVG_WIDTH - barWidth}
                        y={2}
                        width={barWidth}
                        height={8}
                        rx={4}
                        fill={tierColor}
                        className={motionEnabled ? 'ad-bar-reveal transition-all duration-300' : undefined}
                        style={motionEnabled ? { animationDelay: `${idx * 55}ms` } : undefined}
                      />
                    )}
                  </svg>
                </div>
              );
            })}
          </div>
        ) : (
          <div
            key="compass"
            className={`flex flex-col gap-2.5 ${motionEnabled ? 'ad-anim-content-swap' : ''}`}
            role="tabpanel"
            aria-label={isHusband ? 'خريطة الاكتشاف الحية' : 'مرآة التحوّل والحدود'}
          >
            {isHusband ? (
              <div className="grid grid-cols-2 gap-1.5" aria-label="بطاقات الاكتشاف الست">
                {livingDiscoveryCards.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    disabled={!onOpenRealm}
                    onClick={() => {
                      if (!onOpenRealm) return;
                      onTapFeedback?.();
                      onOpenRealm(card.targetRealmId);
                    }}
                    className="min-h-[54px] p-2 ad-cut-tile bg-[#FFF9FB] border border-[#F4D9E3] hover:border-[#D6286C] text-right flex flex-col justify-between gap-1 cursor-pointer disabled:cursor-default"
                  >
                    <span className="text-[10.5px] font-bold text-[#360D21] leading-snug">
                      {card.title}
                    </span>
                    <span className="text-[10px] text-[#5E364A] leading-snug tabular-nums-ar">
                      {card.detail}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-col gap-1.5" aria-label="مرآة التحول وتحديث الإحساس">
                <div className="ad-cut-tile bg-[#FFF9FB] border border-[#F4D9E3] p-2.5 flex flex-col gap-1.5">
                  <span className="text-[11px] font-bold text-[#8E184B] flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
                    <span>تحديث إحساسكِ عبر الزمن (Evolution Re-Play)</span>
                  </span>
                  {evolutionTimeline.length > 0 ? (
                    <div className="flex flex-col gap-1">
                      {evolutionTimeline.map((snap, idx) => (
                        <button
                          key={`${snap.questionId}-${snap.recordedAt}-${idx}`}
                          type="button"
                          disabled={!onOpenRealm}
                          onClick={() => {
                            if (!onOpenRealm) return;
                            onTapFeedback?.();
                            onOpenRealm(snap.axisId);
                          }}
                          className="w-full min-h-[44px] px-2.5 py-1.5 ad-cut-tile bg-white border border-[#F4D9E3] hover:border-[#D6286C] text-right flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block text-[11px] font-bold text-[#360D21] truncate">
                              {snap.realmTitle}
                            </span>
                            <span className="block text-[10px] text-[#5E364A] truncate">
                              {snap.shiftNote}
                            </span>
                          </span>
                          <ChevronLeft className="w-3.5 h-3.5 text-[#D6286C] shrink-0" aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[10.5px] text-[#5E364A] leading-relaxed">
                      عند إعادة زيارة أي سؤال وتحديث إحساسكِ بنبرة أدفأ أو أجرأ، تتوثق لحظة تحرركِ هنا دون أي أرقام سلبية.
                    </p>
                  )}
                </div>
              </div>
            )}

            {boundariesSummary.totalSignals === 0 ? (
              <div className="ad-cut-tile bg-[#FFF9FB] border border-dashed border-[#EFCBD7] p-3 text-center">
                <Compass className="w-4 h-4 text-[#D6286C] mx-auto mb-1" aria-hidden="true" />
                <p className="text-[11px] font-bold text-[#360D21]">
                  خريطة الراحة والحدود لم تتشكّل بعد
                </p>
                <p className="text-[10.5px] text-[#5E364A] mt-0.5 leading-relaxed">
                  تمتلئ تلقائياً عند الإجابة في عوالم الثقة والحدود والأمان، أو عند تمييز اختيارات «نخطط له معاً».
                </p>
              </div>
            ) : (
              <>
                {boundariesSummary.comfortSignals.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-bold text-[#8E184B] flex items-center gap-1">
                      <HeartHandshake className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
                      <span>مفاتيح الراحة والقرب</span>
                    </span>
                    {boundariesSummary.comfortSignals.slice(0, 3).map((sig, i) => (
                      <button
                        key={`comfort-${i}`}
                        type="button"
                        disabled={!onOpenLogRealm}
                        onClick={() => {
                          if (!onOpenLogRealm) return;
                          onTapFeedback?.();
                          onOpenLogRealm(sig.realmId);
                        }}
                        className="w-full min-h-[44px] px-2.5 py-1.5 ad-cut-tile bg-[#FFF9FB] border border-[#F4D9E3] hover:border-[#D6286C] text-right flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-[11px] font-bold text-[#360D21] truncate">
                            {sig.label}
                          </span>
                          <span className="block text-[10px] text-[#5E364A] truncate">
                            {sig.source}
                          </span>
                        </span>
                        {onOpenLogRealm && (
                          <ChevronLeft className="w-3.5 h-3.5 text-[#9E194D] shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {boundariesSummary.boundariesSignals.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-bold text-[#45122B] flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#9E194D]" aria-hidden="true" />
                      <span>الحدود والخصوصية المتفق عليها</span>
                    </span>
                    {boundariesSummary.boundariesSignals.slice(0, 3).map((sig, i) => (
                      <button
                        key={`boundary-${i}`}
                        type="button"
                        disabled={!onOpenLogRealm}
                        onClick={() => {
                          if (!onOpenLogRealm) return;
                          onTapFeedback?.();
                          onOpenLogRealm(sig.realmId);
                        }}
                        className="w-full min-h-[44px] px-2.5 py-1.5 ad-cut-tile bg-[#FFF9FB] border border-[#F4D9E3] hover:border-[#D6286C] text-right flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-[11px] font-bold text-[#360D21] truncate">
                            {sig.label}
                          </span>
                          <span className="block text-[10px] text-[#5E364A] truncate">
                            {sig.source}
                          </span>
                        </span>
                        {onOpenLogRealm && (
                          <ChevronLeft className="w-3.5 h-3.5 text-[#9E194D] shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {boundariesSummary.sharedPlans.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-bold text-[#9A4A24] flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-[#9A4A24]" aria-hidden="true" />
                      <span>مشاريع ووعود مشتركة</span>
                    </span>
                    {boundariesSummary.sharedPlans.slice(0, 3).map((sig, i) => (
                      <button
                        key={`plan-${i}`}
                        type="button"
                        disabled={!onOpenLogRealm || !sig.realmId}
                        onClick={() => {
                          if (!onOpenLogRealm || !sig.realmId) return;
                          onTapFeedback?.();
                          onOpenLogRealm(sig.realmId);
                        }}
                        className="w-full min-h-[44px] px-2.5 py-1.5 ad-cut-tile bg-[#FFFDFB] border border-[#F2DCCF] hover:border-[#D6286C] text-right flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-[11px] font-bold text-[#360D21] truncate">
                            {sig.label}
                          </span>
                          <span className="block text-[10px] text-[#5E364A] truncate">
                            {sig.source}
                          </span>
                        </span>
                        {onOpenLogRealm && sig.realmId && (
                          <ChevronLeft className="w-3.5 h-3.5 text-[#9A4A24] shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Quiet unboxed reaction breakdown or empty guidance */}
        {totalReactionsAll > 0 ? (
          <p className="text-[10.5px] text-[#5E364A] tabular-nums-ar border-t border-[#F4D9E3] pt-2 leading-relaxed text-center">
            <span className="font-bold text-[#4B1732]">انطباعات التفاهم:</span>{' '}
            {(Object.keys(REACTION_LABELS) as PartnerReactionType[])
              .filter((key) => reactionsBySetId.countsByType[key] > 0)
              .map((key, idx, arr) => (
                <React.Fragment key={key}>
                  <span>
                    {REACTION_LABELS[key]} ({toArabicDigits(reactionsBySetId.countsByType[key])})
                  </span>
                  {idx < arr.length - 1 && <span aria-hidden="true"> · </span>}
                </React.Fragment>
              ))}
          </p>
        ) : totalAnsweredAll === 0 ? (
          <p className="text-[10.5px] text-[#5E364A] border-t border-[#F4D9E3] pt-2 leading-relaxed text-center">
            {isHusband
              ? 'ستمتلئ الرسوم تلقائياً فور مزامنة اختيارات الشريكة وتبادل الانطباعات.'
              : 'يمتلئ هذا المنحنى تلقائياً مع تقدّمكِ في العوالم وتفاعل الشريك.'}
          </p>
        ) : null}
      </div>
    </section>
  );
}
