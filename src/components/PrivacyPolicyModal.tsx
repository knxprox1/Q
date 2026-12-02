import React from 'react';
import { AlertTriangle, Cloud, HardDrive, Lock, ShieldCheck } from 'lucide-react';
import { useBackOverlay } from '../utils/backNavigation';
import { RoseModalHeader, RoseModalShell } from './SharedUI';

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  motionEnabled: boolean;
}

export function PrivacyPolicyModal({
  isOpen,
  onClose,
  motionEnabled,
}: PrivacyPolicyModalProps) {
  useBackOverlay(isOpen, 'privacy-policy-modal', onClose);

  return (
    <RoseModalShell
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="privacy-policy-title"
      motionEnabled={motionEnabled}
      insetFrame={false}
      scrollableBody
      cardPaddingClass="p-0"
    >
      <div className="flex-1 min-h-0 max-h-[84dvh] flex flex-col">
        <RoseModalHeader
          icon={<ShieldCheck className="w-4 h-4" aria-hidden="true" />}
          eyebrow="الشفافية والأمان"
          title="سياسة الخصوصية والتشفير"
          titleId="privacy-policy-title"
          onClose={onClose}
          closeAriaLabel="إغلاق سياسة الخصوصية"
          className="px-4 pt-3.5 pb-2"
        />

        <div className="flex-1 min-h-0 overflow-y-auto ad-no-scrollbar px-4 pb-4 flex flex-col gap-2.5 text-right">
          <div className="ad-cut-tile ad-surface-blush border border-[#E89CB7] p-3 flex items-start gap-2.5">
            <span className="w-8 h-8 ad-cut-chip bg-white/90 border border-[#F1AFC8] flex items-center justify-center text-[#D6286C] shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-bold text-[#360D21]">+١٨ · تجربة زوجية خاصة</p>
              <p className="text-[11.5px] text-[#5E364A] leading-relaxed mt-0.5">
                تطبيق «ليالي الورد» موجّه حصرياً للأزواج البالغين في إطار الحياة الزوجية، ولا يجمع بيانات إعلانية أو تحليلات تتبّع خارجية.
              </p>
            </div>
          </div>

          <div className="ad-cut-tile ad-surface-porcelain border border-[#EECCDA] p-3 flex items-start gap-2.5">
            <span className="w-8 h-8 ad-cut-chip bg-[#FCECF1] border border-[#F4C6D7] flex items-center justify-center text-[#D6286C] shrink-0">
              <HardDrive className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-bold text-[#360D21]">الحفظ المحلي أولاً (Offline-First)</p>
              <p className="text-[11.5px] text-[#5E364A] leading-relaxed mt-0.5">
                تُحفظ إجاباتك ورسائلك وتفضيلاتك داخل جهازك في مساحة محمية ومغلفة، مع خيار قفل التطبيق برمز شخصي (PIN) وستار إخفاء تلقائي عند الخروج.
              </p>
            </div>
          </div>

          <div className="ad-cut-tile ad-surface-porcelain border border-[#EECCDA] p-3 flex items-start gap-2.5">
            <span className="w-8 h-8 ad-cut-chip bg-[#FCECF1] border border-[#F4C6D7] flex items-center justify-center text-[#D6286C] shrink-0">
              <Cloud className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-bold text-[#360D21]">التشفير الطرفي للمزامنة السحابية (AES-256-GCM)</p>
              <p className="text-[11.5px] text-[#5E364A] leading-relaxed mt-0.5">
                عند اختيارك تفعيل المزامنة عبر حساب Google، تُشفَّر الإجابات والرسائل وحالات الأنماط التفاعلية محلياً على جهازك بمفتاح خزنة لا يُرسل ولا يُخزَّن في الخادم إطلاقاً.
              </p>
            </div>
          </div>

          <div className="ad-cut-tile bg-[#FFF7EC] border border-[#E7C28D] p-3 flex items-start gap-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_6px_16px_rgba(143,83,11,0.06)]">
            <span className="w-8 h-8 ad-cut-chip bg-[#FFFDF8] border border-[#ECCD9F] flex items-center justify-center text-[#8F530B] shrink-0">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-bold text-[#6F430C]">تنبيه مهم حول الاسترداد والنسخ الاحتياطي</p>
              <p className="text-[11.5px] text-[#6F430C] leading-relaxed mt-0.5">
                لأن الخصوصية تامة ولا نحتفظ بنسخة من مفتاح التشفير أو رمز PIN لديك، فإن نسيان الرمز الشخصي أو فقدان الجهاز دون حفظ رابط الدعوة أو تصدير «نسخة احتياطية مشفّرة» يجعل البيانات غير قابلة للاسترداد.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="mt-1 w-full min-h-[44px] ad-cut-tile bg-gradient-to-l from-[#D6286C] to-[#BC1D5C] text-white text-xs font-bold cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_10px_22px_rgba(214,40,108,0.22)] hover:brightness-95 active:scale-[0.98] transition-[transform,filter] duration-150"
          >
            فهمت وأوافق على المتابعة
          </button>
        </div>
      </div>
    </RoseModalShell>
  );
}
