import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, Sparkles } from 'lucide-react';
import type { GameMode, GameProgress, GameRealm } from '../data/types';
import { formatSetsCount, getPlatformProgress, toArabicDigits } from '../game/engine';
import { getModeDefinition, type ModeMetricsContext } from '../game/modeRegistry';
import { useActionLock } from '../utils/useActionLock';
import { loadLastSelectedModeId, saveLastSelectedModeId } from '../utils/sessionDrafts';
import { BrandMark } from './BrandMark';
import { ArtworkFrame } from './ArtworkFrame';
import {
  ArchCrownOrnament,
  RoseDivider,
  RealmMotifIcon,
} from './RoseFiligree';

import type { InteractiveModeId } from './InteractiveModeScreen';

interface ModesScreenProps {
  modes: GameMode[];
  realms: GameRealm[];
  progress: GameProgress;
  onOpenMagazine?: () => void;
  onExploreRealms: () => void;
  onOpenInteractiveMode?: (modeId: InteractiveModeId) => void;
  onOpenEveningRitual?: () => void;
  onBack?: () => void;
  onTapFeedback?: () => void;
  motionEnabled: boolean;
  transitionClassName?: string;
}

/**
 * شاشة أنماط اللعبة — تعتمد نفس التصميم الوردي الملكي بالكامل،
 * وتستعرض الأنماط الحية مع إحصاءات التقدم لكل نمط.
 */
export function ModesScreen({
  modes,
  realms,
  progress,
  onOpenMagazine,
  onExploreRealms,
  onOpenInteractiveMode,
  onOpenEveningRitual,
  onBack,
  onTapFeedback,
  motionEnabled,
  transitionClassName = 'ad-anim-screen-curtain',
}: ModesScreenProps) {
  const isHusband = progress.role === 'husband';
  const platform = useMemo(
    () => getPlatformProgress(progress, modes, realms),
    [progress, modes, realms]
  );
  const overall = platform.questionsSummary;
  const [selectedModeId, setSelectedModeId] = useState<string>(() => {
    const saved = loadLastSelectedModeId();
    if (saved && modes.some((m) => m.id === saved)) {
      return saved;
    }
    return modes[0]?.id ?? 'mode-magazine';
  });
  const { runLocked } = useActionLock(450);
  const stageTouchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    saveLastSelectedModeId(selectedModeId);
  }, [selectedModeId]);

  const activeMode = modes.find((m) => m.id === selectedModeId) ?? modes[0];

  const handleStageTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    stageTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleStageTouchEnd = (e: React.TouchEvent) => {
    const start = stageTouchStartRef.current;
    stageTouchStartRef.current = null;
    if (!start || modes.length <= 1) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      const currentIdx = Math.max(0, modes.findIndex((m) => m.id === activeMode.id));
      const delta = dx < 0 ? 1 : -1;
      const nextIdx = (currentIdx + delta + modes.length) % modes.length;
      onTapFeedback?.();
      setSelectedModeId(modes[nextIdx].id);
    }
  };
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

  const getModePercent = (modeId: string): number =>
    getModeDefinition(modeId)?.getPercent(progress, metricsCtx) ?? 0;

  const activeModeDef = getModeDefinition(activeMode.id);
  const [headerStatLeft, headerStatRight] = activeModeDef?.getHeaderStats(
    progress,
    metricsCtx,
    formatSetsCount,
    toArabicDigits
  ) ?? ['', ''];
  const primaryMetricLabel =
    activeModeDef?.getPrimaryMetricLabel(progress, metricsCtx, toArabicDigits) ?? '';

  const handleLaunchMode = () => {
    if (activeMode.id === 'mode-magazine') {
      if (onOpenMagazine) {
        runLocked(() => {
          onTapFeedback?.();
          onOpenMagazine();
        });
      }
      return;
    }
    if (activeMode.id === 'mode-questions') {
      runLocked(() => {
        onTapFeedback?.();
        onExploreRealms();
      });
      return;
    }
    if (
      onOpenInteractiveMode &&
      (activeMode.id === 'mode-cards' ||
        activeMode.id === 'mode-dialogue' ||
        activeMode.id === 'mode-challenges')
    ) {
      const targetId = activeMode.id;
      runLocked(() => {
        onTapFeedback?.();
        onOpenInteractiveMode(targetId);
      });
    }
  };

  return (
    <section
      className={`relative flex-1 min-h-0 flex flex-col justify-start pt-safe pb-nav-dock overflow-hidden ${
        motionEnabled ? transitionClassName : ''
      }`}
      aria-label="أنماط اللعبة"
    >
      {/* Balanced Editorial Masthead Header with Back-to-Home Control */}
      <header className="shrink-0 px-3 sm:px-4">
        <div className="grid grid-cols-[minmax(7.5rem,1fr)_auto_minmax(7.5rem,1fr)] items-center gap-1 min-h-[44px]">
          <div className="justify-self-start flex items-center">
            {onBack ? (
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  onBack();
                }}
                aria-label="العودة إلى الرئيسية"
                className="shrink-0 min-w-[44px] min-h-[44px] rounded-full bg-white/95 border border-[#EFCBD7] flex items-center justify-center text-[#360D21] hover:text-[#D6286C] active:scale-95 transition-[color,transform] duration-150 cursor-pointer shadow-xs"
              >
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </button>
            ) : (
              <span className="shrink-0 w-[44px] h-[44px]" aria-hidden="true" />
            )}
          </div>

          <div className="flex items-center justify-center min-w-0">
            <BrandMark />
          </div>

          <span className="justify-self-end" aria-hidden="true" />
        </div>

        <div
          aria-hidden="true"
          className="mt-1 h-px w-full bg-gradient-to-l from-transparent via-[#D6286C]/30 to-transparent"
        />
      </header>

      {/* Upper Stage: Anchored Directly Under Header — Balanced Arched Portal & Editorial Column */}
      <div
        key={activeMode.id}
        onTouchStart={handleStageTouchStart}
        onTouchEnd={handleStageTouchEnd}
        className={`relative flex-1 min-h-0 max-h-[min(520px,64dvh)] mt-2 sm:mt-2.5 mb-1.5 px-4 sm:px-5 grid grid-cols-[1.06fr_0.98fr] sm:grid-cols-[1.04fr_1.02fr] gap-2.5 sm:gap-3.5 items-stretch ${
          motionEnabled ? 'ad-anim-content-swap' : ''
        }`}
      >
        {/* Right Column (RTL first): Full-Height Vertical Crowned Arched Portal */}
        <div className="flex flex-col items-center justify-start h-full min-h-0">
          <div className="shrink-0 -mb-0.5">
            <ArchCrownOrnament color={activeMode.accentHex} />
          </div>

          <div className="relative w-full flex-1 min-h-0 flex items-center justify-center">
            {/* Soft Breathing Luminous Halo */}
            <div
              aria-hidden="true"
              className={`absolute -inset-2 rounded-t-[140px] rounded-b-[32px] blur-md pointer-events-none ${
                motionEnabled ? 'ad-anim-halo' : 'opacity-65'
              }`}
              style={{
                background: `radial-gradient(circle at 50% 45%, ${activeMode.accentHex}38 0%, transparent 72%)`,
              }}
            />

            {/* Tilted Rose-Silk Backdrop Silhouette */}
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-t-[130px] rounded-b-[26px] bg-gradient-to-b from-[#F9BBD2] to-[#F39CBE] -rotate-2 opacity-85"
            />

            {/* Main Ornamental Arched Frame */}
            <div
              className="relative h-full w-full rounded-t-[130px] rounded-b-[26px] bg-gradient-to-b from-white to-[#FFF0F6] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.96),0_18px_44px_rgba(180,34,106,0.22)] border"
              style={{ borderColor: `${activeMode.accentHex}52` }}
            >
              <div className="relative w-full h-full rounded-t-[122px] rounded-b-[20px] overflow-hidden bg-[#FAD3E2] ring-1 ring-inset ring-[#FFE0D4]/70">
                <ArtworkFrame
                  src={activeMode.artworkSrc}
                  alt={activeMode.title}
                  accentHex={activeMode.accentHex}
                  motif={activeMode.motif}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  className="w-full h-full object-cover object-center"
                />

                {/* Subtle warm rose vignette along bottom edge */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#360D21]/28 to-transparent"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Left Column (RTL second): Direct Editorial Typography + Centered Divider + Bottom Porcelain Card */}
        <div className="relative flex flex-col justify-between h-full min-h-0 overflow-y-auto ad-no-scrollbar pt-[22px] pb-0.5 gap-1.5">
          {/* Top Editorial Group seated directly on silk canvas without boxy container */}
          <div className="px-1 py-0.5 flex flex-col gap-0.5">
            <div className="flex flex-col items-start gap-0.5">
              <div className="flex items-center gap-2">
                <span
                  dir="ltr"
                  className="font-display-en text-[1.7rem] sm:text-[1.95rem] font-bold leading-none drop-shadow-[0_1px_0_rgba(255,255,255,0.8)]"
                  style={{ color: activeMode.accentHex }}
                >
                  {activeMode.romanNumeral}
                </span>
                <span style={{ color: activeMode.accentHex }}>
                  <RealmMotifIcon motif={activeMode.motif} className="w-4 h-4" />
                </span>
              </div>
              <span className="text-[11px] font-bold text-[#5E364A]">
                {activeMode.id === 'mode-questions' && isHusband
                  ? platform.partnerSynced
                    ? `اختيارات ${progress.partnerSnapshot?.partnerName || 'الشريكة'}`
                    : `بانتظار مزامنة ${progress.partnerSnapshot?.partnerName || 'الشريكة'}`
                  : activeMode.statusLabel}
              </span>
            </div>

            <div>
              <h1 className="font-display-ar text-[1.28rem] sm:text-[1.52rem] font-bold text-[#360D21] leading-[1.2] [text-wrap:balance]">
                {activeMode.title}
              </h1>
              <p className="text-[11.5px] sm:text-[12.5px] text-[#5E364A] leading-[1.46] mt-0.5">
                {activeMode.tagline}
              </p>
            </div>
          </div>

          {/* Centered Floral Waist Ornament bridging Top Editorial & Bottom Action Card */}
          <div className="shrink-0">
            <RoseDivider color={activeMode.accentHex} />
          </div>

          {/* Bottom Frosted Porcelain Action Card Flush with Portrait Base */}
          <div className="shrink-0 ad-cut-tile ad-surface-porcelain border border-[#F1AFC8]/85 p-2.5 sm:p-3 flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] font-bold text-[#5E364A] tabular-nums-ar">
              <span>{headerStatLeft}</span>
              <span>{headerStatRight}</span>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-0.5 text-[11px] font-semibold">
                <span className="text-[#5E364A] tabular-nums-ar">{primaryMetricLabel}</span>
                <span
                  className="text-xs sm:text-[13px] font-bold tabular-nums-ar"
                  style={{ color: activeMode.accentHex }}
                >
                  {toArabicDigits(getModePercent(activeMode.id))}٪
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#FAD0E0] overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-500"
                  style={{
                    width: `${getModePercent(activeMode.id)}%`,
                    backgroundColor: activeMode.accentHex,
                  }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleLaunchMode}
              style={{
                backgroundImage: `linear-gradient(135deg, ${activeMode.accentHex} 0%, #8E184B 100%)`,
              }}
              className="w-full min-h-[48px] ad-cut-tile ad-shimmer-btn text-white font-bold text-xs sm:text-[13px] flex items-center justify-center gap-1.5 ring-1 ring-inset ring-white/25 hover:brightness-105 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_10px_22px_rgba(214,40,108,0.28)] active:scale-[0.98] transition-[transform,filter,border-color,box-shadow] duration-150 cursor-pointer"
            >
              <span>
                {activeMode.id === 'mode-questions' && isHusband
                  ? 'استعراض اختياراتها'
                  : activeMode.ctaLabel}
              </span>
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Connected Modes Thread — Snug Spacing Between Portrait and Bottom Nav */}
      <div className="relative shrink-0 px-4 sm:px-5 pt-1 pb-0.5">
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#5E364A] mb-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold text-[#360D21] shrink-0">
              أنماط اللعبة ({toArabicDigits(modes.length)})
            </span>
            <span className="tabular-nums-ar font-semibold truncate">
              الإنجاز العام: {toArabicDigits(platform.overallPercent)}٪
            </span>
          </div>
          {onOpenEveningRitual && (
            <button
              type="button"
              onClick={() => {
                onTapFeedback?.();
                onOpenEveningRitual();
              }}
              className="shrink-0 min-h-[44px] px-2.5 ad-cut-tile bg-white/95 border border-[#E89CB7] hover:border-[#D6286C] text-[11px] font-bold text-[#8E184B] flex items-center gap-1.5 cursor-pointer active:scale-[0.97] transition-[border-color,transform]"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
              <span>أمسية من ٣ خطوات</span>
            </button>
          )}
        </div>

        <div className="relative">
          {/* Connecting Rose Hairline Thread */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 -translate-y-1/2 inset-x-3 h-px bg-[#E894B5]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-5 z-20 bg-gradient-to-r from-[#FFE5F0]/90 to-transparent"
          />

          <div
            role="list"
            aria-label="قائمة أنماط اللعبة"
            className="relative z-10 flex items-stretch gap-2 overflow-x-auto snap-x snap-mandatory ad-no-scrollbar py-0.5 pl-2 scroll-px-1"
          >
            {modes.map((m) => {
              const isSelected = m.id === activeMode.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="listitem"
                  onClick={(e) => {
                    onTapFeedback?.();
                    setSelectedModeId(m.id);
                    e.currentTarget.scrollIntoView({
                      behavior: motionEnabled ? 'smooth' : 'auto',
                      inline: 'nearest',
                      block: 'nearest',
                    });
                  }}
                  aria-pressed={isSelected}
                  style={
                    isSelected
                      ? {
                          background: `linear-gradient(135deg, ${m.accentHex} 0%, #9E194D 100%)`,
                          borderColor: m.accentHex,
                        }
                      : undefined
                  }
                  className={`relative shrink-0 w-[114px] sm:w-[126px] snap-start h-[78px] sm:h-[96px] px-2.5 sm:px-3 py-2 sm:py-2.5 ad-cut-tile border flex flex-col justify-between text-right active:scale-[0.97] transition-[transform,background-color,border-color,box-shadow] duration-150 cursor-pointer overflow-hidden ${
                    isSelected
                      ? 'text-white shadow-[0_10px_24px_rgba(214,40,108,0.28)] ring-1 ring-inset ring-white/25'
                      : 'ad-surface-porcelain-soft text-[#360D21] border-[#F1AFC8] hover:border-[#D6286C]'
                  }`}
                >
                  <div className="flex items-center justify-between w-full gap-1">
                    <div className="flex items-center gap-1">
                      <span
                        style={!isSelected ? { color: m.accentHex } : undefined}
                        className={isSelected ? 'text-white/90' : ''}
                      >
                        <RealmMotifIcon motif={m.motif} className="w-3.5 h-3.5" />
                      </span>
                      <span
                        dir="ltr"
                        className={`font-display-en text-xs sm:text-[13px] font-bold leading-none ${
                          isSelected ? 'text-white' : ''
                        }`}
                        style={!isSelected ? { color: m.accentHex } : undefined}
                      >
                        {m.romanNumeral}
                      </span>
                    </div>
                    <span
                      className={`text-[11px] font-bold leading-none tabular-nums-ar inline-flex items-center gap-1 ${
                        isSelected ? 'text-white' : 'text-[#5E364A]'
                      }`}
                    >
                      {`${toArabicDigits(getModePercent(m.id))}٪`}
                    </span>
                  </div>

                  <p className="text-xs sm:text-[13px] font-bold leading-snug line-clamp-2 w-full">
                    {m.title}
                  </p>

                  {/* Thin mode progress bar */}
                  <div
                    className={`h-[2.5px] w-full rounded-full overflow-hidden ${
                      isSelected ? 'bg-white/25' : 'bg-[#FAD0E0]'
                    }`}
                  >
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${getModePercent(m.id)}%`,
                        backgroundColor: isSelected ? '#FFFFFF' : m.accentHex,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
