import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type FeedbackToastTone = 'success' | 'info' | 'warning' | 'error';

export interface FeedbackToastItem {
  id: string;
  tone: FeedbackToastTone;
  message: string;
  durationMs?: number | null;
  actionLabel?: string;
  onAction?: () => void;
}

interface FeedbackToastHostProps {
  toasts: FeedbackToastItem[];
  onDismiss: (id: string) => void;
  darkMode?: boolean;
}

interface ToastToneStyle {
  container: string;
  iconChip: string;
  iconColor: string;
  textColor: string;
  actionBtn: string;
  closeBtn: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const TONE_STYLES: Record<FeedbackToastTone, ToastToneStyle> = {
  success: {
    container: 'bg-[#FFF7FA]/98 border-[#D6286C]/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.96),0_12px_28px_rgba(214,40,108,0.16)]',
    iconChip: 'bg-[#D6286C]/12 border-[#D6286C]/26',
    iconColor: 'text-[#B31B5B]',
    textColor: 'text-[#360D21]',
    actionBtn: 'bg-[#D6286C]/12 border-[#D6286C]/34 text-[#9E194D] hover:bg-[#D6286C]/20',
    closeBtn: 'text-[#5E364A] hover:bg-[#D6286C]/10',
    Icon: CheckCircle2,
  },
  info: {
    container: 'bg-[#FFFDFD]/98 border-[#C82368]/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_12px_28px_rgba(92,22,55,0.14)]',
    iconChip: 'bg-[#C82368]/10 border-[#C82368]/20',
    iconColor: 'text-[#B31B5B]',
    textColor: 'text-[#211018]',
    actionBtn: 'bg-[#C82368]/10 border-[#C82368]/30 text-[#911549] hover:bg-[#C82368]/18',
    closeBtn: 'text-[#6A314C] hover:bg-[#3A1627]/8',
    Icon: Info,
  },
  warning: {
    container: 'bg-[#FFF5F8]/98 border-[#C42264]/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_12px_28px_rgba(166,28,87,0.16)]',
    iconChip: 'bg-[#C42264]/12 border-[#C42264]/24',
    iconColor: 'text-[#9E194D]',
    textColor: 'text-[#360D21]',
    actionBtn: 'bg-[#C42264]/12 border-[#C42264]/32 text-[#8E1747] hover:bg-[#C42264]/20',
    closeBtn: 'text-[#7B1E48] hover:bg-[#C42264]/12',
    Icon: AlertTriangle,
  },
  error: {
    container: 'bg-[#FFF4F6]/98 border-[#A61B48]/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_12px_28px_rgba(166,27,72,0.18)]',
    iconChip: 'bg-[#A61B48]/10 border-[#A61B48]/22',
    iconColor: 'text-[#A61B48]',
    textColor: 'text-[#681031]',
    actionBtn: 'bg-[#A61B48]/12 border-[#A61B48]/30 text-[#681031] hover:bg-[#A61B48]/20',
    closeBtn: 'text-[#681031] hover:bg-[#A61B48]/12',
    Icon: AlertCircle,
  },
};

export const FeedbackToastHost: React.FC<FeedbackToastHostProps> = ({
  toasts,
  onDismiss,
}) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none absolute top-[max(3.85rem,calc(env(safe-area-inset-top)+3.35rem))] inset-x-3.5 z-40 flex flex-col gap-2"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const style = TONE_STYLES[toast.tone];
        const IconComponent = style.Icon;
        const isAlert = toast.tone === 'error' || toast.tone === 'warning';

        return (
          <div
            key={toast.id}
            role={isAlert ? 'alert' : 'status'}
            aria-live={isAlert ? 'assertive' : 'polite'}
            className={`pointer-events-auto ad-anim-toast-in ad-cut-tile border backdrop-blur-md pe-1 ps-2.5 py-1.5 flex items-center gap-2.5 ${style.container}`}
          >
            <span
              aria-hidden="true"
              className={`w-7 h-7 ad-cut-chip border flex items-center justify-center shrink-0 ${style.iconChip}`}
            >
              <IconComponent className={`w-4 h-4 ${style.iconColor}`} />
            </span>
            <p className={`flex-1 min-w-0 text-[12px] font-bold leading-snug ${style.textColor}`}>
              {toast.message}
            </p>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  onDismiss(toast.id);
                }}
                className={`ad-cut-chip shrink-0 min-h-[38px] px-2.5 py-1 text-[11.5px] font-extrabold border transition-colors ${style.actionBtn}`}
              >
                {toast.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="إغلاق التنبيه"
              className={`shrink-0 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg transition-colors ${style.closeBtn}`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
