import React, { useEffect, useId, useRef, useState } from 'react';
import type { DeviceRole } from '../data/types';
import type { PartnerConnectionStatus } from '../game/engine';

interface PartnerConnectionBadgeProps {
  role?: DeviceRole;
  isConnected?: boolean;
  status?: PartnerConnectionStatus;
  darkMode?: boolean;
  motionEnabled?: boolean;
  onOpenSync?: () => void;
  onTapFeedback?: () => void;
}

const MINI_SEAL_BURST_PARTICLES = [
  { startX: '2px', startY: '-4px', bx: '18px', by: '-10px', br: '28deg', size: 8, delay: '0ms', palette: 'rose' as const },
  { startX: '6px', startY: '2px', bx: '24px', by: '8px', br: '64deg', size: 9, delay: '30ms', palette: 'blush' as const },
  { startX: '2px', startY: '6px', bx: '14px', by: '22px', br: '92deg', size: 8, delay: '55ms', palette: 'crimson' as const },
  { startX: '-4px', startY: '6px', bx: '-2px', by: '24px', br: '-24deg', size: 7, delay: '40ms', palette: 'rose' as const },
];

function MiniSealPetal({
  idSuffix,
  palette,
}: {
  idSuffix: string;
  palette: 'blush' | 'rose' | 'crimson';
}) {
  const gradId = `mini-seal-petal-${idSuffix}`;
  const stops =
    palette === 'blush'
      ? { start: '#FFF4F8', mid: '#FFA9CC', end: '#E84D88' }
      : palette === 'crimson'
        ? { start: '#FFDCEB', mid: '#F05B95', end: '#B41F5E' }
        : { start: '#FFEBF2', mid: '#FF88B6', end: '#D6286C' };

  return (
    <svg viewBox="0 0 28 32" className="w-full h-full" aria-hidden="true">
      <defs>
        <radialGradient id={gradId} cx="34%" cy="26%" r="78%">
          <stop offset="0%" stopColor={stops.start} />
          <stop offset="56%" stopColor={stops.mid} />
          <stop offset="100%" stopColor={stops.end} />
        </radialGradient>
      </defs>
      <path
        d="M14.5 2.5C20.5 5.4 25.2 12.2 22.8 19.6C20.9 25.4 15.8 29.5 11.2 28.8C6.6 28.1 3.4 23.2 4.3 16.6C5.1 10.6 9.3 5.2 14.5 2.5Z"
        fill={`url(#${gradId})`}
        stroke="#FFF7FA"
        strokeOpacity="0.78"
        strokeWidth="0.9"
      />
    </svg>
  );
}

/**
 * مؤشر اتصال مصغّر مطابق لتصميم الختم الملكي الكبير:
 * يحمل نفس الوردة الملكية والحلقة المدارية والتوهج وتناثر البتلات عند اللمس،
 * مع نقطة حالة دقيقة وبطاقة لعرض حالة الاتصال وفتح نافذة الربط.
 */
export function PartnerConnectionBadge({
  role,
  isConnected = false,
  status,
  motionEnabled = true,
  onOpenSync,
  onTapFeedback,
}: PartnerConnectionBadgeProps) {
  const rawId = useId();
  const safeId = rawId.replace(/:/g, '');
  const petalGradId = `mini-royal-seal-petal-${safeId}`;

  const [tapCount, setTapCount] = useState(0);
  const [burstId, setBurstId] = useState(0);
  const [showStatusPill, setShowStatusPill] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const burstTimerRef = useRef<number | null>(null);

  const resolvedStatus: PartnerConnectionStatus =
    status ?? (isConnected ? 'connected' : 'offline');

  const partnerSubject =
    role === 'husband' ? 'الشريكة' : role === 'wife' ? 'الشريك' : 'الطرف الآخر';

  const statusLabel =
    resolvedStatus === 'connected'
      ? 'متصل'
      : resolvedStatus === 'error'
        ? 'تعذّر الربط'
        : resolvedStatus === 'pending'
          ? 'معلّق للمزامنة'
          : resolvedStatus === 'waiting'
            ? role === 'husband'
              ? 'بانتظار الشريكة'
              : 'بانتظار الشريك'
            : 'غير متصل';

  const ariaLabel = `حالة الاتصال بـ ${partnerSubject}: ${statusLabel}`;

  const isConnectedState = resolvedStatus === 'connected';
  const isWaitingState = resolvedStatus === 'waiting';
  const isPendingState = resolvedStatus === 'pending';
  const isErrorState = resolvedStatus === 'error';

  useEffect(() => {
    return () => {
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!showStatusPill) return;
    const hideTimer = window.setTimeout(() => setShowStatusPill(false), 3000);
    const onPointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowStatusPill(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowStatusPill(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(hideTimer);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showStatusPill]);

  const handlePress = () => {
    setTapCount((prev) => prev + 1);
    onTapFeedback?.();

    if (motionEnabled) {
      const nextId = Date.now();
      setBurstId(nextId);
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
      burstTimerRef.current = window.setTimeout(() => {
        setBurstId(0);
        burstTimerRef.current = null;
      }, 980);
    }

    if (showStatusPill && onOpenSync) {
      setShowStatusPill(false);
      onOpenSync();
      return;
    }
    setShowStatusPill(true);
  };

  const isRoyalGlow = isConnectedState || showStatusPill;

  const roseColor = isConnectedState
    ? {
        svgTextClass: 'text-[#15803D]',
        gradStart: '#ECFDF5',
        gradMid: '#4ADE80',
        gradEnd: '#16A34A',
        centerFill: '#ECFDF5',
        auraBg:
          'bg-[radial-gradient(circle,rgba(74,222,128,0.48)_0%,rgba(22,163,74,0.18)_52%,transparent_76%)]',
        activeBorder:
          'border border-[#16A34A] shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_4px_10px_rgba(22,163,74,0.26),0_0_0_1.5px_rgba(220,252,231,0.85)]',
        restBorder:
          'border border-[#E4B29D] shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_4px_9px_rgba(22,163,74,0.16)] group-hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_6px_13px_rgba(22,163,74,0.24)]',
      }
    : {
        svgTextClass: 'text-[#DC2626]',
        gradStart: '#FEF2F2',
        gradMid: '#F87171',
        gradEnd: '#DC2626',
        centerFill: '#FEF2F2',
        auraBg:
          'bg-[radial-gradient(circle,rgba(248,113,113,0.46)_0%,rgba(220,38,38,0.18)_52%,transparent_76%)]',
        activeBorder:
          'border border-[#DC2626] shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_4px_10px_rgba(220,38,38,0.26),0_0_0_1.5px_rgba(254,226,226,0.85)]',
        restBorder:
          'border border-[#E4B29D] shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_4px_9px_rgba(196,30,96,0.18)] group-hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_6px_13px_rgba(220,38,38,0.24)]',
      };

  return (
    <div
      ref={containerRef}
      className="absolute top-[max(0.55rem,calc(env(safe-area-inset-top)-0.35rem))] left-1.5 sm:left-2 z-30 inline-flex flex-col items-start"
    >
      <button
        type="button"
        onClick={handlePress}
        aria-label={ariaLabel}
        aria-expanded={showStatusPill}
        title={statusLabel}
        className="group relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#D6286C]"
      >
        <span className="relative w-6 h-6 inline-flex items-center justify-center">
          {/* هالة الختم الملكي */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-0.5 rounded-full ${roseColor.auraBg} ${
              motionEnabled ? 'ad-seal-aura' : 'opacity-50'
            }`}
          />

          {/* جسم الختم الملكي المصغّر */}
          <span
            className={`relative z-10 w-full h-full rounded-full bg-gradient-to-br from-white via-[#FFF4F8] to-[#FFE2ED] flex items-center justify-center transition-[transform,border-color,box-shadow] duration-300 ease-out group-hover:scale-[1.07] group-active:scale-[0.92] ${
              isRoyalGlow ? roseColor.activeBorder : roseColor.restBorder
            }`}
          >
            <svg
              viewBox="0 0 40 40"
              className={`w-[19px] h-[19px] overflow-visible ${roseColor.svgTextClass}`}
              aria-hidden="true"
            >
              <defs>
                <radialGradient id={petalGradId} cx="42%" cy="35%" r="68%">
                  <stop offset="0%" stopColor={roseColor.gradStart} />
                  <stop offset="56%" stopColor={roseColor.gradMid} />
                  <stop offset="100%" stopColor={roseColor.gradEnd} />
                </radialGradient>
              </defs>

              <circle
                cx="20"
                cy="20"
                r="15.5"
                fill="none"
                stroke="currentColor"
                strokeOpacity={isRoyalGlow ? 0.68 : 0.45}
                strokeWidth="1.15"
                strokeDasharray="2 3"
                className={motionEnabled ? 'ad-seal-orbit' : ''}
              />

              <g
                style={{
                  transformOrigin: '20px 20px',
                  transform: `rotate(${tapCount * 90}deg) scale(${isRoyalGlow ? 1.06 : 1})`,
                }}
                className="transition-transform duration-500 ease-out group-hover:scale-[1.08]"
              >
                <path
                  d="M20 8.2 C24.6 8.2 27.2 12.6 23.4 16.6 C27.4 12.8 31.8 15.4 31.8 20 C31.8 24.6 27.4 27.2 23.4 23.4 C27.2 27.4 24.6 31.8 20 31.8 C15.4 31.8 12.8 27.4 16.6 23.4 C12.6 27.2 8.2 24.6 8.2 20 C8.2 15.4 12.6 12.8 16.6 16.6 C12.8 12.6 15.4 8.2 20 8.2Z"
                  fill={`url(#${petalGradId})`}
                  fillOpacity={isRoyalGlow ? 0.88 : 0.82}
                  stroke="currentColor"
                  strokeWidth="1.35"
                  strokeLinejoin="round"
                />
                <circle
                  cx="20"
                  cy="20"
                  r="3.2"
                  fill={roseColor.centerFill}
                  stroke="currentColor"
                  strokeWidth="1.2"
                />
              </g>
            </svg>
          </span>


          {/* موجات وبتلات الختم الملكي عند النقر */}
          {motionEnabled && burstId > 0 && (
            <span
              key={burstId}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20"
            >
              <span className="absolute inset-0 rounded-full border-[1.5px] border-[#FF8BB8] shadow-[0_0_10px_rgba(255,139,184,0.65)] ad-seal-ripple" />
              <span
                className="absolute inset-0.5 rounded-full border border-[#FFF3EB]/90 ad-seal-ripple"
                style={{ animationDelay: '90ms' }}
              />
              {MINI_SEAL_BURST_PARTICLES.map((item, idx) => (
                <span
                  key={idx}
                  className="absolute top-1/2 left-1/2 ad-seal-burst-petal"
                  style={
                    {
                      marginLeft: item.startX,
                      marginTop: item.startY,
                      width: item.size,
                      height: Math.round(item.size * 1.15),
                      animationDelay: item.delay,
                      '--bx': item.bx,
                      '--by': item.by,
                      '--br': item.br,
                    } as React.CSSProperties
                  }
                >
                  <MiniSealPetal
                    idSuffix={`${safeId}-${burstId}-${idx}`}
                    palette={item.palette}
                  />
                </span>
              ))}
            </span>
          )}
        </span>
      </button>

      {/* بطاقة حالة الاتصال المنبثقة عند الضغط على الختم */}
      {showStatusPill && (
        onOpenSync ? (
          <button
            type="button"
            onClick={() => {
              onTapFeedback?.();
              setShowStatusPill(false);
              onOpenSync();
            }}
            className={`absolute top-[calc(100%-2px)] left-0 whitespace-nowrap min-h-[44px] px-3.5 py-2 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer bg-gradient-to-b from-[#FFFEFD] to-[#FFF2F7] border-[#EFCBD7] text-[#360D21] shadow-[0_8px_18px_rgba(78,12,42,0.16),inset_0_1px_0_rgba(255,255,255,0.98)] hover:border-[#D6286C] active:scale-[0.97] transition-[transform,border-color] duration-150 ${
              motionEnabled ? 'ad-anim-toast-in' : ''
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                isConnectedState
                  ? 'bg-[#16A34A]'
                  : isErrorState
                    ? 'bg-[#E11D48]'
                    : isWaitingState || isPendingState
                      ? 'bg-[#D6286C]'
                      : 'bg-[#9E5D7B]'
              }`}
            />
            <span role="status">{statusLabel}</span>
            <span className="text-[#9E194D] font-extrabold">· الربط</span>
          </button>
        ) : (
          <div
            role="status"
            className={`absolute top-[calc(100%-2px)] left-0 whitespace-nowrap px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 bg-gradient-to-b from-[#FFFEFD] to-[#FFF2F7] border-[#EFCBD7] text-[#360D21] shadow-[0_8px_18px_rgba(78,12,42,0.16),inset_0_1px_0_rgba(255,255,255,0.98)] ${
              motionEnabled ? 'ad-anim-toast-in' : ''
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                isConnectedState
                  ? 'bg-[#16A34A]'
                  : isErrorState
                    ? 'bg-[#E11D48]'
                    : isWaitingState || isPendingState
                      ? 'bg-[#D6286C]'
                      : 'bg-[#9E5D7B]'
              }`}
            />
            <span>{statusLabel}</span>
          </div>
        )
      )}
    </div>
  );
}
