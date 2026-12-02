import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  HeartHandshake,
  MessageCircleHeart,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { FantasyChapter, FantasyScene } from '../../data/magazineFantasies';
import type { ChatDiscussInput } from '../../data/types';
import { toArabicDigits } from '../../game/engine';
import { ArtworkFrame } from '../ArtworkFrame';
import { RoseDivider } from '../RoseFiligree';
import {
  ReaderErgonomicsBar,
  type ReaderTextScale,
} from './ReaderErgonomicsBar';

interface FantasyChapterViewProps {
  chapters: FantasyChapter[];
  moodChoicesByIssue?: Record<string, string>;
  textScale?: ReaderTextScale;
  onChangeTextScale?: (scale: ReaderTextScale) => void;
  onToggleFavoriteScene: (sceneId: string) => void;
  onMarkSceneExplored: (sceneId: string) => void;
  onDiscussInChat?: (input: ChatDiscussInput) => void;
  onBackToMagazineShelf: () => void;
  onTapFeedback?: () => void;
  motionEnabled: boolean;
}

function RichNarrativeParagraphs({
  text,
  className,
  dropCapFirst = false,
}: {
  text: string;
  className: string;
  dropCapFirst?: boolean;
}) {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="flex flex-col gap-2.5">
      {paragraphs.map((para, idx) => (
        <p
          key={idx}
          className={`ad-reader-prose ${className} ${dropCapFirst && idx === 0 ? 'ad-mag-dropcap' : ''}`}
        >
          {para}
        </p>
      ))}
    </div>
  );
}

export function FantasyChapterView({
  chapters,
  moodChoicesByIssue,
  textScale,
  onChangeTextScale,
  onToggleFavoriteScene,
  onMarkSceneExplored,
  onDiscussInChat,
  onBackToMagazineShelf,
  onTapFeedback,
  motionEnabled,
}: FantasyChapterViewProps) {
  const [localTextScale, setLocalTextScale] = useState<ReaderTextScale>('md');
  const activeScale = textScale ?? localTextScale;
  const handleSetScale = onChangeTextScale ?? setLocalTextScale;
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    () => chapters[0]?.id ?? 'fchap-exposure'
  );
  const [activeSceneId, setActiveSceneId] = useState<string | null>(null);
  const [viewFilter, setViewFilter] = useState<'chapters' | 'favorites'>('chapters');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const allScenes = useMemo(
    () => chapters.flatMap((chapter) => chapter.scenes),
    [chapters]
  );

  const isFavoriteScene = (sceneId: string) =>
    moodChoicesByIssue?.[`fantasy-fav-${sceneId}`] === '1';

  const isSeenScene = (sceneId: string) =>
    moodChoicesByIssue?.[`fantasy-seen-${sceneId}`] === '1';

  const favoriteScenes = useMemo(
    () => allScenes.filter((scene) => isFavoriteScene(scene.id)),
    [allScenes, moodChoicesByIssue]
  );

  const seenCount = useMemo(
    () => allScenes.filter((scene) => isSeenScene(scene.id)).length,
    [allScenes, moodChoicesByIssue]
  );

  const activeChapter = useMemo(
    () => chapters.find((ch) => ch.id === selectedChapterId) ?? chapters[0] ?? null,
    [chapters, selectedChapterId]
  );

  const activeScene: FantasyScene | null = useMemo(() => {
    if (!activeSceneId) return null;
    return allScenes.find((s) => s.id === activeSceneId) ?? null;
  }, [allScenes, activeSceneId]);

  const activeSceneChapter = useMemo(() => {
    if (!activeScene) return null;
    return chapters.find((ch) => ch.id === activeScene.chapterId) ?? null;
  }, [chapters, activeScene]);

  const activeSceneIndex = useMemo(() => {
    if (!activeScene) return -1;
    return allScenes.findIndex((s) => s.id === activeScene.id);
  }, [allScenes, activeScene]);

  const prevScene = activeSceneIndex > 0 ? allScenes[activeSceneIndex - 1] : null;
  const nextScene =
    activeSceneIndex >= 0 && activeSceneIndex + 1 < allScenes.length
      ? allScenes[activeSceneIndex + 1]
      : null;

  useEffect(() => {
    if (!activeScene) return;
    if (!isSeenScene(activeScene.id)) {
      onMarkSceneExplored(activeScene.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeScene?.id]);

  const handleOpenScene = (scene: FantasyScene) => {
    onTapFeedback?.();
    setSelectedChapterId(scene.chapterId);
    setActiveSceneId(scene.id);
  };

  const handleCopyWhisper = (scene: FantasyScene) => {
    onTapFeedback?.();
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(scene.maritalWhisper);
      }
    } catch {
      // Clipboard might be restricted in sandboxed contexts; state feedback still displays
    }
    setCopiedId(scene.id);
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === scene.id ? null : cur));
    }, 1800);
  };

  const handleSendToChat = (scene: FantasyScene, chapterTitle: string) => {
    if (!onDiscussInChat) return;
    onTapFeedback?.();
    onDiscussInChat({
      text: scene.maritalWhisper,
      cardRef: {
        kind: 'magazine',
        title: `${scene.title}`,
        subtitle: scene.maritalWhisper,
        badge: `${chapterTitle} · ${scene.numberArabic}`,
        accentHex: activeSceneChapter?.accentHex ?? '#C41D5F',
        modeId: 'mode-magazine',
        itemId: 'mag-11',
      },
    });
  };

  if (activeScene && activeSceneChapter) {
    const isFav = isFavoriteScene(activeScene.id);
    const chapterScenes = activeSceneChapter.scenes;

    return (
      <div
        className={`flex flex-col gap-3.5 ad-reader-scale-${activeScale} ${
          motionEnabled ? 'ad-anim-content-swap' : ''
        }`}
        aria-label="قارئ الصور الخيالية"
      >
        {/* Top Scene Breadcrumb & Chapter Navigator */}
        <div className="ad-cut-tile ad-surface-porcelain border border-[#F1CEDB] px-3 py-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                onTapFeedback?.();
                setActiveSceneId(null);
              }}
              className="min-h-[38px] px-2.5 ad-cut-chip ad-keycap border border-[#EFCBD7] text-[#360D21] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer hover:text-[#D6286C]"
            >
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span>فصول الخيالات</span>
            </button>

            <span className="font-bold text-[#7B1E48] text-[11px] truncate">
              {activeSceneChapter.numberArabic} · {activeSceneChapter.title}
            </span>

            <span className="text-[11px] font-bold text-[#9E194D] shrink-0 tabular-nums-ar">
              {toArabicDigits(activeSceneIndex + 1)} / {toArabicDigits(allScenes.length)}
            </span>
          </div>

          {/* Quick Scene Index inside Current Chapter */}
          <div
            className="flex items-center gap-1.5 overflow-x-auto ad-no-scrollbar"
            role="tablist"
            aria-label="صور هذا الفصل الخيالية"
          >
            {chapterScenes.map((sc, idx) => {
              const isCurrent = sc.id === activeScene.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  onClick={() => handleOpenScene(sc)}
                  style={
                    isCurrent
                      ? { backgroundColor: activeSceneChapter.accentHex }
                      : undefined
                  }
                  className={`min-h-[38px] px-2.5 shrink-0 ad-cut-chip text-[11px] font-bold transition-colors cursor-pointer tabular-nums-ar ${
                    isCurrent
                      ? 'text-white shadow-[0_4px_12px_rgba(214,40,108,0.22)]'
                      : 'ad-surface-porcelain-soft border border-[#F1CEDB] text-[#5E364A] hover:text-[#360D21]'
                  }`}
                >
                  {toArabicDigits(idx + 1)}. {sc.title}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Fantasy Visual Plate & Cohesive Long-Form Narrative */}
        <article className="ad-cut-card ad-surface-porcelain border border-[#F1CEDB] overflow-hidden shadow-[0_14px_34px_rgba(148,22,74,0.12)] flex flex-col">
          <div className="relative w-full aspect-[16/9] bg-[#240615] overflow-hidden">
            <ArtworkFrame
              src={activeScene.visualPlateSrc}
              alt={activeScene.title}
              accentHex={activeSceneChapter.accentHex}
              variant="full"
              className="w-full h-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#240615]/92 via-[#240615]/28 to-[#240615]/35"
            />

            <div className="absolute top-3 inset-x-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#FFE0D4] drop-shadow">
                <span>{activeScene.numberArabic}</span>
                <span aria-hidden="true" className="opacity-65">·</span>
                <span>{activeScene.boldnessLabel}</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  onToggleFavoriteScene(activeScene.id);
                }}
                aria-pressed={isFav}
                aria-label={
                  isFav
                    ? `إزالة ${activeScene.title} من الخيالات المفضلة`
                    : `حفظ ${activeScene.title} في الخيالات المفضلة`
                }
                className={`min-w-[44px] min-h-[44px] rounded-full border flex items-center justify-center cursor-pointer transition-colors ${
                  isFav
                    ? 'bg-[#D6286C] border-[#FFD0E2]/75 text-white'
                    : 'bg-[#240716]/65 border-white/25 text-[#FFF4F8] hover:bg-[#3A0C24]/85'
                }`}
              >
                {isFav ? (
                  <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Bookmark className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>

            <div className="absolute bottom-3 inset-x-4 text-right">
              <h2 className="font-display-ar text-lg sm:text-xl font-extrabold text-white leading-snug drop-shadow [text-wrap:balance]">
                {activeScene.title}
              </h2>
              <p className="text-[11px] text-[#FFD5E4] mt-0.5 line-clamp-1">
                {activeScene.visualPlateCaption}
              </p>
            </div>
          </div>

          <div className="p-4 sm:p-5 flex flex-col gap-4 text-right">
            <ReaderErgonomicsBar
              textScale={activeScale}
              onChangeTextScale={handleSetScale}
              accentHex={activeSceneChapter.accentHex}
              onTapFeedback={onTapFeedback}
            />

            <p className="text-xs font-bold text-[#7B1E48] leading-relaxed">
              {activeScene.kicker}
            </p>

            {/* Unbroken Cohesive Long-Form 4-Beat Narrative Flow */}
            <div className="flex flex-col gap-4">
              {activeScene.stages.map((stage, idx) => (
                <section
                  key={stage.id}
                  className={`flex flex-col gap-2 ${
                    idx > 0 ? 'pt-3.5 border-t border-[#F1CEDB]' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#9E194D]">
                    <span>{stage.stageLabel}</span>
                    <span className="text-[#5E364A] font-semibold">
                      {stage.settingNote}
                    </span>
                  </div>
                  <RichNarrativeParagraphs
                    text={stage.prose}
                    dropCapFirst={idx === 0}
                    className="text-[13.5px] sm:text-sm text-[#360D21] leading-[1.94] [text-wrap:pretty]"
                  />
                </section>
              ))}
            </div>

            {/* Neuro-Sensory & Safety Anchors */}
            <div className="pt-3.5 border-t border-[#F1CEDB] flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9E194D]">
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>التفسير العصبي والحسّي للمشهد</span>
                </div>
                <RichNarrativeParagraphs
                  text={activeScene.neuroScienceNote}
                  className="text-[12.5px] text-[#45172E] leading-[1.85]"
                />
              </div>

              <div className="pt-2.5 border-t border-[#F1CEDB]/70 flex flex-col gap-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7B1E48]">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ضمان راحتكِ وأمانكِ في الغرفة</span>
                </div>
                <p className="text-[12.5px] text-[#5E364A] leading-[1.82]">
                  {activeScene.safetyAnchor}
                </p>
              </div>
            </div>

            {/* Marital Whisper Action Box */}
            <div className="ad-cut-tile ad-surface-porcelain-soft border border-[#E89CB7] p-3.5 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#9E194D]">
                <span className="inline-flex items-center gap-1.5">
                  <HeartHandshake className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>همستكِ الجاهزة لإشعال هذا المشهد الليلة</span>
                </span>
              </div>
              <p className="text-xs sm:text-[13px] font-bold text-[#360D21] leading-relaxed">
                «{activeScene.maritalWhisper}»
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyWhisper(activeScene)}
                  className="min-h-[42px] px-3.5 ad-cut-chip ad-keycap border border-[#EFCBD7] text-[#360D21] text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === activeScene.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#9E194D]" aria-hidden="true" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#9E194D]" aria-hidden="true" />
                      <span>نسخ الهمسة</span>
                    </>
                  )}
                </button>

                {onDiscussInChat && (
                  <button
                    type="button"
                    onClick={() =>
                      handleSendToChat(activeScene, activeSceneChapter.title)
                    }
                    style={{
                      backgroundImage: `linear-gradient(135deg, ${activeSceneChapter.accentHex} 0%, #8E184B 100%)`,
                    }}
                    className="flex-1 min-w-[140px] min-h-[42px] px-3.5 ad-cut-chip text-white text-[11.5px] font-bold inline-flex items-center justify-center gap-1.5 shadow-[0_6px_16px_rgba(180,34,106,0.24)] cursor-pointer active:scale-[0.98] transition-transform"
                  >
                    <MessageCircleHeart className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>إرسال للدردشة</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </article>

        {/* Footer Navigation Across All 20 Fantasy Scenes */}
        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            disabled={!prevScene}
            onClick={() => prevScene && handleOpenScene(prevScene)}
            className="min-h-[48px] px-4 ad-cut-tile ad-keycap border border-[#EFCBD7] text-[#360D21] disabled:opacity-40 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
            <span>الصورة السابقة</span>
          </button>

          {nextScene ? (
            <button
              type="button"
              onClick={() => handleOpenScene(nextScene)}
              style={{
                backgroundImage: `linear-gradient(135deg, ${activeSceneChapter.accentHex} 0%, #8E184B 100%)`,
              }}
              className="flex-1 min-h-[48px] px-4 ad-cut-tile text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-[0_8px_20px_rgba(214,40,108,0.24)] active:scale-[0.98] transition-transform cursor-pointer"
            >
              <span>الصورة التالية: {nextScene.title}</span>
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onTapFeedback?.();
                setActiveSceneId(null);
              }}
              style={{
                backgroundImage: 'linear-gradient(135deg, #521330 0%, #360D21 100%)',
              }}
              className="flex-1 min-h-[48px] px-4 ad-cut-tile text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>العودة لفصول الخيالات</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  /* CHAPTER DIRECTORY & DISTINCTIVE FANTASY BUTTONS HUB */
  return (
    <div
      className={`flex flex-col gap-4 ${motionEnabled ? 'ad-anim-content-swap' : ''}`}
      aria-label="باب الخيالات الزوجية المصوّرة"
    >
      {/* Editorial Masthead addressed strictly to HER */}
      <div className="pt-1 flex flex-col gap-2 text-right">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onTapFeedback?.();
              onBackToMagazineShelf();
            }}
            className="min-h-[40px] px-3 ad-cut-chip ad-keycap border border-[#EFCBD7] text-xs font-bold text-[#360D21] inline-flex items-center gap-1 cursor-pointer hover:text-[#D6286C]"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
            <span>العودة للأعداد</span>
          </button>

          <span className="text-[11px] font-bold text-[#9E194D] tabular-nums-ar">
            {toArabicDigits(chapters.length)} فصول · {toArabicDigits(allScenes.length)} صورة خيالية
          </span>
        </div>

        <h1 className="font-display-ar text-2xl font-extrabold text-[#360D21] leading-tight [text-wrap:balance]">
          باب الخيالات الزوجية المصوّرة
        </h1>
        <p className="text-xs text-[#5E364A] leading-relaxed">
          مكتبةٌ سرديةٌ وبصريةٌ موجهةٌ لكِ وحدكِ — بلا أسئلةٍ ولا اختباراتٍ ولا خياراتٍ مقيّدة — اضغطي أي زرٍّ لتدخلي في خيالٍ حسّيٍّ متصل من التعرّي الواثق إلى التدرّج والامتلاء والذروة.
        </p>

        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#7B1E48] pt-2 border-t border-[#D6286C]/15 tabular-nums-ar">
          <span>صور مُتصفّحة: {toArabicDigits(seenCount)} من {toArabicDigits(allScenes.length)}</span>
          <span>محفوظة للمساء: {toArabicDigits(favoriteScenes.length)}</span>
        </div>
      </div>

      {/* View Filter Tabs: Chapters vs Favorites */}
      <div
        role="tablist"
        aria-label="تصفية محتوى باب الخيالات"
        className="grid grid-cols-2 gap-1.5 p-1 ad-cut-tile ad-surface-porcelain-soft border border-[#F1CEDB]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={viewFilter === 'chapters'}
          onClick={() => {
            onTapFeedback?.();
            setViewFilter('chapters');
          }}
          className={`min-h-[40px] px-3 ad-cut-chip text-xs font-bold transition-colors cursor-pointer tabular-nums-ar ${
            viewFilter === 'chapters'
              ? 'bg-[#D6286C] text-white shadow-[0_4px_12px_rgba(214,40,108,0.22)]'
              : 'text-[#5E364A] hover:text-[#360D21]'
          }`}
        >
          الفصول الخمسة ({toArabicDigits(chapters.length)})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewFilter === 'favorites'}
          onClick={() => {
            onTapFeedback?.();
            setViewFilter('favorites');
          }}
          className={`min-h-[40px] px-3 ad-cut-chip text-xs font-bold transition-colors cursor-pointer tabular-nums-ar ${
            viewFilter === 'favorites'
              ? 'bg-[#D6286C] text-white shadow-[0_4px_12px_rgba(214,40,108,0.22)]'
              : 'text-[#5E364A] hover:text-[#360D21]'
          }`}
        >
          الخيالات المفضّلة ({toArabicDigits(favoriteScenes.length)})
        </button>
      </div>

      {viewFilter === 'chapters' && activeChapter ? (
        <div className="flex flex-col gap-4">
          {/* Visible Multi-Column Chapter Selector Grid (Zero Horizontal Scrollbar) */}
          <div
            role="tablist"
            aria-label="فصول الخيالات الزوجية"
            className="grid grid-cols-2 gap-2"
          >
            {chapters.map((chapter, idx) => {
              const selected = chapter.id === activeChapter.id;
              const isLastOdd = chapters.length % 2 === 1 && idx === chapters.length - 1;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    onTapFeedback?.();
                    setSelectedChapterId(chapter.id);
                  }}
                  style={selected ? { backgroundColor: chapter.accentHex } : undefined}
                  className={`min-h-[54px] px-3 py-2 ad-cut-tile text-right flex flex-col justify-center gap-0.5 transition-colors cursor-pointer tabular-nums-ar ${
                    isLastOdd ? 'col-span-2' : ''
                  } ${
                    selected
                      ? 'text-white shadow-[0_6px_14px_rgba(214,40,108,0.22)]'
                      : 'ad-surface-porcelain border border-[#F1CEDB] text-[#360D21] hover:border-[#D6286C]'
                  }`}
                >
                  <span
                    className={`text-[10px] font-bold ${
                      selected ? 'text-[#FFE8F0]' : 'text-[#9E194D]'
                    }`}
                  >
                    {chapter.numberArabic} · {toArabicDigits(chapter.scenes.length)} صور
                  </span>
                  <span className="text-[12px] font-extrabold leading-snug line-clamp-1">
                    {chapter.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Chapter Showcase + Distinctive Scene Buttons */}
          <article className="ad-cut-card ad-surface-porcelain border border-[#EFCBD7] overflow-hidden shadow-[0_14px_32px_rgba(148,22,74,0.12)] flex flex-col">
            <div className="relative w-full aspect-[16/9] bg-[#240615] overflow-hidden">
              <ArtworkFrame
                src={activeChapter.coverPlateSrc}
                alt={activeChapter.title}
                accentHex={activeChapter.accentHex}
                variant="full"
                className="w-full h-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#240615]/92 via-[#240615]/28 to-[#240615]/35"
              />
              <div className="absolute top-3 inset-x-4 flex items-center justify-between text-[#FFE0D4]">
                <span className="text-[11px] font-bold">
                  {activeChapter.numberArabic} · {toArabicDigits(activeChapter.scenes.length)} صور خيالية
                </span>
                <span dir="ltr" className="font-display-en text-2xl font-bold">
                  {activeChapter.romanNumeral}
                </span>
              </div>
              <div className="absolute bottom-3 inset-x-4 text-right">
                <h2 className="font-display-ar text-xl font-extrabold text-white leading-snug drop-shadow [text-wrap:balance]">
                  {activeChapter.title}
                </h2>
              </div>
            </div>

            <div className="p-4 flex flex-col gap-3 text-right">
              <p className="text-xs text-[#5E364A] leading-relaxed">
                {activeChapter.subtitle}
              </p>

              <RoseDivider color={activeChapter.accentHex} />

              {/* Distinctive Interactive Fantasy Buttons with Very Concise Teasers */}
              <div className="flex flex-col gap-2.5" aria-label="أزرار الصور الخيالية">
                {activeChapter.scenes.map((scene, idx) => {
                  const isFav = isFavoriteScene(scene.id);
                  const seen = isSeenScene(scene.id);
                  return (
                    <div
                      key={scene.id}
                      className="flex items-stretch gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenScene(scene)}
                        aria-label={`عيشي المشهد: ${scene.title} — ${scene.kicker}`}
                        className="group flex-1 min-w-0 ad-cut-tile bg-gradient-to-l from-[#FFF9FB] via-[#FFF3F7] to-[#FCE4EE] hover:to-[#FAD4E4] border border-[#E89CB7] hover:border-[#C41D5F] p-2.5 sm:p-3 flex items-center gap-3 text-right shadow-[0_8px_18px_rgba(148,22,74,0.08)] hover:shadow-[0_12px_24px_rgba(196,29,95,0.16)] active:scale-[0.985] transition-all cursor-pointer"
                      >
                        {/* Visual Plate Jewel Thumbnail */}
                        <div
                          className="relative w-16 h-16 sm:w-[70px] sm:h-[70px] shrink-0 ad-cut-chip overflow-hidden border border-[#F1AFC8] bg-[#240615]"
                          style={{ boxShadow: `0 4px 12px ${activeChapter.accentHex}33` }}
                        >
                          <ArtworkFrame
                            src={scene.visualPlateSrc}
                            alt=""
                            accentHex={activeChapter.accentHex}
                            variant="thumb"
                            loading="lazy"
                            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
                          />
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 bg-gradient-to-t from-[#240615]/85 via-transparent to-[#240615]/25"
                          />
                          <span className="absolute bottom-1 right-1.5 text-[11px] font-extrabold text-[#FFE0D4] tabular-nums-ar drop-shadow">
                            {toArabicDigits(idx + 1)}
                          </span>
                        </div>

                        {/* Title & Very Concise Teaser */}
                        <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                          <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#9E194D]">
                            <span>{scene.boldnessLabel}</span>
                            {seen && (
                              <>
                                <span aria-hidden="true" className="opacity-45">·</span>
                                <span className="text-[#7B1E48]">مقروء ✓</span>
                              </>
                            )}
                          </div>
                          <h3 className="font-display-ar text-[14.5px] sm:text-[15px] font-extrabold text-[#360D21] group-hover:text-[#9E194D] leading-snug [text-wrap:balance] transition-colors">
                            {scene.title}
                          </h3>
                          <p className="text-[11px] text-[#5E364A] leading-snug line-clamp-1">
                            {scene.kicker}
                          </p>
                        </div>

                        {/* Distinct Call-to-Immerse Arrow */}
                        <div
                          style={{
                            backgroundImage: `linear-gradient(135deg, ${activeChapter.accentHex} 0%, #8E184B 100%)`,
                          }}
                          className="shrink-0 w-9 h-9 rounded-full text-white flex items-center justify-center shadow-[0_4px_12px_rgba(180,34,106,0.28)] group-hover:scale-105 transition-transform"
                          aria-hidden="true"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </div>
                      </button>

                      {/* Independent Favorite Bookmark Toggle */}
                      <button
                        type="button"
                        onClick={() => {
                          onTapFeedback?.();
                          onToggleFavoriteScene(scene.id);
                        }}
                        aria-pressed={isFav}
                        aria-label={
                          isFav
                            ? `إزالة ${scene.title} من المفضلة`
                            : `حفظ ${scene.title} في المفضلة`
                        }
                        className={`w-11 shrink-0 ad-cut-tile border flex items-center justify-center cursor-pointer transition-colors ${
                          isFav
                            ? 'bg-[#D6286C] border-[#D6286C] text-white shadow-[0_6px_14px_rgba(214,40,108,0.22)]'
                            : 'ad-surface-porcelain-soft border-[#EFCBD7] text-[#5E364A] hover:text-[#D6286C] hover:border-[#D6286C]'
                        }`}
                      >
                        {isFav ? (
                          <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Bookmark className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </article>
        </div>
      ) : favoriteScenes.length === 0 ? (
        <div className="ad-cut-card ad-surface-porcelain border border-[#F1CEDB] p-6 text-center flex flex-col items-center gap-2.5">
          <span className="font-display-ar text-base font-bold text-[#360D21]">
            لم تحفظي صورةً خيالية في المفضّلة بعد
          </span>
          <p className="text-xs text-[#5E364A] leading-relaxed max-w-xs">
            اضغطي على أيقونة الإشارة المرجعية بجانب أي زر خيال لحفظ أشهى مشاهد ليلتكِ هنا.
          </p>
          <button
            type="button"
            onClick={() => {
              onTapFeedback?.();
              setViewFilter('chapters');
            }}
            className="min-h-[44px] px-5 ad-cut-tile ad-keycap border border-[#EFCBD7] text-xs font-bold text-[#360D21] cursor-pointer"
          >
            استعراض الفصول الخمسة
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {favoriteScenes.map((scene) => {
            const chap = chapters.find((c) => c.id === scene.chapterId);
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => handleOpenScene(scene)}
                aria-label={`عيشي المشهد: ${scene.title} — ${scene.kicker}`}
                className="group w-full ad-cut-tile bg-gradient-to-l from-[#FFF9FB] via-[#FFF3F7] to-[#FCE4EE] hover:to-[#FAD4E4] border border-[#E89CB7] hover:border-[#C41D5F] p-3 flex items-center justify-between gap-3 text-right shadow-[0_8px_18px_rgba(148,22,74,0.08)] active:scale-[0.985] transition-all cursor-pointer"
              >
                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                  <span className="text-[10.5px] font-bold text-[#9E194D]">
                    {chap?.numberArabic} · {scene.boldnessLabel}
                  </span>
                  <h3 className="font-display-ar text-[15px] font-extrabold text-[#360D21] group-hover:text-[#9E194D] [text-wrap:balance]">
                    {scene.title}
                  </h3>
                  <p className="text-[11px] text-[#5E364A] leading-snug line-clamp-1">
                    {scene.kicker}
                  </p>
                </div>

                <div
                  style={{
                    backgroundImage: `linear-gradient(135deg, ${chap?.accentHex ?? '#C41D5F'} 0%, #8E184B 100%)`,
                  }}
                  className="shrink-0 min-h-[40px] px-3.5 ad-cut-chip text-white text-[11.5px] font-bold inline-flex items-center gap-1 shadow-[0_6px_14px_rgba(180,34,106,0.22)]"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>عيشي المشهد</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
