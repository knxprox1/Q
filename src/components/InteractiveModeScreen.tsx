import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import {
  loadInteractiveContentPack,
  type LoadedInteractivePack,
} from '../data/contentPacks';
import type { EveningThreadRecommendation } from '../data/interactiveModes';
import type {
  ChatDiscussInput,
  DareCardStatusType,
  GameMode,
  GameProgress,
} from '../data/types';
import type { LiveChallengeTimerState } from '../hooks/useNearbySyncController';
import type { CreateSpecialMemoryInput } from '../game/chatMemories';
import { toArabicDigits } from '../game/engine';
import { getUniqueDrawnCardsCount } from '../game/modeRegistry';
import { BrandMark } from './BrandMark';
import { DareCardsActivity } from './interactive/DareCardsActivity';
import { DialogueTopicsActivity } from './interactive/DialogueTopicsActivity';
import { EveningChallengesActivity } from './interactive/EveningChallengesActivity';
import { RealmMotifIcon, RoseStarOrnament } from './RoseFiligree';

export type InteractiveModeId = 'mode-cards' | 'mode-dialogue' | 'mode-challenges';

interface InteractiveModeScreenProps {
  mode: GameMode;
  progress: GameProgress;
  isNearbyConnected?: boolean;
  liveChallengeTimer?: LiveChallengeTimerState | null;
  onBack: () => void;
  onRecordCardDraw: (cardId: string) => void;
  onSetCardStatus?: (cardId: string, status: DareCardStatusType | null) => void;
  onToggleFavoriteCard: (cardId: string) => void;
  onMarkTopicDiscussed: (topicId: string) => void;
  onToggleFavoriteTopic: (topicId: string) => void;
  onCompleteChallenge: (challengeId: string) => void;
  onChallengeTimerEvent?: (
    challengeId: string,
    action: 'start' | 'pause' | 'complete',
    durationSec: number
  ) => void;
  onCompleteSession: (modeId: InteractiveModeId) => void;
  onDiscussInChat: (input: ChatDiscussInput) => void;
  onSaveMemory?: (input: CreateSpecialMemoryInput) => void;
  onDeleteMemory?: (memoryId: string) => void;
  initialItemId?: string | null;
  onInitialItemHandled?: () => void;
  eveningThread?: EveningThreadRecommendation | null;
  onOpenEveningThread?: (thread: EveningThreadRecommendation) => void;
  onTapFeedback?: () => void;
  onTimerComplete?: () => void;
  onVelvetTierChange?: (isVelvet: boolean) => void;
  motionEnabled: boolean;
  transitionClassName?: string;
}

export function InteractiveModeScreen({
  mode,
  progress,
  isNearbyConnected = false,
  liveChallengeTimer = null,
  onBack,
  onRecordCardDraw,
  onSetCardStatus,
  onToggleFavoriteCard,
  onMarkTopicDiscussed,
  onToggleFavoriteTopic,
  onCompleteChallenge,
  onChallengeTimerEvent,
  onCompleteSession,
  onDiscussInChat,
  onSaveMemory,
  onDeleteMemory,
  initialItemId = null,
  onInitialItemHandled,
  eveningThread = null,
  onOpenEveningThread,
  onTapFeedback,
  onTimerComplete,
  onVelvetTierChange,
  motionEnabled,
  transitionClassName = 'ad-anim-screen-curtain',
}: InteractiveModeScreenProps) {
  const modeId = (
    mode.id === 'mode-dialogue' || mode.id === 'mode-challenges' ? mode.id : 'mode-cards'
  ) as InteractiveModeId;
  const isHusband = progress.role === 'husband';

  const [pack, setPack] = useState<LoadedInteractivePack | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [sessionActionCount, setSessionActionCount] = useState(0);
  const [confirmQuickSession, setConfirmQuickSession] = useState(false);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSessionActionCount(0);
    setConfirmQuickSession(false);
  }, [modeId]);

  useEffect(() => {
    onVelvetTierChange?.(false);
    return () => {
      onVelvetTierChange?.(false);
    };
  }, [onVelvetTierChange]);

  useEffect(() => {
    let active = true;
    void loadInteractiveContentPack().then((loaded) => {
      if (active) {
        setPack(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const showNotice = (msg: string) => {
    setSessionNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setSessionNotice(null);
      noticeTimerRef.current = null;
    }, 3000);
  };

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const { cards, dialogue, challenges } = progress.modeProgress;

  const commitSessionCompletion = () => {
    onTapFeedback?.();
    const recordedCount = sessionActionCount;
    onCompleteSession(modeId);
    setSessionActionCount(0);
    setConfirmQuickSession(false);
    showNotice(
      recordedCount > 0
        ? `تم توثيق الجولة (${toArabicDigits(recordedCount)} تفاعل) في السجل`
        : 'تم توثيق جولة سريعة في السجل بنجاح'
    );
  };

  const handleFinishSession = () => {
    if (sessionActionCount === 0) {
      onTapFeedback?.();
      setConfirmQuickSession((prev) => !prev);
      return;
    }
    commitSessionCompletion();
  };

  const bumpActionCount = () => {
    setSessionActionCount((prev) => prev + 1);
    setConfirmQuickSession(false);
  };

  return (
    <section
      className={`relative flex-1 min-h-0 flex flex-col justify-between pt-safe pb-nav-dock overflow-hidden transition-colors duration-500 ${
        motionEnabled ? transitionClassName : ''
      }`}
      aria-label={mode.title}
    >
      {/* Header */}
      <header className="relative z-10 shrink-0 px-3 sm:px-4">
        <div className="grid grid-cols-[minmax(7.5rem,1fr)_auto_minmax(7.5rem,1fr)] items-center gap-1 min-h-[44px]">
          <div className="justify-self-start flex items-center">
            <button
              type="button"
              onClick={() => {
                onTapFeedback?.();
                onBack();
              }}
              aria-label="العودة لأنماط اللعبة"
              className="shrink-0 min-w-[44px] min-h-[44px] rounded-full border flex items-center justify-center active:scale-95 transition-[color,border-color,transform] duration-150 cursor-pointer ad-surface-porcelain border-[#EFCBD7] text-[#360D21] hover:text-[#D6286C]"
            >
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center justify-center min-w-0">
            <BrandMark darkMode={false} />
          </div>

          <span className="justify-self-end" aria-hidden="true" />
        </div>
        <div
          aria-hidden="true"
          className="mt-1 h-px w-full bg-gradient-to-l from-transparent via-[#D6286C]/30 to-transparent"
        />
      </header>

      {/* Main Scrollable Interactive Stage */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto ad-no-scrollbar px-4 sm:px-5 py-2 flex flex-col gap-3">
        {/* Top Mode Summary Strip */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition-colors ad-surface-porcelain border-[#F1AFC8]"
              style={{ color: mode.accentHex }}
            >
              <RealmMotifIcon motif={mode.motif} className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h1 className="font-display-ar text-lg font-bold leading-tight truncate transition-colors text-[#360D21]">
                {mode.title}
              </h1>
              <p className="text-[11px] font-semibold tabular-nums-ar truncate transition-colors text-[#5E364A]">
                {modeId === 'mode-cards' &&
                  `${toArabicDigits(getUniqueDrawnCardsCount(cards, pack?.cards.length ?? 30))} من ${toArabicDigits(pack?.cards.length ?? 30)} مسحوبة · ${toArabicDigits(cards.favoriteCardIds.length)} مفضلة · ${toArabicDigits(cards.sessionsCompleted)} جولات`}
                {modeId === 'mode-dialogue' &&
                  `${toArabicDigits(dialogue.discussedTopicIds.length)} مناقش · ${toArabicDigits(dialogue.favoriteTopicIds.length)} مفضلة · ${toArabicDigits(dialogue.sessionsCompleted)} أمسيات`}
                {modeId === 'mode-challenges' &&
                  `${toArabicDigits(challenges.completedChallengeIds.length)} منجز · ${toArabicDigits(challenges.sessionsCompleted)} جولات`}
              </p>
              {isNearbyConnected && (
                <p className="text-[10.5px] font-bold text-[#9E194D] truncate">
                  متزامن لحظياً مع الشريك
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleFinishSession}
            className="shrink-0 min-h-[44px] px-3 ad-cut-chip border text-[11px] font-bold flex items-center gap-1 cursor-pointer active:scale-[0.97] transition-[border-color,color,transform] duration-150 ad-surface-porcelain border-[#F1AFC8] hover:border-[#D6286C] text-[#7B1E48]"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
            <span>توثيق جولة</span>
          </button>
        </div>

        {confirmQuickSession && (
          <div
            role="alertdialog"
            aria-label="تأكيد توثيق جولة سريعة"
            className="ad-cut-tile border p-3 flex flex-col gap-2 text-right shadow-xs bg-white border-[#E8AFC3]"
          >
            <p className="text-[11.5px] font-bold leading-relaxed text-[#360D21]">
              لم يُسجَّل سحب أو تفاعل في هذه الجلسة بعد — هل تودّ توثيقها كجولة سريعة في السجل؟
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={commitSessionCompletion}
                className="min-h-[44px] ad-cut-chip bg-[#D6286C] text-white text-xs font-bold cursor-pointer"
              >
                توثيق جولة سريعة
              </button>
              <button
                type="button"
                onClick={() => setConfirmQuickSession(false)}
                className="min-h-[44px] ad-cut-chip border text-xs font-bold cursor-pointer ad-surface-porcelain-soft border-[#EFCBD7] text-[#5E364A]"
              >
                متابعة النشاط
              </button>
            </div>
          </div>
        )}

        {sessionNotice && (
          <div
            role="status"
            aria-live="polite"
            className={`ad-cut-tile backdrop-blur-md border px-3.5 py-2 text-center text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 bg-white/95 border-[#E9A7C2] text-[#360D21] ${
              motionEnabled ? 'ad-anim-toast-in' : ''
            }`}
          >
            <RoseStarOrnament
              color={mode.accentHex}
              className="w-3 h-3 shrink-0"
            />
            <span>{sessionNotice}</span>
          </div>
        )}

        {!pack ? (
          <div
            role="status"
            aria-label="جاري تحميل النشاط"
            className="flex-1 min-h-[160px] flex items-center justify-center"
          >
            <span className="text-xs font-semibold text-[#5E364A]">
              جاري تحضير البطاقات...
            </span>
          </div>
        ) : modeId === 'mode-cards' ? (
          <DareCardsActivity
            mode={mode}
            cardsDeck={pack.cards}
            drawnCardIds={cards.drawnCardIds ?? []}
            drawnByRole={cards.drawnByRole}
            favoriteCardIds={cards.favoriteCardIds}
            favoriteByRole={cards.favoriteByRole}
            cardStatusById={cards.cardStatusById}
            partnerName={progress.partnerSnapshot.partnerName}
            isNearbyConnected={isNearbyConnected}
            savedMemories={progress.specialMemories ?? []}
            initialItemId={initialItemId}
            onInitialItemHandled={onInitialItemHandled}
            isHusband={isHusband}
            motionEnabled={motionEnabled}
            onRecordCardDraw={(cardId) => {
              bumpActionCount();
              onRecordCardDraw(cardId);
            }}
            onSetCardStatus={
              onSetCardStatus
                ? (cardId, status) => {
                    bumpActionCount();
                    onSetCardStatus(cardId, status);
                  }
                : undefined
            }
            onToggleFavoriteCard={(cardId) => {
              bumpActionCount();
              onToggleFavoriteCard(cardId);
            }}
            onDiscussInChat={(input) => {
              bumpActionCount();
              onDiscussInChat(input);
            }}
            onSaveMemory={onSaveMemory}
            onDeleteMemory={onDeleteMemory}
            onShowNotice={showNotice}
            onTapFeedback={onTapFeedback}
            onVelvetTierChange={onVelvetTierChange}
          />
        ) : modeId === 'mode-dialogue' ? (
          <DialogueTopicsActivity
            mode={mode}
            dialogueTopics={pack.dialogueTopics}
            discussedTopicIds={dialogue.discussedTopicIds}
            discussedByRole={dialogue.discussedByRole}
            favoriteTopicIds={dialogue.favoriteTopicIds}
            favoriteByRole={dialogue.favoriteByRole}
            role={progress.role}
            partnerName={progress.partnerSnapshot.partnerName}
            isNearbyConnected={isNearbyConnected}
            savedMemories={progress.specialMemories ?? []}
            initialItemId={initialItemId}
            onInitialItemHandled={onInitialItemHandled}
            motionEnabled={motionEnabled}
            onMarkTopicDiscussed={(topicId) => {
              bumpActionCount();
              onMarkTopicDiscussed(topicId);
            }}
            onToggleFavoriteTopic={(topicId) => {
              bumpActionCount();
              onToggleFavoriteTopic(topicId);
            }}
            onDiscussInChat={(input) => {
              bumpActionCount();
              onDiscussInChat(input);
            }}
            onSaveMemory={onSaveMemory}
            onDeleteMemory={onDeleteMemory}
            onShowNotice={showNotice}
            onTapFeedback={onTapFeedback}
          />
        ) : (
          <EveningChallengesActivity
            mode={mode}
            eveningChallenges={pack.eveningChallenges}
            completedChallengeIds={challenges.completedChallengeIds}
            completedByRole={challenges.completedByRole}
            role={progress.role}
            partnerName={progress.partnerSnapshot.partnerName}
            isNearbyConnected={isNearbyConnected}
            liveChallengeTimer={liveChallengeTimer}
            onChallengeTimerEvent={onChallengeTimerEvent}
            savedMemories={progress.specialMemories ?? []}
            initialItemId={initialItemId}
            onInitialItemHandled={onInitialItemHandled}
            motionEnabled={motionEnabled}
            onCompleteChallenge={(challengeId) => {
              bumpActionCount();
              onCompleteChallenge(challengeId);
            }}
            onDiscussInChat={(input) => {
              bumpActionCount();
              onDiscussInChat(input);
            }}
            onSaveMemory={onSaveMemory}
            onDeleteMemory={onDeleteMemory}
            onShowNotice={showNotice}
            onTapFeedback={onTapFeedback}
            onTimerComplete={onTimerComplete}
          />
        )}

        {eveningThread && onOpenEveningThread && (
          <div className="shrink-0 ad-cut-tile ad-surface-porcelain-soft border border-[#EFCBD7] px-3.5 py-2.5 flex items-center justify-between gap-2.5">
            <div className="min-w-0 flex flex-col gap-0.5 text-right">
              <span className="text-[10.5px] font-extrabold text-[#9E194D] inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>خيط الأمسية · {eveningThread.badge}</span>
              </span>
              <span className="text-xs font-bold text-[#360D21] truncate">
                {eveningThread.title}
              </span>
              <span className="text-[10.5px] text-[#5E364A] line-clamp-1">
                {eveningThread.reason}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onTapFeedback?.();
                onOpenEveningThread(eveningThread);
              }}
              style={{ backgroundColor: eveningThread.accentHex }}
              className="shrink-0 min-h-[44px] px-3 ad-cut-chip text-white text-[11px] font-bold cursor-pointer hover:brightness-95 active:scale-[0.97] transition-[filter,transform] duration-150"
            >
              انتقال الآن
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
