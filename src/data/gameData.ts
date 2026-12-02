import type { GameRealm } from './types';
import { STAGE_1_REALMS } from './axes/stage1';
import { STAGE_2_REALMS } from './axes/stage2';
import { STAGE_3_REALMS } from './axes/stage3';
import { STAGE_4_REALMS } from './axes/stage4';
import { STAGE_5_REALMS } from './axes/stage5';
import { STAGE_6_REALMS } from './axes/stage6';

export { HOME_ARTWORK_SRC, GAME_MODES } from './realmCatalogMeta';

export const GAME_REALMS: GameRealm[] = [
  ...STAGE_1_REALMS,
  ...STAGE_2_REALMS,
  ...STAGE_3_REALMS,
  ...STAGE_4_REALMS,
  ...STAGE_5_REALMS,
  ...STAGE_6_REALMS,
];
