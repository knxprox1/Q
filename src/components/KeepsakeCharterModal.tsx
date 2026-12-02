import React, { useEffect, useId, useState } from 'react';
import { Check, Copy, Download, Share2, Sparkles } from 'lucide-react';
import { useBackOverlay } from '../utils/backNavigation';
import {
  downloadOrShareKeepsakePng,
  renderKeepsakeCardToPng,
  type KeepsakeCardSpec,
} from '../utils/keepsakeCanvas';
import { RoseModalHeader, RoseModalShell } from './SharedUI';

interface KeepsakeCharterModalProps {
  isOpen: boolean;
  spec: KeepsakeCardSpec | null;
  plainTextSummary: string;
  filename?: string;
  onClose: () => void;
  onFeedback?: (message: string, tone?: 'success' | 'info' | 'warning' | 'error') => void;
  motionEnabled: boolean;
}

export function KeepsakeCharterModal({
  isOpen,
  spec,
  plainTextSummary,
  filename = 'layali-alward-keepsake.png',
  onClose,
  onFeedback,
  motionEnabled,
}: KeepsakeCharterModalProps) {
  const titleId = useId();
  useBackOverlay(isOpen, 'keepsake-charter-modal', onClose);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);
  const [rendering, setRendering] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  useEffect(() => {
    if (!isOpen || !spec) {
      setPreviewUrl(null);
      setPngBlob(null);
      setCopiedText(false);
      return;
    }
    let cancelled = false;
    setRendering(true);
    void renderKeepsakeCardToPng(spec)
      .then((res) => {
        if (cancelled) return;
        setPreviewUrl(res.dataUrl);
        setPngBlob(res.blob);
      })
      .catch(() => {
        if (cancelled) return;
        onFeedback?.('تعذّر توليد بطاقة الصورة حالياً؛ يمكنك نسخ الملخص النصي.', 'warning');
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, spec, onFeedback]);

  const handleSaveOrSharePng = async () => {
    if (!pngBlob || !spec) return;
    try {
      const outcome = await downloadOrShareKeepsakePng(
        pngBlob,
        filename,
        spec.title,
        plainTextSummary
      );
      onFeedback?.(
        outcome === 'shared'
          ? 'تمت مشاركة بطاقة الميثاق بنجاح'
          : 'تم حفظ بطاقة الميثاق بصيغة PNG على جهازك',
        'success'
      );
    } catch {
      onFeedback?.('تعذّر حفظ البطاقة على الجهاز', 'warning');
    }
  };

  const handleCopyText = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(plainTextSummary);
        setCopiedText(true);
        onFeedback?.('تم نسخ نص الميثاق بنجاح', 'success');
        window.setTimeout(() => setCopiedText(false), 1800);
      }
    } catch {
      onFeedback?.('تعذّر النسخ إلى الحافظة', 'warning');
    }
  };

  const canNativeShareFiles =
    typeof navigator !== 'undefined' && typeof navigator.canShare === 'function';

  return (
    <RoseModalShell
      isOpen={isOpen && Boolean(spec)}
      onClose={onClose}
      ariaLabelledBy={titleId}
      maxWidthClass="max-w-[388px]"
      motionEnabled={motionEnabled}
      accentHex={spec?.accentHex ?? '#D6286C'}
      scrollableBody
      presentation="sheet"
      cardPaddingClass="p-4"
    >
      <RoseModalHeader
        icon={<Sparkles className="w-4 h-4" aria-hidden="true" />}
        eyebrow="بطاقة تذكارية محلية"
        title={spec?.kindLabel ?? 'بطاقة ميثاق التفاهم'}
        titleId={titleId}
        onClose={onClose}
        closeAriaLabel="إغلاق معاينة البطاقة"
        accentHex={spec?.accentHex ?? '#D6286C'}
      />

      <div className="mt-3 flex-1 min-h-0 overflow-y-auto ad-no-scrollbar flex flex-col gap-3">
        <div className="w-full aspect-[4/5] ad-cut-tile border border-[#F1AFC8] bg-[#FFF4F8] overflow-hidden flex items-center justify-center">
          {rendering ? (
            <p className="text-xs font-semibold text-[#5E364A]">
              جارٍ تجهيز بطاقة الميثاق...
            </p>
          ) : previewUrl ? (
            <img
              src={previewUrl}
              alt={spec?.title ?? 'بطاقة الميثاق'}
              className="w-full h-full object-contain"
            />
          ) : (
            <div className="p-4 text-center">
              <p className="text-sm font-bold text-[#360D21]">{spec?.title}</p>
              <p className="text-xs text-[#5E364A] mt-1">{plainTextSummary}</p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 shrink-0">
          <button
            type="button"
            disabled={!pngBlob || rendering}
            onClick={() => void handleSaveOrSharePng()}
            className="min-h-[46px] px-3 ad-cut-tile ad-shimmer-btn bg-[#D6286C] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {canNativeShareFiles ? (
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>حفظ / مشاركة PNG</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyText()}
            className="min-h-[46px] px-3 ad-cut-tile ad-surface-porcelain border border-[#EFCBD7] hover:border-[#D6286C] text-[#360D21] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {copiedText ? (
              <Check className="w-3.5 h-3.5 text-[#9A4A24]" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
            )}
            <span>{copiedText ? 'تم النسخ' : 'نسخ النص'}</span>
          </button>
        </div>
      </div>
    </RoseModalShell>
  );
}
