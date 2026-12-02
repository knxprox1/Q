import React from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronLeft,
  Heart,
  MessageCircleHeart,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { GameQuestion, GameRealm, PartnerReactionType } from '../../data/types';
import { toArabicDigits } from '../../game/engine';
import type { AnswerQissasa } from '../../game/reflection';
import { CornerRoseFiligree, RealmMotifIcon, RoseDivider } from '../RoseFiligree';

export const PARTNER_REACTION_OPTIONS: { id: PartnerReactionType; label: string }[] = [
  { id: 'admired', label: 'أعجبني · أحترم حدودكِ' },
  { id: 'close-to-heart', label: 'قريب من قلبي' },
  { id: 'plan-together', label: 'نخطط لها الليلة' },
];

function renderPromptWithQuotes(prompt: string): React.ReactNode {
  const parts = prompt.split(/(«[^»]+»)/g);
  if (parts.length <= 1) return prompt;
  return parts.map((part, idx) =>
    part.startsWith('«') && part.endsWith('»') ? (
      <span key={idx} className="ad-dialogue-quote">
        {part}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

function getPromptSizeClass(prompt: string): string {
  const len = prompt.length;
  if (len > 220) return 'text-[0.98rem] sm:text-[1.08rem] leading-[1.64]';
  if (len > 140) return 'text-[1.04rem] sm:text-[1.14rem] leading-[1.6]';
  if (len > 85) return 'text-[1.12rem] sm:text-[1.22rem] leading-[1.58]';
  if (len > 50) return 'text-[1.22rem] sm:text-[1.34rem] leading-[1.55]';
  return 'text-[1.32rem] sm:text-[1.45rem] leading-[1.5]';
}

function getNaturalGuidanceLabel(
  question: GameQuestion,
  partnerMeta?: { partnerName: string; hasAnswered: boolean; isPredicting?: boolean }
): string {
  if (partnerMeta) {
    if (partnerMeta.hasAnswered) {
      return partnerMeta.isPredicting
        ? 'تحدي التوقّع'
        : `اختيار ${partnerMeta.partnerName}`;
    }
    return `بانتظار إجابة ${partnerMeta.partnerName}`;
  }

  switch (question.interactionKind) {
    case 'scale':
      return 'مقياس النبض الحسي';
    case 'binary-triage':
      return 'فرز الإحساس المباشر';
    case 'priority-rank':
      return `ترتيب أهم ${toArabicDigits(question.maxSelect ?? 2)} مفاتيح`;
    default:
      if (question.allowMultiple) {
        return typeof question.maxSelect === 'number' && question.maxSelect > 1
          ? `اختاري حتى ${toArabicDigits(question.maxSelect)} إشارات`
          : 'يمكنكِ اختيار أكثر من شعور';
      }
      return 'اختاري ما يلامس شعوركِ';
  }
}

export function QuestionCardFace({
  question,
  questionNumber,
  accentHex,
  isCompactStack,
  showDeckShadow,
  partnerMeta,
  followUpAnswered,
  breathingGlow,
}: {
  question: GameQuestion;
  questionNumber: number;
  accentHex: string;
  tier?: 0 | 1 | 2;
  isCompactStack: boolean;
  showDeckShadow?: boolean;
  partnerMeta?: { partnerName: string; hasAnswered: boolean; isPredicting?: boolean };
  followUpAnswered?: boolean;
  breathingGlow?: boolean;
}) {
  const highlightHex = accentHex;
  const variantCueLabel =
    question.choiceVariant === 'spoken-confession'
      ? 'اعتراف منطوق'
      : question.choiceVariant === 'erotic-split'
        ? 'نبضات جريئة'
        : null;
  const autonomousCueLabel = question.isAutonomousDesire ? 'مرآتكِ الخاصة' : null;
  const combinedCueLabel = [variantCueLabel, autonomousCueLabel].filter(Boolean).join(' · ') || null;

  return (
    <div className="relative shrink-0 flex flex-col gap-1.5">
      {question.gentleLeadIn && !partnerMeta && (
        <p className="px-2 text-[11.5px] sm:text-xs font-medium leading-relaxed text-[#6E3651] text-center">
          {question.gentleLeadIn}
        </p>
      )}

      <div className="relative">
        {showDeckShadow && (
          <div
            aria-hidden="true"
            className="absolute inset-x-2 top-1.5 -bottom-1.5 ad-cut-card -rotate-1 bg-[#F9C6D9]"
          />
        )}

        <div
          className={`relative z-10 ad-cut-card border flex flex-col overflow-hidden ad-surface-porcelain border-[#F1AFC8] shadow-[0_16px_38px_rgba(214,40,108,0.14),inset_0_1px_0_rgba(255,255,255,0.98)] ${
            breathingGlow ? 'ad-breathing-rim' : ''
          } ${
            isCompactStack ? 'px-4 py-3 gap-2' : 'px-4 py-3.5 sm:p-5 gap-2.5'
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-20"
            style={{
              background: `radial-gradient(ellipse 75% 85% at 50% 0%, ${accentHex}14 0%, transparent 74%)`,
            }}
          />
          <CornerRoseFiligree
            position="bottom-left"
            color={highlightHex}
            className="w-8 h-8 opacity-25"
          />

          <div className="relative z-10 flex items-center justify-between gap-2 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1.5" style={{ color: highlightHex }}>
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: highlightHex }}
              />
              <span>النبضة {toArabicDigits(questionNumber)}</span>
              {combinedCueLabel && !partnerMeta && (
                <span className="text-[10px] font-bold opacity-85">· {combinedCueLabel}</span>
              )}
            </span>
            <span className="text-[#5E364A]">
              {getNaturalGuidanceLabel(question, partnerMeta)}
            </span>
          </div>

          {!partnerMeta && followUpAnswered && (
            <div className="relative z-10 rounded-xl bg-[#FFF5F9] border border-[#EFCBD7] px-2.5 py-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#7A2049]">
              <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#D6286C]" aria-hidden="true" />
              <span>بناءً على اعترافكِ الدافئ سابقاً… نكمل المشهد الليلة</span>
            </div>
          )}

          {!partnerMeta && question.isPartnerGreenlight && (
            <div className="relative z-10 rounded-xl bg-[#FFF3F7] border border-[#F1C5D6] px-2.5 py-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#7A2049]">
              <Heart className="w-3.5 h-3.5 shrink-0 text-[#D6286C]" aria-hidden="true" />
              <span>ضوء زوجكِ الأخضر: صراحتكِ وخجلكِ هما أحلى سرٍ يشتاقه هنا.</span>
            </div>
          )}

          {partnerMeta && (
            <p className="relative z-10 text-[11px] font-semibold leading-snug -mb-1 text-[#8E2252]">
              {partnerMeta.isPredicting
                ? `خمّن اختيار ${partnerMeta.partnerName} في هذا المشهد:`
                : `المشهد الموجّه إلى ${partnerMeta.partnerName}:`}
            </p>
          )}

          <h2
            className={`relative z-10 font-display-ar font-bold text-[#360D21] ${getPromptSizeClass(
              question.prompt
            )}`}
          >
            {renderPromptWithQuotes(question.prompt)}
          </h2>

          <div className="relative z-10">
            <RoseDivider color={highlightHex} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function QissasaNoteCard({
  data,
  realm,
  motionEnabled,
  isEntering,
  partnerName,
  currentReaction,
  partnerReactionDisplay,
  onSelectReaction,
  onDiscussInChat,
  onSendChatSnippet,
  spokenConfessionText,
  isSavedAsMemory,
  onSaveAsMemory,
  isTonightHighlighted,
  onToggleTonightHighlight,
  continueLabel,
  continueDisabled,
  isReadOnly,
  onContinue,
  onCloseToQuestion,
}: {
  data: AnswerQissasa;
  realm: GameRealm;
  tier?: 0 | 1 | 2;
  motionEnabled: boolean;
  isEntering?: boolean;
  partnerName?: string;
  currentReaction?: PartnerReactionType;
  partnerReactionDisplay?: { label: string; isNew?: boolean };
  onSelectReaction?: (reaction: PartnerReactionType) => void;
  onDiscussInChat?: () => void;
  onSendChatSnippet?: (text: string) => void;
  spokenConfessionText?: string;
  isSavedAsMemory?: boolean;
  onSaveAsMemory?: () => void;
  isTonightHighlighted?: boolean;
  onToggleTonightHighlight?: () => void;
  continueLabel?: string;
  continueDisabled?: boolean;
  isReadOnly?: boolean;
  onContinue?: () => void;
  onCloseToQuestion?: () => void;
}) {
  const highlightHex = realm.accentHex;
  const hasQuickActions = Boolean(
    onDiscussInChat || onSaveAsMemory || onToggleTonightHighlight
  );

  return (
    <div className="relative w-full max-h-full flex flex-col ad-cut-card ad-surface-porcelain border overflow-hidden bg-gradient-to-b from-[#FFFEFD] via-[#FFF9FB] to-[#FFECF4] border-[#EFAAC6] shadow-[0_24px_56px_-10px_rgba(54,13,33,0.34),0_8px_22px_rgba(214,40,108,0.16),inset_0_1px_0_rgba(255,255,255,0.98)]">
      {/* Subtle luminous rose crown & filigree accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-16"
        style={{
          background: `radial-gradient(ellipse 80% 90% at 50% 0%, ${realm.accentHex}1A 0%, transparent 74%)`,
        }}
      />

      {motionEnabled && isEntering && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-l from-transparent via-white/75 to-transparent ad-anim-qissasa-shimmer z-20"
        />
      )}

      <CornerRoseFiligree
        position="top-right"
        color={highlightHex}
        className="w-6 h-6 opacity-25"
      />
      <CornerRoseFiligree
        position="bottom-left"
        color={highlightHex}
        className="w-6 h-6 opacity-22"
      />

      {/* Optional compact close trigger in read-only / review mode */}
      {isReadOnly && onCloseToQuestion && (
        <button
          type="button"
          onClick={onCloseToQuestion}
          disabled={continueDisabled}
          aria-label="إغلاق القصاصة والعودة للسؤال"
          className="absolute top-1.5 left-1.5 z-20 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#6E3B53] hover:text-[#D6286C] active:scale-95 transition-[color,transform] duration-150 cursor-pointer disabled:opacity-50"
        >
          <span className="w-8 h-8 rounded-full bg-white/88 border border-[#EFCBD7] flex items-center justify-center shadow-xs">
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </button>
      )}

      {/* Scrollable interior for extraordinary prompt lengths, compact by default */}
      <div className="relative z-10 overflow-y-auto ad-no-scrollbar px-4 pt-3.5 pb-3 flex flex-col items-center text-center gap-2">
        {/* Miniature Jewel Crest + Tapered Hairline Rules */}
        <div className="w-full flex items-center justify-center gap-2.5">
          <span
            aria-hidden="true"
            className="h-px flex-1 bg-gradient-to-l from-[#E59AB8]/70 to-transparent"
          />
          <div
            className={`relative w-9 h-9 rounded-full border flex items-center justify-center shrink-0 bg-white border-[#E9A2BF] shadow-[0_4px_12px_rgba(180,34,106,0.14)] ${
              motionEnabled && isEntering ? 'ad-anim-qissasa-crest' : ''
            }`}
          >
            <span style={{ color: highlightHex }}>
              <RealmMotifIcon motif={realm.motif} className="w-4 h-4" />
            </span>
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 -left-0.5 w-4 h-4 rounded-full text-white border border-white flex items-center justify-center shadow-xs"
              style={{ backgroundColor: realm.accentHex }}
            >
              <Check className="w-2.5 h-2.5 stroke-[3]" />
            </span>
          </div>
          <span
            aria-hidden="true"
            className="h-px flex-1 bg-gradient-to-r from-[#E59AB8]/70 to-transparent"
          />
        </div>

        {/* Eyebrow + Editorial Headline */}
        <div className="flex flex-col items-center gap-0.5 px-1">
          <span
            className="text-[10.5px] font-bold tracking-wide"
            style={{ color: highlightHex }}
          >
            {data.confirmationBadge}
          </span>
          <h3 className="font-display-ar text-[1.18rem] sm:text-[1.26rem] font-bold leading-[1.32] text-balance max-w-[21ch] text-[#360D21]">
            {data.headline}
          </h3>
        </div>

        {/* Tinted Choice Ribbon (Petal Dots, zero exam-style letter circles) */}
        <div className="w-full rounded-2xl bg-[#FFF1F7]/90 px-3 py-2 flex flex-col items-center gap-0.5">
          <span className="text-[10.5px] font-semibold text-[#7B3556]">
            {partnerName ? `اختيار ${partnerName}` : 'اختياركِ'} · النبضة{' '}
            {toArabicDigits(data.questionNumber)}
          </span>
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            {data.selectedOptions.length > 0 && (
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: realm.accentHex }}
              />
            )}
            <p className="text-[12.5px] font-bold leading-snug text-balance text-[#2B0818]">
              {data.choiceEcho}
            </p>
          </div>
        </div>

        {/* Boundary / Partner-Behavior / Revisable / Warm Hesitation Safety Guard */}
        {data.isHardBoundary && (
          <div
            role="status"
            className="w-full rounded-2xl bg-[#FFFDFB] border border-[#C97B9A] px-3 py-2 flex items-start gap-2 text-right shadow-xs"
          >
            <ShieldCheck className="w-4 h-4 shrink-0 text-[#9E194D] mt-0.5" aria-hidden="true" />
            <p className="text-[11px] font-bold leading-snug text-[#4E1630]">
              {data.scopedBoundary === 'outer-only'
                ? partnerName
                  ? 'مسار اللعب الخارجي فقط — المداعبة والزيت من الخارج مرحّب بها، والدخول خطّ أحمر يُحترم.'
                  : 'حدّكِ الخارجي محفوظ — اللعب والمداعبة من الخارج مسموحة دون تجاوز للدخول.'
                : partnerName
                  ? 'حدّ أمان حقيقي — يُحترم ويُتوقّف عنده فوراً بالاحتواء والطمأنينة دون أي ضغط.'
                  : 'حدّكِ هنا مقدّس وموثّق — سيظهر لزوجكِ كأمر احتواء وتوقّف محترم فوراً.'}
            </p>
          </div>
        )}
        {partnerName && data.hasPartnerBehaviorDriver && (!data.isHardBoundary || data.scopedBoundary === 'outer-only') && (
          <div
            role="status"
            className="w-full rounded-2xl bg-[#FFF4EC] border border-[#E0A78B] px-3 py-2 flex items-start gap-2 text-right"
          >
            <ShieldCheck className="w-4 h-4 shrink-0 text-[#9A3D28] mt-0.5" aria-hidden="true" />
            <p className="text-[11px] font-bold leading-snug text-[#5A2D24]">
              تنبيه إيقاع وأسلوب — تسرّعك أو غياب التمهيد هو العائق هنا؛ البطء والتهيئة يفتحان لك ما تريد.
            </p>
          </div>
        )}
        {!data.isHardBoundary && data.hasRevisableBoundary && (
          <div
            role="status"
            className="w-full rounded-2xl bg-[#FFF8FB] border border-[#EBC5D6] px-3 py-1.5 flex items-start gap-2 text-right"
          >
            <Heart className="w-3.5 h-3.5 shrink-0 text-[#9E194D] mt-0.5" aria-hidden="true" />
            <p className="text-[11px] font-bold leading-snug text-[#5E2843]">
              {partnerName
                ? 'قيد شرطي مرن — يمكن مراجعته لاحقاً مع نمو الأمان والتهيئة الصبورة.'
                : 'تحفّظ شرطي مرن — يمكنكِ مراجعته أو تغييره في أي وقت مع نمو الأمان.'}
            </p>
          </div>
        )}
        {!data.isHardBoundary &&
          !data.hasPartnerBehaviorDriver &&
          partnerName &&
          data.dominantTone === 'hesitation' && (
            <div
              role="status"
              className="w-full rounded-2xl bg-[#FFF6EE] border border-[#E5B89E] px-3 py-2 flex items-start gap-2 text-right"
            >
              <Heart className="w-3.5 h-3.5 shrink-0 text-[#B4533C] mt-0.5" aria-hidden="true" />
              <p className="text-[11px] font-bold leading-snug text-[#5A2D24]">
                سرّ دافئ ومفتاح تمهيد صبور — تردّدها هنا شرارة تحتاج التمهيد لا العجلة.
              </p>
            </div>
          )}

        {/* Prediction Comparison (Slim Tinted Surface) */}
        {data.predictionComparison && (
          <div
            role="status"
            aria-label="نتيجة تحدي التوقّع"
            className={`w-full rounded-2xl px-3 py-2 flex flex-col items-center gap-1 text-center ${
              data.predictionComparison.alignment === 'exact'
                ? 'bg-[#FFEAF3] ring-1 ring-[#E079A3]/65'
                : data.predictionComparison.alignment === 'partial'
                  ? 'bg-[#FFF3F8] ring-1 ring-[#ECC0D2]/70'
                  : 'bg-[#FCF6F9] ring-1 ring-[#EFCBD7]/70'
            }`}
          >
            <div className="w-full flex items-center justify-between gap-2 text-[10.5px]">
              <span className="font-semibold text-[#5E364A]">
                {data.predictionComparison.isPartnerView ? 'توقّعك' : 'توقّع الشريك'}
              </span>
              <span
                className="font-extrabold inline-flex items-center gap-1"
                style={{
                  color:
                    data.predictionComparison.alignment === 'exact'
                      ? realm.accentHex
                      : data.predictionComparison.alignment === 'partial'
                        ? '#9E194D'
                        : '#5E364A',
                }}
              >
                <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{data.predictionComparison.badgeLabel}</span>
              </span>
            </div>
            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              <span className="text-[11.5px] font-bold text-[#360D21]">
                {data.predictionComparison.guessedEcho}
              </span>
            </div>
            <p className="text-[10.5px] leading-snug text-[#5E364A]">
              {data.predictionComparison.detailText}
            </p>
          </div>
        )}

        {/* Spoken Confession Direct Whisper Trigger (Wife) */}
        {!partnerName && spokenConfessionText && onSendChatSnippet && (
          <button
            type="button"
            onClick={() => onSendChatSnippet(spokenConfessionText)}
            className="w-full min-h-[44px] px-3 ad-cut-tile border border-[#EFCBD7] bg-white/92 hover:border-[#D6286C] text-[11px] font-bold text-[#8E184B] flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[border-color,transform] duration-150"
          >
            <MessageCircleHeart className="w-3.5 h-3.5 shrink-0 text-[#D6286C]" aria-hidden="true" />
            <span>اهمسـي له بهذا الاعتراف الآن</span>
          </button>
        )}

        {/* Diagnostic Reflection (Wife) / Ally Guidance (Husband) */}
        <p className="text-[12.5px] sm:text-[13px] leading-[1.68] font-medium max-w-[30ch] px-0.5 text-[#45172E]">
          {data.diagnosticText}
        </p>

        {/* Tonight Micro-Dare Callout + 1-Tap Promise Bridge */}
        {data.tonightMicroDare && (
          <div className="w-full rounded-2xl bg-[#FFF4EC] border border-[#EBC0AE] px-3 py-2 flex flex-col items-center gap-1.5 text-center">
            <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-[#9A3D28]">
              <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>خطوة الليلة المصغّرة</span>
            </span>
            <p className="text-[11.5px] font-semibold leading-snug text-[#4E1F19]">
              {data.tonightMicroDare}
            </p>
            {!partnerName && onSendChatSnippet && (
              <button
                type="button"
                onClick={() => onSendChatSnippet(data.tonightMicroDare!)}
                className="min-h-[44px] w-full px-3 ad-cut-chip border border-[#EBC0AE] bg-white/95 hover:border-[#D6286C] text-[11px] font-bold text-[#9A3D28] flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[border-color,transform] duration-150"
              >
                <MessageCircleHeart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>أرسليها له كوعد الليلة 💬</span>
              </button>
            )}
          </div>
        )}

        {/* Subtle Whisper Cue */}
        {data.whisperCue && (
          <p className="w-full border-t border-[#F1AFC8]/45 pt-1.5 px-1 text-[10.5px] leading-relaxed font-medium text-[#6B3B52]">
            {data.whisperCue}
          </p>
        )}

        {/* Partner Reaction Picker */}
        {partnerName && onSelectReaction && (
          <div className="w-full flex flex-col items-center gap-1 pt-0.5">
            <span className="text-[10.5px] font-bold text-[#7B3556]">
              انطباعك حول اختيارها (يصل تلقائياً)
            </span>
            <div
              className="w-full grid grid-cols-3 gap-1.5"
              role="group"
              aria-label="انطباعك حول هذا الاختيار"
            >
              {PARTNER_REACTION_OPTIONS.map((item) => {
                const isActive = currentReaction === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onSelectReaction(item.id)}
                    style={
                      isActive
                        ? { backgroundColor: realm.accentHex, borderColor: 'transparent' }
                        : undefined
                    }
                    className={`min-h-[44px] px-1.5 rounded-xl border text-[11px] font-bold flex items-center justify-center text-center leading-tight cursor-pointer active:scale-[0.97] transition-[background-color,border-color,color,transform] duration-150 ${
                      isActive
                        ? 'text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_10px_rgba(148,22,74,0.18)]'
                        : 'bg-white/90 border-[#EFCBD7] text-[#5E364A] hover:border-[#D6286C]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Wife's Partner Reaction Display (Clean inline status, zero inner pill box) */}
        {!partnerName && partnerReactionDisplay && (
          <div
            role="status"
            className="w-full rounded-xl bg-[#FFF2F7] px-3 py-1.5 flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#9E194D]"
          >
            <Heart className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
            <span>
              انطباع الشريك: {partnerReactionDisplay.label}
              {partnerReactionDisplay.isNew ? ' · جديد' : ''}
            </span>
          </div>
        )}

        {/* Compact Quick Actions Row */}
        {hasQuickActions && (
          <div className="w-full flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
            {onDiscussInChat && (
              <button
                type="button"
                onClick={onDiscussInChat}
                className="min-h-[44px] px-3 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[border-color,transform] duration-150 bg-white/92 border-[#EFCBD7] text-[#7B1E48] hover:border-[#D6286C]"
              >
                <MessageCircleHeart
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: highlightHex }}
                  aria-hidden="true"
                />
                <span>{currentReaction ? 'إرسال الانطباع في الدردشة' : 'مناقشة في الدردشة'}</span>
              </button>
            )}
            {onSaveAsMemory && (
              <button
                type="button"
                onClick={onSaveAsMemory}
                aria-pressed={Boolean(isSavedAsMemory)}
                className={`min-h-[44px] px-3 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 ${
                  isSavedAsMemory
                    ? 'bg-[#D6286C] border-[#D6286C] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.24)]'
                    : 'bg-white/92 border-[#EFCBD7] text-[#5E364A] hover:border-[#D6286C]'
                }`}
              >
                {isSavedAsMemory ? (
                  <BookmarkCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Bookmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{isSavedAsMemory ? 'في الذكريات' : 'توثيق كذكرى'}</span>
              </button>
            )}
            {onToggleTonightHighlight && (
              <button
                type="button"
                onClick={onToggleTonightHighlight}
                aria-pressed={Boolean(isTonightHighlighted)}
                className={`min-h-[44px] px-3 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 ${
                  isTonightHighlighted
                    ? 'bg-[#8E184B] border-[#8E184B] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.24)]'
                    : 'bg-white/92 border-[#EFCBD7] text-[#7B1E48] hover:border-[#D6286C]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {isTonightHighlighted ? 'مُهدى لتوقّع الليلة ✓' : 'إهداء لتوقّع الليلة'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Integrated Floating Mini-Window Action Footer */}
      {onContinue && continueLabel && (
        <div className="relative z-10 shrink-0 border-t border-[#F1AFC8]/45 bg-white/65 px-3.5 py-2.5 flex flex-col gap-1.5">
          <button
            type="button"
            disabled={continueDisabled}
            onClick={onContinue}
            style={{ backgroundColor: realm.accentHex }}
            className="w-full min-h-[46px] px-4 ad-cut-tile ad-shimmer-btn text-white text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-95 active:scale-[0.98] transition-[transform,filter,opacity] duration-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_8px_18px_rgba(180,26,90,0.24)] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <span>{continueLabel}</span>
            <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>

          {isReadOnly && onCloseToQuestion && (
            <button
              type="button"
              disabled={continueDisabled}
              onClick={onCloseToQuestion}
              className="w-full min-h-[44px] px-3 rounded-xl text-[11.5px] font-bold text-[#6E3B53] hover:text-[#360D21] hover:bg-white/75 active:scale-[0.98] transition-[color,background-color,transform] duration-150 cursor-pointer disabled:opacity-50"
            >
              العودة لنص السؤال
            </button>
          )}
        </div>
      )}
    </div>
  );
}
