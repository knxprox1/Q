import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  Copy,
  Eye,
  GitBranch,
  Heart,
  MessageCircleHeart,
  MoveHorizontal,
  RotateCcw,
  ScanSearch,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Stamp,
} from 'lucide-react';
import type {
  HotspotSceneVariant,
  MagazineBranchingStoryPageData,
  MagazineCovenantContractPageData,
  MagazineCoverPageData,
  MagazineCurtainSliderPageData,
  MagazineHotspotMapPageData,
  MagazineIssue,
  MagazineScratchCardsPageData,
  MagazineSensoryPanelsPageData,
  MagazineWaxSealPageData,
  MagazineXRayLensPageData,
  SensoryPanelMood,
} from '../../data/magazineIssues';
import { toArabicDigits } from '../../game/engine';
import { ArtworkFrame } from '../ArtworkFrame';
import { CornerRoseFiligree, RoseDivider } from '../RoseFiligree';

function RichEditorialText({
  text,
  className,
  dropCapFirst = false,
}: {
  text: string;
  className: string;
  dropCapFirst?: boolean;
}) {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paragraphs.length <= 1) {
    return (
      <p className={`ad-reader-prose ${className} ${dropCapFirst ? 'ad-mag-dropcap' : ''}`}>
        {text}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {paragraphs.map((para, idx) => (
        <p
          key={idx}
          className={`ad-reader-prose ${className} ${dropCapFirst && idx === 0 ? 'ad-mag-dropcap' : ''}`}
        >
          {para}
        </p>
      ))}
    </div>
  );
}

function HotspotVectorArt({
  variant,
  accentHex,
  activeX,
  activeY,
}: {
  variant: HotspotSceneVariant;
  accentHex: string;
  activeX?: number;
  activeY?: number;
}) {
  const focusX = ((activeX ?? 50) / 100) * 360;
  const focusY = ((activeY ?? 50) / 100) * 220;

  return (
    <svg viewBox="0 0 360 220" className="w-full h-full" aria-hidden="true">
      <defs>
        <radialGradient id={`hs-glow-${variant}`} cx="50%" cy="52%" r="56%">
          <stop offset="0%" stopColor={accentHex} stopOpacity="0.24" />
          <stop offset="65%" stopColor="#F5B5CD" stopOpacity="0.12" />
          <stop offset="100%" stopColor={accentHex} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`hs-focus-${variant}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={accentHex} stopOpacity="0.32" />
          <stop offset="100%" stopColor={accentHex} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`hs-line-${variant}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#D6286C" />
          <stop offset="55%" stopColor={accentHex} />
          <stop offset="100%" stopColor="#D69A86" />
        </linearGradient>
      </defs>

      <circle cx="180" cy="112" r="98" fill={`url(#hs-glow-${variant})`} />
      <circle
        cx="180"
        cy="112"
        r="86"
        fill="none"
        stroke={accentHex}
        strokeOpacity="0.22"
        strokeWidth="1"
        strokeDasharray="4 5"
      />
      <circle
        cx="180"
        cy="112"
        r="62"
        fill="none"
        stroke="#D69A86"
        strokeOpacity="0.25"
        strokeWidth="0.85"
      />

      {/* Dynamic coordinate reticle highlighting active point */}
      <circle cx={focusX} cy={focusY} r="36" fill={`url(#hs-focus-${variant})`} />
      <line
        x1={focusX}
        y1="14"
        x2={focusX}
        y2="206"
        stroke={accentHex}
        strokeOpacity="0.16"
        strokeWidth="0.9"
        strokeDasharray="3 4"
      />
      <line
        x1="18"
        y1={focusY}
        x2="342"
        y2={focusY}
        stroke={accentHex}
        strokeOpacity="0.16"
        strokeWidth="0.9"
        strokeDasharray="3 4"
      />

      {variant === 'nerve-bloom' && (
        <g
          fill="none"
          stroke={`url(#hs-line-${variant})`}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            d="M132 32 C122 66 130 92 126 116 C122 142 144 176 180 186 C216 176 238 142 234 116 C230 92 238 66 228 32"
            strokeWidth="2.2"
          />
          <path
            d="M180 34 C178 72 178 112 180 156"
            strokeWidth="1.4"
            strokeOpacity="0.52"
            strokeDasharray="3 4"
          />
          <path d="M142 122 Q180 144 218 122" strokeWidth="1.7" strokeOpacity="0.7" />
          <path d="M164 148 Q180 166 196 148" strokeWidth="1.9" />
          <path
            d="M96 96 C112 86 122 92 126 106 M264 96 C248 86 238 92 234 106"
            strokeWidth="1.3"
            strokeOpacity="0.55"
          />
        </g>
      )}

      {variant === 'pelvic-bridge' && (
        <g
          fill="none"
          stroke={`url(#hs-line-${variant})`}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            d="M74 156 C108 126 138 98 180 96 C222 94 252 126 286 156"
            strokeWidth="2.2"
          />
          <path
            d="M110 158 C138 136 158 124 180 124 C202 124 222 136 250 158"
            strokeWidth="1.7"
            strokeOpacity="0.72"
          />
          <ellipse
            cx="180"
            cy="126"
            rx="46"
            ry="22"
            strokeWidth="1.3"
            strokeOpacity="0.42"
            strokeDasharray="4 4"
          />
          <path
            d="M180 74 L180 164"
            strokeWidth="1.2"
            strokeOpacity="0.38"
            strokeDasharray="2 4"
          />
        </g>
      )}

      {variant === 'spine-breath' && (
        <g fill="none" stroke={`url(#hs-line-${variant})`} strokeLinecap="round">
          <path
            d="M180 28 C172 68 188 106 180 152 C176 172 180 188 180 194"
            strokeWidth="2.2"
          />
          <path
            d="M180 72 C152 84 128 106 112 136 M180 72 C208 84 232 106 248 136"
            strokeWidth="1.6"
            strokeOpacity="0.64"
          />
          <path
            d="M180 112 C146 126 126 146 118 172 M180 112 C214 126 234 146 242 172"
            strokeWidth="1.9"
            strokeOpacity="0.78"
          />
          <circle cx="180" cy="150" r="24" strokeWidth="1.5" strokeOpacity="0.58" />
          <circle
            cx="180"
            cy="108"
            r="38"
            strokeWidth="1"
            strokeOpacity="0.3"
            strokeDasharray="3 4"
          />
        </g>
      )}

      {variant === 'oral-warmth' && (
        <g
          fill="none"
          stroke={`url(#hs-line-${variant})`}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            d="M96 154 C126 110 152 86 180 86 C208 86 234 110 264 154"
            strokeWidth="2.2"
          />
          <path
            d="M138 118 C154 106 168 112 180 120 C192 112 206 106 222 118 C206 138 192 142 180 142 C168 142 154 138 138 118Z"
            strokeWidth="2"
            fill={accentHex}
            fillOpacity="0.1"
          />
          <path
            d="M104 92 C118 82 126 70 126 56 M256 92 C242 82 234 70 234 56"
            strokeWidth="1.3"
            strokeOpacity="0.5"
          />
        </g>
      )}

      {variant === 'veil-softness' && (
        <g fill="none" stroke={`url(#hs-line-${variant})`} strokeLinecap="round">
          <path
            d="M72 48 C116 62 122 128 84 176 M288 48 C244 62 238 128 276 176"
            strokeWidth="2.2"
          />
          <path
            d="M136 56 C158 92 154 138 132 174 M224 56 C202 92 206 138 228 174"
            strokeWidth="1.5"
            strokeOpacity="0.65"
          />
          <path
            d="M148 110 C166 96 194 96 212 110 C194 126 166 126 148 110Z"
            strokeWidth="1.9"
            fill={accentHex}
            fillOpacity="0.12"
          />
        </g>
      )}

      {variant === 'sovereign-pace' && (
        <g
          fill="none"
          stroke={`url(#hs-line-${variant})`}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="180" cy="110" r="56" strokeWidth="1.5" strokeOpacity="0.5" />
          <circle
            cx="180"
            cy="110"
            r="24"
            strokeWidth="1.9"
            fill={accentHex}
            fillOpacity="0.1"
          />
          <path
            d="M180 42 L188 94 L248 110 L188 126 L180 178 L172 126 L112 110 L172 94 Z"
            strokeWidth="1.6"
          />
        </g>
      )}
    </svg>
  );
}

function SensorySceneSvg({
  mood,
  accentHex,
}: {
  mood: SensoryPanelMood;
  accentHex: string;
}) {
  return (
    <svg viewBox="0 0 280 116" className="w-full h-full" aria-hidden="true">
      <defs>
        <radialGradient id={`scene-${mood}`} cx="50%" cy="48%" r="60%">
          <stop offset="0%" stopColor={accentHex} stopOpacity="0.34" />
          <stop offset="55%" stopColor="#D69A86" stopOpacity="0.14" />
          <stop offset="100%" stopColor={accentHex} stopOpacity="0.02" />
        </radialGradient>
        <linearGradient id={`scene-line-${mood}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#D69A86" stopOpacity="0.2" />
          <stop offset="50%" stopColor={accentHex} stopOpacity="0.85" />
          <stop offset="100%" stopColor="#D69A86" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <rect width="280" height="116" rx="14" fill={`url(#scene-${mood})`} />
      <circle
        cx="140"
        cy="58"
        r="52"
        fill="none"
        stroke="#D69A86"
        strokeOpacity="0.22"
        strokeWidth="0.75"
        strokeDasharray="2 4"
      />
      {mood === 'candle' && (
        <g>
          <ellipse cx="140" cy="48" rx="64" ry="38" fill="#FFD4B8" fillOpacity="0.32" />
          <ellipse cx="140" cy="48" rx="44" ry="28" fill="#FFD4B8" fillOpacity="0.45" />
          <rect
            x="130"
            y="58"
            width="20"
            height="42"
            rx="4"
            fill="#FFF4EC"
            stroke="#D69A86"
            strokeWidth="1.4"
          />
          <ellipse cx="140" cy="58" rx="10" ry="2.5" fill="#FFE0D4" />
          <path d="M140 26 C148 38 148 50 140 54 C132 50 132 38 140 26Z" fill="#D6286C" />
          <path d="M140 35 C144 42 144 49 140 51 C136 49 136 42 140 35Z" fill="#FFE0A3" />
          <path
            d="M36 100 Q140 84 244 100"
            fill="none"
            stroke={`url(#scene-line-${mood})`}
            strokeWidth="1.6"
          />
        </g>
      )}
      {mood === 'silk' && (
        <g fill="none" strokeLinecap="round">
          <path
            d="M16 86 C74 28 134 104 192 42 C222 14 250 40 268 62"
            stroke={accentHex}
            strokeWidth="2.6"
            strokeOpacity="0.82"
          />
          <path
            d="M16 98 C82 54 140 112 204 62 C230 42 252 60 268 78"
            stroke="#D69A86"
            strokeWidth="1.7"
            strokeOpacity="0.65"
          />
          <path
            d="M28 70 C88 18 144 86 212 30"
            stroke={`url(#scene-line-${mood})`}
            strokeWidth="1"
            strokeDasharray="3 4"
          />
          <path
            d="M72 28 C86 18 102 24 98 38 C94 50 76 42 72 28Z"
            fill={accentHex}
            fillOpacity="0.22"
            stroke={accentHex}
            strokeWidth="1.2"
          />
        </g>
      )}
      {mood === 'breath' && (
        <g fill="none" strokeLinecap="round">
          <circle
            cx="140"
            cy="58"
            r="16"
            fill={accentHex}
            fillOpacity="0.2"
            stroke={accentHex}
            strokeWidth="1.8"
          />
          <circle cx="140" cy="58" r="30" stroke={accentHex} strokeOpacity="0.52" strokeWidth="1.3" strokeDasharray="4 4" />
          <circle cx="140" cy="58" r="44" stroke="#D69A86" strokeOpacity="0.34" strokeWidth="1" />
          <path d="M24 58 Q82 26 140 58 T256 58" stroke={accentHex} strokeWidth="1.8" strokeOpacity="0.65" />
          <path d="M36 58 Q88 86 140 58 T244 58" stroke="#D69A86" strokeWidth="1.2" strokeOpacity="0.45" />
        </g>
      )}
      {mood === 'moon' && (
        <g>
          <path
            d="M108 14 L172 14 L172 98 L108 98 Z"
            fill={accentHex}
            fillOpacity="0.08"
            stroke="#D69A86"
            strokeOpacity="0.5"
            strokeWidth="1.3"
          />
          <line x1="140" y1="14" x2="140" y2="98" stroke="#D69A86" strokeOpacity="0.25" strokeWidth="0.9" />
          <path
            d="M150 30 C135 32 127 45 129 60 C131 73 144 82 157 79 C146 76 140 66 140 54 C140 43 144 35 150 30Z"
            fill={accentHex}
            fillOpacity="0.88"
          />
          <circle cx="122" cy="36" r="1.6" fill="#FFE0A3" />
          <circle cx="160" cy="48" r="1.2" fill="#FFE0A3" />
          <path
            d="M84 102 Q140 88 196 102"
            fill="none"
            stroke={`url(#scene-line-${mood})`}
            strokeWidth="1.6"
          />
        </g>
      )}
    </svg>
  );
}

function EditorialScenePlate({
  src,
  alt,
  caption,
  accentHex,
}: {
  src: string;
  alt: string;
  caption?: string;
  accentHex: string;
}) {
  return (
    <figure className="relative w-full aspect-[16/9] overflow-hidden ad-cut-tile border border-[#F1AFC8]/85 bg-[#240615] shadow-[0_8px_22px_rgba(54,13,33,0.16)]">
      <ArtworkFrame
        src={src}
        alt={alt}
        accentHex={accentHex}
        variant="full"
        loading="lazy"
        className="w-full h-full object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#240615]/88 via-[#240615]/15 to-[#240615]/20"
      />
      {caption && (
        <figcaption className="absolute bottom-2.5 inset-x-3.5 text-right text-[11px] font-bold text-[#FFE8F0] drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

export function MagazineCoverSpread({
  issue,
  page,
  isCompleted,
  hideStartButton = false,
  onStartReading,
}: {
  issue: MagazineIssue;
  page: MagazineCoverPageData;
  isCompleted: boolean;
  hideStartButton?: boolean;
  onStartReading: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <article className="relative overflow-hidden ad-cut-card border border-[#F1AFC8] ad-surface-porcelain shadow-[0_18px_40px_rgba(148,22,74,0.18)]">
        {/* Editorial Cover Frame */}
        <div className="relative aspect-[4/4.3] w-full overflow-hidden bg-[#2A0817]">
          <ArtworkFrame
            src={issue.coverSrc}
            alt={issue.title}
            accentHex={issue.accentHex}
            motif={issue.motif}
            loading="eager"
            className="w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#240615] via-[#240615]/38 to-[#240615]/25"
          />
          <CornerRoseFiligree position="top-right" color="#FFE0D4" className="opacity-70" />
          <CornerRoseFiligree position="top-left" color="#FFE0D4" className="opacity-70" />

          {/* Top Unboxed Masthead Metadata (Zero Pills) */}
          <div className="absolute top-3.5 inset-x-4 flex items-center justify-between gap-2 text-white">
            <div className="flex items-center gap-2 text-[11px] font-bold tracking-wide text-[#FFE8F0] drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
              <span>{issue.numberArabic}</span>
              <span aria-hidden="true" className="text-[#FFC6DC]">
                ·
              </span>
              <span>{issue.themeTag}</span>
            </div>
            <span
              dir="ltr"
              className="font-display-en text-2xl font-bold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)]"
            >
              {issue.romanNumeral}
            </span>
          </div>

          {/* Bottom Editorial Headline over Scrim */}
          <div className="absolute bottom-4 inset-x-4 text-right">
            <p className="text-[11px] font-bold text-[#FFC6DC] tracking-wide">
              {page.sectionTag}
            </p>
            <h2 className="font-display-ar text-[1.48rem] sm:text-[1.7rem] font-bold text-white leading-[1.24] [text-wrap:balance] mt-1 drop-shadow-[0_2px_10px_rgba(0,0,0,0.55)]">
              {page.headline}
            </h2>
          </div>
        </div>

        {/* Editorial Opening Copy */}
        <div className="p-4 sm:p-5 flex flex-col gap-3 text-right">
          <p className="text-[13.5px] font-bold text-[#360D21] leading-relaxed [text-wrap:pretty]">
            {page.subline}
          </p>
          <RichEditorialText
            text={page.editorialHook}
            dropCapFirst
            className="text-[13px] sm:text-[13.5px] text-[#45172E] leading-[1.92] [text-wrap:pretty]"
          />

          <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#F4D9E3]/80">
            <span className="text-[11px] font-semibold text-[#7B1E48] flex items-center gap-1.5 tabular-nums-ar">
              <BookOpen className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
              <span>تجربة مصوّرة · {toArabicDigits(page.readingMinutes)} دقيقة</span>
            </span>
            {isCompleted && (
              <span className="text-[11px] font-bold text-[#9E194D] flex items-center gap-1">
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>مكتمل</span>
              </span>
            )}
          </div>

          {!hideStartButton && (
            <button
              type="button"
              onClick={onStartReading}
              style={{
                backgroundImage: `linear-gradient(135deg, ${issue.accentHex} 0%, #8E184B 100%)`,
              }}
              className="w-full min-h-[48px] ad-cut-tile ad-shimmer-btn text-white text-xs sm:text-[13px] font-bold flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(214,40,108,0.25)] active:scale-[0.98] transition-transform cursor-pointer"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>افتحي صفحات العدد</span>
            </button>
          )}
        </div>
      </article>
    </div>
  );
}

export function MagazineCurtainSpread({
  page,
  accentHex,
  motionEnabled,
}: {
  page: MagazineCurtainSliderPageData;
  accentHex: string;
  motionEnabled: boolean;
}) {
  const [revealPct, setRevealPct] = useState(44);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    setRevealPct(44);
  }, [page.id]);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(4, Math.min(96, Math.round(ratio)));
    setRevealPct(clamped);
  }, []);

  return (
    <div className="ad-cut-card ad-surface-porcelain border border-[#F1CEDB] p-4 flex flex-col gap-3 shadow-[0_12px_28px_rgba(214,40,108,0.1)]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold text-[#9E194D]">{page.sectionTag}</p>
          <h3 className="font-display-ar text-lg font-bold text-[#360D21] mt-0.5 [text-wrap:balance]">
            {page.title}
          </h3>
        </div>
        <MoveHorizontal className="w-5 h-5 text-[#D6286C] shrink-0 mt-1" aria-hidden="true" />
      </div>

      <p className="text-xs text-[#5E364A] leading-relaxed">{page.instruction}</p>

      {page.visualPlateSrc && (
        <EditorialScenePlate
          src={page.visualPlateSrc}
          alt={page.title}
          caption={page.visualPlateCaption}
          accentHex={accentHex}
        />
      )}

      {/* Auto-height Grid Stack so neither curtain narrative clips on 360px phones */}
      <div
        ref={trackRef}
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          updateFromClientX(e.clientX);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        className="relative grid w-full ad-cut-tile overflow-hidden border border-[#F1AFC8] select-none touch-none cursor-ew-resize"
      >
        {/* Base Layer: Luminous Scene (col-1 row-1) */}
        <div className="col-start-1 row-start-1 ad-mag-curtain-light p-4 sm:p-5 flex flex-col justify-between gap-3 text-right min-h-[236px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#9E194D]">{page.afterSide.badge}</span>
            <Sparkles className="w-4 h-4 text-[#D6286C]" aria-hidden="true" />
          </div>
          <div className="my-auto">
            <h4 className="font-display-ar text-base font-bold text-[#360D21]">
              {page.afterSide.sceneTitle}
            </h4>
            <RichEditorialText
              text={page.afterSide.narrative}
              className="text-[12.5px] text-[#45172E] leading-[1.88] mt-1.5"
            />
          </div>
          <div className="pt-2.5 border-t border-[#E89CB7]/55 text-[11px] font-semibold text-[#8E184B]">
            {page.afterSide.sensoryNote}
          </div>
        </div>

        {/* Overlay Layer: Dark Plum Veil Clipped by Slider Position (same grid cell) */}
        <div
          className="col-start-1 row-start-1 ad-mag-curtain-dark p-4 sm:p-5 flex flex-col justify-between gap-3 text-right text-[#FFF0F6] min-h-[236px]"
          style={{
            clipPath: `inset(0 ${100 - revealPct}% 0 0)`,
            transition: motionEnabled && !draggingRef.current ? 'clip-path 80ms ease-out' : 'none',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#FFC6DC]">
              {page.beforeSide.badge}
            </span>
          </div>
          <div className="my-auto">
            <h4 className="font-display-ar text-base font-bold text-white">
              {page.beforeSide.sceneTitle}
            </h4>
            <RichEditorialText
              text={page.beforeSide.narrative}
              className="text-[12.5px] text-[#FAD3E2] leading-[1.88] mt-1.5"
            />
          </div>
          <div className="pt-2.5 border-t border-white/15 text-[11px] font-semibold text-[#F1AFC8]">
            {page.beforeSide.sensoryNote}
          </div>
        </div>

        {/* Draggable Rose-Gold Silk Seam & Handle */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 z-20 flex items-center"
          style={{ left: `${revealPct}%`, transform: 'translateX(-50%)' }}
        >
          <div className="w-[2px] h-full bg-gradient-to-b from-[#FFE0D4] via-white to-[#FFE0D4] shadow-[0_0_12px_rgba(214,40,108,0.65)]" />
          <div
            className="absolute w-10 h-10 rounded-full bg-white border-2 flex items-center justify-center shadow-[0_6px_18px_rgba(54,13,33,0.34)]"
            style={{ borderColor: accentHex }}
          >
            <MoveHorizontal className="w-4 h-4 text-[#D6286C]" />
          </div>
        </div>
      </div>

      {/* Accessible Slider Input & Quick Presets */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setRevealPct(88)}
          className="min-h-[44px] px-3 ad-cut-chip bg-[#360D21] text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition-transform"
        >
          الستار أولاً
        </button>
        <input
          type="range"
          min={4}
          max={96}
          value={revealPct}
          aria-label="تحريك ستار المقارنة"
          onChange={(e) => setRevealPct(Number(e.target.value))}
          className="flex-1 accent-[#D6286C] h-2 cursor-pointer"
        />
        <button
          type="button"
          onClick={() => setRevealPct(8)}
          className="min-h-[44px] px-3 ad-cut-chip ad-surface-blush border border-[#F1AFC8] text-[#9E194D] text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition-transform"
        >
          اكشفي الضوء
        </button>
      </div>
    </div>
  );
}

export function MagazineHotspotMapSpread({
  page,
  accentHex,
  onTapFeedback,
}: {
  page: MagazineHotspotMapPageData;
  accentHex: string;
  onTapFeedback?: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string>(page.hotspots[0]?.id ?? '');
  const [visitedIds, setVisitedIds] = useState<string[]>(
    page.hotspots[0]?.id ? [page.hotspots[0].id] : []
  );

  useEffect(() => {
    const firstId = page.hotspots[0]?.id ?? '';
    setSelectedId(firstId);
    setVisitedIds(firstId ? [firstId] : []);
  }, [page.id, page.hotspots]);

  const activeIdx = Math.max(
    0,
    page.hotspots.findIndex((h) => h.id === selectedId)
  );
  const activePoint = page.hotspots[activeIdx] ?? page.hotspots[0];

  const handleSelectSpot = (id: string) => {
    onTapFeedback?.();
    setSelectedId(id);
    setVisitedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleNextSpot = () => {
    if (page.hotspots.length <= 1) return;
    const next = page.hotspots[(activeIdx + 1) % page.hotspots.length];
    if (next) handleSelectSpot(next.id);
  };

  return (
    <div className="ad-cut-card ad-surface-porcelain border border-[#F1CEDB] p-4 flex flex-col gap-3 shadow-[0_12px_28px_rgba(214,40,108,0.1)]">
      <div>
        <p className="text-[11px] font-bold text-[#9E194D]">{page.sectionTag}</p>
        <h3 className="font-display-ar text-lg font-bold text-[#360D21] mt-0.5 [text-wrap:balance]">
          {page.title}
        </h3>
        <p className="text-xs text-[#5E364A] leading-relaxed mt-1">{page.subtitle}</p>
      </div>

      {/* Editorial SVG Canvas with Clean Numbered Jewel Pins (Zero Overlapping Text Pills) */}
      <div className="relative w-full aspect-[16/10] ad-cut-tile overflow-hidden border border-[#F1AFC8] ad-mag-canvas-stage">
        <HotspotVectorArt
          variant={page.sceneVariant}
          accentHex={accentHex}
          activeX={activePoint?.xPct}
          activeY={activePoint?.yPct}
        />

        {page.hotspots.map((spot, idx) => {
          const isSelected = spot.id === activePoint?.id;
          const isVisited = visitedIds.includes(spot.id);
          return (
            <button
              key={spot.id}
              type="button"
              onClick={() => handleSelectSpot(spot.id)}
              aria-pressed={isSelected}
              aria-label={spot.label}
              style={{
                left: `${spot.xPct}%`,
                top: `${spot.yPct}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer group"
            >
              {isSelected && (
                <span
                  aria-hidden="true"
                  className="absolute w-10 h-10 rounded-full border-2 ad-mag-hotspot-halo pointer-events-none"
                  style={{ borderColor: accentHex }}
                />
              )}
              <span
                className={`relative w-8 h-8 rounded-full text-xs font-extrabold border-2 flex items-center justify-center shadow-[0_4px_12px_rgba(54,13,33,0.22)] transition-transform duration-150 tabular-nums-ar ${
                  isSelected
                    ? 'text-white border-white scale-110'
                    : isVisited
                      ? 'bg-[#FFF0F6] border-[#D6286C] text-[#9E194D]'
                      : 'bg-white border-[#C2185B] text-[#360D21] group-hover:scale-105'
                }`}
                style={isSelected ? { backgroundColor: accentHex } : undefined}
              >
                {toArabicDigits(idx + 1)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Interactive Figure Index Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto ad-no-scrollbar py-0.5">
        {page.hotspots.map((spot, idx) => {
          const isSelected = spot.id === activePoint?.id;
          return (
            <button
              key={`${spot.id}-tab`}
              type="button"
              onClick={() => handleSelectSpot(spot.id)}
              className={`min-h-[38px] px-2.5 ad-cut-chip border text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isSelected
                  ? 'bg-[#D6286C] border-[#D6286C] text-white'
                  : 'bg-white border-[#EFCBD7] text-[#5E364A] hover:border-[#D6286C]'
              }`}
            >
              {toArabicDigits(idx + 1)}. {spot.label}
            </button>
          );
        })}
      </div>

      {activePoint && (
        <div className="ad-cut-tile ad-surface-blush/70 border border-[#F1AFC8] p-3.5 flex flex-col gap-2 text-right">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display-ar text-base font-bold text-[#360D21]">
              {activePoint.title}
            </h4>
            <span className="text-[11px] font-bold text-[#9E194D] tabular-nums-ar shrink-0">
              {toArabicDigits(visitedIds.length)} / {toArabicDigits(page.hotspots.length)} نقاط
            </span>
          </div>
          <RichEditorialText
            text={activePoint.revelation}
            className="text-[12.5px] text-[#45172E] leading-[1.88]"
          />
          <div className="pt-2 border-t border-[#EFCBD7] flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold text-[#8E184B] leading-relaxed">
              لمسة مقترحة: {activePoint.touchCue}
            </p>
            {page.hotspots.length > 1 && (
              <button
                type="button"
                onClick={handleNextSpot}
                className="shrink-0 min-h-[44px] px-3 ad-cut-chip bg-white border border-[#E89CB7] text-[#9E194D] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer active:scale-95 whitespace-nowrap"
              >
                <span>التالية</span>
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Continuous Full-Map Reading Index so no sensory spot stays hidden behind mandatory clicks */}
      {page.hotspots.length > 1 && (
        <div className="flex flex-col gap-2 pt-1 border-t border-[#F4D9E3]/80 text-right">
          <span className="text-[11px] font-bold text-[#7B1E48]">
            دليل كل نقاط الخريطة في قراءةٍ واحدة:
          </span>
          <div className="flex flex-col gap-2">
            {page.hotspots.map((spot, idx) => {
              const isCurrent = spot.id === activePoint?.id;
              return (
                <div
                  key={`${spot.id}-full`}
                  onClick={() => handleSelectSpot(spot.id)}
                  className={`ad-cut-tile border p-3 flex flex-col gap-1.5 transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#FFF5F9] border-[#D6286C]'
                      : 'bg-white border-[#EFCBD7] hover:border-[#E89CB7]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#360D21]">
                      {toArabicDigits(idx + 1)}. {spot.title}
                    </span>
                    <span className="text-[10.5px] font-bold text-[#9E194D] shrink-0">
                      {spot.label}
                    </span>
                  </div>
                  <RichEditorialText
                    text={spot.revelation}
                    className="text-[12px] text-[#45172E] leading-[1.82]"
                  />
                  <p className="text-[11px] font-semibold text-[#8E184B] leading-relaxed">
                    لمسة مقترحة: {spot.touchCue}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function MagazineWaxSealSpread({
  issueTitle,
  accentHex = '#D6286C',
  page,
  motionEnabled,
  onDiscussWhisper,
  onTapFeedback,
}: {
  issueTitle?: string;
  accentHex?: string;
  page: MagazineWaxSealPageData;
  motionEnabled: boolean;
  onDiscussWhisper?: (whisperText: string, title: string, accentHex: string) => void;
  onTapFeedback?: () => void;
}) {
  const [opened, setOpened] = useState(false);
  const [copiedSeal, setCopiedSeal] = useState(false);

  useEffect(() => {
    setOpened(false);
    setCopiedSeal(false);
  }, [page.id]);

  const handleCopyConfession = async () => {
    onTapFeedback?.();
    try {
      await navigator.clipboard?.writeText(page.afterNote || page.confessionQuote);
      setCopiedSeal(true);
      window.setTimeout(() => setCopiedSeal(false), 2200);
    } catch {
      setCopiedSeal(true);
      window.setTimeout(() => setCopiedSeal(false), 2200);
    }
  };

  return (
    <div className="ad-cut-card ad-surface-porcelain border border-[#F1CEDB] p-4 flex flex-col gap-3 shadow-[0_12px_28px_rgba(214,40,108,0.1)]">
      <div>
        <p className="text-[11px] font-bold text-[#9E194D]">{page.sectionTag}</p>
        <h3 className="font-display-ar text-lg font-bold text-[#360D21] mt-0.5 [text-wrap:balance]">
          {page.title}
        </h3>
      </div>

      {page.visualPlateSrc && (
        <EditorialScenePlate
          src={page.visualPlateSrc}
          alt={page.title}
          caption={page.visualPlateCaption}
          accentHex={accentHex}
        />
      )}

      {!opened ? (
        <div className="relative overflow-hidden ad-cut-tile ad-mag-envelope border border-[#E89CB7] p-6 flex flex-col items-center text-center gap-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]">
          {/* Authentic Envelope Fold Lines */}
          <svg
            viewBox="0 0 360 120"
            preserveAspectRatio="none"
            className="pointer-events-none absolute top-0 inset-x-0 w-full h-24 opacity-45"
            aria-hidden="true"
          >
            <path
              d="M0 0 L180 96 L360 0"
              fill="none"
              stroke="#D6286C"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            <path
              d="M12 0 L180 86 L348 0"
              fill="none"
              stroke="#D69A86"
              strokeOpacity="0.55"
              strokeWidth="0.8"
              strokeDasharray="3 4"
            />
          </svg>

          <p className="relative z-10 text-xs font-semibold text-[#5E364A] leading-relaxed max-w-[30ch] pt-3">
            {page.envelopeTeaser}
          </p>

          {/* Sculpted Wax Seal Medallion Button */}
          <button
            type="button"
            onClick={() => {
              onTapFeedback?.();
              setOpened(true);
            }}
            className="relative z-10 min-w-[144px] min-h-[58px] px-6 py-3 rounded-full bg-gradient-to-b from-[#C61D5C] via-[#A6144A] to-[#740B32] text-white font-bold text-xs flex items-center justify-center gap-2 border-2 border-[#FFE0D4]/80 shadow-[0_12px_26px_rgba(116,11,50,0.4),inset_0_2px_4px_rgba(255,224,212,0.35)] active:scale-95 transition-transform cursor-pointer"
          >
            <Stamp className="w-4 h-4 text-[#FFE0A3]" aria-hidden="true" />
            <span>{page.sealWord}</span>
          </button>

          <span className="relative z-10 text-[11px] text-[#7B1E48] font-medium">
            اكسرِي الختم الشمعي لقراءة الرسالة السرية
          </span>
        </div>
      ) : (
        <div
          className={`ad-cut-tile bg-white border border-[#EFCBD7] p-5 flex flex-col gap-3.5 shadow-inner ${
            motionEnabled ? 'ad-anim-fade-up' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#F4D9E3] pb-2.5">
            <span className="text-[11px] font-bold text-[#9E194D]">{page.confessionAuthor}</span>
            <Heart className="w-4 h-4 text-[#D6286C] fill-current" aria-hidden="true" />
          </div>
          <blockquote className="ad-reader-prose relative text-[13.5px] text-[#360D21] leading-[1.92] font-medium whitespace-pre-line">
            <span
              aria-hidden="true"
              className="font-display-en text-3xl text-[#D6286C]/35 leading-none ml-1 select-none"
            >
              «
            </span>
            {page.confessionQuote}
          </blockquote>
          <RoseDivider color={accentHex} />
          <p className="text-xs font-bold text-[#8E184B] text-center leading-relaxed">
            {page.afterNote}
          </p>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleCopyConfession()}
              className="min-h-[44px] px-3 ad-cut-chip bg-white border border-[#EFCBD7] hover:border-[#D6286C] text-[11px] font-bold text-[#5E364A] flex items-center gap-1.5 cursor-pointer"
            >
              {copiedSeal ? (
                <Check className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
              )}
              <span>{copiedSeal ? 'تم نسخ الخلاصة' : 'نسخ الخلاصة'}</span>
            </button>

            {onDiscussWhisper && (
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  onDiscussWhisper(
                    page.afterNote || page.confessionQuote,
                    issueTitle ? `${issueTitle} · ${page.title}` : page.title,
                    accentHex
                  );
                }}
                style={{
                  backgroundImage: `linear-gradient(135deg, ${accentHex} 0%, #8E184B 100%)`,
                }}
                className="min-h-[44px] px-3.5 ad-cut-chip text-white text-[11px] font-bold flex items-center gap-1.5 shadow-[0_6px_14px_rgba(214,40,108,0.22)] cursor-pointer"
              >
                <MessageCircleHeart className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إرسال للدردشة</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function MagazineSensoryPanelsSpread({
  page,
  accentHex,
  selectedMoodId,
  onSelectMoodChoice,
  onTapFeedback,
}: {
  page: MagazineSensoryPanelsPageData;
  accentHex: string;
  selectedMoodId?: string;
  onSelectMoodChoice: (choiceId: string) => void;
  onTapFeedback?: () => void;
}) {
  const chosenEnding = page.endingChoices.find((c) => c.id === selectedMoodId) ?? null;

  return (
    <div className="ad-cut-card ad-surface-porcelain border border-[#F1CEDB] p-4 flex flex-col gap-3 shadow-[0_12px_28px_rgba(214,40,108,0.1)]">
      <div>
        <p className="text-[11px] font-bold text-[#9E194D]">{page.sectionTag}</p>
        <h3 className="font-display-ar text-lg font-bold text-[#360D21] mt-0.5 [text-wrap:balance]">
          {page.title}
        </h3>
        <p className="text-xs text-[#5E364A] leading-relaxed mt-1">{page.subtitle}</p>
      </div>

      {page.visualPlateSrc && (
        <EditorialScenePlate
          src={page.visualPlateSrc}
          alt={page.title}
          caption={page.visualPlateCaption}
          accentHex={accentHex}
        />
      )}

      {/* Unbroken Sequential Illustrated Storyboard Panels */}
      <div className="flex flex-col gap-2.5">
        {page.panels.map((panel, idx) => (
          <div
            key={panel.id}
            className="ad-cut-tile bg-white border border-[#F1CEDB] p-3 flex flex-col gap-2 shadow-xs"
          >
            <div className="w-full h-[104px] overflow-hidden rounded-xl border border-[#F4D9E3] ad-mag-canvas-stage">
              <SensorySceneSvg mood={panel.sceneMood} accentHex={accentHex} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#9E194D]">{panel.caption}</span>
              <span className="text-[10.5px] font-semibold text-[#5E364A] tabular-nums-ar">
                لوحة {toArabicDigits(idx + 1)} / {toArabicDigits(page.panels.length + 1)}
              </span>
            </div>
            <RichEditorialText
              text={panel.whisper}
              className="text-[12.5px] text-[#360D21] leading-[1.86] font-medium"
            />
          </div>
        ))}

        {/* Atmospheric Visual Mood Ending Selector rendered immediately after storyboard */}
        <div className="ad-cut-tile ad-surface-blush border border-[#E89CB7] p-3.5 flex flex-col gap-2.5">
          <div>
            <p className="text-[11px] font-bold text-[#9E194D]">
              اللوحة الختامية · اختاري نهاية المشهد
            </p>
            <p className="text-xs font-bold text-[#360D21] mt-0.5">
              كيف تحبين أن تكتمل هذه الصورة في ليلتكِ؟
            </p>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {page.endingChoices.map((choice) => {
              const isSelected = chosenEnding?.id === choice.id;
              return (
                <button
                  key={choice.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    onTapFeedback?.();
                    onSelectMoodChoice(choice.id);
                  }}
                  className={`min-h-[46px] px-3.5 py-2.5 ad-cut-chip border text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#D6286C] border-[#D6286C] text-white shadow-[0_6px_16px_rgba(214,40,108,0.24)]'
                      : 'bg-white border-[#EFCBD7] text-[#360D21] hover:border-[#D6286C]'
                  }`}
                >
                  <span className="text-xs font-bold">{choice.label}</span>
                  <span
                    className={`text-[11px] font-semibold shrink-0 ${
                      isSelected ? 'text-[#FFE8F0]' : 'text-[#8E184B]'
                    }`}
                  >
                    {choice.moodTag}
                  </span>
                </button>
              );
            })}
          </div>

          {chosenEnding && (
            <div className="mt-1 p-3.5 ad-cut-tile bg-white border border-[#F1AFC8] flex flex-col gap-1.5 text-right">
              <span className="text-[11px] font-bold text-[#D6286C]">
                المشهد المختار: {chosenEnding.visualTitle}
              </span>
              <RichEditorialText
                text={chosenEnding.visualDescription}
                className="text-[12.5px] text-[#360D21] leading-[1.86]"
              />
              <p className="text-[11px] font-bold text-[#8E184B] pt-1.5 border-t border-[#F4D9E3]">
                {chosenEnding.affirmation}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function MagazineXRayLensSpread({
  page,
  onTapFeedback,
}: {
  page: MagazineXRayLensPageData;
  onTapFeedback?: () => void;
}) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [lensPos, setLensPos] = useState<{ x: number; y: number }>({
    x: page.points[0]?.xPct ?? 50,
    y: page.points[0]?.yPct ?? 50,
  });
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    setSelectedIdx(0);
    setLensPos({
      x: page.points[0]?.xPct ?? 50,
      y: page.points[0]?.yPct ?? 50,
    });
  }, [page.id, page.points]);

  const activePoint = page.points[selectedIdx] ?? page.points[0];

  const updateLens = useCallback(
    (clientX: number, clientY: number) => {
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = Math.max(8, Math.min(92, ((clientX - rect.left) / rect.width) * 100));
      const y = Math.max(12, Math.min(88, ((clientY - rect.top) / rect.height) * 100));
      setLensPos({ x, y });

      let bestIdx = 0;
      let bestDist = Infinity;
      page.points.forEach((pt, idx) => {
        const d = Math.hypot(pt.xPct - x, pt.yPct - y);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });
      setSelectedIdx(bestIdx);
    },
    [page.points]
  );

  return (
    <div className="ad-cut-card ad-surface-porcelain border border-[#F1CEDB] p-4 flex flex-col gap-3 shadow-[0_12px_28px_rgba(214,40,108,0.1)]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold text-[#9E194D]">{page.sectionTag}</p>
          <h3 className="font-display-ar text-lg font-bold text-[#360D21] mt-0.5 [text-wrap:balance]">
            {page.title}
          </h3>
        </div>
        <ScanSearch className="w-5 h-5 text-[#D6286C] shrink-0 mt-1" aria-hidden="true" />
      </div>

      <p className="text-xs text-[#5E364A] leading-relaxed">{page.instruction}</p>

      {/* Myth Tabs (Accessible Direct Snap) */}
      <div className="flex flex-wrap gap-1.5">
        {page.points.map((pt, idx) => {
          const isActive = idx === selectedIdx;
          return (
            <button
              key={pt.id}
              type="button"
              onClick={() => {
                onTapFeedback?.();
                setSelectedIdx(idx);
                setLensPos({ x: pt.xPct, y: pt.yPct });
              }}
              aria-pressed={isActive}
              className={`min-h-[44px] px-3 ad-cut-chip border text-[11px] font-bold cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[#D6286C] border-[#D6286C] text-white'
                  : 'bg-white border-[#EFCBD7] text-[#5E364A] hover:border-[#D6286C]'
              }`}
            >
              {toArabicDigits(idx + 1)} · {pt.mythTitle}
            </button>
          );
        })}
      </div>

      {/* Auto-height Grid Draggable X-Ray Stage */}
      {activePoint && (
        <div
          ref={stageRef}
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            updateLens(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            updateLens(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
          className="relative grid ad-cut-tile overflow-hidden border border-[#F1AFC8] select-none touch-none cursor-grab active:cursor-grabbing"
        >
          {/* Dark Outer Myth Layer */}
          <div className="col-start-1 row-start-1 ad-mag-curtain-dark p-4 sm:p-5 flex flex-col justify-between gap-3 text-right text-white min-h-[216px]">
            <span className="text-[11px] font-bold text-[#F1AFC8]">{page.outerMythLabel}</span>
            <div>
              <h4 className="font-display-ar text-base font-bold text-[#FFC6DC]">
                {activePoint.mythTitle}
              </h4>
              <p className="text-xs text-[#FAD3E2] leading-[1.7] mt-1">
                {activePoint.mythText}
              </p>
            </div>
            <span className="text-[10.5px] text-[#E89CB7]">
              اسحبي العدسة المضيئة لكشف الحقيقة ↓
            </span>
          </div>

          {/* Luminous Truth Banner Revealed Inside Lens Circle (No Clipped Duplicate Body Text) */}
          <div
            className="col-start-1 row-start-1 ad-mag-xray-truth p-4 sm:p-5 flex flex-col justify-between gap-3 text-right min-h-[216px]"
            style={{
              clipPath: `circle(78px at ${lensPos.x}% ${lensPos.y}%)`,
            }}
          >
            <span className="text-[11px] font-bold text-[#D6286C]">{page.innerTruthLabel}</span>
            <div>
              <h4 className="font-display-ar text-base font-bold text-[#360D21] [text-wrap:balance]">
                {activePoint.truthTitle}
              </h4>
              <p className="text-xs font-semibold text-[#7B1E48] leading-relaxed mt-1">
                القاعدة العلمية والعملية مكشوفة — اقرئي التفاصيل الكاملة أدناه.
              </p>
            </div>
            <span className="text-[10.5px] font-bold text-[#9E194D]">الحقيقة المكشوفة ✓</span>
          </div>

          {/* Optical Rose-Gold Lens Reticle Ring */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute w-[156px] h-[156px] rounded-full border-2 border-[#D69A86] shadow-[0_0_24px_rgba(255,224,212,0.55),inset_0_0_16px_rgba(214,40,108,0.18)] flex items-center justify-center"
            style={{
              left: `${lensPos.x}%`,
              top: `${lensPos.y}%`,
              transform: 'translate(-50%, -50%)',
            }}
          >
            <svg viewBox="0 0 120 120" className="w-24 h-24 opacity-45">
              <circle
                cx="60"
                cy="60"
                r="46"
                fill="none"
                stroke="#D69A86"
                strokeWidth="0.8"
                strokeDasharray="3 4"
              />
              <line x1="60" y1="6" x2="60" y2="20" stroke="#D69A86" strokeWidth="1" />
              <line x1="60" y1="100" x2="60" y2="114" stroke="#D69A86" strokeWidth="1" />
              <line x1="6" y1="60" x2="20" y2="60" stroke="#D69A86" strokeWidth="1" />
              <line x1="100" y1="60" x2="114" y2="60" stroke="#D69A86" strokeWidth="1" />
            </svg>
          </div>
        </div>
      )}

      {/* Unbroken Reading Stream of All X-Ray Truths Below Stage */}
      <div className="flex flex-col gap-2 text-right">
        {page.points.map((pt, idx) => {
          const isCurrent = idx === selectedIdx;
          return (
            <div
              key={`${pt.id}-full`}
              onClick={() => {
                onTapFeedback?.();
                setSelectedIdx(idx);
                setLensPos({ x: pt.xPct, y: pt.yPct });
              }}
              className={`ad-cut-tile border p-3.5 flex flex-col gap-1.5 transition-colors cursor-pointer ${
                isCurrent
                  ? 'bg-[#FFF5F9] border-[#D6286C]'
                  : 'bg-white border-[#EFCBD7] hover:border-[#E89CB7]'
              }`}
            >
              <span className="text-[10.5px] font-semibold text-[#7B1E48]">
                {toArabicDigits(idx + 1)} · تفكيك: {pt.mythTitle}
              </span>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#9E194D]">
                <Eye className="w-3.5 h-3.5 text-[#D6286C] shrink-0" aria-hidden="true" />
                <span>{pt.truthTitle}</span>
              </div>
              <RichEditorialText
                text={pt.truthText}
                className="text-[12.5px] text-[#360D21] leading-[1.88]"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function FoilScratchSurface({
  cardId,
  isRevealed,
  onReveal,
  children,
}: {
  cardId: string;
  isRevealed: boolean;
  onReveal: (id: string) => void;
  children: React.ReactNode;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchingRef = useRef(false);
  const strokeCountRef = useRef(0);
  const [scratchPct, setScratchPct] = useState(0);

  useEffect(() => {
    setScratchPct(isRevealed ? 100 : 0);
    if (isRevealed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = (canvas.width = 340);
    const h = (canvas.height = 156);
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#E9B7C9');
    grad.addColorStop(0.45, '#DFAB98');
    grad.addColorStop(1, '#C57B96');
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Brushed metallic foil sheen lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1.2;
    for (let x = -h; x < w + h; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h * 0.75, h);
      ctx.stroke();
    }

    // Subtle embossed center cue directly on foil
    ctx.fillStyle = 'rgba(54, 13, 33, 0.78)';
    ctx.font = 'bold 14px Tajawal, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('اسحبي بأصابعكِ فوق الغلاف لكشف السر', w / 2, h / 2 - 4);
    strokeCountRef.current = 0;
  }, [cardId, isRevealed]);

  const scratchAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas || isRevealed) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();

    strokeCountRef.current += 1;
    const nextPct = Math.min(99, Math.round((strokeCountRef.current / 14) * 100));
    setScratchPct(nextPct);
    if (strokeCountRef.current >= 14) {
      setScratchPct(100);
      onReveal(cardId);
    }
  };

  return (
    <div className="relative overflow-hidden ad-cut-tile border border-[#E89CB7] bg-white min-h-[164px]">
      <div className="p-4">{children}</div>

      {!isRevealed && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-end pb-3">
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              scratchingRef.current = true;
              e.currentTarget.setPointerCapture?.(e.pointerId);
              scratchAt(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!scratchingRef.current) return;
              scratchAt(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              scratchingRef.current = false;
            }}
            onPointerCancel={() => {
              scratchingRef.current = false;
            }}
            className="absolute inset-0 w-full h-full touch-none cursor-crosshair"
            aria-label="اكشطي الطبقة الذهبية للكشف"
          />
          <button
            type="button"
            onClick={() => onReveal(cardId)}
            className="relative z-20 min-h-[44px] px-4 ad-cut-chip bg-[#360D21]/92 text-white text-xs font-bold shadow-md cursor-pointer active:scale-95 transition-transform whitespace-nowrap tabular-nums-ar"
          >
            {scratchPct > 0
              ? `تم كشف ${toArabicDigits(scratchPct)}٪ — اضغطي للإظهار الكامل`
              : 'اكشطي السطح أو اضغطي للكشف'}
          </button>
        </div>
      )}
    </div>
  );
}

export function MagazineScratchSpread({
  issueTitle,
  accentHex,
  page,
  revealedScratchIds,
  onRevealScratch,
  onDiscussWhisper,
  onTapFeedback,
}: {
  issueTitle: string;
  accentHex: string;
  page: MagazineScratchCardsPageData;
  revealedScratchIds: readonly string[];
  onRevealScratch: (scratchId: string) => void;
  onDiscussWhisper?: (whisperText: string, title: string, accentHex: string) => void;
  onTapFeedback?: () => void;
}) {
  const [copiedWhisper, setCopiedWhisper] = useState(false);

  const soloRevealed = revealedScratchIds.includes(page.soloCard.id);
  const partnerRevealed = revealedScratchIds.includes(page.partnerCard.id);

  const handleCopyWhisper = async () => {
    onTapFeedback?.();
    try {
      await navigator.clipboard?.writeText(page.partnerCard.whisperToCopy);
      setCopiedWhisper(true);
      window.setTimeout(() => setCopiedWhisper(false), 2200);
    } catch {
      setCopiedWhisper(true);
      window.setTimeout(() => setCopiedWhisper(false), 2200);
    }
  };

  return (
    <div className="ad-cut-card ad-surface-porcelain border border-[#F1CEDB] p-4 flex flex-col gap-3 shadow-[0_12px_28px_rgba(214,40,108,0.1)]">
      <div>
        <p className="text-[11px] font-bold text-[#9E194D]">{page.sectionTag}</p>
        <h3 className="font-display-ar text-lg font-bold text-[#360D21] mt-0.5 [text-wrap:balance]">
          {page.title}
        </h3>
        <p className="text-xs text-[#5E364A] leading-relaxed mt-1">{page.subtitle}</p>
      </div>

      {/* Card 1: Private Solo Awareness */}
      <FoilScratchSurface
        cardId={page.soloCard.id}
        isRevealed={soloRevealed}
        onReveal={(id) => {
          onTapFeedback?.();
          onRevealScratch(id);
        }}
      >
        <div className="flex flex-col gap-1.5 text-right">
          <span className="text-[11px] font-bold text-[#D6286C]">{page.soloCard.badge}</span>
          <h4 className="font-display-ar text-base font-bold text-[#360D21]">
            {page.soloCard.title}
          </h4>
          <RichEditorialText
            text={page.soloCard.prompt}
            className="text-[12.5px] text-[#45172E] leading-[1.84]"
          />
          <p className="text-[11px] font-bold text-[#8E184B] pt-1.5 border-t border-[#F4D9E3]">
            {page.soloCard.closingCue}
          </p>
        </div>
      </FoilScratchSurface>

      {/* Card 2: Silent Partner Trick + Copyable Whisper */}
      <FoilScratchSurface
        cardId={page.partnerCard.id}
        isRevealed={partnerRevealed}
        onReveal={(id) => {
          onTapFeedback?.();
          onRevealScratch(id);
        }}
      >
        <div className="flex flex-col gap-2 text-right">
          <span className="text-[11px] font-bold text-[#9E194D]">{page.partnerCard.badge}</span>
          <h4 className="font-display-ar text-base font-bold text-[#360D21]">
            {page.partnerCard.title}
          </h4>
          <RichEditorialText
            text={page.partnerCard.secretTrick}
            className="text-[12.5px] text-[#45172E] leading-[1.84]"
          />
          <div className="p-3 ad-cut-tile ad-surface-blush border border-[#F1AFC8] text-xs font-bold text-[#360D21] leading-relaxed">
            «{page.partnerCard.whisperToCopy}»
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 pt-0.5">
            <button
              type="button"
              onClick={handleCopyWhisper}
              className="min-h-[44px] px-3 ad-cut-chip bg-white border border-[#EFCBD7] hover:border-[#D6286C] text-[11px] font-bold text-[#5E364A] flex items-center gap-1.5 cursor-pointer"
            >
              {copiedWhisper ? (
                <Check className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
              )}
              <span>{copiedWhisper ? 'تم نسخ الهمسة' : 'نسخ الهمسة'}</span>
            </button>

            {onDiscussWhisper && (
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  onDiscussWhisper(
                    page.partnerCard.sharePrompt,
                    `${issueTitle} · ${page.partnerCard.title}`,
                    accentHex
                  );
                }}
                className="min-h-[44px] px-3 ad-cut-chip ad-surface-blush border border-[#F1AFC8] hover:border-[#D6286C] text-[11px] font-bold text-[#9E194D] flex items-center gap-1.5 cursor-pointer"
              >
                <MessageCircleHeart className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
                <span>إرسال للدردشة</span>
              </button>
            )}
          </div>
        </div>
      </FoilScratchSurface>
    </div>
  );
}

export function MagazineBranchingStorySpread({
  issueTitle,
  page,
  accentHex,
  motionEnabled,
  selectedEndingId,
  onReachEnding,
  onDiscussWhisper,
  onTapFeedback,
}: {
  issueTitle: string;
  page: MagazineBranchingStoryPageData;
  accentHex: string;
  motionEnabled: boolean;
  selectedEndingId?: string;
  onReachEnding?: (nodeId: string) => void;
  onDiscussWhisper?: (whisperText: string, title: string, accentHex: string) => void;
  onTapFeedback?: () => void;
}) {
  const [history, setHistory] = useState<string[]>([page.startNodeId]);
  const [copiedWhisper, setCopiedWhisper] = useState(false);

  useEffect(() => {
    setHistory([page.startNodeId]);
    setCopiedWhisper(false);
  }, [page.id, page.startNodeId]);

  const currentNodeId = history[history.length - 1] ?? page.startNodeId;
  const node = page.nodes[currentNodeId] ?? page.nodes[page.startNodeId];
  const savedEndingNode =
    selectedEndingId && page.nodes[selectedEndingId]?.ending
      ? page.nodes[selectedEndingId]
      : null;

  const handleChoose = (nextNodeId: string) => {
    onTapFeedback?.();
    const targetNode = page.nodes[nextNodeId];
    setHistory((prev) => [...prev, nextNodeId]);
    setCopiedWhisper(false);
    if (targetNode?.ending) {
      onReachEnding?.(targetNode.id);
    }
  };

  const handleBackStep = () => {
    if (history.length <= 1) return;
    onTapFeedback?.();
    setHistory((prev) => prev.slice(0, -1));
    setCopiedWhisper(false);
  };

  const handleRestart = () => {
    onTapFeedback?.();
    setHistory([page.startNodeId]);
    setCopiedWhisper(false);
  };

  const handleCopyWhisper = async (whisperText: string) => {
    onTapFeedback?.();
    try {
      await navigator.clipboard?.writeText(whisperText);
      setCopiedWhisper(true);
      window.setTimeout(() => setCopiedWhisper(false), 2200);
    } catch {
      setCopiedWhisper(true);
      window.setTimeout(() => setCopiedWhisper(false), 2200);
    }
  };

  if (!node) return null;

  return (
    <div className="ad-cut-card ad-surface-porcelain border border-[#F1CEDB] p-4 flex flex-col gap-3 shadow-[0_12px_28px_rgba(214,40,108,0.1)]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold text-[#9E194D]">{page.sectionTag}</p>
          <h3 className="font-display-ar text-lg font-bold text-[#360D21] mt-0.5 [text-wrap:balance]">
            {page.title}
          </h3>
          <p className="text-xs text-[#5E364A] leading-relaxed mt-1">{page.subtitle}</p>
        </div>
        <GitBranch className="w-5 h-5 text-[#D6286C] shrink-0 mt-1" aria-hidden="true" />
      </div>

      {savedEndingNode?.ending && !node.ending && (
        <div className="ad-cut-chip ad-surface-blush border border-[#E89CB7] px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
          <span className="font-bold text-[#8E184B] truncate">
            نهايتكِ المحفوظة: {savedEndingNode.ending.title}
          </span>
          <button
            type="button"
            onClick={() => {
              onTapFeedback?.();
              setHistory([page.startNodeId, savedEndingNode.id]);
            }}
            className="shrink-0 font-extrabold text-[#D6286C] underline underline-offset-4 cursor-pointer"
          >
            عرض النهاية
          </button>
        </div>
      )}

      {/* Atmospheric Chapter Header + Scene Visual */}
      <div
        key={node.id}
        className={`ad-cut-tile bg-white border border-[#F1CEDB] p-3.5 sm:p-4 flex flex-col gap-3 shadow-xs ${
          motionEnabled ? 'ad-anim-fade-up' : ''
        }`}
      >
        {page.visualPlateSrc ? (
          <EditorialScenePlate
            src={page.visualPlateSrc}
            alt={node.chapterLabel}
            caption={page.visualPlateCaption}
            accentHex={accentHex}
          />
        ) : (
          <div className="w-full h-[108px] overflow-hidden rounded-xl border border-[#F4D9E3] ad-mag-canvas-stage">
            <SensorySceneSvg mood={node.sceneMood} accentHex={accentHex} />
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-b border-[#F4D9E3] pb-2">
          <span className="text-[11px] font-bold text-[#9E194D]">{node.chapterLabel}</span>
          <span className="text-[10.5px] font-bold text-[#5E364A] tabular-nums-ar shrink-0">
            محطة {toArabicDigits(history.length)}
          </span>
        </div>

        <RichEditorialText
          text={node.narrative}
          dropCapFirst
          className="text-[13px] sm:text-[13.5px] text-[#360D21] leading-[1.92] text-right"
        />

        <div className="ad-cut-tile ad-surface-blush/70 border border-[#F1AFC8] px-3 py-2 text-[11.5px] font-bold text-[#8E184B] text-right leading-relaxed">
          {node.sensoryCue}
        </div>
      </div>

      {/* Story Navigation Controls */}
      {history.length > 1 && (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleBackStep}
            className="min-h-[44px] px-3.5 ad-cut-chip ad-keycap border border-[#EFCBD7] text-[#360D21] text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
          >
            <ChevronLeft className="w-3.5 h-3.5 rotate-180" aria-hidden="true" />
            <span>تراجع خطوة</span>
          </button>

          <button
            type="button"
            onClick={handleRestart}
            className="min-h-[44px] px-3.5 ad-cut-chip bg-white border border-[#EFCBD7] text-[#5E364A] hover:text-[#D6286C] text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>إعادة القصة</span>
          </button>
        </div>
      )}

      {/* Interactive Branch Choices */}
      {node.choices && node.choices.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-[11px] font-bold text-[#7B1E48] text-right">
            اختاري مساركِ في هذه اللحظة:
          </p>
          {node.choices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              onClick={() => handleChoose(choice.nextNodeId)}
              className="w-full min-h-[52px] px-3.5 py-2.5 ad-cut-tile bg-white border border-[#E89CB7] hover:border-[#D6286C] text-right flex items-center justify-between gap-3 shadow-[0_6px_16px_rgba(148,22,74,0.08)] active:scale-[0.985] transition-all cursor-pointer"
            >
              <span className="text-xs font-bold text-[#360D21] leading-relaxed">
                {choice.label}
              </span>
              <span className="shrink-0 text-[10.5px] font-bold text-[#9E194D] flex items-center gap-1">
                <span>{choice.toneTag}</span>
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Keepsake Ending Card */}
      {node.ending && (
        <div className="ad-cut-tile ad-surface-blush border border-[#E89CB7] p-4 flex flex-col gap-3 text-right">
          <RoseDivider color={accentHex} />
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display-ar text-base font-bold text-[#360D21]">
              {node.ending.title}
            </h4>
            <span className="text-[11px] font-bold text-[#9E194D] shrink-0">
              {node.ending.boldnessTag}
            </span>
          </div>
          <p className="text-xs font-semibold text-[#45172E] leading-[1.75]">
            {node.ending.affirmation}
          </p>
          <div className="p-3 ad-cut-tile bg-white border border-[#F1AFC8] text-xs font-bold text-[#360D21] leading-relaxed">
            «{node.ending.whisperToSend}»
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => void handleCopyWhisper(node.ending!.whisperToSend)}
              className="min-h-[44px] px-3 ad-cut-chip bg-white border border-[#EFCBD7] hover:border-[#D6286C] text-[11px] font-bold text-[#5E364A] flex items-center gap-1.5 cursor-pointer"
            >
              {copiedWhisper ? (
                <Check className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
              )}
              <span>{copiedWhisper ? 'تم نسخ الهمسة' : 'نسخ الهمسة'}</span>
            </button>

            {onDiscussWhisper && (
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  onDiscussWhisper(
                    node.ending!.whisperToSend,
                    `${issueTitle} · ${node.ending!.title}`,
                    accentHex
                  );
                }}
                className="min-h-[44px] px-3 ad-cut-chip bg-gradient-to-l from-[#D6286C] to-[#8E184B] text-white text-[11px] font-bold flex items-center gap-1.5 shadow-[0_6px_14px_rgba(214,40,108,0.22)] cursor-pointer"
              >
                <MessageCircleHeart className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إرسال للدردشة</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function MagazineCovenantContractSpread({
  issueTitle,
  accentHex,
  page,
  selectedRoleId,
  motionEnabled,
  onSealCovenant,
  onDiscussWhisper,
  onTapFeedback,
}: {
  issueTitle: string;
  accentHex: string;
  page: MagazineCovenantContractPageData;
  selectedRoleId?: string;
  motionEnabled: boolean;
  onSealCovenant?: (roleId: string) => void;
  onDiscussWhisper?: (whisperText: string, title: string, accentHex: string) => void;
  onTapFeedback?: () => void;
}) {
  const defaultRoleId =
    (selectedRoleId && page.roles.some((r) => r.id === selectedRoleId)
      ? selectedRoleId
      : page.roles[0]?.id) ?? '';
  const [activeRoleId, setActiveRoleId] = useState<string>(defaultRoleId);
  const [selectedClauseIds, setSelectedClauseIds] = useState<string[]>(() =>
    page.clauses.filter((c) => c.category === 'green').map((c) => c.id)
  );
  const [selectedSafeword, setSelectedSafeword] = useState<string>(page.safewords[0] ?? '');
  const [selectedAftercare, setSelectedAftercare] = useState<string>(
    page.aftercareRituals[0] ?? ''
  );
  const [sealed, setSealed] = useState(false);
  const [copiedContract, setCopiedContract] = useState(false);

  useEffect(() => {
    const resolvedRole =
      (selectedRoleId && page.roles.some((r) => r.id === selectedRoleId)
        ? selectedRoleId
        : page.roles[0]?.id) ?? '';
    setActiveRoleId(resolvedRole);
    setSelectedClauseIds(page.clauses.filter((c) => c.category === 'green').map((c) => c.id));
    setSelectedSafeword(page.safewords[0] ?? '');
    setSelectedAftercare(page.aftercareRituals[0] ?? '');
    setSealed(false);
    setCopiedContract(false);
  }, [page.id, page.roles, page.clauses, page.safewords, page.aftercareRituals, selectedRoleId]);

  const activeRole = page.roles.find((r) => r.id === activeRoleId) ?? page.roles[0];
  const activeClauses = page.clauses.filter((c) => selectedClauseIds.includes(c.id));

  const toggleClause = (id: string) => {
    onTapFeedback?.();
    setSelectedClauseIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const contractSummaryText = [
    `ميثاق «${issueTitle}»`,
    activeRole ? `الدور المختار: ${activeRole.title} (${activeRole.badge})` : '',
    activeClauses.length > 0
      ? `البنود المفعّلة: ${activeClauses.map((c) => c.label).join(' · ')}`
      : 'البنود المفعّلة: دفء وتمهيد حر بلا التزام محدد',
    selectedSafeword ? `كلمة الأمان: «${selectedSafeword}»` : '',
    selectedAftercare ? `طقس الاحتواء بعد اللعب: ${selectedAftercare}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const handleSeal = () => {
    onTapFeedback?.();
    setSealed(true);
    if (activeRole) {
      onSealCovenant?.(activeRole.id);
    }
  };

  const handleCopyContract = async () => {
    onTapFeedback?.();
    try {
      await navigator.clipboard?.writeText(contractSummaryText);
      setCopiedContract(true);
      window.setTimeout(() => setCopiedContract(false), 2200);
    } catch {
      setCopiedContract(true);
      window.setTimeout(() => setCopiedContract(false), 2200);
    }
  };

  return (
    <div className="ad-cut-card ad-surface-porcelain border border-[#F1CEDB] p-4 flex flex-col gap-3.5 shadow-[0_12px_28px_rgba(214,40,108,0.1)]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold text-[#9E194D]">{page.sectionTag}</p>
          <h3 className="font-display-ar text-lg font-bold text-[#360D21] mt-0.5 [text-wrap:balance]">
            {page.title}
          </h3>
          <p className="text-xs text-[#5E364A] leading-relaxed mt-1">{page.subtitle}</p>
        </div>
        <ScrollText className="w-5 h-5 text-[#D6286C] shrink-0 mt-1" aria-hidden="true" />
      </div>

      {page.visualPlateSrc && (
        <EditorialScenePlate
          src={page.visualPlateSrc}
          alt={page.title}
          caption={page.visualPlateCaption}
          accentHex={accentHex}
        />
      )}

      {!sealed ? (
        <>
          {/* 1. Role Selection */}
          <div className="flex flex-col gap-1.5 text-right">
            <span className="text-[11px] font-bold text-[#7B1E48]">
              ١. اختاري مسار الأمسية أو الدور:
            </span>
            <div className="flex flex-col gap-1.5">
              {page.roles.map((role) => {
                const isSelected = role.id === activeRole?.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      onTapFeedback?.();
                      setActiveRoleId(role.id);
                    }}
                    className={`min-h-[52px] px-3.5 py-2.5 ad-cut-tile border text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#D6286C] border-[#D6286C] text-white shadow-[0_6px_16px_rgba(214,40,108,0.22)]'
                        : 'bg-white border-[#EFCBD7] text-[#360D21] hover:border-[#D6286C]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold leading-snug">{role.title}</p>
                      <p
                        className={`text-[11px] leading-relaxed mt-0.5 ${
                          isSelected ? 'text-[#FFE8F0]' : 'text-[#5E364A]'
                        }`}
                      >
                        {role.subtitle}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-[10.5px] font-bold ${
                        isSelected ? 'text-[#FFE0D4]' : 'text-[#9E194D]'
                      }`}
                    >
                      {role.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Green / Yellow Clauses */}
          <div className="flex flex-col gap-1.5 text-right">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#7B1E48]">
                ٢. بنود المساحة الآمنة (فعّلي ما ترغبين به):
              </span>
              <span className="text-[10.5px] font-bold text-[#9E194D] tabular-nums-ar">
                {toArabicDigits(selectedClauseIds.length)} / {toArabicDigits(page.clauses.length)}
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              {page.clauses.map((clause) => {
                const isChecked = selectedClauseIds.includes(clause.id);
                return (
                  <button
                    key={clause.id}
                    type="button"
                    aria-pressed={isChecked}
                    onClick={() => toggleClause(clause.id)}
                    className={`min-h-[46px] px-3 py-2 ad-cut-chip border text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isChecked
                        ? 'ad-surface-blush border-[#D6286C] text-[#360D21]'
                        : 'bg-white border-[#EFCBD7] text-[#5E364A]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          isChecked
                            ? 'bg-[#D6286C] border-[#D6286C] text-white'
                            : 'border-[#D69A86]'
                        }`}
                      >
                        {isChecked && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <span className="text-xs font-bold leading-snug">{clause.label}</span>
                    </span>
                    <span className="shrink-0 text-[10.5px] font-bold text-[#8E184B]">
                      {clause.category === 'green' ? 'أخضر' : 'أصفر بتمهيد'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Safeword & Aftercare */}
          <div className="grid grid-cols-1 gap-2.5 text-right">
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold text-[#7B1E48]">٣. كلمة الأمان الفورية:</span>
              <div className="flex flex-wrap gap-1.5">
                {page.safewords.map((word) => {
                  const isActive = word === selectedSafeword;
                  return (
                    <button
                      key={word}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        onTapFeedback?.();
                        setSelectedSafeword(word);
                      }}
                      className={`min-h-[44px] px-3 ad-cut-chip border text-[11px] font-bold cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[#360D21] border-[#360D21] text-white'
                          : 'bg-white border-[#EFCBD7] text-[#5E364A] hover:border-[#D6286C]'
                      }`}
                    >
                      {word}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold text-[#7B1E48]">٤. طقس الاحتواء بعد اللعب:</span>
              <div className="flex flex-col gap-1.5">
                {page.aftercareRituals.map((ritual) => {
                  const isActive = ritual === selectedAftercare;
                  return (
                    <button
                      key={ritual}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        onTapFeedback?.();
                        setSelectedAftercare(ritual);
                      }}
                      className={`min-h-[44px] px-3 py-2 ad-cut-chip border text-right text-[11.5px] font-bold cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[#8E184B] border-[#8E184B] text-white'
                          : 'bg-white border-[#EFCBD7] text-[#5E364A] hover:border-[#D6286C]'
                      }`}
                    >
                      {ritual}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSeal}
            style={{
              backgroundImage: `linear-gradient(135deg, ${accentHex} 0%, #8E184B 100%)`,
            }}
            className={`w-full min-h-[48px] ad-cut-tile text-white text-xs font-bold flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(214,40,108,0.24)] active:scale-[0.98] transition-transform cursor-pointer ${
              motionEnabled ? 'ad-shimmer-btn' : ''
            }`}
          >
            <Stamp className="w-4 h-4 text-[#FFE0A3]" aria-hidden="true" />
            <span>{page.sealButtonLabel}</span>
          </button>
        </>
      ) : (
        /* Sealed Formal Covenant Parchment Card */
        <div
          className={`ad-cut-tile bg-white border border-[#E89CB7] p-4 sm:p-5 flex flex-col gap-3 text-right shadow-inner ${
            motionEnabled ? 'ad-anim-fade-up' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#F4D9E3] pb-2.5">
            <div className="flex items-center gap-1.5 text-[#9E194D]">
              <ShieldCheck className="w-4 h-4 text-[#D6286C]" aria-hidden="true" />
              <span className="text-xs font-extrabold">ميثاق مختوم بالتراضي والخصوصية</span>
            </div>
            <button
              type="button"
              onClick={() => {
                onTapFeedback?.();
                setSealed(false);
              }}
              className="min-h-[38px] px-2.5 ad-cut-chip ad-keycap border border-[#EFCBD7] text-[11px] font-bold text-[#5E364A] cursor-pointer"
            >
              تعديل البنود
            </button>
          </div>

          {activeRole && (
            <div className="ad-cut-tile ad-surface-blush border border-[#F1AFC8] p-3">
              <span className="text-[10.5px] font-bold text-[#9E194D] block">الدور المختار</span>
              <p className="font-display-ar text-base font-bold text-[#360D21] mt-0.5">
                {activeRole.title} · {activeRole.badge}
              </p>
            </div>
          )}

          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-bold text-[#7B1E48]">البنود المعتمدة لهذه الليلة:</span>
            {activeClauses.length > 0 ? (
              <ul className="flex flex-col gap-1 text-xs text-[#360D21] font-medium">
                {activeClauses.map((clause) => (
                  <li key={clause.id} className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-[#D6286C] shrink-0" aria-hidden="true" />
                    <span>{clause.label}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#5E364A]">تمهيد ودفء حر دون بنود إضافية الليلة.</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 pt-2 border-t border-[#F4D9E3] text-xs">
            <p className="font-bold text-[#360D21]">
              كلمة الأمان: <span className="text-[#9E194D]">«{selectedSafeword}»</span>
            </p>
            <p className="font-bold text-[#360D21]">
              طقس الاحتواء: <span className="text-[#5E364A] font-semibold">{selectedAftercare}</span>
            </p>
          </div>

          <RoseDivider color={accentHex} />
          <p className="text-[11.5px] font-bold text-[#8E184B] text-center leading-relaxed">
            {page.closingBlessing}
          </p>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleCopyContract()}
              className="min-h-[44px] px-3 ad-cut-chip bg-white border border-[#EFCBD7] hover:border-[#D6286C] text-[11px] font-bold text-[#5E364A] flex items-center gap-1.5 cursor-pointer"
            >
              {copiedContract ? (
                <Check className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
              )}
              <span>{copiedContract ? 'تم نسخ الميثاق' : 'نسخ الميثاق'}</span>
            </button>

            {onDiscussWhisper && (
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  onDiscussWhisper(
                    contractSummaryText,
                    `${issueTitle} · ${activeRole?.title ?? 'ميثاق الأمسية'}`,
                    accentHex
                  );
                }}
                className="min-h-[44px] px-3 ad-cut-chip bg-gradient-to-l from-[#D6286C] to-[#8E184B] text-white text-[11px] font-bold flex items-center gap-1.5 shadow-[0_6px_14px_rgba(214,40,108,0.22)] cursor-pointer"
              >
                <MessageCircleHeart className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إرسال للدردشة</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

