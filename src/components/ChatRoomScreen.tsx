import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUpLeft,
  Bluetooth,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  Cloud,
  FileAudio,
  FileText,
  Heart,
  HelpCircle,
  Image as ImageIcon,
  Link2,
  Lock,
  MessageCircleHeart,
  Mic,
  Paperclip,
  Reply,
  RotateCcw,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ChatAttachmentKind,
  ChatCardRef,
  ChatMediaAttachment,
  ChatMessage,
  ChatMessageLikeRecord,
  ChatReplyRef,
  DeviceRole,
  GameProgress,
  SpecialMemoryItem,
} from '../data/types';
import {
  findMatchingMemory,
  getCardAttachmentFallbackText,
} from '../game/chatMemories';
import { toArabicDigits } from '../game/engine';
import {
  getMediaAttachmentFallbackText,
  prepareGenericFileAttachment,
  prepareImageAttachment,
} from '../utils/chatMedia';
import { useHasNativeNearby } from '../sync/usePlatformCapabilities';
import type { LinkConnectionStatus } from '../sync/liveBus';
import type { CloudSyncStatus } from '../sync/cloudSync';
import { BrandMark } from './BrandMark';
import {
  ChatImageLightbox,
  ChatMediaBubble,
  PendingMediaPreview,
  VoiceRecorderBar,
} from './chat/ChatMediaParts';
import { RoseDivider, WhisperPetalIcon } from './RoseFiligree';
import { InlineConfirmBox } from './SharedUI';

const CARD_KIND_LABELS: Record<ChatAttachmentKind, string> = {
  magazine: 'المجلة المصوّرة',
  question: 'بطاقة سؤال',
  'realm-keepsake': 'خلاصة عالم',
  card: 'بطاقة جرأة',
  dialogue: 'همسة حوار',
  challenge: 'تحدي مساء',
  memory: 'ذكرى خاصة',
};

interface ChatRoomScreenProps {
  progress: GameProgress;
  messages: ChatMessage[];
  nearbyStatus: LinkConnectionStatus;
  nearbyPeerName: string | null;
  cloudStatus: CloudSyncStatus;
  isCloudLinked: boolean;
  cloudPartnerJoined?: boolean;
  cloudAutoSyncEnabled?: boolean;
  isOnline: boolean;
  draftValue?: string;
  onDraftChange?: (value: string) => void;
  prefillDraft?: string | null;
  pendingAttachment?: ChatCardRef | null;
  onClearPendingAttachment?: () => void;
  replyingTo?: ChatReplyRef | null;
  onSetReplyingTo?: (reply: ChatReplyRef | null) => void;
  contextWhispers?: string[];
  failedCloudChatIds?: string[];
  hasMoreOlderMessages?: boolean;
  isLoadingOlderMessages?: boolean;
  onLoadOlderMessages?: () => void;
  onRetryCloudMessage?: (messageId: string) => void;
  onPrefillConsumed?: () => void;
  onSendMessage: (
    text: string,
    options?: {
      cardRef?: ChatCardRef;
      replyTo?: ChatReplyRef;
      media?: ChatMediaAttachment;
    }
  ) => void;
  onToggleLikeMessage?: (messageId: string) => void;
  onOpenCardRef?: (cardRef: ChatCardRef) => void;
  onSaveMessageAsMemory?: (message: ChatMessage) => void;
  onClearChat: () => Promise<'cleared-all' | 'cleared-local-queued' | 'cleared-local' | void>;
  onOpenSyncModal: () => void;
  onTapFeedback?: () => void;
  motionEnabled: boolean;
  transitionClassName?: string;
}

function getQuickWhispers(role: DeviceRole, contextWhispers: string[] = []): string[] {
  const defaults =
    role === 'wife'
      ? [
          'كيف تجد أجواءنا الليلة؟',
          'أفكر في اختياري الأخير الآن',
          'هل نفتح مستوى جديداً معاً؟',
        ]
      : [
          'كيف تجدين أجواءنا الليلة؟',
          'أفكر في إجابتكِ الأخيرة الآن',
          'هل نفتح مستوى جديداً معاً؟',
        ];
  const merged = [...contextWhispers.filter((w) => w.trim().length > 0), ...defaults];
  return Array.from(new Set(merged)).slice(0, 4);
}

const TIME_FORMATTER: Intl.DateTimeFormat | null = (() => {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return null;
  }
})();

const DAY_FORMATTER: Intl.DateTimeFormat | null = (() => {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  } catch {
    return null;
  }
})();

function formatMessageTime(ts: number): string {
  if (!TIME_FORMATTER) return '';
  try {
    return TIME_FORMATTER.format(new Date(ts));
  } catch {
    return '';
  }
}

function getDayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatMessageDayLabel(ts: number, todayKey: string, yesterdayKey: string): string {
  const targetKey = getDayKey(ts);
  if (targetKey === todayKey) return 'اليوم';
  if (targetKey === yesterdayKey) return 'أمس';
  if (!DAY_FORMATTER) return '';
  try {
    return DAY_FORMATTER.format(new Date(ts));
  } catch {
    return '';
  }
}

interface ChatMessageListProps {
  messages: ChatMessage[];
  role: DeviceRole;
  partnerTitle: string;
  likesMap: Record<string, ChatMessageLikeRecord>;
  specialMemories: SpecialMemoryItem[];
  failedCloudChatIds: string[];
  canQueueCloudDelivery: boolean;
  isNearbyConnected: boolean;
  motionEnabled: boolean;
  onToggleLikeMessage?: (messageId: string) => void;
  onReplyMessage?: (reply: ChatReplyRef) => void;
  onOpenCardRef?: (cardRef: ChatCardRef) => void;
  onOpenImage?: (media: ChatMediaAttachment) => void;
  onSaveMessageAsMemory?: (message: ChatMessage) => void;
  onRetryCloudMessage?: (messageId: string) => void;
  onTapFeedback?: () => void;
}

const ChatMessageList = React.memo(function ChatMessageList({
  messages,
  role,
  partnerTitle,
  likesMap,
  specialMemories,
  failedCloudChatIds,
  canQueueCloudDelivery,
  isNearbyConnected,
  motionEnabled,
  onToggleLikeMessage,
  onReplyMessage,
  onOpenCardRef,
  onOpenImage,
  onSaveMessageAsMemory,
  onRetryCloudMessage,
  onTapFeedback,
}: ChatMessageListProps) {
  const isHusband = role === 'husband';
  const partnerRole: DeviceRole = isHusband ? 'wife' : 'husband';
  const failedSet = React.useMemo(() => new Set(failedCloudChatIds), [failedCloudChatIds]);
  const knownIdsRef = useRef<Set<string>>(new Set(messages.map((m) => m.id)));
  const [animatedIds, setAnimatedIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (messages.length === 0) {
      knownIdsRef.current.clear();
      setAnimatedIds((prev) => (prev.size === 0 ? prev : new Set()));
      return;
    }
    const newlyAdded: string[] = [];
    for (const m of messages) {
      if (!knownIdsRef.current.has(m.id)) {
        knownIdsRef.current.add(m.id);
        newlyAdded.push(m.id);
      }
    }
    if (newlyAdded.length > 0) {
      setAnimatedIds((prev) => {
        const next = new Set(prev);
        for (const id of newlyAdded) {
          next.add(id);
        }
        return next;
      });
    }
  }, [messages]);

  const now = new Date();
  const todayKey = getDayKey(now.getTime());
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayKey = getDayKey(yesterday.getTime());

  return (
    <>
      {messages.map((msg, idx) => {
        const isMine = msg.senderRole === role;
        const shouldAnimateIn = motionEnabled && animatedIds.has(msg.id);
        const prevMsg = idx > 0 ? messages[idx - 1] : null;
        const showDayDivider =
          !prevMsg || getDayKey(prevMsg.createdAt) !== getDayKey(msg.createdAt);
        const dayLabel = showDayDivider
          ? formatMessageDayLabel(msg.createdAt, todayKey, yesterdayKey)
          : '';
        const likeRec = likesMap[msg.id];
        const isLikedByMe = Boolean(likeRec?.[role]);
        const isLikedByPartner = Boolean(likeRec?.[partnerRole]);
        const isSavedAsMemory = Boolean(
          findMatchingMemory(specialMemories, { messageId: msg.id })
        );
        const myDisplayName = isHusband ? 'أنت' : 'أنتِ';

        return (
          <React.Fragment key={msg.id}>
            {showDayDivider && dayLabel && (
              <div className="my-1.5 flex items-center gap-2.5 px-2" aria-label={`محادثات ${dayLabel}`}>
                <span className="h-px flex-1 bg-gradient-to-l from-[#E894B5]/55 to-transparent" />
                <span className="text-[11px] font-bold text-[#5E364A] shrink-0">
                  {dayLabel}
                </span>
                <span className="h-px flex-1 bg-gradient-to-r from-[#E894B5]/55 to-transparent" />
              </div>
            )}
            <div
              className={`flex flex-col max-w-[88%] ${
                isMine ? 'self-start items-start' : 'self-end items-end'
              } ${shouldAnimateIn ? 'ad-anim-message-in' : ''}`}
            >
              <div
                className={`px-3.5 py-2.5 text-[13px] leading-relaxed break-words flex flex-col gap-2 ${
                  isMine
                    ? 'rounded-[22px_6px_22px_6px] bg-gradient-to-br from-[#D6286C] to-[#AD1A54] text-white shadow-[inset_0_1px_0_rgba(255,212,229,0.25),0_8px_18px_rgba(173,26,84,0.22)]'
                    : 'rounded-[6px_22px_6px_22px] ad-surface-porcelain border border-[#F1AFC8] text-[#360D21] shadow-[inset_0_1px_0_rgba(255,255,255,0.96),0_4px_12px_rgba(148,22,74,0.06)]'
                }`}
              >
                {msg.replyTo && (
                  <div
                    className={`rounded-xl px-2.5 py-1.5 border-r-2 text-[11px] leading-snug ${
                      isMine
                        ? 'bg-white/14 border-white/75 text-white/95'
                        : 'bg-[#FFF3F8] border-[#D6286C] text-[#5E364A]'
                    }`}
                  >
                    <span className="block font-bold text-[10.5px] opacity-90">
                      {msg.replyTo.senderName === 'أنتِ'
                        ? 'رد على رسالتكِ'
                        : msg.replyTo.senderName === 'أنت'
                          ? 'رد على رسالتك'
                          : `رد على ${msg.replyTo.senderName}`}
                    </span>
                    <span className="line-clamp-2">{msg.replyTo.excerpt}</span>
                  </div>
                )}

                {msg.cardRef && (
                  <div
                    className={`rounded-xl p-2.5 border flex flex-col gap-1.5 ${
                      isMine
                        ? 'bg-white/15 border-white/30 text-white'
                        : 'bg-[#FFF6FA] border-[#F1AFC8] text-[#360D21]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold">
                      <span className="inline-flex items-center gap-1 opacity-95">
                        <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{CARD_KIND_LABELS[msg.cardRef.kind]}</span>
                      </span>
                      {msg.cardRef.badge && (
                        <span className="truncate max-w-[55%] opacity-85">
                          {msg.cardRef.badge}
                        </span>
                      )}
                    </div>
                    <p className="font-display-ar text-[13px] font-bold leading-snug">
                      {msg.cardRef.title}
                    </p>
                    {msg.cardRef.subtitle && (
                      <p
                        className={`text-[11px] leading-relaxed line-clamp-3 ${
                          isMine ? 'text-white/90' : 'text-[#5E364A]'
                        }`}
                      >
                        {msg.cardRef.subtitle}
                      </p>
                    )}
                    {onOpenCardRef && (
                      <button
                        type="button"
                        onClick={() => {
                          onTapFeedback?.();
                          onOpenCardRef(msg.cardRef!);
                        }}
                        className={`mt-0.5 self-start min-h-[36px] px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer active:scale-[0.97] transition-[transform,background-color] duration-150 ${
                          isMine
                            ? 'bg-white text-[#9E194D] hover:bg-[#FFF0F6]'
                            : 'bg-[#FCE8F0] text-[#9E194D] border border-[#F1AFC8] hover:border-[#D6286C]'
                        }`}
                      >
                        <span>فتح البطاقة</span>
                        <ArrowUpLeft className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}

                {msg.media && (
                  <ChatMediaBubble
                    media={msg.media}
                    isMine={isMine}
                    onOpenImage={onOpenImage}
                    onTapFeedback={onTapFeedback}
                  />
                )}

                {(!msg.media || msg.text !== getMediaAttachmentFallbackText(msg.media)) && (
                  <span>{msg.text}</span>
                )}
              </div>

              <div className="mt-1 px-1 flex flex-wrap items-center gap-1 text-[11px] font-semibold text-[#5E364A] tabular-nums-ar">
                <span>{isMine ? myDisplayName : msg.senderName}</span>
                <span>·</span>
                <span>{formatMessageTime(msg.createdAt)}</span>

                {!isMine && onToggleLikeMessage && (
                  <button
                    type="button"
                    onClick={() => {
                      onTapFeedback?.();
                      onToggleLikeMessage(msg.id);
                    }}
                    aria-pressed={isLikedByMe}
                    aria-label={
                      isLikedByMe
                        ? 'إلغاء الإعجاب بهذه الرسالة'
                        : 'إبداء إعجاب بهذه الرسالة'
                    }
                    className={`min-w-[44px] min-h-[44px] -my-2.5 px-1.5 rounded-full inline-flex items-center justify-center gap-1 transition-[color,transform] duration-150 cursor-pointer active:scale-90 ${
                      isLikedByMe
                        ? 'text-[#D6286C]'
                        : 'text-[#8E5670] hover:text-[#D6286C]'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        isLikedByMe
                          ? `fill-[#D6286C] ${motionEnabled ? 'ad-anim-scale-in' : ''}`
                          : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                )}

                {isMine && isLikedByPartner && (
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#FFE9F1] border border-[#F1AFC8] text-[#B41957] text-[10px] font-bold"
                    aria-label={isHusband ? `أعجبت ${partnerTitle} بهذه الرسالة` : `أعجب ${partnerTitle} بهذه الرسالة`}
                  >
                    <Heart className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                    <span>{isHusband ? `أعجبت ${partnerTitle}` : `أعجب ${partnerTitle}`}</span>
                  </span>
                )}

                {onReplyMessage && (
                  <button
                    type="button"
                    onClick={() => {
                      onTapFeedback?.();
                      const replyExcerpt =
                        msg.text || (msg.media ? getMediaAttachmentFallbackText(msg.media) : '');
                      onReplyMessage({
                        messageId: msg.id,
                        senderName: isMine ? myDisplayName : msg.senderName,
                        excerpt: replyExcerpt.slice(0, 120),
                      });
                    }}
                    aria-label="الرد على هذه الرسالة"
                    className="min-w-[44px] min-h-[44px] -my-2.5 px-1.5 rounded-full inline-flex items-center justify-center text-[#8E5670] hover:text-[#360D21] cursor-pointer active:scale-90"
                  >
                    <Reply className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}

                {onSaveMessageAsMemory && (
                  <button
                    type="button"
                    onClick={() => {
                      onTapFeedback?.();
                      onSaveMessageAsMemory(msg);
                    }}
                    aria-pressed={isSavedAsMemory}
                    aria-label={
                      isSavedAsMemory
                        ? 'محفوظة في الذكريات — اضغط لإلغاء التوثيق'
                        : 'توثيق هذه الرسالة كذكرى خاصة'
                    }
                    className={`min-w-[44px] min-h-[44px] -my-2.5 px-1.5 rounded-full inline-flex items-center justify-center gap-0.5 cursor-pointer active:scale-90 transition-colors ${
                      isSavedAsMemory
                        ? 'text-[#D6286C]'
                        : 'text-[#8E5670] hover:text-[#D6286C]'
                    }`}
                  >
                    {isSavedAsMemory ? (
                      <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}

                {isMine && (
                  <span className="inline-flex items-center gap-1 text-[#9E194D]">
                    {failedSet.has(msg.id) && onRetryCloudMessage ? (
                      <button
                        type="button"
                        onClick={() => {
                          onTapFeedback?.();
                          onRetryCloudMessage(msg.id);
                        }}
                        aria-label="إعادة محاولة إرسال الرسالة"
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 ad-cut-chip bg-[#FFF0F4] border border-[#E89CB7] text-[10.5px] font-bold text-[#B92859] hover:bg-[#FADCE7] active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>تعذّر الإرسال · إعادة</span>
                      </button>
                    ) : msg.deliveredVia === 'hybrid' ? (
                      <span
                        className="inline-flex items-center gap-0.5"
                        title="وصلت عبر البلوتوث والسحابة"
                        aria-label="وصلت عبر البلوتوث والسحابة"
                      >
                        <Bluetooth className="w-3.5 h-3.5" aria-hidden="true" />
                        <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    ) : msg.deliveredVia === 'nearby' ? (
                      <span title="وصلت عبر الاتصال القريب" aria-label="وصلت عبر الاتصال القريب">
                        <Bluetooth className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    ) : msg.deliveredVia === 'cloud' ? (
                      <span title="وصلت عبر السحابة المشفّرة" aria-label="وصلت عبر السحابة المشفّرة">
                        <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    ) : (msg.pendingCloudUpload && canQueueCloudDelivery) ||
                      (msg.pendingNearbyAck && isNearbyConnected) ? (
                      <span
                        className="inline-flex items-center gap-0.5 text-[#5E364A]"
                        title="بانتظار الإرسال"
                        aria-label="بانتظار الإرسال"
                      >
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 ad-cut-chip bg-[#FFF7FA] border border-[#F1AFC8] text-[#9E194D]"
                        title="محفوظة محلياً فقط — اربط الهاتفين للإرسال"
                        aria-label="محفوظة محلياً فقط"
                      >
                        <Smartphone className="w-3 h-3 text-[#C23B72]" aria-hidden="true" />
                        <span className="text-[10.5px]">محلي فقط</span>
                      </span>
                    )}
                  </span>
                )}
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </>
  );
});

export function ChatRoomScreen({
  progress,
  messages,
  nearbyStatus,
  nearbyPeerName,
  cloudStatus,
  isCloudLinked,
  cloudPartnerJoined = false,
  cloudAutoSyncEnabled = true,
  isOnline,
  draftValue,
  onDraftChange,
  prefillDraft = null,
  pendingAttachment = null,
  onClearPendingAttachment,
  replyingTo = null,
  onSetReplyingTo,
  contextWhispers = [],
  failedCloudChatIds = [],
  hasMoreOlderMessages = false,
  isLoadingOlderMessages = false,
  onLoadOlderMessages,
  onRetryCloudMessage,
  onPrefillConsumed,
  onSendMessage,
  onToggleLikeMessage,
  onOpenCardRef,
  onSaveMessageAsMemory,
  onClearChat,
  onOpenSyncModal,
  onTapFeedback,
  motionEnabled,
  transitionClassName = 'ad-anim-screen-curtain',
}: ChatRoomScreenProps) {
  const [internalDraft, setInternalDraft] = useState('');
  const draft = draftValue !== undefined ? draftValue : internalDraft;
  const setDraft = (next: string) => {
    if (onDraftChange) {
      onDraftChange(next);
    } else {
      setInternalDraft(next);
    }
  };
  const [confirmClear, setConfirmClear] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [clearNotice, setClearNotice] = useState<string | null>(null);
  const [showWhisperPicker, setShowWhisperPicker] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [pendingMedia, setPendingMedia] = useState<ChatMediaAttachment | null>(null);
  const [isProcessingMedia, setIsProcessingMedia] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [activeLightboxMedia, setActiveLightboxMedia] = useState<ChatMediaAttachment | null>(null);
  const [pendingWhisperConflict, setPendingWhisperConflict] = useState<string | null>(null);
  const [showDeliveryLegend, setShowDeliveryLegend] = useState(false);
  const [dismissedLocalNotice, setDismissedLocalNotice] = useState(false);
  const [showScrollToLatest, setShowScrollToLatest] = useState(false);
  const messagesViewportRef = useRef<HTMLDivElement | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const composerAreaRef = useRef<HTMLFormElement | null>(null);
  const clearNoticeTimerRef = useRef<number | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hasNativeNearby = useHasNativeNearby();
  const isHusband = progress.role === 'husband';
  const quickWhispers = getQuickWhispers(progress.role, contextWhispers);
  const isNearbyConnected = nearbyStatus === 'connected';
  const isCloudLive =
    isCloudLinked &&
    isOnline &&
    progress.settings.cloudAutoSyncEnabled &&
    cloudStatus !== 'signed-out' &&
    cloudStatus !== 'unlinked';

  const partnerTitle =
    nearbyPeerName ||
    progress.partnerSnapshot.partnerName ||
    (progress.role === 'husband' ? 'الشريكة' : 'الشريك');

  const lastMessageId = messages.length > 0 ? messages[messages.length - 1]?.id ?? null : null;
  const didInitialScrollRef = useRef(false);
  const prevLastMessageIdRef = useRef<string | null>(null);

  useEffect(() => {
    const shouldScrollToBottom =
      !didInitialScrollRef.current ||
      showWhisperPicker ||
      (lastMessageId !== null && lastMessageId !== prevLastMessageIdRef.current);

    didInitialScrollRef.current = true;
    prevLastMessageIdRef.current = lastMessageId;

    if (!shouldScrollToBottom) return;
    const viewport = messagesViewportRef.current;
    if (viewport) {
      viewport.scrollTo({
        top: viewport.scrollHeight,
        behavior: motionEnabled ? 'smooth' : 'auto',
      });
    }
  }, [lastMessageId, showWhisperPicker, motionEnabled]);

  useEffect(() => {
    if (!confirmClear && !showWhisperPicker && !showAttachMenu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmClear(false);
        setShowWhisperPicker(false);
        setShowAttachMenu(false);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (confirmClear && headerRef.current && !headerRef.current.contains(target)) {
        setConfirmClear(false);
      }
      if (
        (showWhisperPicker || showAttachMenu) &&
        composerAreaRef.current &&
        !composerAreaRef.current.contains(target)
      ) {
        setShowWhisperPicker(false);
        setShowAttachMenu(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [confirmClear, showWhisperPicker, showAttachMenu]);

  useEffect(() => {
    if (!prefillDraft) return;
    setDraft(prefillDraft);
    onPrefillConsumed?.();
    window.setTimeout(() => {
      composerRef.current?.focus();
    }, 60);
  }, [prefillDraft, onPrefillConsumed]);

  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    if (!draft) {
      el.style.height = '44px';
      return;
    }
    const rafId = window.requestAnimationFrame(() => {
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 110)}px`;
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [draft]);

  const handlePickQuickWhisper = (whisper: string) => {
    onTapFeedback?.();
    const trimmedDraft = draft.trim();
    if (trimmedDraft.length > 0 && trimmedDraft !== whisper.trim()) {
      setPendingWhisperConflict(whisper);
      return;
    }
    setPendingWhisperConflict(null);
    setDraft(whisper);
    setShowWhisperPicker(false);
    window.setTimeout(() => {
      composerRef.current?.focus();
    }, 0);
  };

  const handleViewportScroll = () => {
    const el = messagesViewportRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollToLatest(distanceFromBottom > 120);
  };

  const scrollToLatest = () => {
    onTapFeedback?.();
    const viewport = messagesViewportRef.current;
    if (viewport) {
      viewport.scrollTo({
        top: viewport.scrollHeight,
        behavior: motionEnabled ? 'smooth' : 'auto',
      });
    }
    setShowScrollToLatest(false);
  };

  const handleFileInputChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    mode: 'image' | 'audio' | 'file'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setShowAttachMenu(false);
    setShowWhisperPicker(false);
    setMediaError(null);
    setIsProcessingMedia(true);
    try {
      const prepared =
        mode === 'image'
          ? await prepareImageAttachment(file)
          : await prepareGenericFileAttachment(file);
      setPendingMedia(prepared);
      window.setTimeout(() => composerRef.current?.focus(), 0);
    } catch (err) {
      setMediaError(
        err instanceof Error ? err.message : 'تعذّر تجهيز الملف المختار؛ يرجى اختيار ملف آخر.'
      );
    } finally {
      setIsProcessingMedia(false);
    }
  };

  const handleSendVoiceImmediately = (attachment: ChatMediaAttachment) => {
    onTapFeedback?.();
    const clean = draft.trim();
    const textToSend = clean || getMediaAttachmentFallbackText(attachment);
    onSendMessage(textToSend, {
      cardRef: pendingAttachment ?? undefined,
      replyTo: replyingTo ?? undefined,
      media: attachment,
    });
    if (clean) setDraft('');
    setPendingMedia(null);
    setIsRecordingVoice(false);
    setMediaError(null);
    setShowAttachMenu(false);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = draft.trim();
    if (!clean && !pendingAttachment && !pendingMedia) return;
    onTapFeedback?.();
    const textToSend =
      clean ||
      (pendingMedia
        ? getMediaAttachmentFallbackText(pendingMedia)
        : pendingAttachment
          ? getCardAttachmentFallbackText(pendingAttachment)
          : '');
    onSendMessage(textToSend, {
      cardRef: pendingAttachment ?? undefined,
      replyTo: replyingTo ?? undefined,
      media: pendingMedia ?? undefined,
    });
    setDraft('');
    setPendingMedia(null);
    setMediaError(null);
    setPendingWhisperConflict(null);
    setShowWhisperPicker(false);
    setShowAttachMenu(false);
  };

  useEffect(() => {
    return () => {
      if (clearNoticeTimerRef.current !== null) {
        window.clearTimeout(clearNoticeTimerRef.current);
      }
    };
  }, []);

  const handleConfirmClear = async () => {
    onTapFeedback?.();
    setIsClearing(true);
    try {
      const outcome = await onClearChat();
      setConfirmClear(false);
      const noticeText =
        outcome === 'cleared-all'
          ? 'تم مسح المحادثة محلياً وسحابياً'
          : outcome === 'cleared-local-queued'
            ? 'تم مسح المحادثة محلياً؛ سيُطبَّق المسح على السحابة فور توفر الإنترنت'
            : 'تم مسح المحادثة من هذا الجهاز';
      setClearNotice(noticeText);
      if (clearNoticeTimerRef.current !== null) {
        window.clearTimeout(clearNoticeTimerRef.current);
      }
      clearNoticeTimerRef.current = window.setTimeout(() => {
        setClearNotice(null);
      }, 3200);
    } finally {
      setIsClearing(false);
    }
  };

  const channelSummary =
    isNearbyConnected && isCloudLive
      ? 'متصل بالبلوتوث والإنترنت معاً'
      : isNearbyConnected
        ? 'متصل بالبلوتوث / Wi-Fi Direct'
        : isCloudLive && cloudPartnerJoined
          ? 'متصل سحابياً بتشفير خاص'
          : isCloudLive && !cloudPartnerJoined
            ? isHusband
              ? 'خزنة مشفّرة · بانتظار الشريكة'
              : 'خزنة مشفّرة · بانتظار الشريك'
            : isCloudLinked && !isOnline
              ? 'دون إنترنت · الإرسال تلقائياً عند العودة'
              : hasNativeNearby
                ? 'جاهز للربط القريب أو السحابي'
                : 'جاهز للربط السحابي بين الهاتفين';

  return (
    <section
      className={`relative flex-1 min-h-0 flex flex-col overflow-hidden ${
        motionEnabled ? transitionClassName : ''
      }`}
      aria-label="غرفة الدردشة الحية"
    >
      {/* Compact Editorial Masthead Header */}
      <header
        ref={headerRef}
        className="shrink-0 px-3 sm:px-4 pt-safe pb-1.5 bg-gradient-to-b from-[#FFF9FB]/92 to-transparent"
      >
        <div className="grid grid-cols-[minmax(7.5rem,1fr)_auto_minmax(7.5rem,1fr)] items-center gap-1 min-h-[44px]">
          <button
            type="button"
            disabled={messages.length === 0 || isClearing}
            onClick={() => {
              onTapFeedback?.();
              setConfirmClear((prev) => !prev);
            }}
            aria-label="مسح سجل المحادثة"
            className="justify-self-start min-w-[44px] min-h-[44px] rounded-full ad-surface-porcelain border border-[#F1AFC8] flex items-center justify-center text-[#8E184B] cursor-pointer hover:bg-[#FCEEF3] active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed shrink-0 transition-[background-color,transform] duration-150"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="min-w-0 flex items-center justify-center">
            <BrandMark />
          </div>

          <span className="justify-self-end" aria-hidden="true" />
        </div>

        {/* Single Hairline Partner & Encrypted Channel Summary */}
        <div className="mt-1.5 pt-1.5 border-t border-[#F1AFC8]/60 flex items-center justify-between gap-2 text-[11px] font-semibold text-[#5E364A]">
          <span className="flex items-center gap-1.5 min-w-0 truncate">
            <span className="font-bold text-[#360D21] shrink-0 truncate max-w-[44%]">
              دردشة مع {partnerTitle}
            </span>
            <span className="text-[#D6286C]/65 shrink-0" aria-hidden="true">·</span>
            <ShieldCheck className="w-3.5 h-3.5 text-[#D6286C] shrink-0" aria-hidden="true" />
            <span className="truncate">{channelSummary}</span>
          </span>
          <span className="flex items-center gap-1.5 text-[#5E364A] shrink-0">
            <Lock className="w-3 h-3 text-[#D6286C]" aria-hidden="true" />
            <span>مشفّر</span>
            <button
              type="button"
              onClick={() => {
                onTapFeedback?.();
                setShowDeliveryLegend((prev) => !prev);
              }}
              aria-label="دليل رموز حالة التسليم"
              aria-expanded={showDeliveryLegend}
              className="w-6 h-6 rounded-full flex items-center justify-center text-[#9E194D] hover:bg-[#FCEEF3] cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </span>
        </div>

        {showDeliveryLegend && (
          <div
            role="note"
            className={`mt-1.5 ad-cut-tile ad-surface-porcelain-soft border border-[#F1AFC8] px-3 py-2 grid grid-cols-2 gap-1.5 text-[10.5px] font-semibold text-[#5E364A] ${
              motionEnabled ? 'ad-anim-drawer' : ''
            }`}
          >
            <span className="flex items-center gap-1">
              <Bluetooth className="w-3 h-3 text-[#D6286C] shrink-0" aria-hidden="true" />
              <span>وصلت عبر البلوتوث</span>
            </span>
            <span className="flex items-center gap-1">
              <Cloud className="w-3 h-3 text-[#D6286C] shrink-0" aria-hidden="true" />
              <span>وصلت عبر السحابة</span>
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-[#5E364A] shrink-0" aria-hidden="true" />
              <span>معلّقة للرفع التلقائي</span>
            </span>
            <span className="flex items-center gap-1">
              <Smartphone className="w-3 h-3 text-[#5E364A] shrink-0" aria-hidden="true" />
              <span>محفوظة محلياً فقط</span>
            </span>
          </div>
        )}

        {confirmClear && (
          <InlineConfirmBox
            variant="destructive"
            className="mt-2 shadow-sm"
            busy={isClearing}
            message={
              isHusband
                ? 'سيتم مسح رسائل هذه المحادثة من الجهازين (محلياً وسحابياً). هل تودّ المتابعة؟'
                : 'سيتم مسح رسائل هذه المحادثة من الجهازين (محلياً وسحابياً). هل تودّين المتابعة؟'
            }
            confirmLabel={isClearing ? 'جارٍ المسح...' : 'تأكيد المسح'}
            cancelLabel="تراجع"
            onConfirm={() => void handleConfirmClear()}
            onCancel={() => setConfirmClear(false)}
          />
        )}

        {clearNotice && (
          <div
            role="status"
            aria-live="polite"
            className={`mt-2 ad-cut-tile bg-[#FFF6F9] border border-[#D6286C]/35 px-3 py-2 flex items-center justify-center gap-1.5 text-[11.5px] font-bold text-[#360D21] shadow-xs ${
              motionEnabled ? 'ad-anim-toast-in' : ''
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-[#D6286C] shrink-0" aria-hidden="true" />
            <span>{clearNotice}</span>
          </div>
        )}
      </header>

      {/* Scrollable Messages Viewport */}
      <div
        ref={messagesViewportRef}
        onScroll={handleViewportScroll}
        className="relative flex-1 min-h-0 overflow-y-auto ad-no-scrollbar px-4 py-2 flex flex-col gap-2.5"
      >
        {messages.length === 0 ? (
          <div className="my-auto ad-cut-card ad-surface-porcelain border border-[#F1AFC8] p-4 flex flex-col items-center text-center gap-2.5 shadow-[0_14px_34px_rgba(180,34,106,0.1),inset_0_1px_0_rgba(255,255,255,0.96)]">
            <span className="w-11 h-11 rounded-full bg-gradient-to-br from-white to-[#FFE2ED] border border-[#E88FB2] flex items-center justify-center text-[#D6286C] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_10px_rgba(214,40,108,0.12)]">
              <MessageCircleHeart className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h1 className="font-display-ar text-lg font-bold text-[#360D21]">
                مساحة همس خاصة بكما
              </h1>
              <p className="text-xs text-[#5E364A] leading-relaxed max-w-[30ch]">
                {hasNativeNearby
                  ? 'تعمل تلقائياً عبر البلوتوث وWi-Fi Direct في وضع عدم الاتصال، وعبر السحابة المشفّرة عند توفر الإنترنت.'
                  : 'مساحة همس خاصة ومشفّرة بين الزوجين تتزامن لحظياً عبر السحابة عند الربط بين الهاتفين.'}
              </p>
            </div>

            <div className="w-28">
              <RoseDivider color="#D6286C" />
            </div>

            <div className="w-full flex flex-col gap-1.5 pt-1">
              {quickWhispers.map((whisper) => (
                <button
                  key={whisper}
                  type="button"
                  onClick={() => handlePickQuickWhisper(whisper)}
                  className="w-full min-h-[44px] px-3 py-2 ad-cut-chip ad-surface-blush border border-[#F1AFC8] text-xs font-semibold text-[#360D21] hover:border-[#D6286C] active:scale-[0.98] transition-[border-color,transform] duration-150 cursor-pointer text-right"
                >
                  «{whisper}»
                </button>
              ))}
            </div>

            {!isNearbyConnected && !isCloudLinked && (
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  onOpenSyncModal();
                }}
                className="w-full min-h-[44px] mt-1 ad-cut-tile bg-gradient-to-b from-[#D6286C] to-[#AD1A54] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-95 active:scale-[0.98] transition-[transform,filter] duration-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_8px_18px_rgba(214,40,108,0.24)]"
              >
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إعداد الربط بين الهاتفين الآن</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {hasMoreOlderMessages && onLoadOlderMessages && (
              <div className="flex justify-center pb-1">
                <button
                  type="button"
                  disabled={isLoadingOlderMessages}
                  onClick={() => {
                    onTapFeedback?.();
                    onLoadOlderMessages();
                  }}
                  className="min-h-[44px] px-4 ad-cut-chip ad-surface-porcelain border border-[#EFCBD7] hover:border-[#D6286C] text-xs font-bold text-[#7B1E48] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer active:scale-[0.98] transition-[border-color,transform] duration-150"
                >
                  {isLoadingOlderMessages ? 'جارٍ تحميل الرسائل الأقدم...' : 'تحميل رسائل أقدم'}
                </button>
              </div>
            )}
            <ChatMessageList
              messages={messages}
              role={progress.role}
              partnerTitle={partnerTitle}
              likesMap={progress.chatMessageLikes ?? {}}
              specialMemories={progress.specialMemories ?? []}
              failedCloudChatIds={failedCloudChatIds}
              canQueueCloudDelivery={isCloudLinked && cloudAutoSyncEnabled}
              isNearbyConnected={isNearbyConnected}
              motionEnabled={motionEnabled}
              onToggleLikeMessage={onToggleLikeMessage}
              onReplyMessage={(reply) => {
                onSetReplyingTo?.(reply);
                window.setTimeout(() => composerRef.current?.focus(), 0);
              }}
              onOpenCardRef={onOpenCardRef}
              onOpenImage={(media) => setActiveLightboxMedia(media)}
              onSaveMessageAsMemory={onSaveMessageAsMemory}
              onRetryCloudMessage={onRetryCloudMessage}
              onTapFeedback={onTapFeedback}
            />
          </>
        )}
        <div ref={listEndRef} />

        {showScrollToLatest && messages.length > 0 && (
          <button
            type="button"
            onClick={scrollToLatest}
            aria-label="الانتقال إلى أحدث رسالة"
            className="sticky bottom-2 self-center min-h-[44px] px-3.5 rounded-full bg-white/95 border border-[#E8AFC3] text-[#9E194D] text-[11px] font-bold flex items-center gap-1.5 shadow-[0_8px_20px_rgba(148,22,74,0.18)] cursor-pointer hover:border-[#D6286C] active:scale-95 transition-[transform,border-color] duration-150"
          >
            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>أحدث رسالة</span>
          </button>
        )}
      </div>

      {/* Bottom Message Composer — pb-nav-dock clears BottomNavDock 14px protruding crown rose */}
      <form
        ref={composerAreaRef}
        onSubmit={handleSubmit}
        className="relative z-10 [transform:translateZ(0)] shrink-0 px-3 sm:px-4 pt-2 pb-nav-dock bg-gradient-to-t from-[#FFEBF2] via-[#FFF8FB]/96 to-transparent border-t border-[#F1AFC8]/75 shadow-[0_-8px_20px_rgba(255,233,241,0.7)]"
      >
        {messages.length > 0 && !isNearbyConnected && !isCloudLinked && !dismissedLocalNotice && (
          <div className="mb-2 ad-cut-tile bg-[#FFF4F8] border border-[#E8AFC3] ps-2.5 pe-1 py-1 flex items-center justify-between gap-2 text-[11px] font-semibold text-[#5E364A]">
            <span className="truncate">الرسائل محفوظة على هذا الجهاز فقط</span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  onOpenSyncModal();
                }}
                className="min-h-[44px] px-3 ad-cut-chip bg-[#D6286C] text-white text-[11px] font-bold cursor-pointer hover:brightness-95"
              >
                ربط الآن
              </button>
              <button
                type="button"
                onClick={() => setDismissedLocalNotice(true)}
                aria-label="إخفاء تنبيه الحفظ المحلي"
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#8E184B] hover:bg-[#FADCE7] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {pendingAttachment && (
          <div
            role="note"
            aria-label="بطاقة مرفقة للرسالة"
            className="mb-2 ad-cut-tile ad-surface-porcelain border border-[#F1AFC8] ps-3 pe-1 py-1.5 flex items-center justify-between gap-2 text-right shadow-xs"
          >
            <div className="min-w-0 flex-1">
              <span className="text-[10.5px] font-bold text-[#9E194D] flex items-center gap-1">
                <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{CARD_KIND_LABELS[pendingAttachment.kind]} مرفقة</span>
                {pendingAttachment.badge && (
                  <span className="truncate text-[#5E364A] font-semibold">
                    · {pendingAttachment.badge}
                  </span>
                )}
              </span>
              <p className="font-display-ar text-xs font-bold text-[#360D21] truncate">
                {pendingAttachment.title}
              </p>
              {pendingAttachment.subtitle && (
                <p className="text-[11px] text-[#5E364A] truncate">
                  {pendingAttachment.subtitle}
                </p>
              )}
            </div>
            {onClearPendingAttachment && (
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  onClearPendingAttachment();
                }}
                aria-label="إزالة البطاقة المرفقة"
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#8E184B] hover:bg-[#FADCE7] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {replyingTo && (
          <div
            role="note"
            aria-label="رد على رسالة"
            className="mb-2 ad-cut-tile bg-[#FFF4F8] border border-[#E8AFC3] border-r-4 border-r-[#D6286C] ps-3 pe-1 py-1.5 flex items-center justify-between gap-2 text-right"
          >
            <div className="min-w-0 flex-1">
              <span className="block text-[10.5px] font-bold text-[#9E194D]">
                {replyingTo.senderName === 'أنتِ'
                  ? 'رد على رسالتكِ'
                  : replyingTo.senderName === 'أنت'
                    ? 'رد على رسالتك'
                    : `رد على ${replyingTo.senderName}`}
              </span>
              <p className="text-[11px] text-[#360D21] truncate">{replyingTo.excerpt}</p>
            </div>
            {onSetReplyingTo && (
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  onSetReplyingTo(null);
                }}
                aria-label="إلغاء الرد"
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#8E184B] hover:bg-[#FADCE7] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {pendingWhisperConflict && (
          <div
            role="alertdialog"
            aria-label="مسودة رسالة غير مرسلة"
            className="mb-2 ad-cut-tile bg-white border border-[#D6286C]/45 p-2.5 flex flex-col gap-2 text-right shadow-xs"
          >
            <p className="text-[11px] font-bold text-[#360D21]">
              توجد مسودة حالية في صندوق الكتابة — هل تريد استبدالها أم الإضافة عليها؟
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  setDraft(pendingWhisperConflict);
                  setPendingWhisperConflict(null);
                  setShowWhisperPicker(false);
                  composerRef.current?.focus();
                }}
                className="min-h-[44px] px-2 ad-cut-chip bg-[#D6286C] text-white text-[11px] font-bold cursor-pointer"
              >
                استبدال
              </button>
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  setDraft(`${draft.trim()} ${pendingWhisperConflict}`);
                  setPendingWhisperConflict(null);
                  setShowWhisperPicker(false);
                  composerRef.current?.focus();
                }}
                className="min-h-[44px] px-2 ad-cut-chip ad-surface-blush border border-[#E8AFC3] text-[#360D21] text-[11px] font-bold cursor-pointer"
              >
                إضافة للنص
              </button>
              <button
                type="button"
                onClick={() => setPendingWhisperConflict(null)}
                className="min-h-[44px] px-2 ad-cut-chip ad-surface-porcelain-soft border border-[#EFCBD7] text-[#5E364A] text-[11px] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}

        {mediaError && (
          <div
            role="alert"
            className="mb-2 ad-cut-tile bg-[#FFF0F4] border border-[#D6286C]/45 ps-3 pe-1 py-1.5 flex items-center justify-between gap-2 text-right text-[11px] font-bold text-[#9E194D]"
          >
            <span className="flex-1">{mediaError}</span>
            <button
              type="button"
              onClick={() => setMediaError(null)}
              aria-label="إغلاق تنبيه المرفق"
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#9E194D] hover:bg-[#FADCE7] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {isProcessingMedia && (
          <div
            role="status"
            aria-live="polite"
            className="mb-2 ad-cut-tile bg-[#FFF7FA] border border-[#F1AFC8] px-3 py-2 text-[11px] font-bold text-[#7B1E48] text-center"
          >
            جارٍ تجهيز وضغط المرفق للمزامنة الآمنة...
          </div>
        )}

        {pendingMedia && (
          <PendingMediaPreview
            media={pendingMedia}
            onClear={() => setPendingMedia(null)}
            onTapFeedback={onTapFeedback}
          />
        )}

        {isRecordingVoice && (
          <VoiceRecorderBar
            isHusband={isHusband}
            motionEnabled={motionEnabled}
            onRecordedAttachment={(attachment) => {
              setPendingMedia(attachment);
              setIsRecordingVoice(false);
              window.setTimeout(() => composerRef.current?.focus(), 0);
            }}
            onSendRecordedImmediately={handleSendVoiceImmediately}
            onCancel={() => setIsRecordingVoice(false)}
            onError={(msg) => setMediaError(msg)}
            onTapFeedback={onTapFeedback}
          />
        )}

        {showAttachMenu && !isRecordingVoice && (
          <div
            role="region"
            aria-label="خيارات إرفاق الوسائط والملفات"
            className={`mb-2 grid grid-cols-4 gap-1.5 ${motionEnabled ? 'ad-anim-drawer' : ''}`}
          >
            <button
              type="button"
              onClick={() => {
                onTapFeedback?.();
                imageInputRef.current?.click();
              }}
              className="min-h-[54px] px-1.5 py-2 ad-cut-tile ad-surface-porcelain border border-[#E8AFC3] hover:border-[#D6286C] text-[#360D21] flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95"
            >
              <ImageIcon className="w-4 h-4 text-[#D6286C]" aria-hidden="true" />
              <span className="text-[11px] font-bold">صورة</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onTapFeedback?.();
                fileInputRef.current?.click();
              }}
              className="min-h-[54px] px-1.5 py-2 ad-cut-tile ad-surface-porcelain border border-[#E8AFC3] hover:border-[#D6286C] text-[#360D21] flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95"
            >
              <FileText className="w-4 h-4 text-[#D6286C]" aria-hidden="true" />
              <span className="text-[11px] font-bold">ملف</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onTapFeedback?.();
                audioInputRef.current?.click();
              }}
              className="min-h-[54px] px-1.5 py-2 ad-cut-tile ad-surface-porcelain border border-[#E8AFC3] hover:border-[#D6286C] text-[#360D21] flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95"
            >
              <FileAudio className="w-4 h-4 text-[#D6286C]" aria-hidden="true" />
              <span className="text-[11px] font-bold">ملف صوتي</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onTapFeedback?.();
                setMediaError(null);
                setShowAttachMenu(false);
                setIsRecordingVoice(true);
              }}
              className="min-h-[54px] px-1.5 py-2 ad-cut-tile ad-surface-blush border border-[#E8AFC3] hover:border-[#D6286C] text-[#9E194D] flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95"
            >
              <Mic className="w-4 h-4 text-[#D6286C]" aria-hidden="true" />
              <span className="text-[11px] font-bold">تسجيل صوت</span>
            </button>
          </div>
        )}

        <input
          ref={imageInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          aria-label="اختيار صورة لإرسالها"
          className="sr-only"
          onChange={(e) => void handleFileInputChange(e, 'image')}
        />
        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*"
          aria-label="اختيار ملف صوتي لإرساله"
          className="sr-only"
          onChange={(e) => void handleFileInputChange(e, 'audio')}
        />
        <input
          ref={fileInputRef}
          type="file"
          aria-label="اختيار ملف لإرساله"
          className="sr-only"
          onChange={(e) => void handleFileInputChange(e, 'file')}
        />

        {messages.length > 0 && showWhisperPicker && (
          <div className={`mb-2 flex flex-col gap-1.5 ${motionEnabled ? 'ad-anim-drawer' : ''}`}>
            {quickWhispers.map((whisper) => (
              <button
                key={whisper}
                type="button"
                onClick={() => handlePickQuickWhisper(whisper)}
                className="w-full min-h-[44px] px-3 py-2 ad-cut-chip bg-white/95 border border-[#EFCBD7] text-[11px] font-semibold text-[#360D21] hover:border-[#D6286C] active:scale-[0.98] transition-[border-color,transform] duration-150 cursor-pointer text-right truncate"
              >
                «{whisper}»
              </button>
            ))}
          </div>
        )}

        <div className="flex items-end gap-1.5">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onTapFeedback?.();
                setShowAttachMenu(false);
                setShowWhisperPicker((prev) => !prev);
              }}
              aria-label="همسات سريعة مقترحة"
              aria-expanded={showWhisperPicker}
              className={`min-w-[44px] min-h-[44px] ad-cut-chip border flex items-center justify-center cursor-pointer active:scale-95 transition-[background-color,border-color,color,transform] duration-150 shrink-0 ${
                showWhisperPicker
                  ? 'bg-[#D6286C] border-[#D6286C] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.24)]'
                  : 'ad-surface-porcelain border-[#E8AFC3] text-[#D6286C] hover:bg-[#FCEEF3]'
              }`}
            >
              <WhisperPetalIcon className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            disabled={isProcessingMedia || isRecordingVoice}
            onClick={() => {
              onTapFeedback?.();
              setShowWhisperPicker(false);
              setShowAttachMenu((prev) => !prev);
            }}
            aria-label="إرفاق صورة أو ملف أو صوت"
            aria-expanded={showAttachMenu}
            className={`min-w-[44px] min-h-[44px] ad-cut-chip border flex items-center justify-center cursor-pointer active:scale-95 transition-[background-color,border-color,color,transform] duration-150 shrink-0 disabled:opacity-45 ${
              showAttachMenu
                ? 'bg-[#D6286C] border-[#D6286C] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.24)]'
                : 'ad-surface-porcelain border-[#E8AFC3] text-[#9E194D] hover:bg-[#FCEEF3]'
            }`}
          >
            <Paperclip className="w-4 h-4" aria-hidden="true" />
          </button>

          {!isRecordingVoice && !pendingMedia && !draft.trim() && (
            <button
              type="button"
              disabled={isProcessingMedia}
              onClick={() => {
                onTapFeedback?.();
                setMediaError(null);
                setShowAttachMenu(false);
                setShowWhisperPicker(false);
                setIsRecordingVoice(true);
              }}
              aria-label="تسجيل رسالة صوتية"
              className="min-w-[44px] min-h-[44px] ad-cut-chip ad-surface-porcelain border border-[#E8AFC3] text-[#D6286C] hover:bg-[#FCEEF3] flex items-center justify-center cursor-pointer active:scale-95 transition-[background-color,transform] duration-150 shrink-0 disabled:opacity-45"
            >
              <Mic className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          <label htmlFor="chat-composer-input" className="sr-only">
            {isHusband ? 'اكتب رسالتك هنا' : 'اكتبي رسالتكِ هنا'}
          </label>
          <textarea
            ref={composerRef}
            id="chat-composer-input"
            dir="rtl"
            rows={1}
            maxLength={1000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === 'Enter' &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing &&
                e.keyCode !== 229
              ) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder={
              pendingMedia
                ? isHusband
                  ? 'أضف تعليقاً على المرفق (أو أرسل مباشرة)...'
                  : 'أضيفي تعليقاً على المرفق (أو أرسلي مباشرة)...'
                : pendingAttachment
                  ? isHusband
                    ? 'أضف تعليقاً للبطاقة المرفقة (أو أرسل مباشرة)...'
                    : 'أضيفي تعليقاً للبطاقة المرفقة (أو أرسلي مباشرة)...'
                  : isHusband
                    ? 'اكتب همسة أو رسالة حية...'
                    : 'اكتبي همسة أو رسالة حية...'
            }
            className="flex-1 min-h-[44px] max-h-[110px] resize-none ad-cut-chip bg-white border border-[#E8AFC3] px-3 py-2.5 text-xs sm:text-[13px] text-[#360D21] placeholder:text-[#5E364A] focus:outline-none focus:border-[#D6286C] shadow-[inset_0_1px_2px_rgba(54,13,33,0.04)]"
          />
          <button
            type="submit"
            disabled={!draft.trim() && !pendingAttachment && !pendingMedia}
            aria-label="إرسال الرسالة"
            className="min-w-[44px] min-h-[44px] ad-cut-chip bg-gradient-to-br from-[#D6286C] to-[#AD1A54] text-white flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.26),0_6px_16px_rgba(214,40,108,0.28)] cursor-pointer hover:brightness-95 active:scale-[0.96] transition-[transform,filter,opacity] duration-150 disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
          >
            <Send className="w-4 h-4 -scale-x-100" aria-hidden="true" />
          </button>
        </div>

        {draft.length >= 850 && (
          <div className="mt-1 flex justify-end px-1">
            <span
              className={`text-[10.5px] font-bold tabular-nums-ar ${
                draft.length >= 970 ? 'text-[#A61B48]' : 'text-[#5E364A]'
              }`}
            >
              {toArabicDigits(draft.length)} / ١٠٠٠
            </span>
          </div>
        )}
      </form>

      <ChatImageLightbox
        media={activeLightboxMedia}
        onClose={() => setActiveLightboxMedia(null)}
        onTapFeedback={onTapFeedback}
      />
    </section>
  );
}
