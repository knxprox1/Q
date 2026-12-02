import {
  CURRENT_PROGRESS_SCHEMA_VERSION,
  type CardStatusRecord,
  type ChatMessageLikeRecord,
  type DareCardStatusType,
  type DeviceRole,
  type EvolutionSnapshotRecord,
  type GameMode,
  type GameProgress,
  type GameRealm,
  type MagazineModeProgress,
  type ModeProgressRegistry,
  type NightlyVibeMood,
  type OptionToneTag,
  type PartnerPredictionRecord,
  type PartnerReactionType,
  type PartnerSnapshot,
  type PredictionAlignmentLevel,
  type QuestionOption,
  type QuestionReactionRecord,
  type QuestionSet,
  type RealityCheckInOutcome,
  type RealityCheckInRecord,
  type SpecialMemoryItem,
  type ThemeMode,
  type TonightQuestionHighlight,
} from '../data/types';
import {
  areChatLikeMapsEqual,
  areSpecialMemoriesEqual,
  getChatLikesUpdatedAt,
  mergeChatMessageLikesMap,
  mergeSpecialMemories,
  sanitizeChatMessageLikes,
  sanitizeDeletedMemoryIds,
  sanitizeSpecialMemories,
} from './chatMemories';
import { getModeDefinition, MODE_REGISTRY, type ModeMetricsContext } from './modeRegistry';
import { FORBIDDEN_RECORD_KEYS, MAX_IDENTIFIER_LENGTH } from '../utils/sanitize';
import {
  isLocalVaultWriteProtected,
  isStorageQuotaError,
  recordBootStorageIssue,
  reportStorageWriteIssue,
  sealLocalStoragePayload,
  shouldBlockEncryptedStorageOverwrite,
  unsealLocalStoragePayload,
} from '../utils/security';

export const STORAGE_KEY = 'layali_alward_progress_v1';
const LEGACY_STORAGE_KEY = 'after_dark_progress_v1';

export const DEFAULT_WIFE_NAME = 'ضيفـة الليل';
export const DEFAULT_HUSBAND_NAME = 'رفيـق الليل';

export function generateDeviceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `lw-${crypto.randomUUID()}`;
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `lw-${Date.now().toString(36)}-${hex}`;
  }
  return `lw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createInitialMagazineProgress(): MagazineModeProgress {
  return {
    completedIssueIds: [],
    exploredPageIds: [],
    favoriteIssueIds: [],
    revealedScratchIds: [],
    moodChoicesByIssue: {},
    updatedAt: null,
  };
}

export function createInitialModeProgress(): ModeProgressRegistry {
  return {
    magazine: createInitialMagazineProgress(),
    questions: {
      updatedAt: null,
    },
    cards: {
      sessionsCompleted: 0,
      drawnCount: 0,
      drawnCardIds: [],
      favoriteCardIds: [],
      updatedAt: null,
    },
    dialogue: {
      sessionsCompleted: 0,
      discussedTopicIds: [],
      favoriteTopicIds: [],
      updatedAt: null,
    },
    challenges: {
      sessionsCompleted: 0,
      completedChallengeIds: [],
      updatedAt: null,
    },
  };
}

export function getDefaultPartnerName(role: DeviceRole): string {
  return role === 'husband' ? 'الشريكة' : 'الشريك';
}

export function createInitialPartnerSnapshot(role: DeviceRole = 'wife'): PartnerSnapshot {
  return {
    partnerName: getDefaultPartnerName(role),
    answersBySet: {},
    completedSetIds: [],
    lastSyncedAt: null,
    pairedDeviceId: null,
    pairedDeviceLabel: null,
  };
}

export const TONE_PRIORITY_ORDER: readonly OptionToneTag[] = [
  'boundary',
  'hesitation',
  'safety',
  'emotional',
  'curiosity',
  'sensory',
  'visual',
  'somatic',
  'interoceptive',
  'desire',
  'agency',
];

const VALID_TONE_TAGS = new Set<OptionToneTag>(TONE_PRIORITY_ORDER);

const NIGHTLY_VIBE_RECOMMENDED_IDS: Record<NightlyVibeMood, readonly string[]> = {
  tired: ['a03', 'a04', 'a23', 'a01', 'realm-03-body', 'realm-04-meaning', 'realm-16-consent'],
  calm: ['a07', 'a11', 'a13', 'a01', 'realm-06-acceptance', 'realm-10-sensory'],
  curious: ['a06', 'a09', 'a20', 'a01', 'realm-08-curiosity', 'realm-09-fantasy'],
  bold: ['a17', 'a18', 'a19', 'a21', 'a01', 'realm-12-arousal', 'realm-13-pleasure'],
};

export function resolveDominantToneTag(
  selectedOptions: QuestionOption[]
): OptionToneTag | undefined {
  let bestTag: OptionToneTag | undefined;
  let bestRank = Number.POSITIVE_INFINITY;
  for (const opt of selectedOptions) {
    if (!opt.toneTag || !VALID_TONE_TAGS.has(opt.toneTag)) continue;
    const rank = TONE_PRIORITY_ORDER.indexOf(opt.toneTag);
    if (rank !== -1 && rank < bestRank) {
      bestRank = rank;
      bestTag = opt.toneTag;
    }
  }
  return bestTag;
}

export function hasHardBoundarySelection(selectedOptions: QuestionOption[]): boolean {
  return selectedOptions.some((opt) => opt.isHardBoundary === true);
}

export function createInitialProgress(
  role: DeviceRole = 'wife',
  roleConfigured = false
): GameProgress {
  return {
    schemaVersion: CURRENT_PROGRESS_SCHEMA_VERSION,
    deviceId: generateDeviceId(),
    role,
    roleConfigured,
    playerName: role === 'husband' ? DEFAULT_HUSBAND_NAME : DEFAULT_WIFE_NAME,
    answersBySet: {},
    completedSetIds: [],
    legacyAnswersArchive: {},
    covenantShownOnce: false,
    seenWhisperRealmIds: [],
    dismissedSmartAnchorRealmIds: [],
    deferredQuestionIds: {},
    recalibrationTimestamps: {},
    realityCheckIns: [],
    evolutionSnapshots: [],
    partnerGreenlights: {},
    questionReactions: {},
    partnerPredictions: {},
    chatMessageLikes: {},
    specialMemories: [],
    deletedMemoryIds: [],
    memoriesUpdatedAt: 0,
    modeProgress: createInitialModeProgress(),
    partnerSnapshot: createInitialPartnerSnapshot(role),
    settings: {
      soundEnabled: true,
      motionEnabled: true,
      hapticsEnabled: true,
      privacyCurtainEnabled: true,
      cloudAutoSyncEnabled: true,
      themeMode: 'auto',
    },
  };
}

/**
 * Locks the device edition (Wife or Husband) once upon initial install / onboarding.
 */
export function lockInitialDeviceRole(
  progress: GameProgress,
  chosenRole: DeviceRole,
  customName?: string
): GameProgress {
  const trimmed = customName?.trim().slice(0, 24) ?? '';
  const defaultForRole = chosenRole === 'husband' ? DEFAULT_HUSBAND_NAME : DEFAULT_WIFE_NAME;
  const shouldUseDefault =
    !trimmed ||
    trimmed === DEFAULT_WIFE_NAME ||
    trimmed === DEFAULT_HUSBAND_NAME;

  const currentPartnerName = progress.partnerSnapshot.partnerName;
  const isDefaultPartnerLabel =
    !currentPartnerName ||
    currentPartnerName === 'الشريك' ||
    currentPartnerName === 'الشريكة';

  return {
    ...progress,
    role: chosenRole,
    roleConfigured: true,
    playerName: shouldUseDefault ? defaultForRole : trimmed,
    partnerSnapshot: {
      ...progress.partnerSnapshot,
      partnerName: isDefaultPartnerLabel
        ? getDefaultPartnerName(chosenRole)
        : currentPartnerName,
    },
  };
}

/**
 * Safely switches the device edition (Wife <-> Husband) from Settings.
 * Resets pairing/partner snapshot state so the wrong-role vault or peer pin does not leak,
 * while preserving the device ID, settings, and Wife's own local answers if she switches back.
 */
export function switchDeviceRole(
  progress: GameProgress,
  nextRole: DeviceRole
): GameProgress {
  const usingDefaultName =
    progress.playerName === DEFAULT_WIFE_NAME ||
    progress.playerName === DEFAULT_HUSBAND_NAME ||
    !progress.playerName.trim();

  return {
    ...progress,
    role: nextRole,
    roleConfigured: true,
    playerName: usingDefaultName
      ? nextRole === 'husband'
        ? DEFAULT_HUSBAND_NAME
        : DEFAULT_WIFE_NAME
      : progress.playerName,
    questionReactions: {},
    partnerPredictions: {},
    chatMessageLikes: {},
    specialMemories: [],
    deletedMemoryIds: [],
    memoriesUpdatedAt: 0,
    tonightHighlight: null,
    tonightHighlightUpdatedAt: 0,
    partnerSnapshot: createInitialPartnerSnapshot(nextRole),
  };
}

export function setSessionMomentMood(
  progress: GameProgress,
  mood: NightlyVibeMood | undefined
): GameProgress {
  if (mood === undefined) {
    const next = { ...progress };
    delete next.sessionMomentMood;
    return next;
  }
  return {
    ...progress,
    sessionMomentMood: mood,
  };
}

export function markCovenantShownOnce(progress: GameProgress): GameProgress {
  if (progress.covenantShownOnce) return progress;
  return {
    ...progress,
    covenantShownOnce: true,
  };
}

export function markRealmWhisperSeen(progress: GameProgress, realmId: string): GameProgress {
  if (!realmId) return progress;
  const current = progress.seenWhisperRealmIds ?? [];
  if (current.includes(realmId)) return progress;
  return {
    ...progress,
    seenWhisperRealmIds: [...current, realmId],
  };
}

export function dismissSmartAnchor(progress: GameProgress, realmId: string): GameProgress {
  if (!realmId) return progress;
  const current = progress.dismissedSmartAnchorRealmIds ?? [];
  if (current.includes(realmId)) return progress;
  return {
    ...progress,
    dismissedSmartAnchorRealmIds: [...current, realmId],
  };
}

export function deferQuestionForLater(
  progress: GameProgress,
  questionId: string,
  timestamp = Date.now()
): GameProgress {
  return {
    ...progress,
    deferredQuestionIds: {
      ...(progress.deferredQuestionIds ?? {}),
      [questionId]: Math.max(0, Math.floor(timestamp)),
    },
  };
}

export function acknowledgePartnerGreenlight(
  progress: GameProgress,
  targetId: string,
  timestamp = Date.now()
): GameProgress {
  return {
    ...progress,
    partnerGreenlights: {
      ...(progress.partnerGreenlights ?? {}),
      [targetId]: Math.max(0, Math.floor(timestamp)),
    },
  };
}

export function recordRealityCheckIn(
  progress: GameProgress,
  entry: {
    axisId: string;
    setId: string;
    outcome: RealityCheckInOutcome;
    recordedAt?: number;
  }
): GameProgress {
  const existing = (progress.realityCheckIns ?? []).filter((item) => item.setId !== entry.setId);
  const next: RealityCheckInRecord = {
    recordedAt: Math.max(0, Math.floor(entry.recordedAt ?? Date.now())),
    axisId: entry.axisId,
    setId: entry.setId,
    outcome: entry.outcome,
  };
  return {
    ...progress,
    realityCheckIns: [...existing, next].slice(-40),
  };
}

export function recordEvolutionSnapshot(
  progress: GameProgress,
  entry: {
    axisId: string;
    questionId: string;
    fromTones: OptionToneTag[];
    toTones: OptionToneTag[];
    shiftNote: string;
    recordedAt?: number;
  }
): GameProgress {
  const ts = Math.max(0, Math.floor(entry.recordedAt ?? Date.now()));
  const next: EvolutionSnapshotRecord = {
    recordedAt: ts,
    axisId: entry.axisId,
    questionId: entry.questionId,
    fromTones: entry.fromTones,
    toTones: entry.toTones,
    shiftNote: entry.shiftNote.slice(0, 140),
  };
  return {
    ...progress,
    recalibrationTimestamps: {
      ...(progress.recalibrationTimestamps ?? {}),
      [entry.questionId]: ts,
    },
    evolutionSnapshots: [...(progress.evolutionSnapshots ?? []), next].slice(-40),
  };
}

export type PartnerConnectionStatus = 'connected' | 'waiting' | 'pending' | 'error' | 'offline';

export function computePartnerConnectionStatus(params: {
  nearbyStatus: string;
  isCloudLinked: boolean;
  isOnline: boolean;
  cloudAutoSyncEnabled: boolean;
  cloudStatus: string;
  cloudPartnerJoined: boolean;
}): PartnerConnectionStatus {
  if (params.nearbyStatus === 'connected') {
    return 'connected';
  }
  const hasActiveCloudLink =
    params.isCloudLinked &&
    params.isOnline &&
    params.cloudAutoSyncEnabled &&
    (params.cloudStatus === 'synced' || params.cloudStatus === 'syncing');

  if (hasActiveCloudLink && params.cloudPartnerJoined) {
    return 'connected';
  }
  if (
    params.nearbyStatus === 'error' ||
    (params.isCloudLinked && params.cloudStatus === 'error')
  ) {
    return 'error';
  }
  if (params.isCloudLinked && params.cloudStatus === 'offline-pending') {
    return 'pending';
  }
  if (
    params.nearbyStatus === 'waiting-peer' ||
    params.nearbyStatus === 'connecting' ||
    (params.isCloudLinked && !params.cloudPartnerJoined)
  ) {
    return 'waiting';
  }
  return 'offline';
}

/**
 * Returns a GameProgress-shaped view reflecting the Questions source appropriate
 * for the active device role:
 * - Wife role: her own local answers (`progress.answersBySet`)
 * - Husband role: the synced partner answers (`progress.partnerSnapshot.answersBySet`)
 */
export function getQuestionsViewProgress(progress: GameProgress): GameProgress {
  if (progress.role !== 'husband') {
    return progress;
  }
  return {
    ...progress,
    answersBySet: progress.partnerSnapshot.answersBySet,
    completedSetIds: progress.partnerSnapshot.completedSetIds,
  };
}

/**
 * يضمن قبول اللقطات الأحدث فقط عبر مقارنة ساعة جهاز الزوجة (monotonic revision)
 * لمنع تراجع الإجابات أو تضارب المزامنة بين القريب والسحابي.
 */
export function shouldApplyIncomingSnapshotRevision(
  currentLastSyncedAt: number | null | undefined,
  incomingUpdatedAt: number | null | undefined
): boolean {
  const cur = typeof currentLastSyncedAt === 'number' && Number.isFinite(currentLastSyncedAt)
    ? currentLastSyncedAt
    : 0;
  const incoming = typeof incomingUpdatedAt === 'number' && Number.isFinite(incomingUpdatedAt)
    ? incomingUpdatedAt
    : 0;
  if (cur <= 0) return true;
  return incoming > cur;
}

function areAnswersSnapshotsEqual(
  a: Record<string, Record<string, string[]>>,
  b: Record<string, Record<string, string[]>>
): boolean {
  const setsA = Object.keys(a);
  const setsB = Object.keys(b);
  if (setsA.length !== setsB.length) return false;
  for (const setId of setsA) {
    const qMapA = a[setId];
    const qMapB = b[setId];
    if (!qMapB) return false;
    const qKeysA = Object.keys(qMapA);
    const qKeysB = Object.keys(qMapB);
    if (qKeysA.length !== qKeysB.length) return false;
    for (const qId of qKeysA) {
      const picksA = qMapA[qId];
      const picksB = qMapB[qId];
      if (!picksB || picksA.length !== picksB.length) return false;
      for (let i = 0; i < picksA.length; i += 1) {
        if (picksA[i] !== picksB[i]) return false;
      }
    }
  }
  return true;
}

/**
 * Accepts strictly newer revisions, AND reconciles equal-timestamp full snapshots
 * when answers or completed sets differ (recovering missed live packets without allowing rollback).
 */
export function shouldAcceptPartnerSnapshotUpdate(
  currentSnapshot: PartnerSnapshot,
  incomingUpdatedAt: number | null | undefined,
  incomingAnswersBySet: Record<string, Record<string, string[]>>,
  incomingCompletedSetIds: string[] = []
): boolean {
  if (shouldApplyIncomingSnapshotRevision(currentSnapshot.lastSyncedAt, incomingUpdatedAt)) {
    return true;
  }
  const cur =
    typeof currentSnapshot.lastSyncedAt === 'number' &&
    Number.isFinite(currentSnapshot.lastSyncedAt)
      ? currentSnapshot.lastSyncedAt
      : 0;
  const incoming =
    typeof incomingUpdatedAt === 'number' && Number.isFinite(incomingUpdatedAt)
      ? incomingUpdatedAt
      : 0;
  if (cur > 0 && incoming === cur) {
    const cleanIncomingAnswers = sanitizeAnswersBySet(incomingAnswersBySet);
    if (!areAnswersSnapshotsEqual(currentSnapshot.answersBySet, cleanIncomingAnswers)) {
      return true;
    }
    const cleanCurCompleted = Array.from(new Set(currentSnapshot.completedSetIds)).sort();
    const cleanNextCompleted = Array.from(new Set(incomingCompletedSetIds)).sort();
    if (cleanCurCompleted.length !== cleanNextCompleted.length) return true;
    return cleanCurCompleted.some((id, idx) => id !== cleanNextCompleted[idx]);
  }
  return false;
}

export function applyIncomingPartnerSnapshot(
  progress: GameProgress,
  incoming: {
    partnerName?: string;
    answersBySet: Record<string, Record<string, string[]>>;
    completedSetIds: string[];
    pairedDeviceId?: string | null;
    pairedDeviceLabel?: string | null;
    syncedAt?: number;
  }
): GameProgress {
  const cleanAnswers = sanitizeAnswersBySet(incoming.answersBySet);
  const cleanCompleted = Array.isArray(incoming.completedSetIds)
    ? incoming.completedSetIds.filter((id): id is string => typeof id === 'string')
    : [];

  const resolvedSyncedAt =
    typeof incoming.syncedAt === 'number' && Number.isFinite(incoming.syncedAt)
      ? incoming.syncedAt
      : (progress.partnerSnapshot.lastSyncedAt ?? 1);

  return {
    ...progress,
    partnerSnapshot: {
      partnerName:
        typeof incoming.partnerName === 'string' && incoming.partnerName.trim()
          ? incoming.partnerName.trim().slice(0, 24)
          : progress.partnerSnapshot.partnerName || getDefaultPartnerName(progress.role),
      answersBySet: cleanAnswers,
      completedSetIds: cleanCompleted,
      lastSyncedAt: resolvedSyncedAt,
      pairedDeviceId:
        incoming.pairedDeviceId !== undefined
          ? incoming.pairedDeviceId
          : progress.partnerSnapshot.pairedDeviceId,
      pairedDeviceLabel:
        incoming.pairedDeviceLabel !== undefined
          ? incoming.pairedDeviceLabel
          : progress.partnerSnapshot.pairedDeviceLabel,
    },
  };
}

/**
 * Clears the pinned partner device ID while preserving already-synced partner answers,
 * allowing explicit re-pairing if a spouse switches to a new phone.
 */
export function unpinPartnerDevice(progress: GameProgress): GameProgress {
  return {
    ...progress,
    partnerSnapshot: {
      ...progress.partnerSnapshot,
      pairedDeviceId: null,
      pairedDeviceLabel: null,
    },
  };
}

/**
 * Pure toggle for multi-select or single-select question options.
 */
export function toggleOptionSelection(
  currentSelected: string[],
  optionId: string,
  allowMultiple: boolean,
  maxSelect?: number
): string[] {
  const exists = currentSelected.includes(optionId);

  if (!allowMultiple) {
    return exists ? [] : [optionId];
  }

  if (exists) {
    return currentSelected.filter((id) => id !== optionId);
  }

  if (typeof maxSelect === 'number' && maxSelect > 0 && currentSelected.length >= maxSelect) {
    // Replace oldest selection when cap is reached
    return [...currentSelected.slice(1), optionId];
  }

  return [...currentSelected, optionId];
}

export function canConfirmQuestion(selectedOptions: string[], minSelect: number): boolean {
  return selectedOptions.length >= Math.max(1, minSelect);
}

export function getNextMonotonicQuestionTimestamp(
  prevUpdatedAt: number | null | undefined,
  now = Date.now()
): number {
  const prev =
    typeof prevUpdatedAt === 'number' && Number.isFinite(prevUpdatedAt) ? prevUpdatedAt : 0;
  return Math.max(now, prev + 1);
}

export function confirmQuestionAnswer(
  progress: GameProgress,
  setId: string,
  questionId: string,
  selectedOptions: string[],
  totalQuestionsInSet: number,
  updatedAt?: number
): GameProgress {
  const uniqueSelected = Array.from(new Set(selectedOptions));
  const prevSetAnswers = progress.answersBySet[setId] ?? {};
  const nextSetAnswers: Record<string, string[]> = {
    ...prevSetAnswers,
    [questionId]: uniqueSelected,
  };

  const answeredCount = Object.keys(nextSetAnswers).filter(
    (qId) => (nextSetAnswers[qId]?.length ?? 0) > 0
  ).length;

  const isNowCompleted = totalQuestionsInSet > 0 && answeredCount >= totalQuestionsInSet;
  const nextCompletedSetIds = isNowCompleted
    ? progress.completedSetIds.includes(setId)
      ? progress.completedSetIds
      : [...progress.completedSetIds, setId]
    : progress.completedSetIds.filter((id) => id !== setId);

  const nextAnswersBySet = {
    ...progress.answersBySet,
    [setId]: nextSetAnswers,
  };

  const nextUpdatedAt =
    typeof updatedAt === 'number' && Number.isFinite(updatedAt)
      ? Math.max(updatedAt, (progress.modeProgress.questions.updatedAt ?? 0) + 1)
      : getNextMonotonicQuestionTimestamp(progress.modeProgress.questions.updatedAt);

  return {
    ...progress,
    answersBySet: nextAnswersBySet,
    completedSetIds: nextCompletedSetIds,
    modeProgress: {
      ...progress.modeProgress,
      questions: {
        updatedAt: nextUpdatedAt,
      },
    },
  };
}

export interface SetProgressSummary {
  totalQuestions: number;
  answeredQuestions: number;
  totalSelectionsCount: number;
  isCompleted: boolean;
  percent: number;
  status: 'new' | 'in-progress' | 'completed';
}

export function getSetProgress(progress: GameProgress, set: QuestionSet): SetProgressSummary {
  const setAnswers = progress.answersBySet[set.id] ?? {};
  let answeredQuestions = 0;
  let totalSelectionsCount = 0;

  for (const question of set.questions) {
    const picks = setAnswers[question.id] ?? [];
    if (picks.length > 0) {
      answeredQuestions += 1;
      totalSelectionsCount += picks.length;
    }
  }

  const totalQuestions = set.questions.length;
  const isCompleted = totalQuestions > 0 && answeredQuestions >= totalQuestions;
  const percent = totalQuestions > 0 ? Math.round((answeredQuestions / totalQuestions) * 100) : 0;

  let status: SetProgressSummary['status'] = 'new';
  if (isCompleted) {
    status = 'completed';
  } else if (answeredQuestions > 0) {
    status = 'in-progress';
  }

  return {
    totalQuestions,
    answeredQuestions,
    totalSelectionsCount,
    isCompleted,
    percent,
    status,
  };
}

export interface RealmProgressSummary {
  totalSets: number;
  completedSets: number;
  totalQuestions: number;
  answeredQuestions: number;
  percent: number;
  isRealmCompleted: boolean;
}

export function getRealmProgress(progress: GameProgress, realm: GameRealm): RealmProgressSummary {
  let completedSets = 0;
  let totalQuestions = 0;
  let answeredQuestions = 0;

  for (const set of realm.sets) {
    const summary = getSetProgress(progress, set);
    if (summary.isCompleted) {
      completedSets += 1;
    }
    totalQuestions += summary.totalQuestions;
    answeredQuestions += summary.answeredQuestions;
  }

  const totalSets = realm.sets.length;
  const percent = totalQuestions > 0 ? Math.round((answeredQuestions / totalQuestions) * 100) : 0;
  const isRealmCompleted = totalSets > 0 && completedSets >= totalSets;

  return {
    totalSets,
    completedSets,
    totalQuestions,
    answeredQuestions,
    percent,
    isRealmCompleted,
  };
}

export interface OverallProgressSummary {
  totalRealms: number;
  completedRealms: number;
  totalSets: number;
  completedSets: number;
  totalQuestions: number;
  answeredQuestions: number;
  totalSelectionsCount: number;
  percent: number;
}

export function getOverallProgress(progress: GameProgress, realms: GameRealm[]): OverallProgressSummary {
  let completedRealms = 0;
  let totalSets = 0;
  let completedSets = 0;
  let totalQuestions = 0;
  let answeredQuestions = 0;
  let totalSelectionsCount = 0;

  for (const realm of realms) {
    let realmCompletedSets = 0;
    for (const set of realm.sets) {
      const sp = getSetProgress(progress, set);
      if (sp.isCompleted) {
        realmCompletedSets += 1;
      }
      totalSets += 1;
      totalQuestions += sp.totalQuestions;
      answeredQuestions += sp.answeredQuestions;
      totalSelectionsCount += sp.totalSelectionsCount;
    }
    completedSets += realmCompletedSets;
    if (realm.sets.length > 0 && realmCompletedSets >= realm.sets.length) {
      completedRealms += 1;
    }
  }

  const percent = totalQuestions > 0 ? Math.round((answeredQuestions / totalQuestions) * 100) : 0;

  return {
    totalRealms: realms.length,
    completedRealms,
    totalSets,
    completedSets,
    totalQuestions,
    answeredQuestions,
    totalSelectionsCount,
    percent,
  };
}

export interface PlatformProgressSummary {
  totalModes: number;
  availableModes: number;
  activeModesCount: number;
  totalRoundsCompleted: number;
  localRoundsCompleted: number;
  totalSavedEntries: number;
  overallPercent: number;
  questionsSummary: OverallProgressSummary;
  partnerSynced: boolean;
}

/**
 * Mode-agnostic progress summary across the entire multi-mode platform,
 * combining Questions mode (wife local or husband synced partner view) plus
 * upcoming live modes (Cards, Dialogue, Challenges).
 */
export function getPlatformProgress(
  progress: GameProgress,
  modes: GameMode[],
  realms: GameRealm[]
): PlatformProgressSummary {
  const viewProgress = getQuestionsViewProgress(progress);
  const questionsSummary = getOverallProgress(viewProgress, realms);
  const partnerSynced =
    progress.role !== 'husband' || progress.partnerSnapshot.lastSyncedAt !== null;

  const availableModesList = modes.filter((m) => m.isAvailable);
  const availableModes = availableModesList.length || 1;

  const ctx: ModeMetricsContext = {
    questionsPercent: questionsSummary.percent,
    questionsAnswered: questionsSummary.answeredQuestions,
    questionsTotal: questionsSummary.totalQuestions,
    questionsCompletedSets: questionsSummary.completedSets,
    totalSets: questionsSummary.totalSets,
    realmsCount: realms.length,
  };

  let activeModesCount = 0;
  let localRoundsCompleted = 0;
  let totalRoundsCompleted = 0;
  let totalSavedEntries = 0;

  for (const def of MODE_REGISTRY) {
    if (def.isActive(progress, ctx)) {
      activeModesCount += 1;
    }
    const rounds = def.getRoundsCompleted(progress, ctx);
    totalRoundsCompleted += rounds;
    if (def.id !== 'mode-questions' || progress.role === 'wife') {
      localRoundsCompleted += rounds;
    }
    totalSavedEntries += def.getSavedEntriesCount(progress, questionsSummary.totalSelectionsCount);
  }

  const modePercents: number[] = [];
  for (const mode of availableModesList) {
    const def = getModeDefinition(mode.id);
    if (def) {
      modePercents.push(def.getPercent(progress, ctx));
    }
  }
  const overallPercent =
    modePercents.length > 0
      ? Math.round(modePercents.reduce((sum, pct) => sum + pct, 0) / modePercents.length)
      : questionsSummary.percent;

  return {
    totalModes: modes.length,
    availableModes,
    activeModesCount,
    totalRoundsCompleted,
    localRoundsCompleted,
    totalSavedEntries,
    overallPercent,
    questionsSummary,
    partnerSynced,
  };
}

export function getNextUnansweredQuestionIndex(
  setAnswers: Record<string, string[]> | undefined,
  set: QuestionSet
): number {
  const answers = setAnswers ?? {};
  const idx = set.questions.findIndex((q) => (answers[q.id]?.length ?? 0) === 0);
  return idx >= 0 ? idx : 0;
}

export function getNextUnansweredIndexAfter(
  setAnswers: Record<string, string[]> | undefined,
  set: QuestionSet,
  currentIndex: number
): number {
  const total = set.questions.length;
  if (total === 0) return -1;
  const answers = setAnswers ?? {};
  const safeStart = Math.max(0, Math.min(currentIndex, total - 1));

  for (let offset = 1; offset <= total; offset += 1) {
    const idx = (safeStart + offset) % total;
    if ((answers[set.questions[idx].id]?.length ?? 0) === 0) {
      return idx;
    }
  }
  return -1;
}

export interface ResumeTarget {
  realm: GameRealm;
  set: QuestionSet;
  questionIndex: number;
  reason?: 'in-progress' | 'updated' | 'next-set' | 'review';
}

export function getResumeTarget(
  progress: GameProgress,
  realms: GameRealm[],
  updatedSetIds: string[] = []
): ResumeTarget | null {
  const overall = getOverallProgress(progress, realms);
  if (overall.answeredQuestions === 0) return null;

  const isHusband = progress.role === 'husband';

  if (isHusband && updatedSetIds.length > 0) {
    const updatedSet = new Set(updatedSetIds);
    for (const realm of realms) {
      for (const set of realm.sets) {
        if (updatedSet.has(set.id) && getSetProgress(progress, set).answeredQuestions > 0) {
          return {
            realm,
            set,
            questionIndex: 0,
            reason: 'updated',
          };
        }
      }
    }
  }

  // 1. Prefer an active in-progress level (has at least 1 answer and < 100%)
  for (const realm of realms) {
    for (const set of realm.sets) {
      const summary = getSetProgress(progress, set);
      if (summary.status === 'in-progress') {
        return {
          realm,
          set,
          questionIndex: isHusband
            ? 0
            : getNextUnansweredQuestionIndex(progress.answersBySet[set.id], set),
          reason: 'in-progress',
        };
      }
    }
  }

  // Husband cannot play unanswered (0-answer) levels; only resume partially synced sets unless updatedSetIds exist
  if (isHusband) {
    return null;
  }

  // 2. Otherwise pick the next unstarted level inside a realm already started
  for (const realm of realms) {
    const realmSummary = getRealmProgress(progress, realm);
    if (realmSummary.answeredQuestions > 0 && !realmSummary.isRealmCompleted) {
      const nextSet = realm.sets.find((s) => !getSetProgress(progress, s).isCompleted);
      if (nextSet) {
        return { realm, set: nextSet, questionIndex: 0, reason: 'next-set' };
      }
    }
  }

  // 3. Otherwise pick the first incomplete realm
  for (const realm of realms) {
    const nextSet = realm.sets.find((s) => !getSetProgress(progress, s).isCompleted);
    if (nextSet) {
      return { realm, set: nextSet, questionIndex: 0, reason: 'next-set' };
    }
  }

  return null;
}

/**
 * Returns a review target for Husband when all synced sets are 100% answered
 * (so HomeScreen keeps a quick entry into synced answers without changing getResumeTarget semantics).
 */
export function getPartnerReviewTarget(
  progress: GameProgress,
  realms: GameRealm[],
  updatedSetIds: string[] = []
): ResumeTarget | null {
  if (progress.role !== 'husband') return null;
  const resume = getResumeTarget(progress, realms, updatedSetIds);
  if (resume) return resume;
  for (const realm of realms) {
    for (const set of realm.sets) {
      if (getSetProgress(progress, set).answeredQuestions > 0) {
        return { realm, set, questionIndex: 0, reason: 'review' };
      }
    }
  }
  return null;
}

/**
 * Recommends the most relevant Realm for the active user:
 * 1) Synced updated realm (husband), 2) In-progress realm, 3) First started or Realm 01.
 */
export function getRecommendedRealmId(
  progress: GameProgress,
  realms: GameRealm[],
  updatedSetIds: string[] = []
): string {
  if (realms.length === 0) return '';
  if (progress.role === 'husband' && updatedSetIds.length > 0) {
    const updatedSet = new Set(updatedSetIds);
    const withUpdate = realms.find((r) => r.sets.some((s) => updatedSet.has(s.id)));
    if (withUpdate) return withUpdate.id;
  }

  if (progress.role !== 'husband' && progress.sessionMomentMood) {
    const preferredIds = NIGHTLY_VIBE_RECOMMENDED_IDS[progress.sessionMomentMood];
    for (const targetId of preferredIds) {
      const candidate = realms.find((r) => r.id === targetId || r.semanticSlug === targetId);
      if (candidate && !getRealmProgress(progress, candidate).isRealmCompleted) {
        return candidate.id;
      }
    }
  }

  for (const realm of realms) {
    const summary = getRealmProgress(progress, realm);
    if (summary.answeredQuestions > 0 && !summary.isRealmCompleted) {
      return realm.id;
    }
  }

  if (progress.role === 'husband') {
    const firstWithAnswers = realms.find(
      (r) => getRealmProgress(progress, r).answeredQuestions > 0
    );
    if (firstWithAnswers) return firstWithAnswers.id;
  } else {
    const firstIncomplete = realms.find(
      (r) => !getRealmProgress(progress, r).isRealmCompleted
    );
    if (firstIncomplete) return firstIncomplete.id;
  }

  return realms[0].id;
}

export interface RealmKeepsakeEntry {
  setId: string;
  setTitle: string;
  questionId: string;
  questionNumber: number;
  selectedLabels: string[];
  reaction?: PartnerReactionType;
}

export interface RealmKeepsakeSummary {
  realmId: string;
  realmTitle: string;
  answeredQuestions: number;
  totalQuestions: number;
  entries: RealmKeepsakeEntry[];
  shareText: string;
}

export function getRealmKeepsakeSummary(
  progress: GameProgress,
  realm: GameRealm,
  partnerName = 'الشريكة'
): RealmKeepsakeSummary {
  const viewProgress = getQuestionsViewProgress(progress);
  const realmSummary = getRealmProgress(viewProgress, realm);
  const reactions = progress.questionReactions ?? {};
  const entries: RealmKeepsakeEntry[] = [];

  for (const set of realm.sets) {
    const setAnswers = viewProgress.answersBySet[set.id] ?? {};
    set.questions.forEach((q, idx) => {
      const picked = setAnswers[q.id] ?? [];
      if (picked.length === 0) return;
      const labels = q.options.filter((o) => picked.includes(o.id)).map((o) => o.label);
      if (labels.length === 0) return;
      const reactionRec = reactions[getQuestionReactionKey(set.id, q.id)];
      entries.push({
        setId: set.id,
        setTitle: set.title,
        questionId: q.id,
        questionNumber: idx + 1,
        selectedLabels: labels,
        reaction: reactionRec?.reaction,
      });
    });
  }

  const headerLine =
    progress.role === 'husband'
      ? `خلاصة محور «${realm.title}» من اختيارات ${partnerName}:`
      : `خلاصتي في محور «${realm.title}»:`;
  const lines = entries.slice(0, 5).map(
    (entry) =>
      `• ${entry.setTitle} (س${toArabicDigits(entry.questionNumber)}): ${entry.selectedLabels.join(' · ')}`
  );
  const shareText =
    lines.length > 0 ? `${headerLine}\n${lines.join('\n')}` : headerLine;

  return {
    realmId: realm.id,
    realmTitle: realm.title,
    answeredQuestions: realmSummary.answeredQuestions,
    totalQuestions: realmSummary.totalQuestions,
    entries,
    shareText,
  };
}

export function getQuestionReactionKey(setId: string, questionId: string): string {
  return `${setId}::${questionId}`;
}

export function setQuestionReaction(
  progress: GameProgress,
  setId: string,
  questionId: string,
  reaction: PartnerReactionType,
  now = Date.now()
): GameProgress {
  const key = getQuestionReactionKey(setId, questionId);
  const current = progress.questionReactions ?? {};
  const existing = current[key];
  const nextReactions: Record<string, QuestionReactionRecord> = { ...current };

  if (existing?.reaction === reaction) {
    delete nextReactions[key];
  } else {
    nextReactions[key] = { reaction, updatedAt: now };
  }

  return {
    ...progress,
    questionReactions: nextReactions,
  };
}

export function evaluatePredictionAlignment(
  actualIds: readonly string[],
  guessedIds: readonly string[]
): PredictionAlignmentLevel | null {
  const actualSet = new Set(actualIds.filter(Boolean));
  const guessedSet = new Set(guessedIds.filter(Boolean));
  if (actualSet.size === 0 || guessedSet.size === 0) return null;

  let overlap = 0;
  for (const id of guessedSet) {
    if (actualSet.has(id)) overlap += 1;
  }
  if (overlap === actualSet.size && guessedSet.size === actualSet.size) {
    return 'exact';
  }
  if (overlap > 0) {
    return 'partial';
  }
  return 'discovery';
}

export function setPartnerPrediction(
  progress: GameProgress,
  setId: string,
  questionId: string,
  guessedOptionIds: string[],
  now = Date.now()
): GameProgress {
  const key = getQuestionReactionKey(setId, questionId);
  const current = progress.partnerPredictions ?? {};
  const cleanIds = Array.from(
    new Set(
      guessedOptionIds.filter(
        (id): id is string =>
          typeof id === 'string' &&
          id.length > 0 &&
          id.length <= MAX_ID_LENGTH &&
          !FORBIDDEN_RECORD_KEYS.has(id)
      )
    )
  ).slice(0, MAX_OPTIONS_PER_QUESTION);

  const nextPredictions: Record<string, PartnerPredictionRecord> = { ...current };
  if (cleanIds.length === 0) {
    delete nextPredictions[key];
  } else {
    nextPredictions[key] = {
      guessedOptionIds: cleanIds,
      updatedAt: now,
    };
  }

  return {
    ...progress,
    partnerPredictions: nextPredictions,
  };
}

export interface PartnerPredictionStats {
  total: number;
  exact: number;
  partial: number;
  discovery: number;
}

export function getPartnerPredictionStats(
  progress: GameProgress,
  realm?: GameRealm
): PartnerPredictionStats {
  const predictions = progress.partnerPredictions ?? {};
  const view = getQuestionsViewProgress(progress);
  const stats: PartnerPredictionStats = {
    total: 0,
    exact: 0,
    partial: 0,
    discovery: 0,
  };

  if (realm) {
    for (const set of realm.sets) {
      const setAnswers = view.answersBySet[set.id] ?? {};
      for (const q of set.questions) {
        const actual = setAnswers[q.id] ?? [];
        const pred = predictions[getQuestionReactionKey(set.id, q.id)];
        if (!pred || actual.length === 0) continue;
        const level = evaluatePredictionAlignment(actual, pred.guessedOptionIds);
        if (!level) continue;
        stats.total += 1;
        stats[level] += 1;
      }
    }
    return stats;
  }

  for (const [key, pred] of Object.entries(predictions)) {
    const sepIdx = key.indexOf('::');
    if (sepIdx <= 0) continue;
    const setId = key.slice(0, sepIdx);
    const questionId = key.slice(sepIdx + 2);
    const actual = view.answersBySet[setId]?.[questionId] ?? [];
    if (actual.length === 0) continue;
    const level = evaluatePredictionAlignment(actual, pred.guessedOptionIds);
    if (!level) continue;
    stats.total += 1;
    stats[level] += 1;
  }
  return stats;
}

export function recordCardDraw(
  progress: GameProgress,
  cardIdOrNow?: string | number,
  now = Date.now(),
  actorRole?: DeviceRole
): GameProgress {
  const prevCards = progress.modeProgress.cards;
  const prevDrawnIds = prevCards.drawnCardIds ?? [];
  const effectiveActor = actorRole ?? progress.role;

  if (typeof cardIdOrNow === 'string' && cardIdOrNow.trim()) {
    const cleanCardId = cardIdOrNow.trim().slice(0, MAX_ID_LENGTH);
    const alreadyDrawn = prevDrawnIds.includes(cleanCardId);
    const nextDrawnIds = alreadyDrawn ? prevDrawnIds : [...prevDrawnIds, cleanCardId];
    const nextDrawnByRole = {
      ...(prevCards.drawnByRole ?? {}),
      [cleanCardId]: prevCards.drawnByRole?.[cleanCardId] ?? effectiveActor,
    };
    return {
      ...progress,
      modeProgress: {
        ...progress.modeProgress,
        cards: {
          ...prevCards,
          drawnCount: prevCards.drawnCount + 1,
          drawnCardIds: nextDrawnIds,
          drawnByRole: nextDrawnByRole,
          updatedAt: now,
        },
      },
    };
  }

  const ts = typeof cardIdOrNow === 'number' && Number.isFinite(cardIdOrNow) ? cardIdOrNow : now;
  return {
    ...progress,
    modeProgress: {
      ...progress.modeProgress,
      cards: {
        ...prevCards,
        drawnCount: prevCards.drawnCount + 1,
        drawnCardIds: prevDrawnIds,
        updatedAt: ts,
      },
    },
  };
}

export function setDareCardStatus(
  progress: GameProgress,
  cardId: string,
  status: DareCardStatusType | null,
  now = Date.now(),
  actorRole?: DeviceRole
): GameProgress {
  if (!cardId || cardId.length > MAX_ID_LENGTH || FORBIDDEN_RECORD_KEYS.has(cardId)) {
    return progress;
  }
  const prevCards = progress.modeProgress.cards;
  const prevStatusMap = prevCards.cardStatusById ?? {};
  const existing = prevStatusMap[cardId];
  const effectiveActor = actorRole ?? progress.role;
  const nextStatusMap: Record<string, CardStatusRecord> = { ...prevStatusMap };

  const shouldClear = status === null || (existing?.status === status);
  if (shouldClear) {
    delete nextStatusMap[cardId];
  } else {
    nextStatusMap[cardId] = {
      status,
      byRole: effectiveActor,
      updatedAt: now,
    };
  }

  const prevDrawnIds = prevCards.drawnCardIds ?? [];
  const nextDrawnIds =
    !shouldClear && (status === 'completed' || status === 'accepted') && !prevDrawnIds.includes(cardId)
      ? [...prevDrawnIds, cardId]
      : prevDrawnIds;

  return {
    ...progress,
    modeProgress: {
      ...progress.modeProgress,
      cards: {
        ...prevCards,
        drawnCount: Math.max(prevCards.drawnCount, nextDrawnIds.length),
        drawnCardIds: nextDrawnIds,
        cardStatusById: nextStatusMap,
        updatedAt: now,
      },
    },
  };
}

export function toggleFavoriteCard(
  progress: GameProgress,
  cardId: string,
  now = Date.now(),
  actorRole?: DeviceRole
): GameProgress {
  const currentFavs = progress.modeProgress.cards.favoriteCardIds;
  const exists = currentFavs.includes(cardId);
  const nextFavs = exists ? currentFavs.filter((id) => id !== cardId) : [...currentFavs, cardId];
  const nextFavByRole = { ...(progress.modeProgress.cards.favoriteByRole ?? {}) };
  if (exists) {
    delete nextFavByRole[cardId];
  } else {
    nextFavByRole[cardId] = actorRole ?? progress.role;
  }
  return {
    ...progress,
    modeProgress: {
      ...progress.modeProgress,
      cards: {
        ...progress.modeProgress.cards,
        favoriteCardIds: nextFavs,
        favoriteByRole: nextFavByRole,
        updatedAt: now,
      },
    },
  };
}

export function completeCardsSession(progress: GameProgress, now = Date.now()): GameProgress {
  return {
    ...progress,
    modeProgress: {
      ...progress.modeProgress,
      cards: {
        ...progress.modeProgress.cards,
        sessionsCompleted: progress.modeProgress.cards.sessionsCompleted + 1,
        updatedAt: now,
      },
    },
  };
}

export function markDialogueTopicDiscussed(
  progress: GameProgress,
  topicId: string,
  now = Date.now(),
  actorRole?: DeviceRole
): GameProgress {
  const current = progress.modeProgress.dialogue.discussedTopicIds;
  const next = current.includes(topicId) ? current : [...current, topicId];
  const nextDiscussedByRole = {
    ...(progress.modeProgress.dialogue.discussedByRole ?? {}),
    [topicId]: progress.modeProgress.dialogue.discussedByRole?.[topicId] ?? (actorRole ?? progress.role),
  };
  return {
    ...progress,
    modeProgress: {
      ...progress.modeProgress,
      dialogue: {
        ...progress.modeProgress.dialogue,
        discussedTopicIds: next,
        discussedByRole: nextDiscussedByRole,
        updatedAt: now,
      },
    },
  };
}

export function toggleFavoriteDialogueTopic(
  progress: GameProgress,
  topicId: string,
  now = Date.now(),
  actorRole?: DeviceRole
): GameProgress {
  const current = progress.modeProgress.dialogue.favoriteTopicIds;
  const exists = current.includes(topicId);
  const next = exists ? current.filter((id) => id !== topicId) : [...current, topicId];
  const nextFavByRole = { ...(progress.modeProgress.dialogue.favoriteByRole ?? {}) };
  if (exists) {
    delete nextFavByRole[topicId];
  } else {
    nextFavByRole[topicId] = actorRole ?? progress.role;
  }
  return {
    ...progress,
    modeProgress: {
      ...progress.modeProgress,
      dialogue: {
        ...progress.modeProgress.dialogue,
        favoriteTopicIds: next,
        favoriteByRole: nextFavByRole,
        updatedAt: now,
      },
    },
  };
}

export function completeDialogueSession(progress: GameProgress, now = Date.now()): GameProgress {
  return {
    ...progress,
    modeProgress: {
      ...progress.modeProgress,
      dialogue: {
        ...progress.modeProgress.dialogue,
        sessionsCompleted: progress.modeProgress.dialogue.sessionsCompleted + 1,
        updatedAt: now,
      },
    },
  };
}

export function completeEveningChallenge(
  progress: GameProgress,
  challengeId: string,
  now = Date.now(),
  actorRole?: DeviceRole
): GameProgress {
  const current = progress.modeProgress.challenges.completedChallengeIds;
  const next = current.includes(challengeId) ? current : [...current, challengeId];
  const nextCompletedByRole = {
    ...(progress.modeProgress.challenges.completedByRole ?? {}),
    [challengeId]:
      progress.modeProgress.challenges.completedByRole?.[challengeId] ??
      (actorRole ?? progress.role),
  };
  return {
    ...progress,
    modeProgress: {
      ...progress.modeProgress,
      challenges: {
        ...progress.modeProgress.challenges,
        completedChallengeIds: next,
        completedByRole: nextCompletedByRole,
        updatedAt: now,
      },
    },
  };
}

export function toggleEveningChallengeComplete(
  progress: GameProgress,
  challengeId: string,
  now = Date.now(),
  actorRole?: DeviceRole
): GameProgress {
  const current = progress.modeProgress.challenges.completedChallengeIds;
  const exists = current.includes(challengeId);
  const next = exists ? current.filter((id) => id !== challengeId) : [...current, challengeId];
  const nextCompletedByRole = { ...(progress.modeProgress.challenges.completedByRole ?? {}) };
  if (exists) {
    delete nextCompletedByRole[challengeId];
  } else {
    nextCompletedByRole[challengeId] = actorRole ?? progress.role;
  }
  return {
    ...progress,
    modeProgress: {
      ...progress.modeProgress,
      challenges: {
        ...progress.modeProgress.challenges,
        completedChallengeIds: next,
        completedByRole: nextCompletedByRole,
        updatedAt: now,
      },
    },
  };
}

export function completeChallengesSession(
  progress: GameProgress,
  now = Date.now()
): GameProgress {
  return {
    ...progress,
    modeProgress: {
      ...progress.modeProgress,
      challenges: {
        ...progress.modeProgress.challenges,
        sessionsCompleted: progress.modeProgress.challenges.sessionsCompleted + 1,
        updatedAt: now,
      },
    },
  };
}

export function markMagazinePageExplored(
  progress: GameProgress,
  issueId: string,
  pageId: string,
  issuePageIds: readonly string[],
  now = Date.now()
): GameProgress {
  if (!issueId || !pageId || FORBIDDEN_RECORD_KEYS.has(issueId) || FORBIDDEN_RECORD_KEYS.has(pageId)) {
    return progress;
  }
  const prevMag = progress.modeProgress.magazine ?? createInitialMagazineProgress();
  const nextExplored = prevMag.exploredPageIds.includes(pageId)
    ? prevMag.exploredPageIds
    : [...prevMag.exploredPageIds, pageId];
  const exploredSet = new Set(nextExplored);
  const issueCompleted =
    issuePageIds.length > 0 && issuePageIds.every((pid) => exploredSet.has(pid));
  const nextCompleted =
    issueCompleted && !prevMag.completedIssueIds.includes(issueId)
      ? [...prevMag.completedIssueIds, issueId]
      : prevMag.completedIssueIds;

  return {
    ...progress,
    modeProgress: {
      ...progress.modeProgress,
      magazine: {
        ...prevMag,
        exploredPageIds: nextExplored,
        completedIssueIds: nextCompleted,
        updatedAt: now,
      },
    },
  };
}

export function toggleFavoriteMagazineIssue(
  progress: GameProgress,
  issueId: string,
  now = Date.now()
): GameProgress {
  if (!issueId || FORBIDDEN_RECORD_KEYS.has(issueId)) return progress;
  const prevMag = progress.modeProgress.magazine ?? createInitialMagazineProgress();
  const exists = prevMag.favoriteIssueIds.includes(issueId);
  const nextFavorites = exists
    ? prevMag.favoriteIssueIds.filter((id) => id !== issueId)
    : [...prevMag.favoriteIssueIds, issueId];
  return {
    ...progress,
    modeProgress: {
      ...progress.modeProgress,
      magazine: {
        ...prevMag,
        favoriteIssueIds: nextFavorites,
        updatedAt: now,
      },
    },
  };
}

export function revealMagazineScratch(
  progress: GameProgress,
  scratchId: string,
  now = Date.now()
): GameProgress {
  if (!scratchId || FORBIDDEN_RECORD_KEYS.has(scratchId)) return progress;
  const prevMag = progress.modeProgress.magazine ?? createInitialMagazineProgress();
  const current = prevMag.revealedScratchIds ?? [];
  if (current.includes(scratchId)) return progress;
  return {
    ...progress,
    modeProgress: {
      ...progress.modeProgress,
      magazine: {
        ...prevMag,
        revealedScratchIds: [...current, scratchId],
        updatedAt: now,
      },
    },
  };
}

export function setMagazineMoodChoice(
  progress: GameProgress,
  issueId: string,
  choiceId: string,
  now = Date.now()
): GameProgress {
  if (
    !issueId ||
    !choiceId ||
    FORBIDDEN_RECORD_KEYS.has(issueId) ||
    FORBIDDEN_RECORD_KEYS.has(choiceId)
  ) {
    return progress;
  }
  const prevMag = progress.modeProgress.magazine ?? createInitialMagazineProgress();
  return {
    ...progress,
    modeProgress: {
      ...progress.modeProgress,
      magazine: {
        ...prevMag,
        moodChoicesByIssue: {
          ...(prevMag.moodChoicesByIssue ?? {}),
          [issueId.slice(0, MAX_ID_LENGTH)]: choiceId.slice(0, MAX_ID_LENGTH),
        },
        updatedAt: now,
      },
    },
  };
}

export function setTonightQuestionHighlight(
  progress: GameProgress,
  highlight: { realmId: string; setId: string; questionId: string; note?: string } | null,
  now = Date.now()
): GameProgress {
  const safeNow = Math.max(Math.floor(now), (progress.tonightHighlightUpdatedAt ?? 0) + 1);
  if (!highlight) {
    return {
      ...progress,
      tonightHighlight: null,
      tonightHighlightUpdatedAt: safeNow,
    };
  }
  return {
    ...progress,
    tonightHighlight: {
      realmId: highlight.realmId.trim().slice(0, MAX_ID_LENGTH),
      setId: highlight.setId.trim().slice(0, MAX_ID_LENGTH),
      questionId: highlight.questionId.trim().slice(0, MAX_ID_LENGTH),
      ...(highlight.note?.trim() ? { note: highlight.note.trim().slice(0, 120) } : {}),
      updatedAt: safeNow,
      giftedByRole: 'wife',
    },
    tonightHighlightUpdatedAt: safeNow,
  };
}

export interface BoundariesAndComfortSummary {
  comfortSignals: Array<{ label: string; source: string; realmId: string }>;
  boundariesSignals: Array<{ label: string; source: string; realmId: string }>;
  sharedPlans: Array<{ label: string; source: string; realmId?: string }>;
  totalSignals: number;
}

export function getBoundariesAndComfortSummary(
  progress: GameProgress,
  realms: GameRealm[]
): BoundariesAndComfortSummary {
  const view = getQuestionsViewProgress(progress);
  const comfortRealmIds = new Set([
    'a01',
    'a02',
    'a03',
    'a04',
    'a07',
    'a09',
    'a13',
    'a23',
    'realm-03-body',
    'realm-06-acceptance',
    'realm-07-emotions',
    'realm-17-marriage',
    'realm-19-voice',
  ]);
  const boundaryRealmIds = new Set([
    'a03',
    'a14',
    'a18',
    'realm-14-boundaries',
    'realm-16-consent',
    'realm-18-health',
  ]);
  const comfortTones = new Set<OptionToneTag>([
    'safety',
    'emotional',
    'sensory',
    'somatic',
    'interoceptive',
    'hesitation',
    'curiosity',
  ]);

  const comfortSignals: Array<{ label: string; source: string; realmId: string }> = [];
  const boundariesSignals: Array<{ label: string; source: string; realmId: string }> = [];
  const sharedPlans: Array<{ label: string; source: string; realmId?: string }> = [];

  for (const realm of realms) {
    for (const set of realm.sets) {
      const setAnswers = view.answersBySet[set.id] ?? {};
      for (const q of set.questions) {
        const picked = setAnswers[q.id] ?? [];
        const pickedOptions = q.options.filter((o) => picked.includes(o.id));
        const reaction = progress.questionReactions?.[getQuestionReactionKey(set.id, q.id)]?.reaction;

        if (pickedOptions.length > 0) {
          const boundaryOpts = pickedOptions.filter(
            (o) => o.isHardBoundary === true || o.toneTag === 'boundary'
          );
          if (boundaryOpts.length > 0 || boundaryRealmIds.has(realm.id)) {
            const labels = (boundaryOpts.length > 0 ? boundaryOpts : pickedOptions).map((o) => o.label);
            boundariesSignals.push({
              label: labels.slice(0, 2).join(' · '),
              source: realm.title,
              realmId: realm.id,
            });
          } else if (
            pickedOptions.some((o) => o.toneTag && comfortTones.has(o.toneTag)) ||
            comfortRealmIds.has(realm.id) ||
            realm.stageRole === 'decondition' ||
            realm.stageRole === 'sensory-stage'
          ) {
            const labels = pickedOptions.map((o) => o.label);
            comfortSignals.push({
              label: labels.slice(0, 2).join(' · '),
              source: realm.title,
              realmId: realm.id,
            });
          }
        }

        if (reaction === 'plan-together' || reaction === 'close-to-heart') {
          const labels = pickedOptions.map((o) => o.label);
          sharedPlans.push({
            label: labels.length > 0 ? labels[0] : q.prompt.slice(0, 56),
            source: reaction === 'plan-together' ? `نجرّبها معاً · ${realm.title}` : `قريب للقلب · ${realm.title}`,
            realmId: realm.id,
          });
        }
      }
    }
  }

  return {
    comfortSignals: comfortSignals.slice(0, 6),
    boundariesSignals: boundariesSignals.slice(0, 6),
    sharedPlans: sharedPlans.slice(0, 6),
    totalSignals: comfortSignals.length + boundariesSignals.length + sharedPlans.length,
  };
}

export interface SharedStateSyncSlice {
  senderRole?: DeviceRole;
  role?: DeviceRole;
  updatedAt: number;
  reactionsUpdatedAt?: number;
  questionReactions?: Record<string, QuestionReactionRecord>;
  predictionsUpdatedAt?: number;
  partnerPredictions?: Record<string, PartnerPredictionRecord>;
  realityCheckIns?: RealityCheckInRecord[];
  evolutionSnapshots?: EvolutionSnapshotRecord[];
  partnerGreenlights?: Record<string, number>;
  chatMessageLikes?: Record<string, ChatMessageLikeRecord>;
  specialMemories?: SpecialMemoryItem[];
  deletedMemoryIds?: string[];
  memoriesUpdatedAt?: number;
  tonightHighlight?: TonightQuestionHighlight | null;
  tonightHighlightUpdatedAt?: number;
  modeProgress?: {
    cards?: ModeProgressRegistry['cards'];
    dialogue?: ModeProgressRegistry['dialogue'];
    challenges?: ModeProgressRegistry['challenges'];
  };
}

export function getSharedStateUpdatedAt(progress: GameProgress): number {
  let maxTs = 0;
  const mp = progress.modeProgress;
  for (const ts of [mp.cards.updatedAt, mp.dialogue.updatedAt, mp.challenges.updatedAt]) {
    if (typeof ts === 'number' && Number.isFinite(ts) && ts > maxTs) {
      maxTs = ts;
    }
  }
  if (progress.questionReactions) {
    for (const rec of Object.values(progress.questionReactions)) {
      if (typeof rec.updatedAt === 'number' && Number.isFinite(rec.updatedAt) && rec.updatedAt > maxTs) {
        maxTs = rec.updatedAt;
      }
    }
  }
  if (progress.partnerPredictions) {
    for (const rec of Object.values(progress.partnerPredictions)) {
      if (typeof rec.updatedAt === 'number' && Number.isFinite(rec.updatedAt) && rec.updatedAt > maxTs) {
        maxTs = rec.updatedAt;
      }
    }
  }
  if (progress.realityCheckIns) {
    for (const rec of progress.realityCheckIns) {
      if (typeof rec.recordedAt === 'number' && Number.isFinite(rec.recordedAt) && rec.recordedAt > maxTs) {
        maxTs = rec.recordedAt;
      }
    }
  }
  if (progress.evolutionSnapshots) {
    for (const rec of progress.evolutionSnapshots) {
      if (typeof rec.recordedAt === 'number' && Number.isFinite(rec.recordedAt) && rec.recordedAt > maxTs) {
        maxTs = rec.recordedAt;
      }
    }
  }
  if (progress.partnerGreenlights) {
    for (const ts of Object.values(progress.partnerGreenlights)) {
      if (typeof ts === 'number' && Number.isFinite(ts) && ts > maxTs) {
        maxTs = ts;
      }
    }
  }
  const chatLikesTs = getChatLikesUpdatedAt(progress.chatMessageLikes);
  if (chatLikesTs > maxTs) {
    maxTs = chatLikesTs;
  }
  if (
    typeof progress.memoriesUpdatedAt === 'number' &&
    Number.isFinite(progress.memoriesUpdatedAt) &&
    progress.memoriesUpdatedAt > maxTs
  ) {
    maxTs = progress.memoriesUpdatedAt;
  }
  if (
    typeof progress.tonightHighlightUpdatedAt === 'number' &&
    Number.isFinite(progress.tonightHighlightUpdatedAt) &&
    progress.tonightHighlightUpdatedAt > maxTs
  ) {
    maxTs = progress.tonightHighlightUpdatedAt;
  }
  return maxTs;
}

function pickMaxNullableTimestamp(
  a: number | null | undefined,
  b: number | null | undefined
): number | null {
  const numA = typeof a === 'number' && Number.isFinite(a) ? a : null;
  const numB = typeof b === 'number' && Number.isFinite(b) ? b : null;
  if (numA === null) return numB;
  if (numB === null) return numA;
  return Math.max(numA, numB);
}

function areStringArraysEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function areReactionMapsEqual(
  a: Record<string, QuestionReactionRecord>,
  b: Record<string, QuestionReactionRecord>
): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    const recA = a[key];
    const recB = b[key];
    if (!recB || recA.reaction !== recB.reaction || recA.updatedAt !== recB.updatedAt) {
      return false;
    }
  }
  return true;
}

function arePredictionMapsEqual(
  a: Record<string, PartnerPredictionRecord>,
  b: Record<string, PartnerPredictionRecord>
): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    const recA = a[key];
    const recB = b[key];
    if (
      !recB ||
      recA.updatedAt !== recB.updatedAt ||
      !areStringArraysEqual(recA.guessedOptionIds, recB.guessedOptionIds)
    ) {
      return false;
    }
  }
  return true;
}

/**
 * يدمج التفاعلات وتوقّعات الشريك وتقدم الأنماط التفاعلية الوارد من الشريك دون المساس ببيانات الأسئلة الخاصة بالزوجة.
 */
export function mergeIncomingSharedState(
  progress: GameProgress,
  incoming: SharedStateSyncSlice
): GameProgress {
  let changed = false;

  // 1. Reconcile questionReactions (only meaningful when partner is husband)
  const incomingRole = incoming.senderRole ?? incoming.role;
  let nextReactions = progress.questionReactions ?? {};
  if (incomingRole === 'husband' && incoming.questionReactions) {
    const cleanIncoming = sanitizeQuestionReactions(incoming.questionReactions);
    const localReactions = progress.questionReactions ?? {};
    const mergedReactions: Record<string, QuestionReactionRecord> = {};
    const watermark =
      typeof incoming.reactionsUpdatedAt === 'number' &&
      Number.isFinite(incoming.reactionsUpdatedAt)
        ? incoming.reactionsUpdatedAt
        : incoming.updatedAt;

    for (const [key, localRec] of Object.entries(localReactions)) {
      const incRec = cleanIncoming[key];
      if (!incRec) {
        // Keep only if local record is strictly newer than the incoming snapshot watermark
        if (localRec.updatedAt > watermark) {
          mergedReactions[key] = localRec;
        }
      } else {
        mergedReactions[key] =
          incRec.updatedAt >= localRec.updatedAt ? incRec : localRec;
      }
    }
    for (const [key, incRec] of Object.entries(cleanIncoming)) {
      if (!mergedReactions[key]) {
        mergedReactions[key] = incRec;
      }
    }
    if (!areReactionMapsEqual(localReactions, mergedReactions)) {
      nextReactions = mergedReactions;
      changed = true;
    }
  }

  // 1b. Reconcile partnerPredictions (husband writes, wife reads)
  let nextPredictions = progress.partnerPredictions ?? {};
  if (incomingRole === 'husband' && incoming.partnerPredictions) {
    const cleanIncomingPreds = sanitizePartnerPredictions(incoming.partnerPredictions);
    const localPreds = progress.partnerPredictions ?? {};
    const mergedPreds: Record<string, PartnerPredictionRecord> = {};
    const predWatermark =
      typeof incoming.predictionsUpdatedAt === 'number' &&
      Number.isFinite(incoming.predictionsUpdatedAt)
        ? incoming.predictionsUpdatedAt
        : incoming.updatedAt;

    for (const [key, localRec] of Object.entries(localPreds)) {
      const incRec = cleanIncomingPreds[key];
      if (!incRec) {
        if (localRec.updatedAt > predWatermark) {
          mergedPreds[key] = localRec;
        }
      } else {
        mergedPreds[key] =
          incRec.updatedAt >= localRec.updatedAt ? incRec : localRec;
      }
    }
    for (const [key, incRec] of Object.entries(cleanIncomingPreds)) {
      if (!mergedPreds[key]) {
        mergedPreds[key] = incRec;
      }
    }
    if (!arePredictionMapsEqual(localPreds, mergedPreds)) {
      nextPredictions = mergedPreds;
      changed = true;
    }
  }

  // 2. Monotonic merge of interactive mode progress (cards, dialogue, challenges)
  const localMp = progress.modeProgress;
  const incMp = incoming.modeProgress;
  let nextCards = localMp.cards;
  let nextDialogue = localMp.dialogue;
  let nextChallenges = localMp.challenges;

  if (incMp?.cards) {
    const sessionsCompleted = Math.max(
      localMp.cards.sessionsCompleted,
      Math.max(0, Math.floor(incMp.cards.sessionsCompleted || 0))
    );
    const localDrawnIds = localMp.cards.drawnCardIds ?? [];
    const mergedDrawnIds = Array.from(
      new Set([...localDrawnIds, ...sanitizeStringArray(incMp.cards.drawnCardIds)])
    );
    const drawnCount = Math.max(
      localMp.cards.drawnCount,
      Math.max(0, Math.floor(incMp.cards.drawnCount || 0)),
      mergedDrawnIds.length
    );
    const favoriteCardIds = Array.from(
      new Set([...localMp.cards.favoriteCardIds, ...sanitizeStringArray(incMp.cards.favoriteCardIds)])
    );
    const mergedDrawnByRole = {
      ...sanitizeRoleMap(incMp.cards.drawnByRole),
      ...sanitizeRoleMap(localMp.cards.drawnByRole),
    };
    const mergedFavByRole = {
      ...sanitizeRoleMap(incMp.cards.favoriteByRole),
      ...sanitizeRoleMap(localMp.cards.favoriteByRole),
    };
    const localStatusMap = sanitizeCardStatusMap(localMp.cards.cardStatusById);
    const incStatusMap = sanitizeCardStatusMap(incMp.cards.cardStatusById);
    const mergedStatusMap: Record<string, CardStatusRecord> = { ...localStatusMap };
    for (const [k, incRec] of Object.entries(incStatusMap)) {
      const locRec = mergedStatusMap[k];
      if (!locRec || incRec.updatedAt >= locRec.updatedAt) {
        mergedStatusMap[k] = incRec;
      }
    }
    const updatedAt = pickMaxNullableTimestamp(localMp.cards.updatedAt, incMp.cards.updatedAt);
    const statusChanged =
      Object.keys(mergedStatusMap).length !== Object.keys(localStatusMap).length ||
      Object.keys(mergedStatusMap).some(
        (k) =>
          mergedStatusMap[k].status !== localStatusMap[k]?.status ||
          mergedStatusMap[k].updatedAt !== localStatusMap[k]?.updatedAt
      );
    const roleMapsChanged =
      Object.keys(mergedDrawnByRole).length !== Object.keys(localMp.cards.drawnByRole ?? {}).length ||
      Object.keys(mergedFavByRole).length !== Object.keys(localMp.cards.favoriteByRole ?? {}).length;

    if (
      sessionsCompleted !== localMp.cards.sessionsCompleted ||
      drawnCount !== localMp.cards.drawnCount ||
      !areStringArraysEqual(mergedDrawnIds, localDrawnIds) ||
      !areStringArraysEqual(favoriteCardIds, localMp.cards.favoriteCardIds) ||
      updatedAt !== localMp.cards.updatedAt ||
      statusChanged ||
      roleMapsChanged
    ) {
      nextCards = {
        sessionsCompleted,
        drawnCount,
        drawnCardIds: mergedDrawnIds,
        ...(Object.keys(mergedDrawnByRole).length > 0 ? { drawnByRole: mergedDrawnByRole } : {}),
        favoriteCardIds,
        ...(Object.keys(mergedFavByRole).length > 0 ? { favoriteByRole: mergedFavByRole } : {}),
        ...(Object.keys(mergedStatusMap).length > 0 ? { cardStatusById: mergedStatusMap } : {}),
        updatedAt,
      };
      changed = true;
    }
  }

  if (incMp?.dialogue) {
    const sessionsCompleted = Math.max(
      localMp.dialogue.sessionsCompleted,
      Math.max(0, Math.floor(incMp.dialogue.sessionsCompleted || 0))
    );
    const discussedTopicIds = Array.from(
      new Set([
        ...localMp.dialogue.discussedTopicIds,
        ...sanitizeStringArray(incMp.dialogue.discussedTopicIds),
      ])
    );
    const favoriteTopicIds = Array.from(
      new Set([
        ...localMp.dialogue.favoriteTopicIds,
        ...sanitizeStringArray(incMp.dialogue.favoriteTopicIds),
      ])
    );
    const mergedDiscussedByRole = {
      ...sanitizeRoleMap(incMp.dialogue.discussedByRole),
      ...sanitizeRoleMap(localMp.dialogue.discussedByRole),
    };
    const mergedFavByRole = {
      ...sanitizeRoleMap(incMp.dialogue.favoriteByRole),
      ...sanitizeRoleMap(localMp.dialogue.favoriteByRole),
    };
    const updatedAt = pickMaxNullableTimestamp(
      localMp.dialogue.updatedAt,
      incMp.dialogue.updatedAt
    );
    const roleMapsChanged =
      Object.keys(mergedDiscussedByRole).length !==
        Object.keys(localMp.dialogue.discussedByRole ?? {}).length ||
      Object.keys(mergedFavByRole).length !==
        Object.keys(localMp.dialogue.favoriteByRole ?? {}).length;
    if (
      sessionsCompleted !== localMp.dialogue.sessionsCompleted ||
      !areStringArraysEqual(discussedTopicIds, localMp.dialogue.discussedTopicIds) ||
      !areStringArraysEqual(favoriteTopicIds, localMp.dialogue.favoriteTopicIds) ||
      updatedAt !== localMp.dialogue.updatedAt ||
      roleMapsChanged
    ) {
      nextDialogue = {
        sessionsCompleted,
        discussedTopicIds,
        ...(Object.keys(mergedDiscussedByRole).length > 0
          ? { discussedByRole: mergedDiscussedByRole }
          : {}),
        favoriteTopicIds,
        ...(Object.keys(mergedFavByRole).length > 0 ? { favoriteByRole: mergedFavByRole } : {}),
        updatedAt,
      };
      changed = true;
    }
  }

  if (incMp?.challenges) {
    const sessionsCompleted = Math.max(
      localMp.challenges.sessionsCompleted,
      Math.max(0, Math.floor(incMp.challenges.sessionsCompleted || 0))
    );
    const completedChallengeIds = Array.from(
      new Set([
        ...localMp.challenges.completedChallengeIds,
        ...sanitizeStringArray(incMp.challenges.completedChallengeIds),
      ])
    );
    const mergedCompletedByRole = {
      ...sanitizeRoleMap(incMp.challenges.completedByRole),
      ...sanitizeRoleMap(localMp.challenges.completedByRole),
    };
    const updatedAt = pickMaxNullableTimestamp(
      localMp.challenges.updatedAt,
      incMp.challenges.updatedAt
    );
    const roleMapChanged =
      Object.keys(mergedCompletedByRole).length !==
      Object.keys(localMp.challenges.completedByRole ?? {}).length;
    if (
      sessionsCompleted !== localMp.challenges.sessionsCompleted ||
      !areStringArraysEqual(completedChallengeIds, localMp.challenges.completedChallengeIds) ||
      updatedAt !== localMp.challenges.updatedAt ||
      roleMapChanged
    ) {
      nextChallenges = {
        sessionsCompleted,
        completedChallengeIds,
        ...(Object.keys(mergedCompletedByRole).length > 0
          ? { completedByRole: mergedCompletedByRole }
          : {}),
        updatedAt,
      };
      changed = true;
    }
  }

  // 3. Reconcile persistent chat message likes & special memories vault
  const effectiveIncomingRole: DeviceRole =
    incomingRole === 'wife' || incomingRole === 'husband'
      ? incomingRole
      : progress.role === 'wife'
        ? 'husband'
        : 'wife';

  let nextChatLikes = progress.chatMessageLikes ?? {};
  if (incoming.chatMessageLikes) {
    const mergedLikes = mergeChatMessageLikesMap(
      progress.chatMessageLikes,
      incoming.chatMessageLikes,
      progress.role,
      effectiveIncomingRole
    );
    if (!areChatLikeMapsEqual(progress.chatMessageLikes, mergedLikes)) {
      nextChatLikes = mergedLikes;
      changed = true;
    }
  }

  let nextMemories = progress.specialMemories ?? [];
  let nextDeletedMemories = progress.deletedMemoryIds ?? [];
  let nextMemoriesUpdatedAt = progress.memoriesUpdatedAt ?? 0;
  if (incoming.specialMemories !== undefined || incoming.deletedMemoryIds !== undefined) {
    const mergedMemories = mergeSpecialMemories(
      progress.specialMemories,
      progress.deletedMemoryIds,
      incoming.specialMemories,
      incoming.deletedMemoryIds
    );
    const incMemTs =
      typeof incoming.memoriesUpdatedAt === 'number' &&
      Number.isFinite(incoming.memoriesUpdatedAt)
        ? Math.floor(incoming.memoriesUpdatedAt)
        : 0;
    const maxMemTs = Math.max(nextMemoriesUpdatedAt, incMemTs);
    if (
      !areSpecialMemoriesEqual(progress.specialMemories, mergedMemories.specialMemories) ||
      !areStringArraysEqual(
        progress.deletedMemoryIds ?? [],
        mergedMemories.deletedMemoryIds
      ) ||
      maxMemTs !== nextMemoriesUpdatedAt
    ) {
      nextMemories = mergedMemories.specialMemories;
      nextDeletedMemories = mergedMemories.deletedMemoryIds;
      nextMemoriesUpdatedAt = maxMemTs;
      changed = true;
    }
  }

  // 4. Reconcile Wife's Tonight Question Highlight (wife writes, husband reads)
  let nextHighlight = progress.tonightHighlight ?? null;
  let nextHighlightTs = progress.tonightHighlightUpdatedAt ?? 0;
  if (effectiveIncomingRole === 'wife' && typeof incoming.tonightHighlightUpdatedAt === 'number') {
    const incHlTs = Math.max(0, Math.floor(incoming.tonightHighlightUpdatedAt));
    if (incHlTs > nextHighlightTs) {
      const sanitizedHl = sanitizeTonightHighlight(incoming.tonightHighlight);
      nextHighlight = sanitizedHl;
      nextHighlightTs = incHlTs;
      changed = true;
    }
  }

  // 5. Reconcile Wife's Reality Check-Ins & Evolution Snapshots (wife writes, husband reads)
  let nextCheckIns = progress.realityCheckIns ?? [];
  if (effectiveIncomingRole === 'wife' && Array.isArray(incoming.realityCheckIns)) {
    const cleanIncoming = sanitizeRealityCheckIns(incoming.realityCheckIns);
    const bySet = new Map<string, RealityCheckInRecord>();
    for (const item of nextCheckIns) {
      bySet.set(item.setId, item);
    }
    for (const item of cleanIncoming) {
      const existing = bySet.get(item.setId);
      if (!existing || item.recordedAt >= existing.recordedAt) {
        bySet.set(item.setId, item);
      }
    }
    const mergedCheckIns = Array.from(bySet.values())
      .sort((a, b) => a.recordedAt - b.recordedAt)
      .slice(-40);
    if (JSON.stringify(mergedCheckIns) !== JSON.stringify(nextCheckIns)) {
      nextCheckIns = mergedCheckIns;
      changed = true;
    }
  }

  let nextEvolution = progress.evolutionSnapshots ?? [];
  if (effectiveIncomingRole === 'wife' && Array.isArray(incoming.evolutionSnapshots)) {
    const cleanIncomingEvo = sanitizeEvolutionSnapshots(incoming.evolutionSnapshots);
    const byKey = new Map<string, EvolutionSnapshotRecord>();
    for (const item of nextEvolution) {
      byKey.set(`${item.questionId}::${item.recordedAt}`, item);
    }
    for (const item of cleanIncomingEvo) {
      byKey.set(`${item.questionId}::${item.recordedAt}`, item);
    }
    const mergedEvo = Array.from(byKey.values())
      .sort((a, b) => a.recordedAt - b.recordedAt)
      .slice(-40);
    if (JSON.stringify(mergedEvo) !== JSON.stringify(nextEvolution)) {
      nextEvolution = mergedEvo;
      changed = true;
    }
  }

  // 6. Reconcile Husband's Partner Greenlights (husband writes, wife reads)
  let nextGreenlights = progress.partnerGreenlights ?? {};
  if (effectiveIncomingRole === 'husband' && incoming.partnerGreenlights) {
    const cleanIncGreenlights = sanitizeTimestampRecord(incoming.partnerGreenlights);
    const mergedGreenlights: Record<string, number> = { ...nextGreenlights };
    let greenlightsChanged = false;
    for (const [key, ts] of Object.entries(cleanIncGreenlights)) {
      if ((mergedGreenlights[key] ?? -1) < ts) {
        mergedGreenlights[key] = ts;
        greenlightsChanged = true;
      }
    }
    if (greenlightsChanged) {
      nextGreenlights = mergedGreenlights;
      changed = true;
    }
  }

  if (!changed) return progress;

  return {
    ...progress,
    questionReactions: nextReactions,
    partnerPredictions: nextPredictions,
    realityCheckIns: nextCheckIns,
    evolutionSnapshots: nextEvolution,
    partnerGreenlights: nextGreenlights,
    chatMessageLikes: nextChatLikes,
    specialMemories: nextMemories,
    deletedMemoryIds: nextDeletedMemories,
    memoriesUpdatedAt: nextMemoriesUpdatedAt,
    ...(nextHighlight !== undefined ? { tonightHighlight: nextHighlight } : {}),
    ...(nextHighlightTs > 0 ? { tonightHighlightUpdatedAt: nextHighlightTs } : {}),
    modeProgress: {
      ...localMp,
      cards: nextCards,
      dialogue: nextDialogue,
      challenges: nextChallenges,
    },
  };
}

export function getNextIncompleteSetInRealm(
  progress: GameProgress,
  realm: GameRealm,
  currentSetId?: string
): QuestionSet | null {
  if (realm.sets.length === 0) return null;
  const currentIdx = currentSetId
    ? realm.sets.findIndex((s) => s.id === currentSetId)
    : -1;
  const startIdx = currentIdx >= 0 ? currentIdx + 1 : 0;

  if (progress.role === 'husband') {
    for (let idx = startIdx; idx < realm.sets.length; idx += 1) {
      const candidate = realm.sets[idx];
      if (getSetProgress(progress, candidate).answeredQuestions > 0) {
        return candidate;
      }
    }
    return null;
  }

  for (let offset = 0; offset < realm.sets.length; offset += 1) {
    const candidate = realm.sets[(startIdx + offset) % realm.sets.length];
    if (candidate.id !== currentSetId && !getSetProgress(progress, candidate).isCompleted) {
      return candidate;
    }
  }
  return null;
}

export function getNextIncompleteRealm(
  progress: GameProgress,
  realms: GameRealm[],
  currentRealmId: string
): GameRealm | null {
  if (realms.length === 0) return null;
  const startIdx = Math.max(0, realms.findIndex((r) => r.id === currentRealmId));

  if (progress.role === 'husband') {
    for (let offset = 1; offset < realms.length; offset += 1) {
      const candidate = realms[(startIdx + offset) % realms.length];
      if (
        candidate.id !== currentRealmId &&
        getRealmProgress(progress, candidate).answeredQuestions > 0
      ) {
        return candidate;
      }
    }
    return null;
  }

  for (let offset = 1; offset <= realms.length; offset += 1) {
    const candidate = realms[(startIdx + offset) % realms.length];
    if (candidate.id !== currentRealmId && !getRealmProgress(progress, candidate).isRealmCompleted) {
      return candidate;
    }
  }
  return null;
}

export function resetSetProgress(
  progress: GameProgress,
  setId: string,
  updatedAt?: number
): GameProgress {
  const nextAnswers = { ...progress.answersBySet };
  delete nextAnswers[setId];
  const nextCompletedSetIds = progress.completedSetIds.filter((id) => id !== setId);
  const nextUpdatedAt =
    typeof updatedAt === 'number' && Number.isFinite(updatedAt)
      ? Math.max(updatedAt, (progress.modeProgress.questions.updatedAt ?? 0) + 1)
      : getNextMonotonicQuestionTimestamp(progress.modeProgress.questions.updatedAt);
  return {
    ...progress,
    answersBySet: nextAnswers,
    completedSetIds: nextCompletedSetIds,
    modeProgress: {
      ...progress.modeProgress,
      questions: {
        updatedAt: nextUpdatedAt,
      },
    },
  };
}

export function toArabicDigits(num: number): string {
  const map = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(Math.round(num)).replace(/\d/g, (d) => map[Number(d)] ?? d);
}

export function formatSetsCount(count: number): string {
  if (count === 1) return 'مستوى واحد';
  if (count === 2) return 'مستويان';
  if (count >= 3 && count <= 10) return `${toArabicDigits(count)} مستويات`;
  return `${toArabicDigits(count)} مستوى`;
}

export function formatQuestionsCountArabic(count: number): string {
  if (count === 0) return `${toArabicDigits(0)} سؤال`;
  if (count === 1) return 'سؤال واحد';
  if (count === 2) return 'سؤالان';
  if (count >= 3 && count <= 10) return `${toArabicDigits(count)} أسئلة`;
  return `${toArabicDigits(count)} سؤالاً`;
}

const MAX_SETS_COUNT = 500;
const MAX_QUESTIONS_PER_SET = 200;
const MAX_OPTIONS_PER_QUESTION = 32;
const MAX_ID_LENGTH = MAX_IDENTIFIER_LENGTH;

export function sanitizeAnswersBySet(raw: unknown): Record<string, Record<string, string[]>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: Record<string, Record<string, string[]>> = {};

  let setCount = 0;
  for (const [setId, rawSetAnswers] of Object.entries(raw as Record<string, unknown>)) {
    if (setCount >= MAX_SETS_COUNT) break;
    if (
      !setId ||
      setId.length > MAX_ID_LENGTH ||
      FORBIDDEN_RECORD_KEYS.has(setId) ||
      !rawSetAnswers ||
      typeof rawSetAnswers !== 'object' ||
      Array.isArray(rawSetAnswers)
    ) {
      continue;
    }
    const cleanSet: Record<string, string[]> = {};
    let qCount = 0;
    for (const [qId, rawPicks] of Object.entries(rawSetAnswers as Record<string, unknown>)) {
      if (qCount >= MAX_QUESTIONS_PER_SET) break;
      if (!qId || qId.length > MAX_ID_LENGTH || FORBIDDEN_RECORD_KEYS.has(qId)) {
        continue;
      }
      if (Array.isArray(rawPicks)) {
        const stringPicks = Array.from(
          new Set(
            rawPicks
              .filter(
                (item): item is string =>
                  typeof item === 'string' &&
                  item.length > 0 &&
                  item.length <= MAX_ID_LENGTH &&
                  !FORBIDDEN_RECORD_KEYS.has(item)
              )
              .slice(0, MAX_OPTIONS_PER_QUESTION)
          )
        );
        if (stringPicks.length > 0) {
          cleanSet[qId] = stringPicks;
          qCount += 1;
        }
      }
    }
    if (Object.keys(cleanSet).length > 0) {
      clean[setId] = cleanSet;
      setCount += 1;
    }
  }
  return clean;
}

function sanitizeStringArray(raw: unknown, maxItems = MAX_SETS_COUNT): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .filter(
          (id): id is string =>
            typeof id === 'string' &&
            id.length > 0 &&
            id.length <= MAX_ID_LENGTH &&
            !FORBIDDEN_RECORD_KEYS.has(id)
        )
        .slice(0, maxItems)
    )
  );
}

const VALID_REACTIONS: ReadonlySet<PartnerReactionType> = new Set([
  'admired',
  'close-to-heart',
  'plan-together',
]);

export function sanitizeQuestionReactions(
  raw: unknown
): Record<string, QuestionReactionRecord> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: Record<string, QuestionReactionRecord> = {};
  let count = 0;
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 1000) break;
    if (
      !key ||
      key.length > MAX_ID_LENGTH * 2 + 4 ||
      FORBIDDEN_RECORD_KEYS.has(key) ||
      !val ||
      typeof val !== 'object' ||
      Array.isArray(val)
    ) {
      continue;
    }
    const rec = val as Record<string, unknown>;
    if (
      typeof rec.reaction === 'string' &&
      VALID_REACTIONS.has(rec.reaction as PartnerReactionType) &&
      typeof rec.updatedAt === 'number' &&
      Number.isFinite(rec.updatedAt) &&
      rec.updatedAt >= 0
    ) {
      clean[key] = {
        reaction: rec.reaction as PartnerReactionType,
        updatedAt: rec.updatedAt,
      };
      count += 1;
    }
  }
  return clean;
}

export function sanitizeRoleMap(raw: unknown): Record<string, DeviceRole> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: Record<string, DeviceRole> = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 500) break;
    if (!k || k.length > MAX_ID_LENGTH || FORBIDDEN_RECORD_KEYS.has(k)) continue;
    if (v === 'wife' || v === 'husband') {
      clean[k] = v;
      count += 1;
    }
  }
  return clean;
}

export function sanitizeCardStatusMap(raw: unknown): Record<string, CardStatusRecord> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: Record<string, CardStatusRecord> = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 500) break;
    if (!k || k.length > MAX_ID_LENGTH || FORBIDDEN_RECORD_KEYS.has(k)) continue;
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    const rec = v as Record<string, unknown>;
    if (
      (rec.status === 'accepted' || rec.status === 'completed' || rec.status === 'skipped') &&
      typeof rec.updatedAt === 'number' &&
      Number.isFinite(rec.updatedAt) &&
      rec.updatedAt >= 0
    ) {
      clean[k] = {
        status: rec.status,
        byRole: rec.byRole === 'husband' ? 'husband' : 'wife',
        updatedAt: Math.floor(rec.updatedAt),
      };
      count += 1;
    }
  }
  return clean;
}

export function sanitizeTonightHighlight(raw: unknown): TonightQuestionHighlight | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const src = raw as Record<string, unknown>;
  if (
    typeof src.realmId !== 'string' ||
    !src.realmId ||
    src.realmId.length > MAX_ID_LENGTH ||
    typeof src.setId !== 'string' ||
    !src.setId ||
    src.setId.length > MAX_ID_LENGTH ||
    typeof src.questionId !== 'string' ||
    !src.questionId ||
    src.questionId.length > MAX_ID_LENGTH
  ) {
    return null;
  }
  return {
    realmId: src.realmId,
    setId: src.setId,
    questionId: src.questionId,
    ...(typeof src.note === 'string' && src.note.trim() ? { note: src.note.trim().slice(0, 120) } : {}),
    updatedAt:
      typeof src.updatedAt === 'number' && Number.isFinite(src.updatedAt) && src.updatedAt >= 0
        ? Math.floor(src.updatedAt)
        : Date.now(),
    giftedByRole: 'wife',
  };
}

export function sanitizePartnerPredictions(
  raw: unknown
): Record<string, PartnerPredictionRecord> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: Record<string, PartnerPredictionRecord> = {};
  let count = 0;
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 1000) break;
    if (
      !key ||
      key.length > MAX_ID_LENGTH * 2 + 4 ||
      FORBIDDEN_RECORD_KEYS.has(key) ||
      !val ||
      typeof val !== 'object' ||
      Array.isArray(val)
    ) {
      continue;
    }
    const rec = val as Record<string, unknown>;
    const guessedOptionIds = sanitizeStringArray(rec.guessedOptionIds, MAX_OPTIONS_PER_QUESTION);
    if (
      guessedOptionIds.length > 0 &&
      typeof rec.updatedAt === 'number' &&
      Number.isFinite(rec.updatedAt) &&
      rec.updatedAt >= 0
    ) {
      clean[key] = {
        guessedOptionIds,
        updatedAt: rec.updatedAt,
      };
      count += 1;
    }
  }
  return clean;
}

export function sanitizeTimestampRecord(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: Record<string, number> = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 400) break;
    if (!k || k.length > MAX_ID_LENGTH || FORBIDDEN_RECORD_KEYS.has(k)) continue;
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      clean[k] = Math.floor(v);
      count += 1;
    }
  }
  return clean;
}

export function sanitizeRealityCheckIns(raw: unknown): RealityCheckInRecord[] {
  if (!Array.isArray(raw)) return [];
  const clean: RealityCheckInRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    if (
      typeof rec.axisId === 'string' &&
      rec.axisId &&
      rec.axisId.length <= MAX_ID_LENGTH &&
      typeof rec.setId === 'string' &&
      rec.setId &&
      rec.setId.length <= MAX_ID_LENGTH &&
      (rec.outcome === 'ignited' || rec.outcome === 'needs-slower' || rec.outcome === 'not-yet') &&
      typeof rec.recordedAt === 'number' &&
      Number.isFinite(rec.recordedAt) &&
      rec.recordedAt >= 0
    ) {
      clean.push({
        recordedAt: Math.floor(rec.recordedAt),
        axisId: rec.axisId,
        setId: rec.setId,
        outcome: rec.outcome,
      });
    }
  }
  return clean.slice(-40);
}

export function sanitizeEvolutionSnapshots(raw: unknown): EvolutionSnapshotRecord[] {
  if (!Array.isArray(raw)) return [];
  const clean: EvolutionSnapshotRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    if (
      typeof rec.axisId === 'string' &&
      rec.axisId &&
      rec.axisId.length <= MAX_ID_LENGTH &&
      typeof rec.questionId === 'string' &&
      rec.questionId &&
      rec.questionId.length <= MAX_ID_LENGTH &&
      typeof rec.recordedAt === 'number' &&
      Number.isFinite(rec.recordedAt) &&
      rec.recordedAt >= 0 &&
      typeof rec.shiftNote === 'string'
    ) {
      const fromTones = Array.isArray(rec.fromTones)
        ? rec.fromTones.filter((t): t is OptionToneTag => VALID_TONE_TAGS.has(t as OptionToneTag))
        : [];
      const toTones = Array.isArray(rec.toTones)
        ? rec.toTones.filter((t): t is OptionToneTag => VALID_TONE_TAGS.has(t as OptionToneTag))
        : [];
      clean.push({
        recordedAt: Math.floor(rec.recordedAt),
        axisId: rec.axisId,
        questionId: rec.questionId,
        fromTones,
        toTones,
        shiftNote: rec.shiftNote.trim().slice(0, 140),
      });
    }
  }
  return clean.slice(-40);
}

function sanitizeSessionMomentMood(raw: unknown): NightlyVibeMood | undefined {
  if (raw === 'tired' || raw === 'calm' || raw === 'curious' || raw === 'bold') {
    return raw;
  }
  return undefined;
}

function sanitizeThemeMode(raw: unknown): ThemeMode {
  if (raw === 'auto' || raw === 'silk' || raw === 'candlelight') {
    return raw;
  }
  return 'auto';
}

export function migrateProgressPayload(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createInitialProgress() as unknown as Record<string, unknown>;
  }
  const source = raw as Record<string, unknown>;
  const version =
    typeof source.schemaVersion === 'number' && Number.isFinite(source.schemaVersion)
      ? Math.floor(source.schemaVersion)
      : 1;
  if (version >= CURRENT_PROGRESS_SCHEMA_VERSION) {
    return source;
  }
  const rawModeProgress =
    source.modeProgress && typeof source.modeProgress === 'object' && !Array.isArray(source.modeProgress)
      ? (source.modeProgress as Record<string, unknown>)
      : {};
  const legacyQuestions =
    rawModeProgress.questions &&
    typeof rawModeProgress.questions === 'object' &&
    !Array.isArray(rawModeProgress.questions)
      ? (rawModeProgress.questions as Record<string, unknown>)
      : undefined;

  const rawAnswers = sanitizeAnswersBySet(source.answersBySet ?? legacyQuestions?.answersBySet);
  const existingArchive = sanitizeAnswersBySet(source.legacyAnswersArchive);
  const migratedAnswers: Record<string, Record<string, string[]>> = {};
  const nextArchive: Record<string, Record<string, string[]>> = { ...existingArchive };

  for (const [setId, setAnswers] of Object.entries(rawAnswers)) {
    if (setId.startsWith('realm-')) {
      nextArchive[setId] = setAnswers;
    } else {
      migratedAnswers[setId] = setAnswers;
    }
  }

  const rawCompleted = sanitizeStringArray(source.completedSetIds ?? legacyQuestions?.completedSetIds);
  const migratedCompleted = rawCompleted.filter((setId) => !setId.startsWith('realm-'));

  return {
    ...source,
    schemaVersion: CURRENT_PROGRESS_SCHEMA_VERSION,
    answersBySet: migratedAnswers,
    completedSetIds: migratedCompleted,
    legacyAnswersArchive: nextArchive,
    covenantShownOnce: typeof source.covenantShownOnce === 'boolean' ? source.covenantShownOnce : false,
    questionReactions: source.questionReactions ?? {},
    partnerPredictions: source.partnerPredictions ?? {},
    chatMessageLikes: source.chatMessageLikes ?? {},
    specialMemories: source.specialMemories ?? [],
    deletedMemoryIds: source.deletedMemoryIds ?? [],
    memoriesUpdatedAt: source.memoriesUpdatedAt ?? 0,
  };
}

export function parseStoredProgress(rawJson: string | null): GameProgress {
  const fallback = createInitialProgress();
  if (!rawJson) return fallback;

  try {
    const rawParsed = JSON.parse(rawJson) as unknown;
    if (!rawParsed || typeof rawParsed !== 'object' || Array.isArray(rawParsed)) return fallback;
    const parsed = migrateProgressPayload(rawParsed) as Partial<GameProgress>;

    const cleanRole: DeviceRole = parsed.role === 'husband' ? 'husband' : 'wife';
    const legacyQuestions = parsed.modeProgress?.questions as
      | { answersBySet?: unknown; completedSetIds?: unknown; updatedAt?: unknown }
      | undefined;
    const cleanAnswers = sanitizeAnswersBySet(
      parsed.answersBySet ?? legacyQuestions?.answersBySet
    );
    const cleanArchive = sanitizeAnswersBySet(parsed.legacyAnswersArchive);
    const cleanCompleted = sanitizeStringArray(
      parsed.completedSetIds ?? legacyQuestions?.completedSetIds
    ).filter((setId) => Boolean(cleanAnswers[setId] && Object.keys(cleanAnswers[setId]).length > 0));

    const rawMp = parsed.modeProgress;
    const baseMp = createInitialModeProgress();
    const cleanCardsDrawnByRole = sanitizeRoleMap(rawMp?.cards?.drawnByRole);
    const cleanCardsFavByRole = sanitizeRoleMap(rawMp?.cards?.favoriteByRole);
    const cleanCardsStatus = sanitizeCardStatusMap(rawMp?.cards?.cardStatusById);
    const cleanDialogueDiscussedByRole = sanitizeRoleMap(rawMp?.dialogue?.discussedByRole);
    const cleanDialogueFavByRole = sanitizeRoleMap(rawMp?.dialogue?.favoriteByRole);
    const cleanChallengesCompletedByRole = sanitizeRoleMap(rawMp?.challenges?.completedByRole);
    const cleanMagMoodChoices: Record<string, string> = {};
    if (
      rawMp?.magazine?.moodChoicesByIssue &&
      typeof rawMp.magazine.moodChoicesByIssue === 'object' &&
      !Array.isArray(rawMp.magazine.moodChoicesByIssue)
    ) {
      for (const [k, v] of Object.entries(rawMp.magazine.moodChoicesByIssue)) {
        if (
          k &&
          k.length <= MAX_ID_LENGTH &&
          !FORBIDDEN_RECORD_KEYS.has(k) &&
          typeof v === 'string' &&
          v &&
          v.length <= MAX_ID_LENGTH &&
          !FORBIDDEN_RECORD_KEYS.has(v)
        ) {
          cleanMagMoodChoices[k] = v;
        }
      }
    }

    const cleanModeProgress: ModeProgressRegistry = {
      magazine: {
        completedIssueIds: sanitizeStringArray(rawMp?.magazine?.completedIssueIds),
        exploredPageIds: sanitizeStringArray(rawMp?.magazine?.exploredPageIds),
        favoriteIssueIds: sanitizeStringArray(rawMp?.magazine?.favoriteIssueIds),
        revealedScratchIds: sanitizeStringArray(rawMp?.magazine?.revealedScratchIds),
        ...(Object.keys(cleanMagMoodChoices).length > 0
          ? { moodChoicesByIssue: cleanMagMoodChoices }
          : { moodChoicesByIssue: {} }),
        updatedAt:
          typeof rawMp?.magazine?.updatedAt === 'number' ? rawMp.magazine.updatedAt : null,
      },
      questions: {
        updatedAt:
          typeof rawMp?.questions?.updatedAt === 'number' ? rawMp.questions.updatedAt : null,
      },
      cards: {
        sessionsCompleted:
          typeof rawMp?.cards?.sessionsCompleted === 'number' && rawMp.cards.sessionsCompleted >= 0
            ? Math.floor(rawMp.cards.sessionsCompleted)
            : baseMp.cards.sessionsCompleted,
        drawnCount:
          typeof rawMp?.cards?.drawnCount === 'number' && rawMp.cards.drawnCount >= 0
            ? Math.floor(rawMp.cards.drawnCount)
            : baseMp.cards.drawnCount,
        drawnCardIds: sanitizeStringArray(rawMp?.cards?.drawnCardIds),
        ...(Object.keys(cleanCardsDrawnByRole).length > 0
          ? { drawnByRole: cleanCardsDrawnByRole }
          : {}),
        favoriteCardIds: sanitizeStringArray(rawMp?.cards?.favoriteCardIds),
        ...(Object.keys(cleanCardsFavByRole).length > 0
          ? { favoriteByRole: cleanCardsFavByRole }
          : {}),
        ...(Object.keys(cleanCardsStatus).length > 0
          ? { cardStatusById: cleanCardsStatus }
          : {}),
        updatedAt: typeof rawMp?.cards?.updatedAt === 'number' ? rawMp.cards.updatedAt : null,
      },
      dialogue: {
        sessionsCompleted:
          typeof rawMp?.dialogue?.sessionsCompleted === 'number' &&
          rawMp.dialogue.sessionsCompleted >= 0
            ? Math.floor(rawMp.dialogue.sessionsCompleted)
            : baseMp.dialogue.sessionsCompleted,
        discussedTopicIds: sanitizeStringArray(rawMp?.dialogue?.discussedTopicIds),
        ...(Object.keys(cleanDialogueDiscussedByRole).length > 0
          ? { discussedByRole: cleanDialogueDiscussedByRole }
          : {}),
        favoriteTopicIds: sanitizeStringArray(rawMp?.dialogue?.favoriteTopicIds),
        ...(Object.keys(cleanDialogueFavByRole).length > 0
          ? { favoriteByRole: cleanDialogueFavByRole }
          : {}),
        updatedAt:
          typeof rawMp?.dialogue?.updatedAt === 'number' ? rawMp.dialogue.updatedAt : null,
      },
      challenges: {
        sessionsCompleted:
          typeof rawMp?.challenges?.sessionsCompleted === 'number' &&
          rawMp.challenges.sessionsCompleted >= 0
            ? Math.floor(rawMp.challenges.sessionsCompleted)
            : baseMp.challenges.sessionsCompleted,
        completedChallengeIds: sanitizeStringArray(rawMp?.challenges?.completedChallengeIds),
        ...(Object.keys(cleanChallengesCompletedByRole).length > 0
          ? { completedByRole: cleanChallengesCompletedByRole }
          : {}),
        updatedAt:
          typeof rawMp?.challenges?.updatedAt === 'number' ? rawMp.challenges.updatedAt : null,
      },
    };

    const rawPartner = parsed.partnerSnapshot;
    const basePartner = createInitialPartnerSnapshot(cleanRole);
    const rawPartnerName =
      typeof rawPartner?.partnerName === 'string' && rawPartner.partnerName.trim()
        ? rawPartner.partnerName.trim().slice(0, 24)
        : basePartner.partnerName;
    const isStaleWifeDefaultLabel =
      cleanRole === 'wife' &&
      rawPartnerName === 'الشريكة' &&
      typeof rawPartner?.pairedDeviceId !== 'string' &&
      typeof rawPartner?.lastSyncedAt !== 'number';
    const cleanPartnerSnapshot: PartnerSnapshot = {
      partnerName: isStaleWifeDefaultLabel ? basePartner.partnerName : rawPartnerName,
      answersBySet: sanitizeAnswersBySet(rawPartner?.answersBySet),
      completedSetIds: sanitizeStringArray(rawPartner?.completedSetIds),
      lastSyncedAt:
        typeof rawPartner?.lastSyncedAt === 'number' ? rawPartner.lastSyncedAt : null,
      pairedDeviceId:
        typeof rawPartner?.pairedDeviceId === 'string' ? rawPartner.pairedDeviceId : null,
      pairedDeviceLabel:
        typeof rawPartner?.pairedDeviceLabel === 'string' ? rawPartner.pairedDeviceLabel : null,
    };

    const hasExistingLegacyProgress =
      cleanRole === 'husband' ||
      Object.keys(cleanAnswers).length > 0 ||
      Object.keys(cleanArchive).length > 0 ||
      cleanCompleted.length > 0 ||
      Object.keys(cleanPartnerSnapshot.answersBySet).length > 0 ||
      cleanPartnerSnapshot.lastSyncedAt !== null ||
      (typeof parsed.playerName === 'string' &&
        parsed.playerName.trim().length > 0 &&
        parsed.playerName.trim() !== DEFAULT_WIFE_NAME);

    const cleanRoleConfigured =
      typeof parsed.roleConfigured === 'boolean'
        ? parsed.roleConfigured
        : hasExistingLegacyProgress;

    const cleanReactions = sanitizeQuestionReactions(parsed.questionReactions);
    const cleanPredictions = sanitizePartnerPredictions(parsed.partnerPredictions);
    const cleanChatLikes = sanitizeChatMessageLikes(parsed.chatMessageLikes);
    const cleanDeletedMemories = sanitizeDeletedMemoryIds(parsed.deletedMemoryIds);
    const deletedMemSet = new Set(cleanDeletedMemories);
    const cleanMemories = sanitizeSpecialMemories(parsed.specialMemories).filter(
      (m) => !deletedMemSet.has(m.id)
    );
    const cleanMemoriesUpdatedAt =
      typeof parsed.memoriesUpdatedAt === 'number' &&
      Number.isFinite(parsed.memoriesUpdatedAt) &&
      parsed.memoriesUpdatedAt >= 0
        ? Math.floor(parsed.memoriesUpdatedAt)
        : 0;
    const cleanTonightHighlight = sanitizeTonightHighlight(parsed.tonightHighlight);
    const cleanTonightHighlightTs =
      typeof parsed.tonightHighlightUpdatedAt === 'number' &&
      Number.isFinite(parsed.tonightHighlightUpdatedAt) &&
      parsed.tonightHighlightUpdatedAt >= 0
        ? Math.floor(parsed.tonightHighlightUpdatedAt)
        : 0;
    const cleanMood = sanitizeSessionMomentMood(parsed.sessionMomentMood);
    const cleanDeferred = sanitizeTimestampRecord(parsed.deferredQuestionIds);
    const cleanRecalibrations = sanitizeTimestampRecord(parsed.recalibrationTimestamps);
    const cleanCheckIns = sanitizeRealityCheckIns(parsed.realityCheckIns);
    const cleanEvolution = sanitizeEvolutionSnapshots(parsed.evolutionSnapshots);
    const cleanGreenlights = sanitizeTimestampRecord(parsed.partnerGreenlights);
    const cleanSeenWhispers = sanitizeStringArray(parsed.seenWhisperRealmIds);
    const cleanDismissedAnchors = sanitizeStringArray(parsed.dismissedSmartAnchorRealmIds);

    return {
      schemaVersion: CURRENT_PROGRESS_SCHEMA_VERSION,
      deviceId:
        typeof parsed.deviceId === 'string' && parsed.deviceId.trim()
          ? parsed.deviceId.trim().slice(0, 64)
          : fallback.deviceId,
      role: cleanRole,
      roleConfigured: cleanRoleConfigured,
      playerName:
        typeof parsed.playerName === 'string' && parsed.playerName.trim()
          ? parsed.playerName.trim().slice(0, 24)
          : cleanRole === 'husband'
            ? DEFAULT_HUSBAND_NAME
            : fallback.playerName,
      answersBySet: cleanAnswers,
      completedSetIds: cleanCompleted,
      legacyAnswersArchive: cleanArchive,
      covenantShownOnce:
        typeof parsed.covenantShownOnce === 'boolean' ? parsed.covenantShownOnce : false,
      seenWhisperRealmIds: cleanSeenWhispers,
      dismissedSmartAnchorRealmIds: cleanDismissedAnchors,
      ...(cleanMood ? { sessionMomentMood: cleanMood } : {}),
      deferredQuestionIds: cleanDeferred,
      recalibrationTimestamps: cleanRecalibrations,
      realityCheckIns: cleanCheckIns,
      evolutionSnapshots: cleanEvolution,
      partnerGreenlights: cleanGreenlights,
      questionReactions: cleanReactions,
      partnerPredictions: cleanPredictions,
      chatMessageLikes: cleanChatLikes,
      specialMemories: cleanMemories,
      deletedMemoryIds: cleanDeletedMemories,
      memoriesUpdatedAt: cleanMemoriesUpdatedAt,
      ...(cleanTonightHighlight !== null || cleanTonightHighlightTs > 0
        ? {
            tonightHighlight: cleanTonightHighlight,
            tonightHighlightUpdatedAt: cleanTonightHighlightTs,
          }
        : {}),
      modeProgress: cleanModeProgress,
      partnerSnapshot: cleanPartnerSnapshot,
      settings: {
        soundEnabled:
          typeof parsed.settings?.soundEnabled === 'boolean'
            ? parsed.settings.soundEnabled
            : fallback.settings.soundEnabled,
        motionEnabled:
          typeof parsed.settings?.motionEnabled === 'boolean'
            ? parsed.settings.motionEnabled
            : fallback.settings.motionEnabled,
        hapticsEnabled:
          typeof parsed.settings?.hapticsEnabled === 'boolean'
            ? parsed.settings.hapticsEnabled
            : fallback.settings.hapticsEnabled,
        privacyCurtainEnabled:
          typeof parsed.settings?.privacyCurtainEnabled === 'boolean'
            ? parsed.settings.privacyCurtainEnabled
            : fallback.settings.privacyCurtainEnabled,
        cloudAutoSyncEnabled:
          typeof parsed.settings?.cloudAutoSyncEnabled === 'boolean'
            ? parsed.settings.cloudAutoSyncEnabled
            : fallback.settings.cloudAutoSyncEnabled,
        themeMode: sanitizeThemeMode(parsed.settings?.themeMode),
      },
    };
  } catch {
    const recoveredRoleMatch = rawJson.match(/"role"\s*:\s*"(wife|husband)"/);
    const recoveredRole: DeviceRole | null =
      recoveredRoleMatch?.[1] === 'husband'
        ? 'husband'
        : recoveredRoleMatch?.[1] === 'wife'
          ? 'wife'
          : null;
    const recoveredDeviceMatch = rawJson.match(/"deviceId"\s*:\s*"(lw-[a-zA-Z0-9_-]{4,58})"/);
    if (recoveredRole || recoveredDeviceMatch?.[1]) {
      const recovered = createInitialProgress(recoveredRole ?? 'wife', false);
      return {
        ...recovered,
        deviceId: recoveredDeviceMatch?.[1] ?? recovered.deviceId,
      };
    }
    return fallback;
  }
}

export function loadProgressFromStorage(): GameProgress {
  const fallback = createInitialProgress();
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const unsealed = unsealLocalStoragePayload(raw);
      const parsed = parseStoredProgress(unsealed);
      if (!raw.startsWith('LWV1:')) {
        saveProgressToStorage(parsed);
      }
      return parsed;
    }
    const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const migrated = parseStoredProgress(unsealLocalStoragePayload(legacyRaw));
      saveProgressToStorage(migrated);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      return migrated;
    }
    return fallback;
  } catch {
    recordBootStorageIssue(
      isLocalVaultWriteProtected() ? 'write-protected' : 'error',
      STORAGE_KEY
    );
    return fallback;
  }
}

export function saveProgressToStorage(progress: GameProgress): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  if (shouldBlockEncryptedStorageOverwrite(STORAGE_KEY)) {
    reportStorageWriteIssue('write-protected', STORAGE_KEY);
    return;
  }
  try {
    const sealed = sealLocalStoragePayload(JSON.stringify(progress));
    window.localStorage.setItem(STORAGE_KEY, sealed);
  } catch (err) {
    reportStorageWriteIssue(
      isStorageQuotaError(err) ? 'quota' : 'error',
      STORAGE_KEY
    );
  }
}

export type StageLightTone = 'pearl' | 'amber' | 'plum';

export function resolveStageLight(
  realm: Pick<GameRealm, 'stageRole' | 'readinessTier'> | undefined | null,
  themeMode: ThemeMode = 'auto'
): StageLightTone {
  if (themeMode === 'silk') return 'pearl';
  if (themeMode === 'candlelight') return 'plum';
  if (!realm) return 'pearl';
  if (realm.stageRole === 'decondition' || realm.stageRole === 'desire-mirror') {
    return 'pearl';
  }
  if (realm.stageRole === 'sensory-stage' || realm.stageRole === 'somatic-play') {
    return 'amber';
  }
  if (realm.stageRole === 'peak-fantasy' || realm.stageRole === 'agency-renewal') {
    return 'plum';
  }
  const tier = realm.readinessTier ?? 1;
  if (tier <= 2) return 'pearl';
  if (tier <= 4) return 'amber';
  return 'plum';
}

