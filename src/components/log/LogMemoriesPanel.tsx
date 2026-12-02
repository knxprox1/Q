import React, { useMemo, useState } from 'react';
import {
  ArrowUpLeft,
  BookmarkCheck,
  Download,
  MessageCircleHeart,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ChatCardRef,
  ChatDiscussInput,
  GameProgress,
  MemorySourceKind,
  SpecialMemoryItem,
} from '../../data/types';
import {
  buildCardRefForMemory,
  MAX_CARD_TITLE_CHARS,
  MAX_MEMORY_EXCERPT_CHARS,
  MAX_MEMORY_NOTE_CHARS,
  type CreateSpecialMemoryInput,
} from '../../game/chatMemories';
import { toArabicDigits } from '../../game/engine';
import { RoseDivider } from '../RoseFiligree';
import { InlineConfirmBox } from '../SharedUI';

interface LogMemoriesPanelProps {
  progress: GameProgress;
  motionEnabled: boolean;
  runLocked: (fn: () => void) => void;
  onSaveMemory: (input: CreateSpecialMemoryInput) => void;
  onDeleteMemory: (memoryId: string) => void;
  onOpenMemoryKeepsake?: (memory: SpecialMemoryItem) => void;
  onDiscussInChat?: (input: ChatDiscussInput) => void;
  onOpenCardRef?: (cardRef: ChatCardRef) => void;
  onTapFeedback?: () => void;
}

const SOURCE_KIND_LABELS: Record<MemorySourceKind, string> = {
  magazine: 'المجلة المصوّرة',
  question: 'سؤال',
  card: 'بطاقة جرأة',
  dialogue: 'همسة حوار',
  challenge: 'تحدي مساء',
  chat: 'رسالة دردشة',
  custom: 'ذكرى مكتوبة',
};

const SOURCE_FILTER_TABS: Array<{ id: 'all' | MemorySourceKind; label: string }> = [
  { id: 'all', label: 'الكل' },
  { id: 'magazine', label: 'المجلة' },
  { id: 'question', label: 'أسئلة' },
  { id: 'card', label: 'بطاقات' },
  { id: 'dialogue', label: 'حوار' },
  { id: 'challenge', label: 'تحديات' },
  { id: 'chat', label: 'دردشة' },
  { id: 'custom', label: 'مكتوبة' },
];

const MEMORY_DATE_FORMATTER: Intl.DateTimeFormat | null = (() => {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return null;
  }
})();

function formatMemoryDate(ts: number): string {
  if (!MEMORY_DATE_FORMATTER) return '';
  try {
    return MEMORY_DATE_FORMATTER.format(new Date(ts));
  } catch {
    return '';
  }
}

export function LogMemoriesPanel({
  progress,
  motionEnabled,
  runLocked,
  onSaveMemory,
  onDeleteMemory,
  onOpenMemoryKeepsake,
  onDiscussInChat,
  onOpenCardRef,
  onTapFeedback,
}: LogMemoriesPanelProps) {
  const isHusband = progress.role === 'husband';
  const partnerName =
    progress.partnerSnapshot.partnerName || (isHusband ? 'الشريكة' : 'الشريك');
  const memories: SpecialMemoryItem[] = progress.specialMemories ?? [];

  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [note, setNote] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState<'all' | MemorySourceKind>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredMemories = useMemo(() => {
    return memories.filter((mem) => {
      if (sourceFilter !== 'all' && mem.sourceKind !== sourceFilter) return false;
      if (!normalizedQuery) return true;
      return (
        mem.title.toLowerCase().includes(normalizedQuery) ||
        mem.excerpt.toLowerCase().includes(normalizedQuery) ||
        (mem.note?.toLowerCase().includes(normalizedQuery) ?? false)
      );
    });
  }, [memories, sourceFilter, normalizedQuery]);

  const handleSubmitMemory = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanExcerpt = excerpt.trim();
    if (!cleanTitle || !cleanExcerpt) return;
    onTapFeedback?.();
    onSaveMemory({
      sourceKind: 'custom',
      title: cleanTitle,
      excerpt: cleanExcerpt,
      note: note.trim() || undefined,
      accentHex: '#D6286C',
    });
    setTitle('');
    setExcerpt('');
    setNote('');
    setIsComposerOpen(false);
  };

  return (
    <div
      key="memories"
      className={`flex-1 min-h-0 overflow-y-auto ad-no-scrollbar flex flex-col gap-3 py-1 pb-nav-dock ${
        motionEnabled ? 'ad-anim-content-swap' : ''
      }`}
    >
      {/* Header Summary Card + Toggle Custom Memory Composer */}
      <div className="relative overflow-hidden ad-cut-card ad-surface-porcelain border border-[#F1CEDB] p-4 flex flex-col gap-2.5 shadow-[0_12px_28px_rgba(214,40,108,0.1),inset_0_1px_0_rgba(255,255,255,0.96)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-20"
          style={{
            background:
              'radial-gradient(ellipse 80% 90% at 50% 0%, rgba(214,40,108,0.12) 0%, transparent 72%)',
          }}
        />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[11px] font-bold text-[#9E194D]">خزنة اللحظات الثمينة</span>
            <h2 className="font-display-ar text-xl font-bold text-[#360D21] truncate">
              ألبوم الذكريات الخاصة
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              onTapFeedback?.();
              setIsComposerOpen((prev) => !prev);
            }}
            aria-expanded={isComposerOpen}
            className="shrink-0 min-h-[44px] px-3 ad-cut-chip bg-gradient-to-b from-[#D6286C] to-[#AD1A54] text-white text-xs font-bold flex items-center gap-1.5 hover:brightness-95 active:scale-[0.97] transition-[transform,filter] duration-150 cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.24)]"
          >
            {isComposerOpen ? (
              <>
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إغلاق</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إضافة ذكرى</span>
              </>
            )}
          </button>
        </div>

        <p className="relative z-10 text-xs text-[#5E364A] leading-relaxed">
          {memories.length > 0
            ? `يضم ألبومكما المشترك ${toArabicDigits(memories.length)} من اللحظات الموثّقة من البطاقات والأسئلة والدردشة.`
            : 'احفظا هنا أجمل الأسئلة والبطاقات والرسائل التي تركت أثراً بينكما لتعودا إليها دائماً.'}
        </p>

        {isComposerOpen && (
          <form
            onSubmit={handleSubmitMemory}
            className={`relative z-10 pt-2 border-t border-[#F4D9E3] flex flex-col gap-2 ${
              motionEnabled ? 'ad-anim-drawer' : ''
            }`}
          >
            <label htmlFor="memory-title-input" className="sr-only">
              عنوان الذكرى
            </label>
            <input
              id="memory-title-input"
              type="text"
              dir="rtl"
              maxLength={MAX_CARD_TITLE_CHARS}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="عنوان الذكرى (مثلاً: سهرة الخميس الهادئة)"
              className="w-full min-h-[44px] px-3.5 ad-cut-chip bg-white border border-[#E8AFC3] text-xs font-semibold text-[#360D21] placeholder:text-[#5E364A]/80 focus:outline-none focus:border-[#D6286C]"
            />

            <label htmlFor="memory-excerpt-input" className="sr-only">
              تفاصيل اللحظة
            </label>
            <textarea
              id="memory-excerpt-input"
              dir="rtl"
              rows={2}
              maxLength={MAX_MEMORY_EXCERPT_CHARS}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="اكتب/اكتبي وصف اللحظة أو الجملة التي تحبان حفظها..."
              className="w-full min-h-[68px] p-3 ad-cut-tile bg-white border border-[#E8AFC3] text-xs text-[#360D21] placeholder:text-[#5E364A]/80 focus:outline-none focus:border-[#D6286C] resize-none"
            />

            <label htmlFor="memory-note-input" className="sr-only">
              ملاحظة إضافية اختيارية
            </label>
            <input
              id="memory-note-input"
              type="text"
              dir="rtl"
              maxLength={MAX_MEMORY_NOTE_CHARS}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ملاحظة أو تاريخ مميّز (اختياري)"
              className="w-full min-h-[44px] px-3.5 ad-cut-chip bg-white/90 border border-[#EFCBD7] text-xs text-[#360D21] placeholder:text-[#5E364A]/75 focus:outline-none focus:border-[#D6286C]"
            />

            <div className="flex items-center justify-end gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  onTapFeedback?.();
                  setIsComposerOpen(false);
                }}
                className="min-h-[44px] px-4 ad-cut-chip ad-surface-porcelain-soft border border-[#EFCBD7] text-xs font-semibold text-[#5E364A] cursor-pointer"
              >
                تراجع
              </button>
              <button
                type="submit"
                disabled={!title.trim() || !excerpt.trim()}
                className="min-h-[44px] px-5 ad-cut-chip bg-[#D6286C] text-white text-xs font-bold hover:brightness-95 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                حفظ في الذكريات
              </button>
            </div>
          </form>
        )}
      </div>

      {memories.length > 0 && (
        <div className="flex flex-col gap-2 shrink-0">
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute right-3 w-4 h-4 text-[#9E194D]/70"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث في الذكريات..."
              aria-label="بحث في سجل الذكريات"
              className="w-full min-h-[44px] ps-11 pe-9 ad-cut-chip bg-white/95 border border-[#EFCBD7] text-xs text-[#360D21] placeholder:text-[#5E364A]/80 focus:outline-none focus:border-[#D6286C]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح البحث في الذكريات"
                className="absolute left-0.5 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#5E364A] hover:text-[#D6286C] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="تصفية الذكريات حسب النوع"
            className="flex items-center gap-1.5 overflow-x-auto ad-no-scrollbar pb-0.5"
          >
            {SOURCE_FILTER_TABS.map((tab) => {
              const active = sourceFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    onTapFeedback?.();
                    setSourceFilter(tab.id);
                  }}
                  className={`shrink-0 min-h-[44px] px-3 ad-cut-chip border text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#D6286C] border-[#D6286C] text-white'
                      : 'ad-surface-porcelain-soft border-[#EFCBD7] text-[#5E364A] hover:border-[#D6286C]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty State or Saved Memories List */}
      {memories.length === 0 ? (
        <div className="ad-cut-card bg-white/90 border border-dashed border-[#E8AFC3] p-6 text-center flex flex-col items-center gap-3">
          <span className="w-11 h-11 rounded-full bg-[#FFF2F7] border border-[#F1AFC8] flex items-center justify-center text-[#D6286C]">
            <Sparkles className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#360D21]">لا توجد ذكريات موثّقة بعد</p>
            <p className="text-xs text-[#5E364A] leading-relaxed max-w-[30ch]">
              اضغط على «توثيق كذكرى» داخل أي سؤال أو بطاقة أو رسالة دردشة، أو أضف ذكرى مكتوبة الآن.
            </p>
          </div>
          {!isComposerOpen && (
            <button
              type="button"
              onClick={() => {
                onTapFeedback?.();
                setIsComposerOpen(true);
              }}
              className="min-h-[44px] px-4 ad-cut-chip bg-[#D6286C] text-white text-xs font-bold flex items-center gap-1.5 hover:brightness-95 active:scale-[0.98] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>تدوين أول ذكرى</span>
            </button>
          )}
        </div>
      ) : filteredMemories.length === 0 ? (
        <div className="ad-cut-card bg-white/90 border border-dashed border-[#E8AFC3] p-5 text-center flex flex-col items-center gap-2.5">
          <p className="text-xs font-bold text-[#360D21]">
            لا توجد ذكريات مطابقة للتصفية الحالية
          </p>
          <button
            type="button"
            onClick={() => {
              onTapFeedback?.();
              setSourceFilter('all');
              setSearchQuery('');
            }}
            className="min-h-[44px] px-4 ad-cut-chip bg-[#FCEEF3] text-[#8E184B] text-xs font-bold cursor-pointer"
          >
            عرض جميع الذكريات
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filteredMemories.map((mem) => {
            const accent = mem.accentHex ?? '#D6286C';
            const authorLabel =
              mem.createdByRole === progress.role
                ? isHusband
                  ? 'بواسطتك'
                  : 'بواسطتكِ'
                : `بواسطة ${partnerName}`;
            const dateLabel = formatMemoryDate(mem.createdAt);
            const canOpenOriginal = Boolean(
              mem.cardRef && onOpenCardRef && mem.cardRef.kind !== 'memory'
            );

            return (
              <article
                key={mem.id}
                className="relative overflow-hidden ad-cut-card ad-surface-porcelain border border-[#F1CEDB] p-4 flex flex-col gap-2.5 shadow-[0_8px_22px_rgba(148,22,74,0.08)]"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                  <span
                    className="inline-flex items-center gap-1"
                    style={{ color: accent }}
                  >
                    <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{SOURCE_KIND_LABELS[mem.sourceKind]}</span>
                  </span>
                  <span className="text-[#5E364A] font-semibold tabular-nums-ar truncate">
                    {authorLabel}
                    {dateLabel ? ` · ${dateLabel}` : ''}
                  </span>
                </div>

                <h3 className="font-display-ar text-base font-bold text-[#360D21] leading-snug">
                  {mem.title}
                </h3>

                <RoseDivider color={accent} />

                <p className="text-xs text-[#45172E] leading-relaxed whitespace-pre-line">
                  {mem.excerpt}
                </p>

                {mem.note && (
                  <p className="text-[11px] font-medium text-[#7B1E48] bg-[#FFF4F8] border border-[#F1CEDB] px-3 py-2 ad-cut-tile">
                    {mem.note}
                  </p>
                )}

                {confirmDeleteId === mem.id ? (
                  <InlineConfirmBox
                    variant="destructive"
                    message={`حذف ذكرى «${mem.title}» من جهازيكما؟`}
                    confirmLabel="تأكيد الحذف"
                    cancelLabel="تراجع"
                    onConfirm={() => {
                      onTapFeedback?.();
                      setConfirmDeleteId(null);
                      onDeleteMemory(mem.id);
                    }}
                    onCancel={() => setConfirmDeleteId(null)}
                  />
                ) : (
                  <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                    {onOpenMemoryKeepsake && (
                      <button
                        type="button"
                        onClick={() =>
                          runLocked(() => {
                            onTapFeedback?.();
                            onOpenMemoryKeepsake(mem);
                          })
                        }
                        className="min-h-[44px] px-3 ad-cut-chip bg-white border border-[#EFCBD7] hover:border-[#D6286C] text-[11px] font-bold text-[#360D21] flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
                        <span>بطاقة ذكرى</span>
                      </button>
                    )}

                    {canOpenOriginal && mem.cardRef && onOpenCardRef && (
                      <button
                        type="button"
                        onClick={() =>
                          runLocked(() => {
                            onTapFeedback?.();
                            onOpenCardRef(mem.cardRef!);
                          })
                        }
                        className="min-h-[44px] px-3 ad-cut-chip bg-white border border-[#EFCBD7] hover:border-[#D6286C] text-[11px] font-bold text-[#5E364A] hover:text-[#360D21] flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowUpLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>فتح الأصل</span>
                      </button>
                    )}

                    {onDiscussInChat && (
                      <button
                        type="button"
                        onClick={() =>
                          runLocked(() => {
                            onTapFeedback?.();
                            onDiscussInChat({
                              text: mem.note ? `${mem.title} — ${mem.note}` : '',
                              cardRef: buildCardRefForMemory(mem),
                            });
                          })
                        }
                        className="min-h-[44px] px-3 ad-cut-chip ad-surface-blush border border-[#F1AFC8] hover:border-[#D6286C] text-[11px] font-bold text-[#9E194D] flex items-center gap-1 cursor-pointer"
                      >
                        <MessageCircleHeart className="w-3.5 h-3.5 text-[#D6286C]" aria-hidden="true" />
                        <span>مشاركة في الدردشة</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onTapFeedback?.();
                        setConfirmDeleteId(mem.id);
                      }}
                      aria-label={`حذف ذكرى ${mem.title}`}
                      className="min-w-[44px] min-h-[44px] px-2.5 ad-cut-chip bg-white border border-[#EFCBD7] text-[#5E364A] hover:text-[#B92859] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
