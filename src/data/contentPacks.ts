import type { ContentPackManifest, GameMode, GameRealm } from './types';
import type {
  DareCardItem,
  DialogueTopicItem,
  EveningChallengeItem,
} from './interactiveModes';

export const CORE_PACK_ID = 'core-ar-v1';

export const CORE_CONTENT_MANIFEST: ContentPackManifest = {
  id: CORE_PACK_ID,
  version: 2,
  title: 'الحزمة الأساسية الكاملة — ليالي الورد',
  locale: 'ar',
  realmIds: [
    'a01', 'a02', 'a03', 'a04',
    'a05', 'a06', 'a07', 'a08',
    'a09', 'a10', 'a11', 'a12',
    'a13', 'a14', 'a15', 'a16',
    'a17', 'a18', 'a19', 'a20',
    'a21', 'a22', 'a23', 'a24',
  ],
  modeIds: [
    'mode-magazine',
    'mode-questions',
    'mode-cards',
    'mode-dialogue',
    'mode-challenges',
  ],
};

export interface LoadedRealmPack {
  manifest: ContentPackManifest;
  realms: GameRealm[];
  modes: GameMode[];
}

export interface LoadedInteractivePack {
  cards: DareCardItem[];
  dialogueTopics: DialogueTopicItem[];
  eveningChallenges: EveningChallengeItem[];
}

import type { FantasyChapter } from './magazineFantasies';
import type { MagazineIssue } from './magazineIssues';

export interface LoadedMagazinePack {
  issues: MagazineIssue[];
  fantasyChapters: FantasyChapter[];
}

export type StageTierNumber = 1 | 2 | 3 | 4 | 5 | 6;

const stagePackCache = new Map<StageTierNumber, GameRealm[]>();
const realmPackCache = new Map<string, LoadedRealmPack>();
const interactivePackCache = new Map<string, LoadedInteractivePack>();
const magazinePackCache = new Map<string, LoadedMagazinePack>();

export async function loadStageContentPack(
  stage: StageTierNumber
): Promise<GameRealm[]> {
  const cached = stagePackCache.get(stage);
  if (cached) return cached;

  let realms: GameRealm[];
  switch (stage) {
    case 1:
      realms = (await import('./axes/stage1')).STAGE_1_REALMS;
      break;
    case 2:
      realms = (await import('./axes/stage2')).STAGE_2_REALMS;
      break;
    case 3:
      realms = (await import('./axes/stage3')).STAGE_3_REALMS;
      break;
    case 4:
      realms = (await import('./axes/stage4')).STAGE_4_REALMS;
      break;
    case 5:
      realms = (await import('./axes/stage5')).STAGE_5_REALMS;
      break;
    case 6:
      realms = (await import('./axes/stage6')).STAGE_6_REALMS;
      break;
  }

  stagePackCache.set(stage, realms);
  return realms;
}

export async function loadRealmContentPack(
  packId = CORE_PACK_ID
): Promise<LoadedRealmPack> {
  const cached = realmPackCache.get(packId);
  if (cached) return cached;

  const [stages, catalogMeta] = await Promise.all([
    Promise.all([
      loadStageContentPack(1),
      loadStageContentPack(2),
      loadStageContentPack(3),
      loadStageContentPack(4),
      loadStageContentPack(5),
      loadStageContentPack(6),
    ]),
    import('./realmCatalogMeta'),
  ]);

  const realms = stages.flat();
  const loaded: LoadedRealmPack = {
    manifest: {
      ...CORE_CONTENT_MANIFEST,
      id: packId,
      realmIds: realms.map((r) => r.id),
      modeIds: catalogMeta.GAME_MODES.map((m) => m.id),
    },
    realms,
    modes: catalogMeta.GAME_MODES,
  };
  realmPackCache.set(packId, loaded);
  return loaded;
}

export async function loadInteractiveContentPack(
  packId = CORE_PACK_ID
): Promise<LoadedInteractivePack> {
  const cached = interactivePackCache.get(packId);
  if (cached) return cached;

  const interactive = await import('./interactiveModes');
  const loaded: LoadedInteractivePack = {
    cards: interactive.DARE_CARDS_DECK,
    dialogueTopics: interactive.DIALOGUE_TOPICS,
    eveningChallenges: interactive.EVENING_CHALLENGES,
  };
  interactivePackCache.set(packId, loaded);
  return loaded;
}

export async function loadMagazineContentPack(
  packId = CORE_PACK_ID
): Promise<LoadedMagazinePack> {
  const cached = magazinePackCache.get(packId);
  if (cached) return cached;

  const [issuesMod, fantasiesMod] = await Promise.all([
    import('./magazineIssues'),
    import('./magazineFantasies'),
  ]);
  const loaded: LoadedMagazinePack = {
    issues: issuesMod.MAGAZINE_ISSUES,
    fantasyChapters: fantasiesMod.FANTASY_CHAPTERS,
  };
  magazinePackCache.set(packId, loaded);
  return loaded;
}

export function clearContentPackCaches(): void {
  stagePackCache.clear();
  realmPackCache.clear();
  interactivePackCache.clear();
  magazinePackCache.clear();
}
