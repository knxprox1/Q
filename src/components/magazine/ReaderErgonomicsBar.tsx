import React, { useEffect, useState } from 'react';
import { Type, Wind, X } from 'lucide-react';
import { toArabicDigits } from '../../game/engine';

export type ReaderTextScale = 'sm' | 'md' | 'lg';

const SCALE_LABELS: Record<ReaderTextScale, string> = {
  sm: 'صغير',
  md: 'مريح',
  lg: 'كبير',
};

export function ReaderErgonomicsBar({
  textScale,
  onChangeTextScale,
  accentHex,
  onTapFeedback,
}: {
  textScale: ReaderTextScale;
  onChangeTextScale: (scale: ReaderTextScale) => void;
  accentHex: string;
  onTapFeedback?: () => void;
}) {
  const [breathOpen, setBreathOpen] = useState(false);
  const [cycleSecond, setCycleSecond] = useState(0); // 0..3 inhale (4s), 4..9 exhale (6s)

  useEffect(() => {
    if (!breathOpen) {
      setCycleSecond(0);
      return;
    }
    const timer = window.setInterval(() => {
      setCycleSecond((prev) => (prev + 1) % 10);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [breathOpen]);

  const isInhale = cycleSecond < 4;
  const remainingSec = isInhale ? 4 - cycleSecond : 10 - cycleSecond;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        {/* Font Comfort Controls */}
        <div
          role="group"
          aria-label="حجم خط القراءة"
          className="inline-flex items-center gap-1 p-0.5 ad-cut-chip ad-surface-porcelain-soft border border-[#EFCBD7]"
        >
          <span className="inline-flex items-center gap-1 px-2 text-[#7B1E48] font-bold whitespace-nowrap shrink-0">
            <Type className="w-3.5 h-3.5" aria-hidden="true" />
            <span>الخط</span>
          </span>
          {(['sm', 'md', 'lg'] as const).map((scale) => {
            const active = textScale === scale;
            return (
              <button
                key={scale}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  onTapFeedback?.();
                  onChangeTextScale(scale);
                }}
                style={active ? { backgroundColor: accentHex } : undefined}
                className={`min-h-[34px] px-2.5 ad-cut-chip font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-white shadow-[0_3px_8px_rgba(214,40,108,0.2)]'
                    : 'text-[#5E364A] hover:text-[#360D21]'
                }`}
              >
                {SCALE_LABELS[scale]}
              </button>
            );
          })}
        </div>

        {/* Somatic 4·6 Pelvic Relaxation Breath Coach Toggle */}
        <button
          type="button"
          aria-expanded={breathOpen}
          onClick={() => {
            onTapFeedback?.();
            setBreathOpen((prev) => !prev);
          }}
          className={`min-h-[36px] px-3 ad-cut-chip border font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            breathOpen
              ? 'bg-[#D6286C] border-[#D6286C] text-white shadow-[0_4px_12px_rgba(214,40,108,0.22)]'
              : 'ad-keycap border-[#E89CB7] text-[#9E194D] hover:text-[#360D21]'
          }`}
        >
          <Wind className="w-3.5 h-3.5" aria-hidden="true" />
          <span>إرخاء الحوض بالتنفّس (٤·٦)</span>
        </button>
      </div>

      {breathOpen && (
        <div className="ad-cut-tile ad-surface-blush border border-[#E89CB7] p-3.5 flex items-center justify-between gap-3 text-right ad-anim-drawer">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div
              aria-hidden="true"
              style={{
                transform: isInhale ? 'scale(1.16)' : 'scale(0.88)',
                transition: isInhale
                  ? 'transform 4s cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'transform 6s cubic-bezier(0.22, 1, 0.36, 1)',
                borderColor: accentHex,
              }}
              className="w-12 h-12 shrink-0 rounded-full border-2 bg-white/85 flex items-center justify-center shadow-[0_4px_14px_rgba(214,40,108,0.18)]"
            >
              <span className="font-display-ar text-base font-extrabold text-[#9E194D] tabular-nums-ar">
                {toArabicDigits(remainingSec)}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold text-[#360D21]">
                {isInhale
                  ? 'شهيقٌ هادئ عبر الأنف (٤ ثوانٍ)'
                  : 'زفيرٌ طويلٌ مسموع يُرخي الحوض (٦ ثوانٍ)'}
              </p>
              <p className="text-[11px] font-semibold text-[#5E364A] leading-relaxed mt-0.5">
                {isInhale
                  ? 'املئي أسفل بطنكِ ببطء دون رفع الكتفين.'
                  : 'أرخي فكّكِ وكتفيكِ واتركي عضلات الحوض تهبط للأسفل مع الزفير.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="إغلاق تمرين التنفّس"
            onClick={() => {
              onTapFeedback?.();
              setBreathOpen(false);
            }}
            className="min-w-[38px] min-h-[38px] rounded-full ad-keycap border border-[#EFCBD7] text-[#5E364A] hover:text-[#D6286C] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
