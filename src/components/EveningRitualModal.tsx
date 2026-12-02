import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Heart,
  MessageCircle,
  Pause,
  Play,
  Sparkles,
} from 'lucide-react';
import { buildCuratedEveningSession } from '../data/interactiveModes';
import type {
  DareCardStatusType,
  GameProgress,
  GameRealm,
  SpecialMemoryItem,
} from '../data/types';
import {
  evaluatePredictionAlignment,
  getQuestionReactionKey,
  toArabicDigits,
} from '../game/engine';
import { useBackOverlay } from '../utils/backNavigation';
import { RoseModalHeader, RoseModalShell } from './SharedUI';

interface EveningRitualModalProps {
  isOpen: boolean;
  progress: GameProgress;
  realms: GameRealm[];
  onClose: () => void;
  onOpenQuestion: (realmId: string, setId: string, questionIndex: number) => void;
  onSavePrediction?: (setId: string, questionId: string, guessedOptionIds: string[]) => void;
  onMarkDialogueDiscussed: (topicId: string) => void;
  onSetCardStatus: (cardId: string, status: DareCardStatusType) => void;
  onCompleteChallenge: (challengeId: string) => void;
  onSaveEveningMemory: (input: {
    title: string;
    excerpt: string;
    note?: string;
    accentHex?: string;
  }) => SpecialMemoryItem | void;
  onOpenMemoryKeepsake?: (memory: SpecialMemoryItem) => void;
  onTapFeedback?: () => void;
  motionEnabled: boolean;
}

export function EveningRitualModal({
  isOpen,
  progress,
  realms,
  onClose,
  onOpenQuestion,
  onSavePrediction,
  onMarkDialogueDiscussed,
  onSetCardStatus,
  onCompleteChallenge,
  onSaveEveningMemory,
  onOpenMemoryKeepsake,
  onTapFeedback,
  motionEnabled,
}: EveningRitualModalProps) {
  const titleId = useId();
  useBackOverlay(isOpen, 'evening-ritual-modal', onClose);

  const isHusband = progress.role === 'husband';
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [savedMemory, setSavedMemory] = useState<SpecialMemoryItem | null>(null);
  const [eveningNote, setEveningNote] = useState('');
  const [selectedActionTab, setSelectedActionTab] = useState<'card' | 'challenge'>('card');
  const [draftGuessIds, setDraftGuessIds] = useState<string[]>([]);
  const [challengeRemaining, setChallengeRemaining] = useState<number>(60);
  const [challengeRunning, setChallengeRunning] = useState<boolean>(false);

  const plan = useMemo(
    () => buildCuratedEveningSession(progress, realms),
    [progress, realms]
  );

  const activeQuestion = plan.question;
  const activeQuestionId = activeQuestion?.id ?? '';

  useEffect(() => {
    if (!isOpen) {
      setChallengeRunning(false);
      return;
    }
    setStep(1);
    setSavedMemory(null);
    setEveningNote('');
    setSelectedActionTab(plan.actionKind);
    setChallengeRemaining(plan.challenge.durationSec);
    setChallengeRunning(false);
    if (!activeQuestionId) {
      setDraftGuessIds([]);
      return;
    }
    const key = getQuestionReactionKey(plan.set.id, activeQuestionId);
    setDraftGuessIds(progress.partnerPredictions?.[key]?.guessedOptionIds ?? []);
  }, [isOpen, plan.actionKind, plan.challenge.durationSec, activeQuestionId, plan.set.id]);

  useEffect(() => {
    if (!challengeRunning) return;
    const id = window.setInterval(() => {
      setChallengeRemaining((prev) => {
        if (prev <= 1) {
          setChallengeRunning(false);
          onCompleteChallenge(plan.challenge.id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [challengeRunning, onCompleteChallenge, plan.challenge.id]);

  const answersSource = isHusband
    ? progress.partnerSnapshot.answersBySet
    : progress.answersBySet;
  const actualSelectedIds = activeQuestionId
    ? (answersSource[plan.set.id]?.[activeQuestionId] ?? [])
    : [];
  const actualLabels = activeQuestion
    ? activeQuestion.options
        .filter((o) => actualSelectedIds.includes(o.id))
        .map((o) => o.label)
    : [];

  const predKey = activeQuestionId ? getQuestionReactionKey(plan.set.id, activeQuestionId) : '';
  const savedPrediction = predKey ? progress.partnerPredictions?.[predKey] : undefined;
  const predictionAlignment = savedPrediction
    ? evaluatePredictionAlignment(actualSelectedIds, savedPrediction.guessedOptionIds)
    : null;

  const isTopicDiscussed = progress.modeProgress.dialogue.discussedTopicIds.includes(
    plan.topic.id
  );
  const cardStatus = progress.modeProgress.cards.cardStatusById?.[plan.card.id]?.status;
  const isChallengeCompleted = progress.modeProgress.challenges.completedChallengeIds.includes(
    plan.challenge.id
  );

  const toggleDraftOption = (optionId: string) => {
    if (!activeQuestion) return;
    onTapFeedback?.();
    if (!activeQuestion.allowMultiple) {
      setDraftGuessIds([optionId]);
      return;
    }
    setDraftGuessIds((prev) => {
      const exists = prev.includes(optionId);
      if (exists) return prev.filter((id) => id !== optionId);
      const maxSel = activeQuestion.maxSelect ?? activeQuestion.options.length;
      if (prev.length >= maxSel) return [...prev.slice(1), optionId];
      return [...prev, optionId];
    });
  };

  const handleFinishEvening = () => {
    onTapFeedback?.();
    if (selectedActionTab === 'card' && !cardStatus) {
      onSetCardStatus(plan.card.id, 'completed');
    } else if (selectedActionTab === 'challenge' && !isChallengeCompleted) {
      onCompleteChallenge(plan.challenge.id);
    }
    if (!isTopicDiscussed) {
      onMarkDialogueDiscussed(plan.topic.id);
    }

    const actionSummary =
      selectedActionTab === 'card'
        ? `بطاقة «${plan.card.title}»`
        : `تحدي «${plan.challenge.title}»`;
    const excerpt = `سؤال «${plan.realm.title}» • حوار «${plan.topic.title}» • ${actionSummary}`;
    const created = onSaveEveningMemory({
      title: `أمسية ليلة كاملة · ${plan.realm.title}`,
      excerpt,
      note: eveningNote.trim() || undefined,
      accentHex: plan.realm.accentHex,
    });
    if (created) {
      setSavedMemory(created);
    }
  };

  const formatMmSs = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${toArabicDigits(m)}:${s < 10 ? toArabicDigits(0) : ''}${toArabicDigits(s)}`;
  };

  return (
    <RoseModalShell
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy={titleId}
      maxWidthClass="max-w-[392px]"
      motionEnabled={motionEnabled}
      accentHex={plan.realm.accentHex}
      scrollableBody
      presentation="sheet"
      cardPaddingClass="p-4"
    >
      <RoseModalHeader
        icon={<Sparkles className="w-4 h-4" aria-hidden="true" />}
        eyebrow="طقس مشترك من ٣ خطوات"
        title="أمسية الليلة المنسّقة"
        titleId={titleId}
        onClose={onClose}
        closeAriaLabel="إغلاق أمسية الليلة"
        accentHex={plan.realm.accentHex}
      />

      {/* 3-Step Indicator Bar */}
      <div className="mt-2.5 grid grid-cols-3 gap-1.5 shrink-0">
        {[
          { num: 1 as const, label: '١ السؤال' },
          { num: 2 as const, label: '٢ الحوار' },
          { num: 3 as const, label: '٣ التطبيق' },
        ].map((item) => {
          const active = step === item.num;
          const passed = step > item.num;
          return (
            <button
              key={item.num}
              type="button"
              onClick={() => {
                onTapFeedback?.();
                setStep(item.num);
              }}
              className={`min-h-[44px] px-2 ad-cut-tile border text-[11.5px] font-bold transition-[background-color,border-color,color] cursor-pointer ${
                active
                  ? 'bg-[#D6286C] border-[#D6286C] text-white'
                  : passed
                    ? 'bg-[#FFE7F1] border-[#E88FB2] text-[#8E184B]'
                    : 'ad-surface-porcelain-soft border-[#EFCBD7] text-[#5E364A]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex-1 min-h-0 overflow-y-auto ad-no-scrollbar flex flex-col gap-3">
        {savedMemory ? (
          <div className="ad-cut-tile ad-surface-porcelain border border-[#E89CB7] p-4 flex flex-col items-center text-center gap-3">
            <span className="w-11 h-11 rounded-full bg-[#D6286C] text-white flex items-center justify-center shadow-sm">
              <Check className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-display-ar text-lg font-bold text-[#360D21]">
                اكتملت أمسية الليلة وحُفظت
              </h3>
              <p className="text-xs text-[#5E364A] mt-1 leading-relaxed">
                {savedMemory.excerpt}
              </p>
            </div>
            <div className="w-full grid grid-cols-1 gap-2">
              {onOpenMemoryKeepsake && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenMemoryKeepsake(savedMemory);
                  }}
                  className="w-full min-h-[46px] ad-cut-tile ad-shimmer-btn bg-[#D6286C] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>استخراج بطاقة ذكرى بصرية</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[44px] ad-cut-tile bg-white border border-[#EFCBD7] text-[#360D21] text-xs font-bold cursor-pointer"
              >
                العودة للرئيسية
              </button>
            </div>
          </div>
        ) : step === 1 ? (
          <div className="ad-cut-tile ad-surface-porcelain border border-[#F1AFC8] p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#8E184B]">
              <span>
                {plan.realm.title} · {plan.set.title}
              </span>
              <span className="text-[#5E364A]">الخطوة ١ من ٣</span>
            </div>
            {activeQuestion ? (
              <>
                <p className="text-[11.5px] font-semibold text-[#5E364A]">
                  {plan.questionReason}
                </p>
                <h3 className="font-display-ar text-base font-bold text-[#360D21] leading-snug">
                  {activeQuestion.prompt}
                </h3>

                {isHusband && !savedPrediction && onSavePrediction ? (
                  <div className="flex flex-col gap-1.5 mt-1">
                    <p className="text-[11px] font-bold text-[#9A4A24]">
                      توقّع اختيار {progress.partnerSnapshot.partnerName} قبل كشفه:
                    </p>
                    {activeQuestion.options.map((opt) => {
                      const active = draftGuessIds.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleDraftOption(opt.id)}
                          className={`min-h-[44px] px-3 py-2 ad-cut-tile border text-right text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer ${
                            active
                              ? 'bg-[#FFE7F1] border-[#D6286C] text-[#360D21] font-bold'
                              : 'bg-white/95 border-[#EFCBD7] text-[#5E364A]'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {active && <Check className="w-3.5 h-3.5 text-[#D6286C] shrink-0" />}
                        </button>
                      );
                    })}
                    {draftGuessIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          onTapFeedback?.();
                          onSavePrediction(plan.set.id, activeQuestion.id, draftGuessIds);
                        }}
                        className="mt-1 min-h-[44px] px-3 ad-cut-tile bg-[#D6286C] text-white text-xs font-bold cursor-pointer"
                      >
                        {actualSelectedIds.length > 0
                          ? 'كشف الإجابة ومقارنة التوقّع'
                          : 'حفظ التوقّع السري الآن'}
                      </button>
                    )}
                  </div>
                ) : actualLabels.length > 0 ? (
                  <div className="ad-cut-tile bg-white/95 border border-[#EFCBD7] p-3 flex flex-col gap-1">
                    <span className="text-[11px] font-bold text-[#8E184B]">
                      {isHusband
                        ? `اختيار ${progress.partnerSnapshot.partnerName}:`
                        : 'اختياركِ المحفوظ:'}
                    </span>
                    <p className="text-xs font-bold text-[#360D21] leading-relaxed">
                      {actualLabels.join(' · ')}
                    </p>
                    {predictionAlignment && (
                      <p className="text-[11px] font-semibold text-[#9A4A24] mt-0.5">
                        {predictionAlignment === 'exact'
                          ? 'توقّعك طابق الاختيار تماماً'
                          : predictionAlignment === 'partial'
                            ? 'توقّعك اقترب من أحد الاختيارات'
                            : 'اكتشاف جديد فتح باب حديث بينكما'}
                      </p>
                    )}
                  </div>
                ) : null}
              </>
            ) : (
              <div className="ad-cut-tile bg-white/95 border border-dashed border-[#EFCBD7] p-3 text-right">
                <p className="text-xs font-bold text-[#360D21]">
                  نبضات هذا المحور مهيّأة — لم تُضَف أسئلتها بعد
                </p>
                <p className="text-[11px] text-[#5E364A] mt-1 leading-relaxed">
                  يمكنكما المتابعة مباشرة نحو همسة الحوار وتطبيق الليلة دون انتظار.
                </p>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              {activeQuestion && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenQuestion(plan.realm.id, plan.set.id, plan.questionIndex);
                  }}
                  className="min-h-[44px] px-3 ad-cut-tile bg-white border border-[#EFCBD7] text-[#360D21] text-xs font-bold cursor-pointer"
                >
                  فتح في شاشة الأسئلة
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  setStep(2);
                }}
                className="flex-1 min-h-[44px] px-3 ad-cut-tile ad-shimmer-btn bg-[#D6286C] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>التالي: همسة الحوار</span>
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : step === 2 ? (
          <div className="ad-cut-tile ad-surface-porcelain border border-[#F1AFC8] p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#8E184B]">
              <span className="flex items-center gap-1">
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{plan.topic.category}</span>
              </span>
              <span className="text-[#5E364A]">الخطوة ٢ من ٣</span>
            </div>
            <h3 className="font-display-ar text-base font-bold text-[#360D21]">
              {plan.topic.title}
            </h3>
            <p className="text-xs font-semibold text-[#360D21] leading-relaxed">
              {plan.topic.prompt}
            </p>
            <div className="ad-cut-tile bg-white/95 border border-[#EFCBD7] p-2.5">
              <p className="text-[11px] font-bold text-[#8E184B]">سؤال المتابعة:</p>
              <p className="text-xs text-[#5E364A] mt-0.5 leading-relaxed">
                {plan.topic.followUp}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                onTapFeedback?.();
                onMarkDialogueDiscussed(plan.topic.id);
              }}
              className={`min-h-[44px] px-3 ad-cut-tile border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                isTopicDiscussed
                  ? 'bg-[#FFE7F1] border-[#D6286C] text-[#8E184B]'
                  : 'bg-white border-[#EFCBD7] text-[#360D21]'
              }`}
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isTopicDiscussed ? 'تم تسجيل المحور كمُناقَش ✓' : 'تأكيد مناقشة المحور معاً'}</span>
            </button>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  setStep(1);
                }}
                className="min-h-[44px] px-3 ad-cut-tile bg-white border border-[#EFCBD7] text-[#5E364A] text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
                <span>السابق</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  if (!isTopicDiscussed) onMarkDialogueDiscussed(plan.topic.id);
                  setStep(3);
                }}
                className="flex-1 min-h-[44px] px-3 ad-cut-tile ad-shimmer-btn bg-[#D6286C] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>التالي: خطوة التطبيق</span>
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="ad-cut-tile ad-surface-porcelain border border-[#F1AFC8] p-3.5 flex flex-col gap-2.5">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  setSelectedActionTab('card');
                }}
                className={`min-h-[44px] px-2.5 ad-cut-tile border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  selectedActionTab === 'card'
                    ? 'bg-[#D6286C] border-[#D6286C] text-white'
                    : 'bg-white border-[#EFCBD7] text-[#5E364A]'
                }`}
              >
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                <span>بطاقة الجرأة</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  setSelectedActionTab('challenge');
                }}
                className={`min-h-[44px] px-2.5 ad-cut-tile border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  selectedActionTab === 'challenge'
                    ? 'bg-[#D6286C] border-[#D6286C] text-white'
                    : 'bg-white border-[#EFCBD7] text-[#5E364A]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>تحدي مؤقت</span>
              </button>
            </div>

            {selectedActionTab === 'card' ? (
              <div className="ad-cut-tile bg-white/95 border border-[#EFCBD7] p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#8E184B]">
                  <span>{plan.card.tierLabel}</span>
                  <Heart className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
                <h4 className="font-display-ar text-base font-bold text-[#360D21]">
                  {plan.card.title}
                </h4>
                <p className="text-xs text-[#360D21] leading-relaxed">{plan.card.prompt}</p>
                <p className="text-[11px] text-[#5E364A]">{plan.card.hint}</p>
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  {[
                    { id: 'accepted' as const, label: 'نجرّبها معاً' },
                    { id: 'completed' as const, label: 'تمّت ✓' },
                    { id: 'skipped' as const, label: 'تأجيل' },
                  ].map((st) => {
                    const active = cardStatus === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          onTapFeedback?.();
                          onSetCardStatus(plan.card.id, st.id);
                        }}
                        className={`min-h-[44px] px-2 ad-cut-tile border text-[11px] font-bold cursor-pointer ${
                          active
                            ? 'bg-[#FFE7F1] border-[#D6286C] text-[#8E184B]'
                            : 'bg-[#FFF9FB] border-[#EFCBD7] text-[#5E364A]'
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="ad-cut-tile bg-white/95 border border-[#EFCBD7] p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#8E184B]">تحدي المساء</span>
                  <span className="text-base font-bold text-[#D6286C] tabular-nums-ar">
                    {formatMmSs(challengeRemaining)}
                  </span>
                </div>
                <h4 className="font-display-ar text-base font-bold text-[#360D21]">
                  {plan.challenge.title}
                </h4>
                <p className="text-xs text-[#360D21] leading-relaxed">{plan.challenge.prompt}</p>
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onTapFeedback?.();
                      setChallengeRunning((prev) => !prev);
                    }}
                    className="min-h-[44px] px-3 ad-cut-tile border border-[#EFCBD7] bg-[#FFF9FB] text-[#360D21] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {challengeRunning ? (
                      <Pause className="w-3.5 h-3.5 text-[#D6286C]" />
                    ) : (
                      <Play className="w-3.5 h-3.5 text-[#D6286C]" />
                    )}
                    <span>{challengeRunning ? 'إيقاف مؤقت' : 'بدء المؤقت'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTapFeedback?.();
                      setChallengeRunning(false);
                      onCompleteChallenge(plan.challenge.id);
                    }}
                    className={`min-h-[44px] px-3 ad-cut-tile border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      isChallengeCompleted
                        ? 'bg-[#FFE7F1] border-[#D6286C] text-[#8E184B]'
                        : 'bg-white border-[#EFCBD7] text-[#360D21]'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isChallengeCompleted ? 'مكتمل ✓' : 'تمّ التنفيذ'}</span>
                  </button>
                </div>
              </div>
            )}

            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-bold text-[#5E364A]">
                ملاحظة قصيرة لذكرى هذه الليلة (اختياري)
              </span>
              <input
                type="text"
                maxLength={140}
                value={eveningNote}
                onChange={(e) => setEveningNote(e.target.value)}
                placeholder="مثال: جلسة هادئة اتفقنا فيها على موعد نهاية الأسبوع..."
                className="min-h-[44px] px-3 ad-cut-tile bg-white border border-[#EFCBD7] focus:border-[#D6286C] focus:outline-none text-xs text-[#360D21]"
              />
            </label>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  setStep(2);
                }}
                className="min-h-[44px] px-3 ad-cut-tile bg-white border border-[#EFCBD7] text-[#5E364A] text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
                <span>السابق</span>
              </button>
              <button
                type="button"
                onClick={handleFinishEvening}
                className="flex-1 min-h-[46px] px-3 ad-cut-tile ad-shimmer-btn bg-[#D6286C] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Bookmark className="w-4 h-4" aria-hidden="true" />
                <span>إتمام وحفظ كبسولة الأمسية</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </RoseModalShell>
  );
}
