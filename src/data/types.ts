export type RealmMotif = 'crescent' | 'orb' | 'ribbon';

export type DeviceRole = 'wife' | 'husband';

export type OptionToneTag =
  | 'safety'
  | 'emotional'
  | 'sensory'
  | 'visual'
  | 'somatic'
  | 'interoceptive'
  | 'curiosity'
  | 'desire'
  | 'hesitation'
  | 'agency'
  | 'boundary';

export type QuestionInteractionKind =
  | 'choice'
  | 'scale'
  | 'binary-triage'
  | 'priority-rank';

export type QuestionChoiceVariant =
  | 'spectrum'
  | 'erotic-split'
  | 'spoken-confession';

export type ThemeMode = 'auto' | 'silk' | 'candlelight';

export type NightlyVibeMood = 'tired' | 'calm' | 'curious' | 'bold';

export type RealmStageRole =
  | 'decondition'
  | 'desire-mirror'
  | 'sensory-stage'
  | 'somatic-play'
  | 'peak-fantasy'
  | 'agency-renewal';

export type RealityCheckInOutcome = 'ignited' | 'needs-slower' | 'not-yet';

export interface RealityCheckInRecord {
  recordedAt: number;
  axisId: string;
  setId: string;
  outcome: RealityCheckInOutcome;
}

export interface EvolutionSnapshotRecord {
  recordedAt: number;
  axisId: string;
  questionId: string;
  fromTones: OptionToneTag[];
  toTones: OptionToneTag[];
  shiftNote: string;
}

export type BoundaryDriver =
  | 'social_taboo'
  | 'moral_conviction'
  | 'misinformation'
  | 'fear_pain_disgust'
  | 'fear_judgment'
  | 'body_shame'
  | 'past_memory'
  | 'relational_safety'
  | 'partner_behavior';

export type ScopedBoundaryKind = 'outer-only' | 'full-stop';

export interface QuestionOption {
  id: string;
  label: string;
  marker: string;
  /** عبارة وصفية أو تشخيصية مخصصة لهذا الخيار تظهر في القصاصة الفنية للزوجة */
  reflection?: string;
  /** وسم البصمة الشعورية والحسية للخيار */
  toneTag?: OptionToneTag;
  /** الجذر التشخيصي الصامت للمانع أو التحفّظ (لا يظهر في النصوص للزوجين) */
  boundaryDriver?: BoundaryDriver;
  /** هل هذا التحفظ قابل للمراجعة لاحقاً مع نمو الأمان والخبرة؟ */
  revisable?: boolean;
  /** تمييز حدّ اللعب الخارجي فقط عن التوقف الكامل */
  scopedBoundary?: ScopedBoundaryKind;
  /** يميز الحد الحقيقي (true) عن التردد الحيي أو الفضول القابل للمراودة (false) */
  isHardBoundary?: boolean;
  /** توجيه دافئ يظهر للزوج كحليف سري حول كيفية احتواء هذا الاختيار */
  partnerTip?: string;
}

export interface GameQuestion {
  id: string;
  prompt: string;
  allowMultiple: boolean;
  minSelect: number;
  maxSelect?: number;
  options: QuestionOption[];
  /** ملاحظة ختامية مخصصة للسؤال عند ظهوره في القصاصة الفنية */
  closingNote?: string;
  /** نمط التفاعل لكسر رتابة الاختيارات */
  interactionKind?: QuestionInteractionKind;
  /** تنويعة قالب خيارات البطاقة */
  choiceVariant?: QuestionChoiceVariant;
  /** هل السؤال مخصص لملكية الرغبة الذاتية والمرآة الفردية للزوجة (قاعدة 70/30)؟ */
  isAutonomousDesire?: boolean;
  /** همسة تمهيدية فوق البطاقة (٧–١٣ كلمة) لترطيب المشهد دون إطالة السؤال */
  gentleLeadIn?: string;
  /** درجة السلم اللغوي (١..٥) */
  languageLadderTier?: 1 | 2 | 3 | 4 | 5;
  /** فعل ليلي مصغّر مغرٍ ومباشر بعد النبضة */
  tonightMicroDare?: string;
  /** إشارة ترحيب مسبقة من الزوج لتبديد القلق قبل الإجابة */
  isPartnerGreenlight?: boolean;
  /** وسم خيط الليل لربط الأسئلة المتقاطعة لاحقاً */
  threadTopicTag?: string;
  /** معرّف سؤال سابق يبني عليه هذا السؤال */
  followUpToQuestionId?: string;
}

export interface QuestionSet {
  id: string;
  realmId: string;
  indexLabel: string;
  title: string;
  subtitle: string;
  questions: GameQuestion[];
}

export interface GameRealm {
  id: string;
  order: number;
  romanNumeral: string;
  title: string;
  tagline: string;
  description: string;
  accentHex: string;
  secondaryHex: string;
  artworkSrc: string;
  motif: RealmMotif;
  sets: QuestionSet[];
  journeyId?: string;
  semanticSlug?: string;
  primingWhisper?: string;
  readinessTier?: 1 | 2 | 3 | 4 | 5 | 6;
  stageRole?: RealmStageRole;
}

export interface GameMode {
  id: string;
  romanNumeral: string;
  title: string;
  tagline: string;
  accentHex: string;
  artworkSrc: string;
  motif: RealmMotif;
  isAvailable: boolean;
  statusLabel: string;
  ctaLabel: string;
}

export interface GameSettings {
  soundEnabled: boolean;
  motionEnabled: boolean;
  hapticsEnabled: boolean;
  privacyCurtainEnabled: boolean;
  cloudAutoSyncEnabled: boolean;
  themeMode?: ThemeMode;
}

export interface PartnerSnapshot {
  partnerName: string;
  /** Map of setId -> questionId -> selected option IDs received from partner */
  answersBySet: Record<string, Record<string, string[]>>;
  completedSetIds: string[];
  lastSyncedAt: number | null;
  pairedDeviceId: string | null;
  pairedDeviceLabel: string | null;
}

export type DareCardStatusType = 'accepted' | 'completed' | 'skipped';

export interface CardStatusRecord {
  status: DareCardStatusType;
  byRole: DeviceRole;
  updatedAt: number;
}

export interface TonightQuestionHighlight {
  realmId: string;
  setId: string;
  questionId: string;
  note?: string;
  updatedAt: number;
  giftedByRole: 'wife';
}

export interface MagazineModeProgress {
  completedIssueIds: string[];
  exploredPageIds: string[];
  favoriteIssueIds: string[];
  revealedScratchIds?: string[];
  moodChoicesByIssue?: Record<string, string>;
  updatedAt: number | null;
}

export interface ModeProgressRegistry {
  magazine?: MagazineModeProgress;
  questions: {
    updatedAt: number | null;
  };
  cards: {
    sessionsCompleted: number;
    drawnCount: number;
    drawnCardIds?: string[];
    drawnByRole?: Record<string, DeviceRole>;
    favoriteCardIds: string[];
    favoriteByRole?: Record<string, DeviceRole>;
    cardStatusById?: Record<string, CardStatusRecord>;
    updatedAt: number | null;
  };
  dialogue: {
    sessionsCompleted: number;
    discussedTopicIds: string[];
    discussedByRole?: Record<string, DeviceRole>;
    favoriteTopicIds: string[];
    favoriteByRole?: Record<string, DeviceRole>;
    updatedAt: number | null;
  };
  challenges: {
    sessionsCompleted: number;
    completedChallengeIds: string[];
    completedByRole?: Record<string, DeviceRole>;
    updatedAt: number | null;
  };
}

export type PartnerReactionType = 'admired' | 'close-to-heart' | 'plan-together';

export interface QuestionReactionRecord {
  reaction: PartnerReactionType;
  updatedAt: number;
}

export type PredictionAlignmentLevel = 'exact' | 'partial' | 'discovery';

export interface PartnerPredictionRecord {
  guessedOptionIds: string[];
  updatedAt: number;
}

export type ChatAttachmentKind =
  | 'question'
  | 'realm-keepsake'
  | 'card'
  | 'dialogue'
  | 'challenge'
  | 'magazine'
  | 'memory';

export interface ChatCardRef {
  kind: ChatAttachmentKind;
  title: string;
  subtitle?: string;
  badge?: string;
  accentHex?: string;
  realmId?: string;
  setId?: string;
  questionId?: string;
  questionNumber?: number;
  modeId?: 'mode-magazine' | 'mode-cards' | 'mode-dialogue' | 'mode-challenges';
  itemId?: string;
  memoryId?: string;
}

export interface ChatReplyRef {
  messageId: string;
  senderName: string;
  excerpt: string;
}

export interface ChatDiscussPayload {
  text: string;
  cardRef?: ChatCardRef;
}

export type ChatDiscussInput = string | ChatDiscussPayload;

export interface ChatMessageLikeRecord {
  wife?: boolean;
  husband?: boolean;
  wifeUpdatedAt?: number;
  husbandUpdatedAt?: number;
}

export type MemorySourceKind =
  | 'question'
  | 'card'
  | 'dialogue'
  | 'challenge'
  | 'magazine'
  | 'chat'
  | 'custom';

export interface SpecialMemoryItem {
  id: string;
  sourceKind: MemorySourceKind;
  title: string;
  excerpt: string;
  note?: string;
  accentHex?: string;
  createdByRole: DeviceRole;
  createdAt: number;
  cardRef?: ChatCardRef;
}

export const CURRENT_PROGRESS_SCHEMA_VERSION = 3;
export const CURRENT_CHAT_SCHEMA_VERSION = 2;
export const CURRENT_CLOUD_SCHEMA_VERSION = 2;

export interface GameProgress {
  schemaVersion?: number;
  deviceId: string;
  role: DeviceRole;
  /** Whether the user has completed the one-time first-install edition choice (Wife or Husband) */
  roleConfigured: boolean;
  playerName: string;
  /** Active/local answers for the Questions mode */
  answersBySet: Record<string, Record<string, string[]>>;
  /** IDs of completed sets for local Questions mode */
  completedSetIds: string[];
  /** Archived legacy answers from temporary realm-* worlds during v2 -> v3 migration */
  legacyAnswersArchive?: Record<string, Record<string, string[]>>;
  /** Whether the Warm Covenant Card has been dismissed once by the user */
  covenantShownOnce?: boolean;
  /** Realms where the 4.5s primingWhisper silk curtain has already been shown (Wife-local) */
  seenWhisperRealmIds?: string[];
  /** Realms where SmartAnchor safety note has been permanently acknowledged (Wife-local) */
  dismissedSmartAnchorRealmIds?: string[];
  /** Wife's chosen nightly pulse mood for non-linear recommendation */
  sessionMomentMood?: NightlyVibeMood;
  /** Questions softly deferred for another night (questionId -> timestamp) */
  deferredQuestionIds?: Record<string, number>;
  /** Timestamps of soft re-calibrations by questionId */
  recalibrationTimestamps?: Record<string, number>;
  /** Real-world micro-dare follow-up check-ins (capped <= 40) */
  realityCheckIns?: RealityCheckInRecord[];
  /** Evolution snapshots capturing tone shift on re-played questions (capped <= 40) */
  evolutionSnapshots?: EvolutionSnapshotRecord[];
  /** Partner greenlight acknowledgements by axis/question id */
  partnerGreenlights?: Record<string, number>;
  /** Local partner/husband reactions keyed by `${setId}::${questionId}` */
  questionReactions?: Record<string, QuestionReactionRecord>;
  /** Husband's prediction guesses keyed by `${setId}::${questionId}` */
  partnerPredictions?: Record<string, PartnerPredictionRecord>;
  /** Persistent per-role likes on chat messages keyed by ChatMessage.id */
  chatMessageLikes?: Record<string, ChatMessageLikeRecord>;
  /** Shared special memories vault saved from questions, interactive modes, chat, or manual notes */
  specialMemories?: SpecialMemoryItem[];
  /** Tombstones for deleted memories so deletions sync cleanly without resurrection */
  deletedMemoryIds?: string[];
  memoriesUpdatedAt?: number;
  /** Wife's gifted question highlight for tonight's prediction */
  tonightHighlight?: TonightQuestionHighlight | null;
  tonightHighlightUpdatedAt?: number;
  modeProgress: ModeProgressRegistry;
  partnerSnapshot: PartnerSnapshot;
  settings: GameSettings;
}

export interface RealmCatalogMeta {
  id: string;
  order: number;
  romanNumeral: string;
  semanticSlug: string;
  journeyId: string;
  title: string;
  tagline: string;
  description: string;
  primingWhisper: string;
  readinessTier: 1 | 2 | 3 | 4 | 5 | 6;
  stageRole: RealmStageRole;
  accentHex: string;
  secondaryHex: string;
  artworkSrc: string;
  motif: RealmMotif;
  pulseCount: number;
  questionCount: number;
}

export interface ContentPackManifest {
  id: string;
  version: number;
  title: string;
  locale: 'ar';
  realmIds: string[];
  modeIds: string[];
}

export type ChatDeliveryVia = 'local' | 'nearby' | 'cloud' | 'hybrid';

export type ChatMediaKind = 'image' | 'audio' | 'file';

export interface ChatMediaAttachment {
  kind: ChatMediaKind;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  durationSec?: number;
  width?: number;
  height?: number;
}

export interface ChatMessage {
  id: string;
  senderRole: DeviceRole;
  senderName: string;
  senderDeviceId: string;
  text: string;
  cardRef?: ChatCardRef;
  replyTo?: ChatReplyRef;
  media?: ChatMediaAttachment;
  createdAt: number;
  deliveredVia: ChatDeliveryVia;
  pendingNearbyAck: boolean;
  pendingCloudUpload: boolean;
}

export type ScreenId =
  | 'home'
  | 'modes'
  | 'magazine'
  | 'realms'
  | 'interactive'
  | 'question'
  | 'completion'
  | 'log'
  | 'chat'
  | 'profile';

