import React, { useEffect, useState } from 'react';
import { CheckCircle2, Heart, LayoutGrid, X } from 'lucide-react';
import type {
  PartnerPredictionRecord,
  QuestionReactionRecord,
  QuestionSet,
} from '../../data/types';
import {
  evaluatePredictionAlignment,
  getQuestionReactionKey,
  toArabicDigits,
} from '../../game/engine';
import { RoseDivider } from '../RoseFiligree';
import { RoseModalHeader, RoseModalShell } from '../SharedUI';

export type PendingNavAction =
  | { type: 'exit' }
  | { type: 'skip'; targetIndex: number }
  | { type: 'jump'; index: number }
  | { type: 'external'; onConfirmLeave: () => void };

function formatUnsavedCountPhrase(count: number): string {
  if (count <= 1) return 'خيار واحد';
  if (count === 2) return 'خيارين';
  if (count <= 10) return `${toArabicDigits(count)} خيارات`;
  return `${toArabicDigits(count)} خياراً`;
}

export function QuestionProgressModal({
  isOpen,
  onClose,
  set,
  effectiveSavedAnswers,
  questionIndex,
  hasActiveQissasa,
  answeredCount,
  totalQuestions,
  isPartnerView,
  isSelfReview,
  isReadOnly,
  partnerName,
  questionReactions = {},
  partnerPredictions = {},
  seenReactionsMap = {},
  highlightHex,
  buttonAccentHex,
  motionEnabled,
  onJumpToQuestion,
}: {
  isOpen: boolean;
  onClose: () => void;
  set: QuestionSet;
  effectiveSavedAnswers: Record<string, string[]>;
  questionIndex: number;
  hasActiveQissasa: boolean;
  answeredCount: number;
  totalQuestions: number;
  isPartnerView: boolean;
  isSelfReview: boolean;
  isReadOnly: boolean;
  partnerName?: string;
  questionReactions?: Record<string, QuestionReactionRecord>;
  partnerPredictions?: Record<string, PartnerPredictionRecord>;
  seenReactionsMap?: Record<string, number>;
  isVelvet?: boolean;
  highlightHex: string;
  buttonAccentHex: string;
  motionEnabled: boolean;
  onJumpToQuestion: (index: number) => void;
}) {
  const [filterMode, setFilterMode] = useState<'all' | 'answered'>('all');

  useEffect(() => {
    if (!isOpen) setFilterMode('all');
  }, [isOpen]);

  const displayedItems = set.questions
    .map((q, idx) => ({ q, idx }))
    .filter(({ q }) =>
      filterMode === 'answered' ? (effectiveSavedAnswers[q.id]?.length ?? 0) > 0 : true
    );

  return (
    <RoseModalShell
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel="خريطة تقدم المستوى"
      motionEnabled={motionEnabled}
      darkVelvet={false}
      accentHex={highlightHex}
      insetFrame={false}
      scrollableBody
      cardPaddingClass="p-0"
    >
      <div className="flex-1 min-h-0 max-h-[82dvh] overflow-y-auto ad-no-scrollbar p-5 flex flex-col gap-3">
        <RoseModalHeader
          icon={<LayoutGrid className="w-4 h-4" aria-hidden="true" />}
          eyebrow={
            isPartnerView
              ? `${set.title} · اختيارات ${partnerName ?? 'الشريكة'} (${toArabicDigits(answeredCount)} من ${toArabicDigits(totalQuestions)})`
              : isSelfReview
                ? `${set.title} · مراجعة إجاباتكِ (${toArabicDigits(answeredCount)} من ${toArabicDigits(totalQuestions)})`
                : `${set.title} · ${toArabicDigits(answeredCount)} من ${toArabicDigits(totalQuestions)} محفوظة في السجل`
          }
          title="التقدم داخل المستوى"
          onClose={onClose}
          closeAriaLabel="إغلاق نافذة التقدم"
          darkVelvet={false}
          accentHex={highlightHex}
        />

        {answeredCount > 0 && answeredCount < totalQuestions && (
          <div
            role="tablist"
            aria-label="تصفية أسئلة المستوى"
            className="relative z-10 grid grid-cols-2 gap-1 p-1 ad-cut-tile border ad-surface-blush border-[#EFCBD7]"
          >
            {[
              { id: 'all' as const, label: `الكل (${toArabicDigits(totalQuestions)})` },
              { id: 'answered' as const, label: `المُجاب عنها (${toArabicDigits(answeredCount)})` },
            ].map((tab) => {
              const isActive = filterMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setFilterMode(tab.id)}
                  style={isActive ? { backgroundColor: buttonAccentHex } : undefined}
                  className={`min-h-[44px] px-2 ad-cut-chip text-xs font-bold cursor-pointer transition-colors ${
                    isActive
                      ? 'text-white shadow-xs'
                      : 'text-[#5E364A] hover:text-[#360D21]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        <div className="relative z-10 grid grid-cols-2 gap-2">
          {displayedItems.map(({ q, idx }) => {
            const actualIds = effectiveSavedAnswers[q.id] ?? [];
            const isAnswered = actualIds.length > 0;
            const isCurrent = !hasActiveQissasa && idx === questionIndex;
            const reactionKey = getQuestionReactionKey(set.id, q.id);
            const reactionRec = questionReactions[reactionKey];
            const predictionRec = partnerPredictions[reactionKey];
            const predictionAlignment =
              isAnswered && predictionRec
                ? evaluatePredictionAlignment(actualIds, predictionRec.guessedOptionIds)
                : null;
            const predictionShortLabel =
              predictionAlignment === 'exact'
                ? 'تطابق'
                : predictionAlignment === 'partial'
                  ? 'تقارب'
                  : predictionAlignment === 'discovery'
                    ? 'اكتشاف'
                    : null;
            const hasUnseenReaction =
              !isPartnerView &&
              Boolean(reactionRec) &&
              reactionRec.updatedAt > (seenReactionsMap[reactionKey] ?? 0);

            return (
              <button
                key={q.id}
                type="button"
                onClick={() => onJumpToQuestion(idx)}
                style={
                  isCurrent
                    ? { backgroundColor: buttonAccentHex, borderColor: buttonAccentHex }
                    : undefined
                }
                className={`min-h-[62px] px-3 py-2 ad-cut-tile border text-right flex flex-col justify-between gap-1 active:scale-[0.97] transition-[background-color,border-color,transform] duration-150 cursor-pointer ${
                  isCurrent
                    ? 'text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_6px_14px_rgba(148,22,74,0.2)]'
                    : isAnswered
                      ? 'bg-gradient-to-br from-[#FFF3F7] to-[#FCE6EE] border-[#E8AFC3] text-[#5E364A] hover:border-[#D6286C] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]'
                      : 'ad-surface-porcelain-soft border-[#F2D5DF] text-[#5E364A] hover:border-[#D6286C]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-1 w-full">
                  <span className="text-xs font-semibold flex items-center gap-1 whitespace-nowrap">
                    {isAnswered && (
                      <CheckCircle2
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: isCurrent ? '#FFFFFF' : highlightHex }}
                        aria-hidden="true"
                      />
                    )}
                    <span>السؤال {toArabicDigits(idx + 1)}</span>
                    {reactionRec && (
                      <Heart
                        className={`w-3 h-3 shrink-0 fill-current ${
                          isCurrent
                            ? 'text-white'
                            : hasUnseenReaction
                              ? 'text-[#D6286C]'
                              : 'text-[#B4226A]/75'
                        }`}
                        aria-label={hasUnseenReaction ? 'انطباع جديد' : 'يوجد انطباع'}
                      />
                    )}
                  </span>
                  <span className="text-[10.5px] font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                    {isCurrent
                      ? 'الحالي'
                      : isAnswered
                        ? predictionShortLabel
                          ? predictionShortLabel
                          : isReadOnly
                            ? isPartnerView
                              ? 'مُجاب'
                              : 'مراجعة'
                            : 'تعديل'
                        : isPartnerView
                          ? 'لم يُجب'
                          : 'متبقي'}
                  </span>
                </div>
                <span
                  className={`text-[10.5px] leading-snug line-clamp-1 w-full ${
                    isCurrent ? 'text-white/90' : 'text-[#5E364A]/85'
                  }`}
                >
                  {q.prompt}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          style={{ backgroundColor: buttonAccentHex }}
          className="relative z-10 w-full min-h-[46px] ad-cut-tile text-white text-sm font-semibold cursor-pointer hover:brightness-95 active:scale-[0.98] transition-[transform,filter] duration-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_6px_16px_rgba(180,34,106,0.22)]"
        >
          {hasActiveQissasa ? 'العودة للقصاصة الفنية' : 'العودة للسؤال الحالي'}
        </button>
      </div>
    </RoseModalShell>
  );
}

export function UnsavedSelectionModal({
  pendingNavAction,
  selectedCount,
  canConfirm,
  highlightHex,
  buttonAccentHex,
  motionEnabled,
  onConfirmAndProceed,
  onProceedWithoutSaving,
  onCancel,
}: {
  pendingNavAction: PendingNavAction | null;
  selectedCount: number;
  canConfirm: boolean;
  isVelvet?: boolean;
  highlightHex: string;
  buttonAccentHex: string;
  motionEnabled: boolean;
  onConfirmAndProceed: (action: PendingNavAction) => void;
  onProceedWithoutSaving: (action: PendingNavAction) => void;
  onCancel: () => void;
}) {
  const [cachedAction, setCachedAction] = useState<PendingNavAction | null>(pendingNavAction);

  useEffect(() => {
    if (pendingNavAction) setCachedAction(pendingNavAction);
  }, [pendingNavAction]);

  const activeAction = pendingNavAction ?? cachedAction;
  if (!activeAction) return null;

  return (
    <RoseModalShell
      isOpen={Boolean(pendingNavAction)}
      onClose={onCancel}
      ariaLabel="تأكيد الانتقال من السؤال"
      maxWidthClass="max-w-[338px]"
      motionEnabled={motionEnabled}
      darkVelvet={false}
      accentHex={highlightHex}
      insetFrame={false}
      cardPaddingClass="p-5"
    >
      <div className="flex flex-col gap-3 text-center">
        <div className="relative z-10 flex flex-col items-center gap-2">
          <div className="w-full grid grid-cols-[44px_minmax(0,1fr)_44px] items-center">
            <span aria-hidden="true" />
            <h3 className="font-display-ar text-xl font-bold text-[#360D21]">
              اختيار غير مؤكّد
            </h3>
            <button
              type="button"
              onClick={onCancel}
              aria-label="إغلاق نافذة التأكيد"
              className="min-w-[44px] min-h-[44px] rounded-full border flex items-center justify-center cursor-pointer active:scale-95 transition-[color,transform] duration-150 justify-self-end shadow-sm bg-white border-[#EFCBD7] text-[#5E364A] hover:text-[#D6286C]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="w-28">
            <RoseDivider color={highlightHex} />
          </div>
          <p className="text-xs leading-relaxed text-[#5E364A]">
            قمتِ بتحديد {formatUnsavedCountPhrase(selectedCount)} في هذا السؤال دون الضغط على «اعتماد الإجابة». ماذا تفضّلين؟
          </p>
        </div>

        <div className="relative z-10 flex flex-col gap-2 pt-1">
          {canConfirm && (
            <button
              type="button"
              onClick={() => onConfirmAndProceed(activeAction)}
              style={{ backgroundColor: buttonAccentHex }}
              className="w-full min-h-[44px] ad-cut-tile text-white text-xs font-bold cursor-pointer hover:brightness-95 active:scale-[0.98] transition-[transform,filter] duration-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_6px_14px_rgba(214,40,108,0.2)]"
            >
              {activeAction.type === 'exit'
                ? 'اعتماد الإجابة والخروج'
                : activeAction.type === 'external'
                  ? 'اعتماد الإجابة والمتابعة'
                  : 'اعتماد الإجابة وعرض القصاصة'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onProceedWithoutSaving(activeAction)}
            className="w-full min-h-[44px] ad-cut-tile border text-xs font-bold cursor-pointer active:scale-[0.98] transition-[background-color,transform] duration-150 bg-[#FCEEF3] border-[#F1AFC8] text-[#B92859] hover:bg-[#FADCE7]"
          >
            {activeAction.type === 'exit'
              ? 'خروج دون حفظ الاختيار'
              : 'المتابعة دون حفظ الاختيار'}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="w-full min-h-[44px] ad-cut-tile border text-xs font-semibold cursor-pointer active:scale-[0.98] transition-[background-color,transform] duration-150 ad-surface-porcelain-soft border-[#EFCBD7] text-[#360D21]"
          >
            تراجع
          </button>
        </div>
      </div>
    </RoseModalShell>
  );
}
