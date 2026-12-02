import React from 'react';
import { ArrowLeft, Link2, Play, Sparkles } from 'lucide-react';
import { HOME_ARTWORK_SRC } from '../data/realmCatalogMeta';
import type { DailyWhisperSuggestion } from '../data/interactiveModes';
import type { DeviceRole } from '../data/types';
import { toArabicDigits, type ResumeTarget } from '../game/engine';
import { useHasNativeNearby } from '../sync/usePlatformCapabilities';
import { useActionLock } from '../utils/useActionLock';
import { usePrefersReducedMotion } from '../utils/usePrefersReducedMotion';
import { ArtworkFrame } from './ArtworkFrame';
import {
  HomeBrandCrest,
  HomeFallingPetals,
  HomeFloralDivider,
  HomeRoyalSeal,
  HomeSilkDrapeDivider,
  HomeTopCanopy,
} from './home/HomeOrnaments';

interface HomeScreenProps {
  role?: DeviceRole;
  partnerName?: string;
  hasPartnerSync?: boolean;
  resumeTarget?: ResumeTarget | null;
  interactiveResumeLabel?: string | null;
  dailyWhisper?: DailyWhisperSuggestion | null;
  tonightHighlightMeta?: {
    realmTitle: string;
    setTitle: string;
    questionNumber: number;
    note?: string;
  } | null;
  unseenReactionCount?: number;
  onStart: () => void;
  onResume?: () => void;
  onResumeInteractive?: () => void;
  onOpenDailyWhisper?: () => void;
  onOpenTonightHighlight?: () => void;
  onOpenPartnerPulse?: () => void;
  onOpenEveningRitual?: () => void;
  onOpenSync?: () => void;
  onSealTap?: () => void;
  motionEnabled: boolean;
  transitionClassName?: string;
}

/**
 * الشاشة الرئيسية — بوابة حريرية وردية متوّجة بزخارف علوية، بتلات ورد متساقطة، وختم وردي متناغم
 */
export function HomeScreen({
  role = 'wife',
  partnerName = 'الشريكة',
  hasPartnerSync = true,
  resumeTarget = null,
  interactiveResumeLabel = null,
  dailyWhisper = null,
  tonightHighlightMeta = null,
  unseenReactionCount = 0,
  onStart,
  onResume,
  onResumeInteractive,
  onOpenDailyWhisper,
  onOpenTonightHighlight,
  onOpenPartnerPulse,
  onOpenEveningRitual,
  onOpenSync,
  onSealTap,
  motionEnabled,
  transitionClassName = 'ad-anim-screen-curtain',
}: HomeScreenProps) {
  const hasNativeNearby = useHasNativeNearby();
  const prefersReducedMotion = usePrefersReducedMotion();
  const effectiveMotion = motionEnabled && !prefersReducedMotion;
  const { runLocked } = useActionLock(450);

  const resumeLabel = (() => {
    if (!resumeTarget) return '';
    if (role === 'husband') {
      if (resumeTarget.reason === 'updated') {
        return `جديد ${partnerName}: ${resumeTarget.realm.title} · ${resumeTarget.set.title}`;
      }
      if (resumeTarget.reason === 'review') {
        return `مراجعة ${partnerName}: ${resumeTarget.realm.title} · ${resumeTarget.set.title}`;
      }
    }
    return `استكمال: ${resumeTarget.realm.title} · ${resumeTarget.set.title}`;
  })();

  const showHusbandTonightPulse =
    role === 'husband' && Boolean(tonightHighlightMeta) && Boolean(onOpenTonightHighlight);
  const showWifeReactionPulse =
    role === 'wife' && unseenReactionCount > 0 && Boolean(onOpenPartnerPulse);

  const showSyncBtn = !hasPartnerSync && Boolean(onOpenSync);
  const showRitualBtn = Boolean(onOpenEveningRitual);
  const showWhisperBtn = Boolean(dailyWhisper && onOpenDailyWhisper);
  const utilityCount =
    (showSyncBtn ? 1 : 0) + (showRitualBtn ? 1 : 0) + (showWhisperBtn ? 1 : 0);

  return (
    <section
      className={`relative flex-1 min-h-0 flex flex-col justify-between overflow-hidden ${
        effectiveMotion ? transitionClassName : ''
      }`}
      aria-label="الشاشة الرئيسية"
    >
      {/* Top 62%: Full-Bleed Candlelit Rose-Quartz Silk Artwork with Sculpted Curved Cutout */}
      <div className="relative flex-1 min-h-0 overflow-hidden bg-[#FAD3E2]">
        <ArtworkFrame
          src={HOME_ARTWORK_SRC}
          alt="أقواس الكوارتز الوردي وحرير الورود"
          accentHex="#D6286C"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className="w-full h-full object-cover object-center scale-[1.03]"
        />

        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-[#2A0817]/16 to-transparent"
        />

        <HomeTopCanopy />
        <HomeFallingPetals motionEnabled={effectiveMotion} layer="mid" />
        <HomeSilkDrapeDivider />
      </div>

      {/* Bottom 36%: Seamless Velvety Rose-Silk Editorial Stage */}
      <div
        className={`relative z-20 shrink-0 px-6 pb-[max(0.85rem,env(safe-area-inset-bottom))] pt-0 flex flex-col items-center text-center gap-1.5 bg-gradient-to-b from-[#FFEAF1] via-[#FFE4EE] to-[#FFD8E7] ${
          effectiveMotion ? 'ad-anim-fade-up' : ''
        }`}
      >
        <HomeRoyalSeal role={role} motionEnabled={effectiveMotion} onSealTap={onSealTap} />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-6 bottom-0 bg-[radial-gradient(ellipse_74%_58%_at_50%_42%,rgba(255,255,255,0.52)_0%,transparent_74%)]"
        />

        <div className="relative z-10 flex flex-col items-center text-center gap-1.5 w-full">
          <HomeBrandCrest />

          <div className="w-40">
            <HomeFloralDivider />
          </div>

          <p className="max-w-[30ch] text-[13px] sm:text-sm leading-relaxed text-[#5E364A] font-medium">
            {role === 'husband'
              ? hasPartnerSync
                ? `نسخة الزوج — استعراض اختيارات ${partnerName} المتزامنة مع بطاقات الجرأة، همسات الحوار، وتحديات المساء.`
                : hasNativeNearby
                  ? 'نسخة الزوج — اقترن بجهاز الشريكة قريباً أو سحابياً لاستعراض اختياراتها ومشاركتها في الأنماط التفاعلية.'
                  : 'نسخة الزوج — اربط حسابك سحابياً مع جهاز الشريكة لاستعراض اختياراتها ومشاركتها في الأنماط التفاعلية.'
              : 'تجربة تفاعلية دافئة تجمع الأسئلة، بطاقات الجرأة، همسات الحوار، وتحديات المساء بخصوصية تامة.'}
          </p>

          <button
            type="button"
            data-start="true"
            onClick={() => runLocked(onStart)}
            className="group ad-shimmer-btn relative w-full min-h-[52px] ad-cut-tile bg-gradient-to-l from-[#D6286C] via-[#C62161] to-[#AE1752] text-white font-bold text-base flex items-center justify-center px-14 ring-1 ring-inset ring-white/30 shadow-[0_14px_34px_rgba(186,29,88,0.34),inset_0_1px_0_rgba(255,255,255,0.32)] active:scale-[0.98] transition-[transform,filter,box-shadow] duration-150 hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#360D21] cursor-pointer"
          >
            <span>{role === 'husband' ? 'ابدأ الاستعراض' : 'ابدئي التجربة'}</span>
            <span className="absolute left-3 w-9 h-9 ad-cut-chip bg-white text-[#D6286C] flex items-center justify-center transition-transform duration-150 group-hover:-translate-x-1 shadow-[0_2px_8px_rgba(148,22,74,0.18)]">
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </span>
          </button>

          {showHusbandTonightPulse && tonightHighlightMeta && onOpenTonightHighlight ? (
            <button
              type="button"
              onClick={() => runLocked(onOpenTonightHighlight)}
              className="w-full min-h-[44px] px-3.5 ad-cut-tile bg-gradient-to-l from-[#FFF5F9] via-white to-[#FFEAF2] border border-[#D6286C]/55 hover:border-[#D6286C] text-[12px] font-bold text-[#8E184B] flex items-center justify-between gap-2 cursor-pointer transition-[border-color,transform] duration-150 active:scale-[0.985] shadow-xs"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-[#D6286C] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  بانتظار توقّعك الليلة · {tonightHighlightMeta.realmTitle} (س
                  {toArabicDigits(tonightHighlightMeta.questionNumber)})
                </span>
              </span>
              <ArrowLeft className="w-3.5 h-3.5 text-[#D6286C] shrink-0" aria-hidden="true" />
            </button>
          ) : showWifeReactionPulse && onOpenPartnerPulse ? (
            <button
              type="button"
              onClick={() => runLocked(onOpenPartnerPulse)}
              className="w-full min-h-[44px] px-3.5 ad-cut-tile bg-gradient-to-l from-[#FFF5F9] via-white to-[#FFEAF2] border border-[#D6286C]/55 hover:border-[#D6286C] text-[12px] font-bold text-[#8E184B] flex items-center justify-between gap-2 cursor-pointer transition-[border-color,transform] duration-150 active:scale-[0.985] shadow-xs"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-[#D6286C] shrink-0" aria-hidden="true" />
                <span className="truncate tabular-nums-ar">
                  {toArabicDigits(unseenReactionCount)} انطباعات وتوقّعات جديدة من {partnerName}
                </span>
              </span>
              <ArrowLeft className="w-3.5 h-3.5 text-[#D6286C] shrink-0" aria-hidden="true" />
            </button>
          ) : null}

          {resumeTarget && onResume ? (
            <button
              type="button"
              onClick={() => runLocked(onResume)}
              className="w-full min-h-[44px] px-3.5 ad-cut-tile ad-surface-porcelain border border-[#E4B29D]/85 hover:border-[#D6286C] text-[12px] font-bold text-[#6B1D42] flex items-center justify-center gap-2 cursor-pointer transition-[border-color,background-color,transform] duration-150 active:scale-[0.98]"
            >
              <Play className="w-3.5 h-3.5 text-[#D6286C] shrink-0" aria-hidden="true" />
              <span className="truncate">{resumeLabel}</span>
            </button>
          ) : (
            interactiveResumeLabel &&
            onResumeInteractive && (
              <button
                type="button"
                onClick={() => runLocked(onResumeInteractive)}
                className="w-full min-h-[44px] px-3.5 ad-cut-tile ad-surface-porcelain border border-[#E4B29D]/85 hover:border-[#D6286C] text-[12px] font-bold text-[#6B1D42] flex items-center justify-center gap-2 cursor-pointer transition-[border-color,background-color,transform] duration-150 active:scale-[0.98]"
              >
                <Play className="w-3.5 h-3.5 text-[#D6286C] shrink-0" aria-hidden="true" />
                <span className="truncate">{interactiveResumeLabel}</span>
              </button>
            )
          )}

          {utilityCount > 0 ? (
            <div
              className={`w-full grid gap-2 ${
                utilityCount >= 2 ? 'grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {showSyncBtn && onOpenSync && (
                <button
                  type="button"
                  onClick={() => runLocked(onOpenSync)}
                  className="w-full min-h-[44px] px-3 py-1.5 ad-cut-tile ad-surface-porcelain border border-[#E8AFC3] hover:border-[#D6286C] text-[#9E194D] text-[11.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-[border-color,transform] duration-150 active:scale-[0.985]"
                >
                  <Link2 className="w-3.5 h-3.5 text-[#D6286C] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {role === 'husband' ? 'ربط الشريكة' : 'ربط الشريك'}
                  </span>
                </button>
              )}

              {showRitualBtn && onOpenEveningRitual && (
                <button
                  type="button"
                  onClick={() => runLocked(onOpenEveningRitual)}
                  className="w-full min-h-[44px] px-3 py-1.5 ad-cut-tile ad-surface-porcelain border border-[#E89CB7] hover:border-[#D6286C] text-[#8E184B] text-[11.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-[border-color,transform] duration-150 active:scale-[0.985]"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#D6286C] shrink-0" aria-hidden="true" />
                  <span className="truncate">أمسية من ٣ خطوات</span>
                </button>
              )}

              {showWhisperBtn && dailyWhisper && onOpenDailyWhisper && (
                <button
                  type="button"
                  onClick={() => runLocked(onOpenDailyWhisper)}
                  className={`w-full min-h-[44px] px-3 py-1.5 ad-cut-tile ad-surface-porcelain-soft border border-[#F1AFC8] hover:border-[#D6286C] text-right flex items-center justify-between gap-2 cursor-pointer transition-[border-color,transform] duration-150 active:scale-[0.985] ${
                    utilityCount === 3 ? 'col-span-2' : ''
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <Sparkles className="w-3.5 h-3.5 text-[#D6286C] shrink-0" aria-hidden="true" />
                    <span className="min-w-0 truncate text-[11.5px] font-bold text-[#360D21]">
                      {dailyWhisper.title}
                    </span>
                  </span>
                  {utilityCount !== 2 && (
                    <span className="shrink-0 text-[11px] font-bold text-[#B4226A]">
                      {dailyWhisper.ctaLabel}
                    </span>
                  )}
                </button>
              )}
            </div>
          ) : null}
        </div>
      </div>

      <HomeFallingPetals motionEnabled={effectiveMotion} layer="edge" />
    </section>
  );
}
