import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bluetooth,
  CheckCircle2,
  ChevronLeft,
  Cloud,
  Download,
  Eye,
  EyeOff,
  FileKey2,
  Flame,
  KeyRound,
  Layers,
  Lock,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { DeviceRole, GameSettings, ThemeMode } from '../../data/types';
import type { PartnerConnectionStatus } from '../../game/engine';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { MAX_BACKUP_FILE_BYTES } from '../../utils/localBackup';
import type { PinSetupMode } from '../PrivacyLockOverlay';
import { InlineConfirmBox, RoseModalHeader, RoseModalShell, RoseSwitchRow } from '../SharedUI';

export interface ProfileSettingsModalProps {
  isOpen: boolean;
  isPinModalOpen: boolean;
  isHusband: boolean;
  roleLabel: string;
  targetRoleLabel: string;
  targetSwitchRole: DeviceRole;
  hasNativeNearby: boolean;
  effectiveStatus: PartnerConnectionStatus;
  settings: GameSettings;
  pinEnabled: boolean;
  lockOnBackground: boolean;
  motionEnabled: boolean;
  onClose: () => void;
  onOpenSyncModal?: () => void;
  onToggleSetting: (key: keyof GameSettings) => void;
  onChangeThemeMode?: (mode: ThemeMode) => void;
  onSwitchRole?: (targetRole: DeviceRole) => Promise<void> | void;
  onOpenPinSetup: (mode: PinSetupMode) => void;
  onToggleLockOnBackground: () => void;
  onLockNow: () => void;
  onResetAllProgress: () => void;
  onExportBackup?: (passphrase: string) => Promise<{ answeredCount: number; chatMessagesCount: number }>;
  onImportBackup?: (
    rawJsonText: string,
    passphrase: string
  ) => Promise<{ answeredCount: number; chatMessagesCount: number }>;
  onOpenPrivacyPolicy?: () => void;
  onTapFeedback?: () => void;
}

export function ProfileSettingsModal({
  isOpen,
  isPinModalOpen,
  isHusband,
  roleLabel,
  targetRoleLabel,
  targetSwitchRole,
  hasNativeNearby,
  effectiveStatus,
  settings,
  pinEnabled,
  lockOnBackground,
  motionEnabled,
  onClose,
  onOpenSyncModal,
  onToggleSetting,
  onChangeThemeMode,
  onSwitchRole,
  onOpenPinSetup,
  onToggleLockOnBackground,
  onLockNow,
  onResetAllProgress,
  onExportBackup,
  onImportBackup,
  onOpenPrivacyPolicy,
  onTapFeedback,
}: ProfileSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<'experience' | 'data'>('experience');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmSwitchRole, setConfirmSwitchRole] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState(false);
  const [backupPanel, setBackupPanel] = useState<'none' | 'export' | 'import'>('none');
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [backupConfirmPassphrase, setBackupConfirmPassphrase] = useState('');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [confirmImportOverwrite, setConfirmImportOverwrite] = useState(false);
  const [backupFileContent, setBackupFileContent] = useState<string | null>(null);
  const [backupFileName, setBackupFileName] = useState<string | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupMessage, setBackupMessage] = useState<{
    text: string;
    tone: 'success' | 'error';
  } | null>(null);
  const [showIOSInstallGuide, setShowIOSInstallGuide] = useState(false);
  const pwa = usePWAInstall();
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);
  const confirmSwitchRoleRef = useRef<HTMLDivElement | null>(null);
  const confirmResetRef = useRef<HTMLDivElement | null>(null);
  const resetNoticeRef = useRef<HTMLDivElement | null>(null);

  const isHapticsSupported =
    typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

  useEffect(() => {
    if (!isOpen) {
      const t = window.setTimeout(() => {
        setActiveTab('experience');
        setConfirmReset(false);
        setConfirmSwitchRole(false);
        setSwitchError(null);
        setBackupPanel('none');
        setBackupPassphrase('');
        setBackupConfirmPassphrase('');
        setShowPassphrase(false);
        setConfirmImportOverwrite(false);
        setBackupFileContent(null);
        setBackupFileName(null);
        setBackupMessage(null);
        setShowIOSInstallGuide(false);
      }, 190);
      return () => window.clearTimeout(t);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPinModalOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isPinModalOpen, onClose]);

  useEffect(() => {
    if (confirmSwitchRole && confirmSwitchRoleRef.current) {
      confirmSwitchRoleRef.current.scrollIntoView({
        behavior: motionEnabled ? 'smooth' : 'auto',
        block: 'nearest',
      });
    }
  }, [confirmSwitchRole, motionEnabled]);

  useEffect(() => {
    if (confirmReset && confirmResetRef.current) {
      confirmResetRef.current.scrollIntoView({
        behavior: motionEnabled ? 'smooth' : 'auto',
        block: 'nearest',
      });
    }
  }, [confirmReset, motionEnabled]);

  useEffect(() => {
    if (resetNotice && resetNoticeRef.current) {
      resetNoticeRef.current.scrollIntoView({
        behavior: motionEnabled ? 'smooth' : 'auto',
        block: 'nearest',
      });
    }
  }, [resetNotice, motionEnabled]);

  useEffect(() => {
    if (!resetNotice) return;
    const timer = window.setTimeout(() => {
      setResetNotice(false);
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [resetNotice]);

  const handleOpenSyncFromSettings = () => {
    onTapFeedback?.();
    onOpenSyncModal?.();
  };

  const handleConfirmSwitchRole = async () => {
    if (!onSwitchRole || switchingRole) return;
    onTapFeedback?.();
    setSwitchError(null);
    setSwitchingRole(true);
    try {
      await onSwitchRole(targetSwitchRole);
      setConfirmSwitchRole(false);
      onClose();
    } catch {
      setSwitchError('تعذّر إتمام تبديل النسخة الآن؛ يرجى المحاولة مجدداً.');
    } finally {
      setSwitchingRole(false);
    }
  };

  const exportPassphrasesMatch =
    backupPassphrase.trim().length >= 6 && backupPassphrase === backupConfirmPassphrase;

  const handleBackupExportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onExportBackup || backupBusy) return;
    if (backupPassphrase !== backupConfirmPassphrase) {
      setBackupMessage({
        text: 'كلمتا المرور غير متطابقتين — يرجى التأكد من كتابتهما بشكل مطابق.',
        tone: 'error',
      });
      return;
    }
    onTapFeedback?.();
    setBackupMessage(null);
    setBackupBusy(true);
    try {
      const res = await onExportBackup(backupPassphrase);
      setBackupPassphrase('');
      setBackupConfirmPassphrase('');
      setBackupMessage({
        text: `تم تصدير النسخة الاحتياطية المشفّرة (${res.answeredCount} سؤال، ${res.chatMessagesCount} رسالة).`,
        tone: 'success',
      });
    } catch (err) {
      setBackupMessage({
        text: err instanceof Error ? err.message : 'تعذّر تصدير النسخة الاحتياطية الآن.',
        tone: 'error',
      });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleBackupFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size <= 0 || file.size > MAX_BACKUP_FILE_BYTES) {
      setBackupFileContent(null);
      setBackupFileName(null);
      setConfirmImportOverwrite(false);
      setBackupMessage({
        text: 'حجم الملف يتجاوز الحد المسموح (٤ ميجابايت كحد أقصى) أو أنه فارغ.',
        tone: 'error',
      });
      return;
    }
    try {
      const text = await file.text();
      setBackupFileContent(text);
      setBackupFileName(file.name);
      setConfirmImportOverwrite(false);
      setBackupMessage(null);
    } catch {
      setBackupMessage({
        text: 'تعذّر قراءة الملف المحدد؛ يرجى اختيار ملف .layali.json صالح.',
        tone: 'error',
      });
    }
  };

  const executeBackupImport = async () => {
    if (!onImportBackup || !backupFileContent || backupBusy) return;
    onTapFeedback?.();
    setBackupMessage(null);
    setBackupBusy(true);
    try {
      const res = await onImportBackup(backupFileContent, backupPassphrase);
      setBackupPassphrase('');
      setBackupConfirmPassphrase('');
      setBackupFileContent(null);
      setBackupFileName(null);
      setConfirmImportOverwrite(false);
      setBackupMessage({
        text: `تمت استعادة البيانات بنجاح (${res.answeredCount} سؤال، ${res.chatMessagesCount} رسالة).`,
        tone: 'success',
      });
    } catch (err) {
      setConfirmImportOverwrite(false);
      setBackupMessage({
        text: err instanceof Error ? err.message : 'تعذّر فك تشفير ملف النسخة الاحتياطية.',
        tone: 'error',
      });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleBackupImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onImportBackup || !backupFileContent || backupBusy) return;
    onTapFeedback?.();
    if (!confirmImportOverwrite) {
      setConfirmImportOverwrite(true);
      return;
    }
    void executeBackupImport();
  };

  return (
    <RoseModalShell
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="settings-modal-title"
      motionEnabled={motionEnabled}
      insetFrame={false}
      scrollableBody
      cardPaddingClass="p-0"
    >
      <div className="flex-1 min-h-0 max-h-[84dvh] flex flex-col">
        <RoseModalHeader
          icon={<Settings className="w-4 h-4" aria-hidden="true" />}
          eyebrow="تفضيلات التجربة"
          title="الإعدادات والخصوصية"
          titleId="settings-modal-title"
          onClose={onClose}
          closeAriaLabel="إغلاق نافذة الإعدادات"
          className="px-4 pt-3.5 pb-2"
        />

        <div className="shrink-0 px-4 pb-2">
          <div
            role="tablist"
            aria-label="أقسام الإعدادات"
            className="p-1 ad-cut-tile ad-surface-porcelain-soft border border-[#EECCDA] grid grid-cols-2 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'experience'}
              onClick={() => {
                onTapFeedback?.();
                setActiveTab('experience');
              }}
              className={`min-h-[44px] px-2 ad-cut-chip text-xs font-bold cursor-pointer transition-colors ${
                activeTab === 'experience'
                  ? 'bg-gradient-to-l from-[#D6286C] to-[#BC1D5C] text-white shadow-[0_6px_14px_rgba(214,40,108,0.2)]'
                  : 'text-[#5E364A] hover:text-[#360D21]'
              }`}
            >
              التجربة والأمان
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'data'}
              onClick={() => {
                onTapFeedback?.();
                setActiveTab('data');
              }}
              className={`min-h-[44px] px-2 ad-cut-chip text-xs font-bold cursor-pointer transition-colors ${
                activeTab === 'data'
                  ? 'bg-gradient-to-l from-[#D6286C] to-[#BC1D5C] text-white shadow-[0_6px_14px_rgba(214,40,108,0.2)]'
                  : 'text-[#5E364A] hover:text-[#360D21]'
              }`}
            >
              النسخ والبيانات
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto ad-no-scrollbar px-4 pb-4 flex flex-col gap-3">
          {activeTab === 'experience' && (
            <>
              {(pwa.isInstallable || pwa.isIOS) && (
            <div className="shrink-0 flex flex-col gap-1.5">
              <p className="text-[11px] font-bold text-[#5E364A] px-1">التثبيت والعمل دون اتصال</p>
              <div className="ad-cut-tile ad-surface-blush border border-[#E8AFC3] p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2.5">
                  <div className="min-w-0 text-right">
                    <p className="text-xs font-bold text-[#360D21]">تثبيت «ليالي الورد» على الجهاز</p>
                    <p className="text-[11px] text-[#5E364A] leading-snug">
                      لتشغيل فوري من الشاشة الرئيسية والعمل دون إنترنت بسلاسة.
                    </p>
                  </div>
                  {pwa.isInstallable ? (
                    <button
                      type="button"
                      onClick={() => {
                        onTapFeedback?.();
                        void pwa.install();
                      }}
                      className="min-h-[44px] px-3 ad-cut-chip bg-gradient-to-l from-[#D6286C] to-[#BC1D5C] text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] hover:brightness-95 active:scale-[0.97]"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>تثبيت</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onTapFeedback?.();
                        setShowIOSInstallGuide((prev) => !prev);
                      }}
                      className="min-h-[44px] px-3 ad-cut-chip ad-surface-porcelain-soft border border-[#E88FB2] text-[#9E194D] text-xs font-bold shrink-0 cursor-pointer hover:border-[#D6286C]"
                    >
                      طريقة التثبيت
                    </button>
                  )}
                </div>
                {pwa.isIOS && showIOSInstallGuide && (
                  <p className="text-[11px] text-[#5E364A] bg-white/90 border border-[#F1AFC8] ad-cut-chip px-2.5 py-2 leading-relaxed">
                    في متصفح Safari: اضغطي زر <strong>المشاركة</strong> في الشريط السفلي ثم اختاري{' '}
                    <strong>إضافة إلى الشاشة الرئيسية</strong>.
                  </p>
                )}
              </div>
            </div>
          )}

          {onOpenSyncModal && (
            <div className="shrink-0 flex flex-col gap-1.5">
              <p className="text-[11px] font-bold text-[#5E364A] px-1">الربط بين الزوجين</p>
              <button
                type="button"
                onClick={handleOpenSyncFromSettings}
                className="ad-cut-tile ad-surface-porcelain border border-[#EECCDA] hover:border-[#D6286C] active:scale-[0.98] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-right cursor-pointer transition-[border-color,transform] duration-150"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 ad-cut-chip bg-[#FCECF1] border border-[#F4C6D7] flex items-center justify-center text-[#D6286C] shrink-0">
                    {hasNativeNearby ? (
                      <Bluetooth className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Cloud className="w-4 h-4" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-[#360D21]">
                      {hasNativeNearby
                        ? 'الاقتران القريب والمزامنة السحابية'
                        : 'المزامنة السحابية وربط الهاتفين'}
                    </p>
                    <p className="text-[11px] text-[#5E364A] leading-snug truncate">
                      {roleLabel} ·{' '}
                      {effectiveStatus === 'connected'
                        ? 'متصلان الآن'
                        : effectiveStatus === 'error'
                          ? 'تعذّرت المزامنة الأخيرة'
                          : effectiveStatus === 'pending'
                            ? 'معلّق حتى توفر الإنترنت'
                            : effectiveStatus === 'waiting'
                              ? isHusband
                                ? 'بانتظار دخول الشريكة'
                                : 'بانتظار دخول الشريك'
                              : hasNativeNearby
                                ? 'بلوتوث أندرويد أو تلقائياً بالنت'
                                : 'خزنة مشفّرة عبر الحساب'}
                    </p>
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 text-[#D6286C] shrink-0" aria-hidden="true" />
              </button>
            </div>
          )}

          <div className="shrink-0 flex flex-col gap-1.5">
            <p className="text-[11px] font-bold text-[#5E364A] px-1">تفضيلات الصوت والحركة</p>
            <div className="ad-cut-tile ad-surface-porcelain border border-[#EECCDA] divide-y divide-[#F6DCE6] overflow-hidden">
              <RoseSwitchRow
                icon={
                  settings.soundEnabled ? (
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <VolumeX className="w-4 h-4" aria-hidden="true" />
                  )
                }
                title="المؤثرات الصوتية"
                description="نغمات هادئة عند تحديد الخيارات"
                checked={settings.soundEnabled}
                onToggle={() => onToggleSetting('soundEnabled')}
              />

              <RoseSwitchRow
                icon={<Layers className="w-4 h-4" aria-hidden="true" />}
                title="الحركة والانتقالات"
                description="تأثيرات التنقل بين البطاقات والشاشات"
                checked={settings.motionEnabled}
                onToggle={() => onToggleSetting('motionEnabled')}
              />

              <RoseSwitchRow
                icon={<Smartphone className="w-4 h-4" aria-hidden="true" />}
                title="الاهتزاز التفاعلي"
                description={
                  isHapticsSupported
                    ? 'استجابة لمسية خفيفة على الأجهزة الداعمة'
                    : 'غير مدعوم في هذا المتصفح'
                }
                checked={isHapticsSupported && settings.hapticsEnabled}
                disabled={!isHapticsSupported}
                statusLabel={!isHapticsSupported ? 'غير مدعوم' : undefined}
                onToggle={() => onToggleSetting('hapticsEnabled')}
              />
            </div>
          </div>

          {onChangeThemeMode && (
            <div className="shrink-0 flex flex-col gap-1.5">
              <p className="text-[11px] font-bold text-[#5E364A] px-1">إضاءة المسرح واللعب الليلي</p>
              <div className="ad-cut-tile ad-surface-porcelain border border-[#EECCDA] p-3 flex flex-col gap-2">
                <p className="text-[11px] text-[#5E364A] leading-snug">
                  تختار الإضاءة التلقائية درجات اللؤلؤ والعنبر والمخمل الليلي حسب تصاعد المرحلة، أو يمكنكِ تثبيتها ليلاً.
                </p>
                <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="اختيار نمط الإضاءة">
                  {(
                    [
                      { id: 'auto' as const, label: 'تلقائي', icon: Sparkles },
                      { id: 'silk' as const, label: 'حرير ناعم', icon: Sun },
                      { id: 'candlelight' as const, label: 'ضوء الشموع', icon: Flame },
                    ] as const
                  ).map((opt) => {
                    const active = (settings.themeMode ?? 'auto') === opt.id;
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          onTapFeedback?.();
                          onChangeThemeMode(opt.id);
                        }}
                        className={`min-h-[44px] px-2 ad-cut-chip border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                          active
                            ? 'bg-gradient-to-l from-[#D6286C] to-[#9E194D] border-[#D6286C] text-white shadow-xs'
                            : 'ad-surface-porcelain-soft border-[#EFCBD7] text-[#360D21] hover:border-[#D6286C]/45'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="shrink-0 flex flex-col gap-1.5">
            <p className="text-[11px] font-bold text-[#5E364A] px-1">الأمان والخصوصية</p>
            <div className="ad-cut-tile ad-surface-porcelain border border-[#EECCDA] divide-y divide-[#F6DCE6] overflow-hidden">
              <RoseSwitchRow
                icon={<Cloud className="w-4 h-4" aria-hidden="true" />}
                iconContainerClassName="bg-[#FCECF1] border-[#F4C6D7] text-[#D6286C]"
                title="مزامنة تلقائية عند توفر الإنترنت"
                description="رفع واستقبال اختيارات الزوجين تلقائياً بتشفير خاص"
                checked={settings.cloudAutoSyncEnabled}
                onToggle={() => onToggleSetting('cloudAutoSyncEnabled')}
              />

              {!settings.cloudAutoSyncEnabled && (
                <div
                  role="status"
                  className="px-3.5 py-2 bg-[#FFF7EC] text-[11px] font-semibold text-[#6F430C] leading-relaxed"
                >
                  تنبيه: إيقاف المزامنة التلقائية يُبقي الإجابات والرسائل الجديدة محلية مؤقتاً حتى تفعيلها أو المزامنة اليدوية.
                </div>
              )}

              <RoseSwitchRow
                icon={<EyeOff className="w-4 h-4" aria-hidden="true" />}
                iconContainerClassName="bg-[#FCECF1] border-[#F4C6D7] text-[#D6286C]"
                title="ستار الخصوصية التلقائي"
                description="إخفاء المحتوى في مبدّل التطبيقات وعند مغادرة الشاشة"
                checked={settings.privacyCurtainEnabled}
                onToggle={() => onToggleSetting('privacyCurtainEnabled')}
              />

              <div className="px-3.5 py-3 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 text-right min-w-0">
                    <div className="w-9 h-9 ad-cut-chip bg-[#FCECF1] border border-[#F4C6D7] flex items-center justify-center text-[#D6286C] shrink-0">
                      <KeyRound className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-[#360D21]">
                        قفل التطبيق برمز شخصي
                      </p>
                      <p className="text-[11px] text-[#5E364A] leading-snug">
                        {pinEnabled
                          ? 'مفعل برمز من ٤ أرقام لحماية الخصوصية'
                          : isHusband
                            ? 'أضف رمزاً شخصياً من ٤ أرقام لفتح التطبيق'
                            : 'أضيفي رمزاً شخصياً من ٤ أرقام لفتح التطبيق'}
                      </p>
                    </div>
                  </div>

                  {!pinEnabled && (
                    <button
                      type="button"
                      onClick={() => {
                        onTapFeedback?.();
                        onOpenPinSetup('create');
                      }}
                      className="min-h-[44px] px-3 ad-cut-chip bg-gradient-to-l from-[#D6286C] to-[#BC1D5C] text-white text-xs font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] cursor-pointer shrink-0 hover:brightness-95 active:scale-[0.97] transition-[transform,filter] duration-150"
                    >
                      تفعيل الرمز
                    </button>
                  )}
                </div>

                {pinEnabled && (
                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        onTapFeedback?.();
                        onOpenPinSetup('change');
                      }}
                      className="min-h-[44px] px-2.5 ad-cut-chip ad-surface-blush border border-[#F1AFC8] text-[#360D21] text-xs font-bold cursor-pointer hover:border-[#D6286C]/50 active:scale-[0.97] transition-[border-color,transform] duration-150"
                    >
                      تغيير الرمز
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onTapFeedback?.();
                        onOpenPinSetup('disable');
                      }}
                      className="min-h-[44px] px-2.5 ad-cut-chip ad-surface-porcelain-soft border border-[#EFCBD7] text-[#8E184B] text-xs font-bold cursor-pointer hover:border-[#D6286C]/45 active:scale-[0.97] transition-[border-color,transform] duration-150"
                    >
                      إلغاء القفل
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onTapFeedback?.();
                        onLockNow();
                      }}
                      className="col-span-2 min-h-[44px] px-3 ad-cut-chip bg-gradient-to-l from-[#D6286C] to-[#BC1D5C] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_8px_18px_rgba(214,40,108,0.18)] cursor-pointer hover:brightness-95 active:scale-[0.98] transition-[transform,filter] duration-150"
                    >
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>قفل التطبيق الآن</span>
                    </button>
                  </div>
                )}
              </div>

              {pinEnabled && (
                <RoseSwitchRow
                  icon={<ShieldCheck className="w-4 h-4" aria-hidden="true" />}
                  iconContainerClassName="bg-[#FCECF1] border-[#F4C6D7] text-[#A84B78]"
                  title="القفل الفوري عند الخروج"
                  description="طلب الرمز تلقائياً عند العودة للتطبيق"
                  checked={lockOnBackground}
                  onToggle={() => {
                    onTapFeedback?.();
                    onToggleLockOnBackground();
                  }}
                />
              )}
            </div>
          </div>
            </>
          )}

          {activeTab === 'data' && (
          <div className="shrink-0 flex flex-col gap-1.5">
            <p className="text-[11px] font-bold text-[#5E364A] px-1">النسخة وإدارة البيانات</p>
            {onSwitchRole &&
              (!confirmSwitchRole ? (
                <div className="ad-cut-tile ad-surface-porcelain border border-[#EECCDA] px-3.5 py-3">
                  <button
                    type="button"
                    onClick={() => {
                      onTapFeedback?.();
                      setConfirmSwitchRole(true);
                    }}
                    className="w-full min-h-[44px] flex items-center justify-between gap-2 text-right active:scale-[0.98] transition-transform duration-150 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-9 h-9 ad-cut-chip bg-[#FCECF1] border border-[#F4C6D7] flex items-center justify-center text-[#D6286C] shrink-0">
                        <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs sm:text-sm font-semibold text-[#360D21]">
                          تبديل نسخة الجهاز ({targetRoleLabel})
                        </span>
                        <span className="block text-[11px] text-[#5E364A] leading-snug">
                          النسخة الحالية: {roleLabel}
                        </span>
                      </span>
                    </span>
                    <ChevronLeft className="w-4 h-4 text-[#D6286C] shrink-0" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <InlineConfirmBox
                  containerRef={confirmSwitchRoleRef}
                  variant="primary"
                  centeredText={false}
                  busy={switchingRole}
                  className="shadow-xs"
                  message={
                    isHusband
                      ? `سيتم فك ربط الخزنة السحابية والاقتران القريب الحالية والانتقال إلى ${targetRoleLabel} مع الحفاظ على تفضيلات الصوت والخصوصية. هل تودّ المتابعة؟`
                      : `سيتم فك ربط الخزنة السحابية والاقتران القريب الحالية والانتقال إلى ${targetRoleLabel} مع الحفاظ على تفضيلات الصوت والخصوصية. هل تودّين المتابعة؟`
                  }
                  confirmLabel={switchingRole ? 'جارٍ التبديل...' : `التحويل إلى ${targetRoleLabel}`}
                  cancelLabel="تراجع"
                    onConfirm={() => void handleConfirmSwitchRole()}
                    onCancel={() => {
                      setSwitchError(null);
                      setConfirmSwitchRole(false);
                    }}
                  />
              ))}

            {switchError && (
              <div
                role="alert"
                className={`ad-cut-tile bg-[#FFF0F4] border border-[#E89CB7] ps-3 pe-1 py-1.5 flex items-center justify-between gap-2 text-[11px] font-semibold text-[#9E194D] ${
                  motionEnabled ? 'ad-anim-toast-in' : ''
                }`}
              >
                <span className="flex-1 text-right">{switchError}</span>
                <button
                  type="button"
                  onClick={() => setSwitchError(null)}
                  aria-label="إغلاق رسالة الخطأ"
                  className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#8E184B] hover:bg-[#FADCE7] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {(onExportBackup || onImportBackup) && (
              <div className="ad-cut-tile ad-surface-porcelain border border-[#EECCDA] p-3 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-right min-w-0">
                    <span className="w-8 h-8 ad-cut-chip bg-[#FCECF1] border border-[#F4C6D7] flex items-center justify-center text-[#D6286C] shrink-0">
                      <FileKey2 className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#360D21]">النسخ الاحتياطي المشفّر</p>
                      <p className="text-[11px] text-[#5E364A] leading-snug">
                        حفظ أو استعادة البيانات بملف محمي بكلمة مرور
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {onExportBackup && (
                    <button
                      type="button"
                      onClick={() => {
                        onTapFeedback?.();
                        setBackupMessage(null);
                        setBackupConfirmPassphrase('');
                        setConfirmImportOverwrite(false);
                        setBackupPanel((prev) => (prev === 'export' ? 'none' : 'export'));
                      }}
                      className={`min-h-[44px] px-2.5 ad-cut-chip text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        backupPanel === 'export'
                          ? 'bg-gradient-to-l from-[#D6286C] to-[#BC1D5C] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
                          : 'ad-surface-blush border border-[#F1AFC8] text-[#360D21] hover:border-[#D6286C]/45'
                      }`}
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>تصدير نسخة</span>
                    </button>
                  )}
                  {onImportBackup && (
                    <button
                      type="button"
                      onClick={() => {
                        onTapFeedback?.();
                        setBackupMessage(null);
                        setBackupConfirmPassphrase('');
                        setConfirmImportOverwrite(false);
                        setBackupPanel((prev) => (prev === 'import' ? 'none' : 'import'));
                      }}
                      className={`min-h-[44px] px-2.5 ad-cut-chip text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        backupPanel === 'import'
                          ? 'bg-gradient-to-l from-[#D6286C] to-[#BC1D5C] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
                          : 'ad-surface-porcelain-soft border border-[#EFCBD7] text-[#360D21] hover:border-[#D6286C]/45'
                      }`}
                    >
                      <Upload className={`w-3.5 h-3.5 ${backupPanel === 'import' ? 'text-white' : 'text-[#D6286C]'}`} aria-hidden="true" />
                      <span>استعادة نسخة</span>
                    </button>
                  )}
                </div>

                {backupPanel === 'export' && onExportBackup && (
                  <form onSubmit={(e) => void handleBackupExportSubmit(e)} className="flex flex-col gap-2 pt-1">
                    <div className="relative flex items-center">
                      <input
                        type={showPassphrase ? 'text' : 'password'}
                        value={backupPassphrase}
                        onChange={(e) => setBackupPassphrase(e.target.value)}
                        placeholder="كلمة مرور لحماية الملف (٦ أحرف على الأقل)"
                        className="w-full min-h-[44px] pe-11 ps-3 ad-cut-chip bg-[#FFF8FB] border border-[#E8AFC3] text-xs text-[#360D21] focus:outline-none focus:border-[#D6286C]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassphrase((prev) => !prev)}
                        aria-label={showPassphrase ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                        className="absolute left-1 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#5E364A] hover:text-[#D6286C] cursor-pointer"
                      >
                        {showPassphrase ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <input
                      type={showPassphrase ? 'text' : 'password'}
                      value={backupConfirmPassphrase}
                      onChange={(e) => setBackupConfirmPassphrase(e.target.value)}
                      placeholder="تأكيد كلمة المرور"
                      className="w-full min-h-[44px] px-3 ad-cut-chip bg-[#FFF8FB] border border-[#E8AFC3] text-xs text-[#360D21] focus:outline-none focus:border-[#D6286C]"
                    />
                    {backupConfirmPassphrase.length > 0 &&
                      backupPassphrase !== backupConfirmPassphrase && (
                        <p role="status" className="text-[11px] font-semibold text-[#9E194D] px-1">
                          كلمتا المرور غير متطابقتين بعد.
                        </p>
                      )}
                    <button
                      type="submit"
                      disabled={backupBusy || !exportPassphrasesMatch}
                      className="w-full min-h-[44px] ad-cut-chip bg-[#D6286C] text-white text-xs font-bold cursor-pointer hover:brightness-95 disabled:opacity-60"
                    >
                      {backupBusy ? 'جارٍ التشفير والتنزيل...' : 'تشفير وتنزيل الملف'}
                    </button>
                  </form>
                )}

                {backupPanel === 'import' && onImportBackup && (
                  <form onSubmit={handleBackupImportSubmit} className="flex flex-col gap-2 pt-1">
                    <input
                      ref={backupFileInputRef}
                      type="file"
                      accept=".json,.layali.json,application/json"
                      onChange={(e) => void handleBackupFileSelected(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => backupFileInputRef.current?.click()}
                      className="w-full min-h-[44px] px-3 ad-cut-chip bg-[#FFF8FB] border border-dashed border-[#D6286C]/55 text-xs font-semibold text-[#360D21] cursor-pointer hover:bg-[#FCEEF3] truncate"
                    >
                      {backupFileName ? `الملف: ${backupFileName}` : 'اختيار ملف النسخة (.layali.json)'}
                    </button>
                    <div className="relative flex items-center">
                      <input
                        type={showPassphrase ? 'text' : 'password'}
                        value={backupPassphrase}
                        onChange={(e) => setBackupPassphrase(e.target.value)}
                        placeholder="كلمة مرور فك التشفير"
                        className="w-full min-h-[44px] pe-11 ps-3 ad-cut-chip bg-[#FFF8FB] border border-[#E8AFC3] text-xs text-[#360D21] focus:outline-none focus:border-[#D6286C]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassphrase((prev) => !prev)}
                        aria-label={showPassphrase ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                        className="absolute left-1 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#5E364A] hover:text-[#D6286C] cursor-pointer"
                      >
                        {showPassphrase ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {!confirmImportOverwrite ? (
                      <button
                        type="submit"
                        disabled={backupBusy || !backupFileContent || backupPassphrase.trim().length < 6}
                        className="w-full min-h-[44px] ad-cut-chip bg-[#D6286C] text-white text-xs font-bold cursor-pointer hover:brightness-95 disabled:opacity-60"
                      >
                        {backupBusy ? 'جارٍ فك التشفير...' : 'استعادة البيانات الآن'}
                      </button>
                    ) : (
                      <InlineConfirmBox
                        variant="destructive"
                        centeredText={false}
                        busy={backupBusy}
                        message="ستحلّ بيانات هذه النسخة الاحتياطية محلّ التقدم الحالي وسجل الدردشة وربط الخزنة النشط على هذا الجهاز. هل تودّ المتابعة؟"
                        confirmLabel={backupBusy ? 'جارٍ الاستعادة...' : 'تأكيد الاستعادة'}
                        cancelLabel="تراجع"
                        onConfirm={() => void executeBackupImport()}
                        onCancel={() => setConfirmImportOverwrite(false)}
                      />
                    )}
                  </form>
                )}

                {backupMessage && (
                  <p
                    role={backupMessage.tone === 'error' ? 'alert' : 'status'}
                    className={`text-[11px] font-bold leading-relaxed px-2.5 py-2 ad-cut-chip ${
                      backupMessage.tone === 'error'
                        ? 'bg-[#FFF0F4] text-[#9E194D] border border-[#E89CB7]'
                        : 'bg-[#FFF8FB] text-[#360D21] border border-[#D6286C]/35'
                    }`}
                  >
                    {backupMessage.text}
                  </p>
                )}
              </div>
            )}

            <div className="ad-cut-tile ad-surface-porcelain border border-[#E9A9BE] divide-y divide-[#F6DCE6] overflow-hidden">
              <div className="px-3.5 py-3">
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => {
                      setResetNotice(false);
                      setConfirmReset(true);
                    }}
                    className="w-full min-h-[44px] flex items-center justify-between text-right text-xs sm:text-sm font-semibold text-[#B92859] hover:text-[#981D47] active:scale-[0.98] transition-[color,transform] duration-150 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {isHusband
                          ? 'مسح الذاكرة المؤقتة والمزامنة المحلية'
                          : 'إعادة ضبط جميع بيانات التقدم'}
                      </span>
                    </span>
                    <span className="text-xs font-semibold text-[#5E364A] shrink-0">مسح</span>
                  </button>
                ) : (
                  <InlineConfirmBox
                    containerRef={confirmResetRef}
                    variant="destructive"
                    centeredText={false}
                    message={
                      isHusband
                        ? 'سيتم مسح نسخة اختيارات الشريكة المحفوظة مؤقتاً على هذا الجهاز فقط مع الإبقاء على تفضيلات الصوت والخصوصية، ولن تتأثر بيانات جهاز الزوجة. هل تودّ المتابعة؟'
                        : 'هل تودّين مسح جميع السجلات والبيانات المحفوظة عبر الأنماط والبدء من جديد مع الإبقاء على تفضيلاتكِ؟'
                    }
                    confirmLabel="تأكيد المسح"
                    cancelLabel="تراجع"
                    onConfirm={() => {
                      onResetAllProgress();
                      setConfirmReset(false);
                      setResetNotice(true);
                    }}
                    onCancel={() => setConfirmReset(false)}
                  />
                )}
              </div>

              <div className="px-3.5 py-2.5 text-right bg-[#FFFBFD]">
                <p className="text-xs font-bold text-[#360D21]">الخصوصية والحفظ المحلي</p>
                <p className="text-[11px] text-[#5E364A] leading-relaxed mt-0.5">
                  {isHusband
                    ? 'تُحفظ بيانات اللعب وتقدمك وإعداداتك محلياً على هذا الجهاز فقط، وباختيارك تُشفّر المزامنة السحابية بمفتاح خاص لا يُخزّن على الخادم.'
                    : 'تُحفظ بيانات اللعب وتقدمكِ وإعداداتكِ محلياً على هذا الجهاز فقط، وباختياركِ تُشفّر المزامنة السحابية بمفتاح خاص لا يُخزّن على الخادم.'}
                </p>
                {onOpenPrivacyPolicy && (
                  <button
                    type="button"
                    onClick={() => {
                      onTapFeedback?.();
                      onOpenPrivacyPolicy();
                    }}
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#9E194D] hover:text-[#D6286C] underline underline-offset-4 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>عرض سياسة الخصوصية والتشفير (+١٨)</span>
                  </button>
                )}
              </div>
            </div>
          </div>
          )}

          {resetNotice && (
            <div
              ref={resetNoticeRef}
              role="status"
              aria-live="polite"
              className={`shrink-0 ad-cut-tile bg-white border border-[#D6286C]/35 px-3 py-2 flex items-center gap-2 text-xs font-semibold text-[#360D21] ${
                motionEnabled ? 'ad-anim-toast-in' : ''
              }`}
            >
              <CheckCircle2 className="w-4 h-4 text-[#D6286C] shrink-0" aria-hidden="true" />
              <span>
                {isHusband
                  ? 'تم مسح الذاكرة المؤقتة المحلية على هذا الجهاز بنجاح.'
                  : 'تم مسح جميع البيانات وإعادة التقدم إلى الصفر بنجاح.'}
              </span>
            </div>
          )}

          <p className="shrink-0 text-[11px] text-[#5E364A] font-semibold text-center">
            ليالي الورد · +١٨ للمتزوجين · تُحفظ الإعدادات تلقائياً
          </p>
        </div>
      </div>
    </RoseModalShell>
  );
}
