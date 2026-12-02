import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  FileText,
  Image as ImageIcon,
  Mic,
  Pause,
  Play,
  Send,
  Square,
  Volume2,
  X,
  ZoomIn,
} from 'lucide-react';
import type { ChatMediaAttachment } from '../../data/types';
import { toArabicDigits } from '../../game/engine';
import {
  formatAudioDuration,
  formatMediaBytes,
  getFileExtension,
  MAX_VOICE_DURATION_SEC,
  pickSupportedAudioRecorderMime,
  prepareAudioBlobAttachment,
  triggerSafeMediaDownload,
} from '../../utils/chatMedia';

let activeAudioElement: HTMLAudioElement | null = null;
const activeAudioListeners = new Set<(el: HTMLAudioElement | null) => void>();

function notifyActiveAudio(el: HTMLAudioElement | null): void {
  if (activeAudioElement && activeAudioElement !== el) {
    try {
      activeAudioElement.pause();
    } catch {
      // Ignore pause errors
    }
  }
  activeAudioElement = el;
  for (const listener of activeAudioListeners) {
    listener(el);
  }
}

const SPEED_OPTIONS = [1, 1.5, 2] as const;

interface AudioMessagePlayerProps {
  media: ChatMediaAttachment;
  isMine: boolean;
  onTapFeedback?: () => void;
}

export function AudioMessagePlayer({
  media,
  isMine,
  onTapFeedback,
}: AudioMessagePlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(media.durationSec ?? 0);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [playbackError, setPlaybackError] = useState(false);

  const playbackRate = SPEED_OPTIONS[speedIdx];

  useEffect(() => {
    if (typeof media.durationSec === 'number' && media.durationSec > 0 && duration <= 0) {
      setDuration(media.durationSec);
    }
  }, [media.durationSec, duration]);

  useEffect(() => {
    const onGlobalChange = (el: HTMLAudioElement | null) => {
      if (el !== audioRef.current) {
        setIsPlaying(false);
      }
    };
    activeAudioListeners.add(onGlobalChange);
    return () => {
      activeAudioListeners.delete(onGlobalChange);
      if (activeAudioElement === audioRef.current) {
        activeAudioElement = null;
      }
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = playbackRate;
  }, [playbackRate]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !media.dataUrl) return;
    onTapFeedback?.();
    setPlaybackError(false);

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      if (activeAudioElement === audio) {
        notifyActiveAudio(null);
      }
      return;
    }

    notifyActiveAudio(audio);
    audio.playbackRate = playbackRate;
    void audio
      .play()
      .then(() => {
        setIsPlaying(true);
      })
      .catch(() => {
        setIsPlaying(false);
        setPlaybackError(true);
      });
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(e.target.value);
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(nextTime)) return;
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const cycleSpeed = () => {
    onTapFeedback?.();
    setSpeedIdx((prev) => (prev + 1) % SPEED_OPTIONS.length);
  };

  const effectiveDuration = duration > 0 ? duration : media.durationSec ?? 0;
  const progressRatio =
    effectiveDuration > 0 ? Math.min(1, Math.max(0, currentTime / effectiveDuration)) : 0;

  return (
    <div
      className={`min-w-[225px] max-w-[290px] rounded-xl p-2 border flex flex-col gap-1.5 ${
        isMine
          ? 'bg-white/14 border-white/25 text-white'
          : 'bg-[#FFF5F9] border-[#F1AFC8] text-[#360D21]'
      }`}
    >
      {media.dataUrl && (
        <audio
          ref={audioRef}
          preload="metadata"
          src={media.dataUrl}
          onLoadedMetadata={() => {
            const audio = audioRef.current;
            if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
              setDuration(audio.duration);
            }
          }}
          onTimeUpdate={() => {
            const audio = audioRef.current;
            if (audio) {
              setCurrentTime(audio.currentTime);
            }
          }}
          onEnded={() => {
            setIsPlaying(false);
            setCurrentTime(0);
            if (activeAudioElement === audioRef.current) {
              notifyActiveAudio(null);
            }
          }}
          onPause={() => {
            setIsPlaying(false);
          }}
          onError={() => {
            setIsPlaying(false);
            setPlaybackError(true);
          }}
        />
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!media.dataUrl}
          onClick={togglePlay}
          aria-label={isPlaying ? 'إيقاف الرسالة الصوتية' : 'تشغيل الرسالة الصوتية'}
          className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform disabled:opacity-45 disabled:cursor-not-allowed ${
            isMine
              ? 'bg-white text-[#9E194D] shadow-xs'
              : 'bg-gradient-to-br from-[#D6286C] to-[#AD1A54] text-white shadow-xs'
          }`}
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
          ) : (
            <Play className="w-4 h-4 fill-current -translate-x-0.5" aria-hidden="true" />
          )}
        </button>

        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <div className="flex items-center gap-1 h-4 px-0.5" aria-hidden="true">
            {[0.38, 0.72, 0.55, 0.94, 0.62, 0.85, 0.45, 0.9, 0.68, 0.52, 0.8, 0.42].map(
              (heightRatio, idx, arr) => {
                const filled = idx / arr.length <= progressRatio && (isPlaying || currentTime > 0);
                return (
                  <span
                    key={idx}
                    className={`flex-1 rounded-full transition-colors ${
                      filled
                        ? isMine
                          ? 'bg-white'
                          : 'bg-[#D6286C]'
                        : isMine
                          ? 'bg-white/35'
                          : 'bg-[#E8AFC3]'
                    }`}
                    style={{ height: `${Math.round(heightRatio * 100)}%` }}
                  />
                );
              }
            )}
          </div>
          <input
            type="range"
            min={0}
            max={effectiveDuration > 0 ? effectiveDuration : 1}
            step={0.1}
            value={Math.min(currentTime, effectiveDuration > 0 ? effectiveDuration : 1)}
            disabled={!media.dataUrl || effectiveDuration <= 0}
            onChange={handleSeek}
            aria-label="موضع التشغيل الصوتي"
            className={`w-full h-2 cursor-pointer accent-[#D6286C] ${
              isMine ? 'accent-white' : 'accent-[#D6286C]'
            }`}
          />
        </div>

        <button
          type="button"
          onClick={cycleSpeed}
          aria-label={`تغيير سرعة التشغيل (الحالية ${String(playbackRate).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)] ?? d)}×)`}
          className={`min-w-[44px] min-h-[44px] px-1.5 rounded-lg text-[10.5px] font-bold tabular-nums-ar shrink-0 cursor-pointer flex items-center justify-center ${
            isMine
              ? 'bg-white/18 text-white hover:bg-white/25'
              : 'bg-white border border-[#F1AFC8] text-[#9E194D] hover:border-[#D6286C]'
          }`}
        >
          {String(playbackRate).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)] ?? d)}×
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 text-[10.5px] font-semibold opacity-90 tabular-nums-ar px-0.5">
        <span className="flex items-center gap-1 min-w-0 truncate">
          <Volume2 className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>
            {media.dataUrl
              ? playbackError
                ? 'تعذّر تشغيل هذا المقطع'
                : `${formatAudioDuration(currentTime)} / ${formatAudioDuration(effectiveDuration)}`
              : 'جارٍ تحميل الصوت...'}
          </span>
        </span>
        {media.dataUrl && (
          <button
            type="button"
            onClick={() => {
              onTapFeedback?.();
              triggerSafeMediaDownload(media);
            }}
            aria-label={`حفظ الملف الصوتي ${media.name}`}
            className={`min-w-[32px] min-h-[28px] px-1.5 rounded-md inline-flex items-center gap-1 text-[10px] font-bold cursor-pointer ${
              isMine ? 'hover:bg-white/20 text-white' : 'hover:bg-[#FCE8F0] text-[#9E194D]'
            }`}
          >
            <Download className="w-3 h-3" aria-hidden="true" />
            <span>حفظ</span>
          </button>
        )}
      </div>
    </div>
  );
}

interface FileMessageCardProps {
  media: ChatMediaAttachment;
  isMine: boolean;
  onTapFeedback?: () => void;
}

export function FileMessageCard({ media, isMine, onTapFeedback }: FileMessageCardProps) {
  const ext = (getFileExtension(media.name) || 'FILE').toUpperCase().slice(0, 6);

  return (
    <div
      className={`min-w-[215px] max-w-[290px] rounded-xl p-2.5 border flex items-center gap-2.5 ${
        isMine
          ? 'bg-white/14 border-white/25 text-white'
          : 'bg-[#FFF5F9] border-[#F1AFC8] text-[#360D21]'
      }`}
    >
      <div
        className={`w-10 h-10 rounded-xl flex flex-col items-center justify-center shrink-0 font-bold ${
          isMine ? 'bg-white/20 text-white' : 'bg-[#FCE8F0] text-[#9E194D] border border-[#F1AFC8]'
        }`}
        aria-hidden="true"
      >
        <FileText className="w-4 h-4" />
        <span className="text-[8.5px] leading-none mt-0.5">{ext}</span>
      </div>

      <div className="min-w-0 flex-1 text-right">
        <p dir="auto" className="text-xs font-bold truncate">
          {media.name}
        </p>
        <p className="text-[10.5px] opacity-85 tabular-nums-ar mt-0.5">
          {formatMediaBytes(media.sizeBytes)}
          {!media.dataUrl ? ' · جارٍ الاسترجاع...' : ''}
        </p>
      </div>

      <button
        type="button"
        disabled={!media.dataUrl}
        onClick={() => {
          onTapFeedback?.();
          triggerSafeMediaDownload(media);
        }}
        aria-label={`تنزيل الملف ${media.name}`}
        className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform disabled:opacity-45 disabled:cursor-not-allowed ${
          isMine
            ? 'bg-white text-[#9E194D] hover:bg-[#FFF0F6]'
            : 'bg-white border border-[#F1AFC8] text-[#9E194D] hover:border-[#D6286C]'
        }`}
      >
        <Download className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}

interface ChatMediaBubbleProps {
  media: ChatMediaAttachment;
  isMine: boolean;
  onOpenImage?: (media: ChatMediaAttachment) => void;
  onTapFeedback?: () => void;
}

export function ChatMediaBubble({
  media,
  isMine,
  onOpenImage,
  onTapFeedback,
}: ChatMediaBubbleProps) {
  if (media.kind === 'image') {
    if (!media.dataUrl) {
      return (
        <div
          className={`rounded-xl px-3 py-2.5 border flex items-center gap-2 text-xs font-semibold ${
            isMine
              ? 'bg-white/14 border-white/25 text-white'
              : 'bg-[#FFF5F9] border-[#F1AFC8] text-[#5E364A]'
          }`}
        >
          <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="truncate">جارٍ استرجاع الصورة ({media.name})...</span>
        </div>
      );
    }

    return (
      <div className="relative group max-w-[245px]">
        <button
          type="button"
          onClick={() => {
            onTapFeedback?.();
            onOpenImage?.(media);
          }}
          aria-label={`عرض الصورة ${media.name} بالحجم الكامل`}
          className={`block w-full rounded-xl overflow-hidden border cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#D6286C] ${
            isMine ? 'border-white/30 bg-black/15' : 'border-[#F1AFC8] bg-[#FFF5F9]'
          }`}
        >
          <img
            src={media.dataUrl}
            alt={media.name}
            loading="lazy"
            className="w-full max-h-[250px] object-cover block"
          />
          <span
            className="absolute bottom-1.5 left-1.5 w-7 h-7 rounded-full bg-black/50 text-white flex items-center justify-center backdrop-blur-xs"
            aria-hidden="true"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </span>
        </button>
      </div>
    );
  }

  if (media.kind === 'audio') {
    return <AudioMessagePlayer media={media} isMine={isMine} onTapFeedback={onTapFeedback} />;
  }

  return <FileMessageCard media={media} isMine={isMine} onTapFeedback={onTapFeedback} />;
}

interface ChatImageLightboxProps {
  media: ChatMediaAttachment | null;
  onClose: () => void;
  onTapFeedback?: () => void;
}

export function ChatImageLightbox({
  media,
  onClose,
  onTapFeedback,
}: ChatImageLightboxProps) {
  useEffect(() => {
    if (!media) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [media, onClose]);

  if (!media || media.kind !== 'image' || !media.dataUrl) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`معاينة الصورة ${media.name}`}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#1B0510]/88 backdrop-blur-sm p-4 flex flex-col items-center justify-between gap-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg flex items-center justify-between gap-2 text-white"
      >
        <div className="min-w-0 flex-1 text-right">
          <p dir="auto" className="text-xs font-bold truncate">
            {media.name}
          </p>
          <p className="text-[11px] text-white/75 tabular-nums-ar">
            {formatMediaBytes(media.sizeBytes)}
            {media.width && media.height
              ? ` · ${toArabicDigits(media.width)}×${toArabicDigits(media.height)}`
              : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onTapFeedback?.();
              triggerSafeMediaDownload(media);
            }}
            aria-label="حفظ الصورة على الجهاز"
            className="min-h-[44px] px-3.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>حفظ</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onTapFeedback?.();
              onClose();
            }}
            aria-label="إغلاق معاينة الصورة"
            className="min-w-[44px] min-h-[44px] rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex-1 min-h-0 w-full max-w-lg flex items-center justify-center"
      >
        <img
          src={media.dataUrl}
          alt={media.name}
          className="max-w-full max-h-full rounded-2xl object-contain shadow-[0_20px_50px_rgba(0,0,0,0.45)]"
        />
      </div>
    </div>
  );
}

interface PendingMediaPreviewProps {
  media: ChatMediaAttachment;
  onClear: () => void;
  onTapFeedback?: () => void;
}

export function PendingMediaPreview({
  media,
  onClear,
  onTapFeedback,
}: PendingMediaPreviewProps) {
  return (
    <div
      role="note"
      aria-label="مرفق جاهز للإرسال"
      className="mb-2 ad-cut-tile ad-surface-porcelain border border-[#F1AFC8] ps-2.5 pe-1 py-1.5 flex items-center justify-between gap-2.5 text-right shadow-xs"
    >
      {media.kind === 'image' && (
        <>
          <img
            src={media.dataUrl}
            alt={media.name}
            className="w-12 h-12 rounded-xl object-cover border border-[#F1AFC8] shrink-0"
          />
          <div className="min-w-0 flex-1">
            <span className="block text-[10.5px] font-bold text-[#9E194D]">صورة جاهزة للإرسال</span>
            <p dir="auto" className="text-xs font-bold text-[#360D21] truncate">
              {media.name}
            </p>
            <p className="text-[10.5px] text-[#5E364A] tabular-nums-ar">
              {formatMediaBytes(media.sizeBytes)}
            </p>
          </div>
        </>
      )}

      {media.kind === 'audio' && (
        <div className="min-w-0 flex-1">
          <span className="block text-[10.5px] font-bold text-[#9E194D] mb-1">
            مقطع صوتي جاهز للإرسال
          </span>
          <AudioMessagePlayer media={media} isMine={false} onTapFeedback={onTapFeedback} />
        </div>
      )}

      {media.kind === 'file' && (
        <>
          <div className="w-11 h-11 rounded-xl bg-[#FCE8F0] border border-[#F1AFC8] text-[#9E194D] flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-[10.5px] font-bold text-[#9E194D]">ملف مرفق جاهز للإرسال</span>
            <p dir="auto" className="text-xs font-bold text-[#360D21] truncate">
              {media.name}
            </p>
            <p className="text-[10.5px] text-[#5E364A] tabular-nums-ar">
              {formatMediaBytes(media.sizeBytes)}
            </p>
          </div>
        </>
      )}

      <button
        type="button"
        onClick={() => {
          onTapFeedback?.();
          onClear();
        }}
        aria-label="إزالة المرفق الجاهز"
        className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#8E184B] hover:bg-[#FADCE7] cursor-pointer shrink-0"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}

interface VoiceRecorderBarProps {
  isHusband: boolean;
  motionEnabled: boolean;
  onRecordedAttachment: (attachment: ChatMediaAttachment) => void;
  onSendRecordedImmediately: (attachment: ChatMediaAttachment) => void;
  onCancel: () => void;
  onError: (msg: string) => void;
  onTapFeedback?: () => void;
}

export function VoiceRecorderBar({
  isHusband,
  motionEnabled,
  onRecordedAttachment,
  onSendRecordedImmediately,
  onCancel,
  onError,
  onTapFeedback,
}: VoiceRecorderBarProps) {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [levels, setLevels] = useState<number[]>(() => new Array(14).fill(0.25));

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const startedAtRef = useRef<number>(Date.now());
  const finishModeRef = useRef<'cancel' | 'preview' | 'send'>('preview');
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const onRecordedRef = useRef(onRecordedAttachment);
  onRecordedRef.current = onRecordedAttachment;
  const onSendNowRef = useRef(onSendRecordedImmediately);
  onSendNowRef.current = onSendRecordedImmediately;
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    let mounted = true;

    const cleanupMedia = () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
        streamRef.current = null;
      }
    };

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      onErrorRef.current('المتصفح أو الجهاز الحالي لا يدعم تسجيل الصوت مباشرة.');
      onCancelRef.current();
      return;
    }

    void navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        if (!mounted) {
          for (const t of stream.getTracks()) t.stop();
          return;
        }
        streamRef.current = stream;
        chunksRef.current = [];
        const mimeType = pickSupportedAudioRecorderMime();
        const recorderOptions: MediaRecorderOptions = {
          audioBitsPerSecond: 24_000,
          ...(mimeType ? { mimeType } : {}),
        };
        const recorder = new MediaRecorder(stream, recorderOptions);
        recorderRef.current = recorder;
        startedAtRef.current = Date.now();

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            chunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = () => {
          const mode = finishModeRef.current;
          const totalSec = Math.max(0.5, (Date.now() - startedAtRef.current) / 1000);
          const recordedType = recorder.mimeType || mimeType || 'audio/webm';
          const blob = new Blob(chunksRef.current, { type: recordedType });
          chunksRef.current = [];
          cleanupMedia();
          if (!mounted || mode === 'cancel') return;

          setIsFinalizing(true);
          void prepareAudioBlobAttachment(blob, totalSec)
            .then((attachment) => {
              if (!mounted) return;
              if (mode === 'send') {
                onSendNowRef.current(attachment);
              } else {
                onRecordedRef.current(attachment);
              }
            })
            .catch((err) => {
              if (!mounted) return;
              onErrorRef.current(
                err instanceof Error ? err.message : 'تعذّر تجهيز التسجيل الصوتي.'
              );
              onCancelRef.current();
            });
        };

        recorder.start(250);

        // Live audio level meter (best-effort)
        try {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (AudioCtx) {
            const ctx = new AudioCtx();
            audioCtxRef.current = ctx;
            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 64;
            source.connect(analyser);
            const bins = new Uint8Array(analyser.frequencyBinCount);
            let lastUpdate = 0;
            const tick = (ts: number) => {
              if (!mounted) return;
              if (ts - lastUpdate >= 70) {
                lastUpdate = ts;
                analyser.getByteFrequencyData(bins);
                const nextBars = Array.from({ length: 14 }, (_, idx) => {
                  const val = bins[idx % bins.length] ?? 0;
                  return Math.min(1, Math.max(0.18, val / 180));
                });
                setLevels(nextBars);
              }
              rafRef.current = window.requestAnimationFrame(tick);
            };
            rafRef.current = window.requestAnimationFrame(tick);
          }
        } catch {
          // AudioContext meter is purely cosmetic
        }
      })
      .catch((err) => {
        if (!mounted) return;
        cleanupMedia();
        const errName = err instanceof Error ? err.name : '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          onErrorRef.current('تم رفض إذن الميكروفون؛ يرجى السماح بالتسجيل من إعدادات المتصفح.');
        } else {
          onErrorRef.current('تعذّر الوصول إلى الميكروفون الآن؛ تأكد من توصيله والسماح بالإذن.');
        }
        onCancelRef.current();
      });

    const intervalId = window.setInterval(() => {
      const secs = Math.floor((Date.now() - startedAtRef.current) / 1000);
      setElapsedSec(secs);
      if (secs >= MAX_VOICE_DURATION_SEC && recorderRef.current?.state === 'recording') {
        finishModeRef.current = 'preview';
        recorderRef.current.stop();
      }
    }, 250);

    return () => {
      mounted = false;
      window.clearInterval(intervalId);
      finishModeRef.current = 'cancel';
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore stop errors on unmount
        }
      }
      cleanupMedia();
    };
  }, []);

  const stopWithMode = (mode: 'cancel' | 'preview' | 'send') => {
    onTapFeedback?.();
    finishModeRef.current = mode;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else if (mode === 'cancel') {
      onCancel();
    }
  };

  return (
    <div
      role="region"
      aria-label="تسجيل رسالة صوتية"
      className={`mb-2 ad-cut-tile bg-white border border-[#D6286C]/55 px-2.5 py-2 flex items-center justify-between gap-2 shadow-[0_6px_18px_rgba(214,40,108,0.12)] ${
        motionEnabled ? 'ad-anim-drawer' : ''
      }`}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <span className="w-8 h-8 rounded-full bg-[#FFE8F1] text-[#D6286C] flex items-center justify-center shrink-0">
          <Mic
            className={`w-4 h-4 ${motionEnabled ? 'animate-pulse' : ''}`}
            aria-hidden="true"
          />
        </span>

        <div className="min-w-0 flex-1 flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#360D21] tabular-nums-ar">
            <span className="truncate">
              {isFinalizing
                ? 'جارٍ تجهيز الصوت...'
                : isHusband
                  ? 'جارٍ التسجيل — تكلّم الآن'
                  : 'جارٍ التسجيل — تكلّمي الآن'}
            </span>
            <span className="text-[#9E194D] shrink-0">
              {formatAudioDuration(elapsedSec)} / {formatAudioDuration(MAX_VOICE_DURATION_SEC)}
            </span>
          </div>

          <div className="flex items-center gap-1 h-3.5" aria-hidden="true">
            {levels.map((lvl, idx) => (
              <span
                key={idx}
                className="flex-1 rounded-full bg-gradient-to-t from-[#D6286C] to-[#F18BB4] transition-[height] duration-75"
                style={{ height: `${Math.round(lvl * 100)}%` }}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          disabled={isFinalizing}
          onClick={() => stopWithMode('cancel')}
          aria-label="إلغاء التسجيل الصوتي"
          className="min-w-[44px] min-h-[44px] rounded-full bg-[#FFF2F6] border border-[#F1AFC8] text-[#8E184B] flex items-center justify-center cursor-pointer hover:bg-[#FADCE7] active:scale-95 disabled:opacity-50"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          disabled={isFinalizing}
          onClick={() => stopWithMode('preview')}
          aria-label="إيقاف التسجيل للمعاينة"
          title="إيقاف والمعاينة"
          className="min-w-[44px] min-h-[44px] px-2.5 ad-cut-chip bg-[#FCE8F0] border border-[#E8AFC3] text-[#9E194D] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer hover:border-[#D6286C] active:scale-95 disabled:opacity-50"
        >
          <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          disabled={isFinalizing}
          onClick={() => stopWithMode('send')}
          aria-label="إرسال التسجيل الصوتي فوراً"
          className="min-w-[44px] min-h-[44px] px-3 ad-cut-chip bg-gradient-to-br from-[#D6286C] to-[#AD1A54] text-white text-[11px] font-bold flex items-center justify-center gap-1 shadow-xs cursor-pointer hover:brightness-95 active:scale-95 disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5 -scale-x-100" aria-hidden="true" />
          <span className="hidden sm:inline">إرسال</span>
        </button>
      </div>
    </div>
  );
}
