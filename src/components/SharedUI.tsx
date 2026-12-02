import React, { useEffect, useRef, useState } from 'react';
import { Cloud, Sparkles, X } from 'lucide-react';
import { toArabicDigits } from '../game/engine';
import { useHasNativeNearby } from '../sync/usePlatformCapabilities';
import { PhoneModalPortal } from './PhoneStage';
import { CornerRoseFiligree, RoseDivider } from './RoseFiligree';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

export interface RoseModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  maxWidthClass?: string;
  motionEnabled: boolean;
  darkVelvet?: boolean;
  accentHex?: string;
  insetFrame?: boolean;
  scrollableBody?: boolean;
  cardPaddingClass?: string;
  backdropClassName?: string;
  showShadowBackCard?: boolean;
  presentation?: 'dialog' | 'sheet';
  closeDurationMs?: number;
  children: React.ReactNode;
}

/**
 * غلاف موحّد للنوافذ المنبثقة بهوية «ليالي الورد» مع إدارة التركيز وإمكانية الوصول
 */
export function RoseModalShell({
  isOpen,
  onClose,
  ariaLabelledBy,
  ariaLabel,
  maxWidthClass = 'max-w-[356px]',
  motionEnabled,
  accentHex = '#D6286C',
  insetFrame = true,
  scrollableBody = false,
  cardPaddingClass = 'p-4',
  backdropClassName = 'px-4 py-4',
  showShadowBackCard = true,
  presentation = 'dialog',
  closeDurationMs = 170,
  children,
}: RoseModalShellProps) {
  const [rendered, setRendered] = useState(isOpen);
  const [isClosing, setIsClosing] = useState(false);
  const dialogPanelRef = useRef<HTMLDivElement | null>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setRendered(true);
      setIsClosing(false);
      return;
    }

    if (!rendered) return;
    if (!motionEnabled) {
      setRendered(false);
      setIsClosing(false);
      return;
    }

    setIsClosing(true);
    const timer = window.setTimeout(() => {
      setRendered(false);
      setIsClosing(false);
    }, closeDurationMs);
    return () => window.clearTimeout(timer);
  }, [isOpen, rendered, motionEnabled, closeDurationMs]);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body) {
      previousActiveRef.current = active;
    }

    const focusTimer = window.setTimeout(() => {
      const panel = dialogPanelRef.current;
      if (!panel) return;
      if (panel.contains(document.activeElement)) return;
      const focusables = panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      const first = focusables[0] ?? panel;
      first.focus();
    }, 0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const panel = dialogPanelRef.current;
      if (!panel) return;
      const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (focusables.length === 0) {
        e.preventDefault();
        panel.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      const prev = previousActiveRef.current;
      previousActiveRef.current = null;
      if (prev && prev.isConnected) {
        prev.focus();
      }
    };
  }, [isOpen]);

  if (!rendered) return null;

  const backdropAnimClass = motionEnabled
    ? isClosing
      ? 'ad-anim-backdrop-out'
      : 'ad-anim-backdrop'
    : '';
  const panelAnimClass = motionEnabled
    ? isClosing
      ? presentation === 'sheet'
        ? 'ad-anim-sheet-down'
        : 'ad-anim-scale-out'
      : presentation === 'sheet'
        ? 'ad-anim-sheet-up'
        : 'ad-anim-scale-in'
    : '';

  return (
    <PhoneModalPortal>
      <div
        role="dialog"
        aria-modal="true"
        aria-hidden={isClosing || undefined}
        aria-labelledby={ariaLabelledBy}
        aria-label={ariaLabel}
        onClick={isClosing ? undefined : onClose}
        className={`absolute inset-0 ad-modal-backdrop flex items-center justify-center ${backdropClassName} ${
          isClosing ? 'pointer-events-none' : ''
        } ${backdropAnimClass}`}
      >
        <div
          ref={dialogPanelRef}
          tabIndex={-1}
          onClick={(e) => e.stopPropagation()}
          className={`relative w-full ${maxWidthClass} focus:outline-none ${
            scrollableBody ? 'max-h-[90%] flex flex-col' : ''
          } ${panelAnimClass}`}
        >
          {showShadowBackCard && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-2 top-2 -bottom-2 ad-cut-card -rotate-[1.5deg] opacity-80 bg-gradient-to-b from-[#F9BBD2] to-[#F08DB3]"
            />
          )}

          <div
            className={`relative z-10 w-full ad-cut-card border shadow-[0_26px_64px_rgba(36,7,22,0.42)] overflow-hidden ${
              scrollableBody ? 'max-h-full flex flex-col' : ''
            } ad-surface-porcelain bg-gradient-to-b from-[#FFFDFB] via-[#FFF4F8] to-[#FFE7F0] border-[#F1AFC8] text-[#360D21] shadow-[0_26px_64px_rgba(36,7,22,0.36),inset_0_1px_0_rgba(255,255,255,0.96)] ${cardPaddingClass}`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-30 ad-petal-lattice"
            />

            {presentation === 'sheet' && (
              <div aria-hidden="true" className="relative z-10 pt-2.5 pb-0.5 flex justify-center shrink-0">
                <span className="w-9 h-1 rounded-full bg-[#D6286C]/22" />
              </div>
            )}

            {insetFrame && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-2.5 ad-cut-tile border"
                style={{ borderColor: `${accentHex}29` }}
              />
            )}

            <CornerRoseFiligree
              position="top-right"
              color={accentHex}
              insetFrame={insetFrame}
              className={insetFrame ? 'w-5 h-5 opacity-45' : 'w-6 h-6 opacity-30'}
            />
            <CornerRoseFiligree
              position="bottom-left"
              color={accentHex}
              insetFrame={insetFrame}
              className={insetFrame ? 'w-5 h-5 opacity-45' : 'w-6 h-6 opacity-25'}
            />

            <div className={`relative z-10 ${scrollableBody ? 'flex-1 min-h-0 flex flex-col' : ''}`}>
              {children}
            </div>
          </div>
        </div>
      </div>
    </PhoneModalPortal>
  );
}

export interface RoseModalHeaderProps {
  icon: React.ReactNode;
  eyebrow: string;
  title: string;
  titleId?: string;
  onClose: () => void;
  closeAriaLabel: string;
  darkVelvet?: boolean;
  accentHex?: string;
  showDivider?: boolean;
  className?: string;
}

/**
 * ترويسة نافذة موحّدة بأيقونة ميدالية وردية، عنوان وصفي، وزر إغلاق لمسي 44px
 */
export function RoseModalHeader({
  icon,
  eyebrow,
  title,
  titleId,
  onClose,
  closeAriaLabel,
  accentHex = '#D6286C',
  showDivider = true,
  className = '',
}: RoseModalHeaderProps) {
  return (
    <div className={`shrink-0 ${className}`}>
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-9 h-9 rounded-full border flex items-center justify-center shrink-0 bg-gradient-to-br from-white to-[#FFE2ED] border-[#E88FB2] text-[#D6286C] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_10px_rgba(214,40,108,0.1)]"
            style={accentHex !== '#D6286C' ? { color: accentHex } : undefined}
          >
            {icon}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold leading-tight text-[#5E364A]">
              {eyebrow}
            </p>
            <h2
              id={titleId}
              className="font-display-ar text-xl font-bold leading-snug truncate text-[#360D21]"
            >
              {title}
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={closeAriaLabel}
          className="min-w-[44px] min-h-[44px] rounded-full border flex items-center justify-center active:scale-95 transition-[color,background-color,transform] duration-150 cursor-pointer shrink-0 bg-white/95 border-[#EFCBD7] text-[#5E364A] hover:text-[#D6286C] hover:border-[#D6286C]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_3px_10px_rgba(148,22,74,0.08)]"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {showDivider && (
        <div className="pt-2">
          <RoseDivider color={accentHex} />
        </div>
      )}
    </div>
  );
}

export interface InlineConfirmBoxProps {
  containerRef?: React.Ref<HTMLDivElement>;
  message: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'destructive' | 'primary';
  accentColor?: string;
  darkMode?: boolean;
  busy?: boolean;
  confirmDisabled?: boolean;
  centeredText?: boolean;
  submitFormId?: string;
  icon?: React.ReactNode;
  ariaLabel?: string;
  className?: string;
  onConfirm?: () => void;
  onCancel: () => void;
}

/**
 * مربع تأكيد ثنائي الخيارات موحّد (مؤكّد + تراجع)
 */
export function InlineConfirmBox({
  containerRef,
  message,
  confirmLabel,
  cancelLabel = 'تراجع',
  variant = 'destructive',
  accentColor = '#D6286C',
  busy = false,
  confirmDisabled = false,
  centeredText = true,
  submitFormId,
  icon,
  ariaLabel,
  className = '',
  onConfirm,
  onCancel,
}: InlineConfirmBoxProps) {
  const isDestructive = variant === 'destructive';

  const containerSurface = isDestructive
    ? 'bg-gradient-to-br from-[#FFF8FA] to-[#FFF0F5] border-[#E89CB7] text-[#360D21] shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_6px_16px_rgba(185,40,89,0.08)]'
    : 'ad-surface-porcelain border-[#EFCBD7] text-[#360D21]';

  const cancelSurface =
    'bg-white border border-[#EFCBD7] text-[#360D21] hover:border-[#D6286C]/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]';

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={ariaLabel}
      className={`ad-cut-tile border p-3 flex flex-col gap-2.5 ad-anim-toast-in ${containerSurface} ${className}`}
    >
      <div
        className={`flex items-start gap-2 ${
          centeredText && !icon ? 'justify-center text-center' : 'text-right'
        }`}
      >
        {icon && <span className="shrink-0 mt-0.5">{icon}</span>}
        <p
          className={`text-xs font-semibold leading-relaxed text-[#360D21] ${
            centeredText && !icon ? 'text-center' : 'text-right'
          }`}
        >
          {message}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type={submitFormId ? 'submit' : 'button'}
          form={submitFormId}
          disabled={busy || confirmDisabled}
          onClick={submitFormId ? undefined : onConfirm}
          className={`min-h-[44px] px-3 ad-cut-tile text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-[transform,filter,opacity,background-color] duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
            isDestructive
              ? 'bg-gradient-to-b from-[#C72F62] to-[#A61E4D] hover:brightness-95 active:scale-[0.98] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_14px_rgba(185,40,89,0.2)]'
              : 'ad-shimmer-btn hover:brightness-105 active:scale-[0.98] shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_8px_18px_rgba(214,40,108,0.24)]'
          }`}
          style={!isDestructive ? { backgroundColor: accentColor } : undefined}
        >
          {confirmLabel}
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className={`min-h-[44px] px-3 ad-cut-tile text-xs font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] cursor-pointer disabled:opacity-60 ${cancelSurface}`}
        >
          {cancelLabel}
        </button>
      </div>
    </div>
  );
}

/**
 * شريط تنبيه موحّد للزوج عند عدم مزامنة اختيارات الزوجة بعد
 */
export function PartnerSyncBanner({
  partnerName,
  onPress,
  compact = false,
  className = '',
}: {
  partnerName: string;
  onPress: () => void;
  compact?: boolean;
  className?: string;
}) {
  const hasNativeNearby = useHasNativeNearby();

  return (
    <button
      type="button"
      onClick={onPress}
      className={`w-full min-h-[44px] ${
        compact ? 'px-3 py-2' : 'px-3.5 py-2.5'
      } ad-cut-tile bg-gradient-to-r from-[#FFF9F4] via-[#FFF6EE] to-[#FFEFE4] border border-[#E4B29D] hover:border-[#D6286C] text-right flex items-center justify-between gap-2 cursor-pointer transition-[border-color,background-color,transform] duration-150 active:scale-[0.98] shadow-[inset_0_1px_0_rgba(255,255,255,0.94),0_4px_12px_rgba(154,74,36,0.08)] ${className}`}
    >
      <span className="flex items-center gap-2 min-w-0">
        <span className="w-7 h-7 ad-cut-chip bg-gradient-to-br from-[#FFF2E8] to-[#FFE3CE] border border-[#EBC6B0] text-[#9A4A24] flex items-center justify-center shrink-0">
          {hasNativeNearby ? (
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </span>
        <span className="text-[11.5px] font-semibold text-[#360D21] truncate">
          {hasNativeNearby
            ? `لم تُزامَن اختيارات ${partnerName} بعد — اقترن الآن`
            : `لم تُزامَن اختيارات ${partnerName} بعد — فعّل المزامنة السحابية`}
        </span>
      </span>
      <span className="text-[11px] font-bold text-[#9A4A24] shrink-0">مزامنة</span>
    </button>
  );
}

export interface FilterTabOption<T extends string> {
  id: T;
  label: string;
  count?: number;
}

/**
 * شريط تبويبات فلترة موحّد ببطاقات مقطوعة وارتفاع لمسي 44px
 */
export function FilterTabStrip<T extends string>({
  tabs,
  activeId,
  onChange,
  ariaLabel,
  accentHex = '#D6286C',
  showEdgeFade = false,
  fadeFromClass = 'from-[#FFE8F1]',
  keyPrefix = 'filter',
  compact = false,
  className = '',
}: {
  tabs: FilterTabOption<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  accentHex?: string;
  showEdgeFade?: boolean;
  fadeFromClass?: string;
  keyPrefix?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={`flex items-center gap-1.5 overflow-x-auto ad-no-scrollbar pl-4 ${
          compact ? '' : 'pb-0.5'
        }`}
      >
        {tabs.map((tab) => {
          const active = tab.id === activeId;
          return (
            <button
              key={`${keyPrefix}-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.id)}
              className={`${
                compact ? 'min-h-[30px] h-[30px] px-2.5 text-[10.5px]' : 'min-h-[44px] px-3 text-[11px]'
              } ad-cut-chip border leading-none flex items-center justify-center gap-1 whitespace-nowrap transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:scale-[0.97] cursor-pointer tabular-nums-ar shrink-0 ${
                active
                  ? 'text-white font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_12px_rgba(148,22,74,0.2)]'
                  : 'ad-surface-porcelain-soft border-[#EFCBD7] text-[#5E364A] hover:text-[#360D21] hover:border-[#D6286C]/35 font-semibold'
              }`}
              style={
                active
                  ? {
                      backgroundColor: accentHex,
                      borderColor: accentHex,
                    }
                  : undefined
              }
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className={active ? 'text-white/90' : 'text-[#8D5972]'}>
                  ({toArabicDigits(tab.count)})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {showEdgeFade && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-0 w-7 bg-gradient-to-r ${fadeFromClass} to-transparent`}
        />
      )}
    </div>
  );
}

export interface RoseSwitchRowProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  statusLabel?: string;
  iconContainerClassName?: string;
  onToggle: () => void;
}

/**
 * صف تبديل موحّد (Switch Row) بإتاحة لمسية ≥ 58px وحالات ARIA كاملة
 */
export function RoseSwitchRow({
  icon,
  title,
  description,
  checked,
  disabled = false,
  statusLabel,
  iconContainerClassName = 'bg-[#FFF3EE] border-[#EBC6B6] text-[#9E4F39]',
  onToggle,
}: RoseSwitchRowProps) {
  const resolvedLabel = statusLabel ?? (checked ? 'مفعّل' : 'متوقف');

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-disabled={disabled}
      disabled={disabled}
      onClick={onToggle}
      className={`w-full min-h-[58px] px-3.5 py-2.5 flex items-center justify-between gap-2.5 transition-[background-color,transform] duration-150 ${
        disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:bg-[#FFF8FB] active:scale-[0.99]'
      }`}
    >
      <div className="flex items-center gap-2.5 text-right min-w-0">
        <div
          className={`w-9 h-9 ad-cut-chip border flex items-center justify-center shrink-0 ${iconContainerClassName}`}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-semibold text-[#360D21]">{title}</p>
          <p className="text-[11px] text-[#5E364A] leading-snug">{description}</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <span className="text-[11px] font-semibold text-[#5E364A]">{resolvedLabel}</span>
        <span
          className={`relative w-11 h-6 rounded-full p-0.5 transition-[background-color,box-shadow] duration-200 flex items-center shadow-[inset_0_1px_2px_rgba(54,13,33,0.16)] ${
            checked && !disabled ? 'bg-[#D6286C]' : 'bg-[#E5C5D2]'
          }`}
        >
          <span
            className={`w-5 h-5 rounded-full bg-white shadow-[0_1px_3px_rgba(54,13,33,0.25),inset_0_1px_0_rgba(255,255,255,1)] transition-transform duration-200 ${
              checked && !disabled ? 'translate-x-0' : '-translate-x-5'
            }`}
          />
        </span>
      </div>
    </button>
  );
}
