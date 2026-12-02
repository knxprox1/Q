import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURRENT_CHAT_SCHEMA_VERSION,
  CURRENT_CLOUD_SCHEMA_VERSION,
  CURRENT_PROGRESS_SCHEMA_VERSION,
} from '../data/types';
import { GAME_MODES, GAME_REALMS } from '../data/gameData';
import { createSampleRealms } from '../test/fixtures';
import {
  CORE_CONTENT_MANIFEST,
  clearContentPackCaches,
  loadInteractiveContentPack,
  loadMagazineContentPack,
  loadRealmContentPack,
  loadStageContentPack,
} from '../data/contentPacks';
import {
  completeCardsSession,
  completeEveningChallenge,
  confirmQuestionAnswer,
  createInitialProgress,
  getPlatformProgress,
  getQuestionReactionKey,
  markDialogueTopicDiscussed,
  markMagazinePageExplored,
  mergeIncomingSharedState,
  migrateProgressPayload,
  parseStoredProgress,
  recordCardDraw,
  setQuestionReaction,
  toggleFavoriteCard,
} from './engine';
import { getModeDefinition, MODE_REGISTRY } from './modeRegistry';
import { migrateChatStorePayload, parseChatStore } from '../utils/chatStorage';
import {
  archiveChatMessagesToIdb,
  clearArchivedChatMessagesFromIdb,
  loadArchivedChatMessagesFromIdb,
} from '../utils/indexedDbArchive';
import {
  buildCloudInviteShareUrl,
  decryptSharedStateFromCloud,
  encryptSharedStateForCloud,
  generateCloudInviteCredentials,
  migrateCloudSyncPayload,
  type DecryptedCloudSharedState,
} from '../utils/cloudCrypto';

test('schema migrations upgrade v1 progress, chat, and cloud payloads to v2 cleanly', () => {
  const sampleRealms = createSampleRealms();
  const firstQ = sampleRealms[0].sets[0].questions[0];
  const firstOptId = firstQ.options[0].id;
  const legacyProgressRaw = {
    role: 'wife',
    playerName: 'ليلى',
    modeProgress: {
      questions: {
        answersBySet: {
          [sampleRealms[0].sets[0].id]: {
            [firstQ.id]: [firstOptId],
          },
        },
        completedSetIds: [sampleRealms[0].sets[0].id],
      },
    },
  };
  const migratedProgress = migrateProgressPayload(legacyProgressRaw);
  assert.equal(migratedProgress.schemaVersion, CURRENT_PROGRESS_SCHEMA_VERSION);
  assert.ok(migratedProgress.answersBySet);
  const parsedProgress = parseStoredProgress(JSON.stringify(legacyProgressRaw));
  assert.equal(parsedProgress.schemaVersion, CURRENT_PROGRESS_SCHEMA_VERSION);
  assert.deepEqual(
    parsedProgress.answersBySet[sampleRealms[0].sets[0].id]?.[firstQ.id],
    [firstOptId]
  );

  // 2. Chat store migration from v1
  const legacyChatRaw = {
    clearedAt: 5000,
    pendingCloudClearAt: 5500,
    messages: [],
  };
  const migratedChat = migrateChatStorePayload(legacyChatRaw);
  assert.equal(migratedChat.schemaVersion, CURRENT_CHAT_SCHEMA_VERSION);
  assert.equal(migratedChat.pendingCloudClearVaultId, null);
  const parsedChat = parseChatStore(JSON.stringify(legacyChatRaw));
  assert.equal(parsedChat.schemaVersion, CURRENT_CHAT_SCHEMA_VERSION);
  assert.equal(parsedChat.clearedAt, 5000);

  // 3. Cloud sync state migration from v1
  const legacyCloudRaw = {
    vaultId: 'lw_testVault1234',
    vaultKey: 'secretKeyValue1234567890',
    pendingUpload: 1,
  };
  const migratedCloud = migrateCloudSyncPayload(legacyCloudRaw);
  assert.equal(migratedCloud.schemaVersion, CURRENT_CLOUD_SCHEMA_VERSION);
  assert.equal(migratedCloud.autoSyncEnabled, true);
  assert.equal(migratedCloud.pendingUpload, true);
  assert.equal(migratedCloud.pendingProfileReset, false);
});

test('shared state E2EE crypto encrypts, decrypts, and rejects wrong vault keys or tampered payloads', async () => {
  const creds = generateCloudInviteCredentials();
  const wrongCreds = generateCloudInviteCredentials();

  const sharedPayload: DecryptedCloudSharedState = {
    senderRole: 'husband',
    updatedAt: 1730001000000,
    reactionsUpdatedAt: 1730001000000,
    questionReactions: {
      'realm-01-beliefs-set-1::realm-01-beliefs-set-1-q1': {
        reaction: 'admired',
        updatedAt: 1730001000000,
      },
    },
    modeProgress: {
      cards: {
        sessionsCompleted: 2,
        drawnCount: 9,
        drawnCardIds: [],
        drawnByRole: {},
        favoriteCardIds: ['card-1', 'card-4'],
        favoriteByRole: {},
        cardStatusById: {
          'card-1': { status: 'completed', byRole: 'wife', updatedAt: 1730000900000 },
        },
        updatedAt: 1730000900000,
      },
      dialogue: {
        sessionsCompleted: 1,
        discussedTopicIds: ['topic-2'],
        discussedByRole: {},
        favoriteTopicIds: ['topic-2'],
        favoriteByRole: {},
        updatedAt: 1730000800000,
      },
      challenges: {
        sessionsCompleted: 1,
        completedChallengeIds: ['challenge-3'],
        completedByRole: {},
        updatedAt: 1730000950000,
      },
    },
  };

  const encrypted = await encryptSharedStateForCloud(sharedPayload, creds.vaultKey);
  assert.ok(encrypted.cipherText.length > 20);
  assert.ok(encrypted.cipherIv.length > 10);
  assert.equal(encrypted.cipherText.includes('card-1'), false);

  const decrypted = await decryptSharedStateFromCloud(
    encrypted.cipherText,
    encrypted.cipherIv,
    creds.vaultKey
  );
  assert.ok(decrypted);
  assert.equal(decrypted.schemaVersion, CURRENT_CLOUD_SCHEMA_VERSION);
  assert.equal(decrypted.senderRole, 'husband');
  assert.deepEqual(decrypted.questionReactions, sharedPayload.questionReactions);
  assert.deepEqual(decrypted.modeProgress, sharedPayload.modeProgress);

  // Wrong vault key fails decryption
  const wrongKeyResult = await decryptSharedStateFromCloud(
    encrypted.cipherText,
    encrypted.cipherIv,
    wrongCreds.vaultKey
  );
  assert.equal(wrongKeyResult, null);

  // Tampered cipherText fails AES-GCM authentication tag check
  const tamperedCipher =
    (encrypted.cipherText[0] === 'A' ? 'B' : 'A') + encrypted.cipherText.slice(1);
  const tamperedResult = await decryptSharedStateFromCloud(
    tamperedCipher,
    encrypted.cipherIv,
    creds.vaultKey
  );
  assert.equal(tamperedResult, null);
});

test('mergeIncomingSharedState monotonically merges interactive modes, reconciles reaction removals via watermark, and preserves wife answersBySet', () => {
  const sampleRealms = createSampleRealms();
  const firstSet = sampleRealms[0].sets[0];
  const q1 = firstSet.questions[0];
  const q2 = firstSet.questions[1];
  const q1FirstOpt = q1.options[0].id;

  let wife = createInitialProgress('wife', true);
  wife = confirmQuestionAnswer(wife, firstSet.id, q1.id, [q1FirstOpt], firstSet.questions.length, 1000);
  wife = recordCardDraw(wife, 1500);
  wife = toggleFavoriteCard(wife, 'card-wife-1', 1600);
  // Pre-existing husband reaction already synced to wife earlier at ts=2000, plus a newer q2 reaction at ts=5000
  const keyQ1 = getQuestionReactionKey(firstSet.id, q1.id);
  const keyQ2 = getQuestionReactionKey(firstSet.id, q2.id);
  wife = {
    ...wife,
    questionReactions: {
      [keyQ1]: { reaction: 'admired', updatedAt: 2000 },
      [keyQ2]: { reaction: 'plan-together', updatedAt: 5000 },
    },
  };

  // Husband later removes q1 reaction before watermark=3000, updates dialogue & challenges,
  // and leaves q2 out (since his snapshot watermark is 3000 < local q2 updatedAt=5000).
  const husbandShared: DecryptedCloudSharedState = {
    senderRole: 'husband',
    updatedAt: 3500,
    reactionsUpdatedAt: 3000,
    questionReactions: {},
    modeProgress: {
      cards: {
        sessionsCompleted: 1,
        drawnCount: 4,
        favoriteCardIds: ['card-husband-1'],
        updatedAt: 3200,
      },
      dialogue: {
        sessionsCompleted: 1,
        discussedTopicIds: ['topic-1'],
        favoriteTopicIds: ['topic-1'],
        updatedAt: 3300,
      },
      challenges: {
        sessionsCompleted: 2,
        completedChallengeIds: ['chal-1'],
        updatedAt: 3500,
      },
    },
  };

  const merged = mergeIncomingSharedState(wife, husbandShared);

  // Wife's answersBySet remain strictly intact
  assert.deepEqual(merged.answersBySet[firstSet.id]?.[q1.id], [q1FirstOpt]);

  // q1 reaction deleted before watermark 3000 is removed; q2 reaction at 5000 > 3000 is preserved
  assert.equal(merged.questionReactions?.[keyQ1], undefined);
  assert.deepEqual(merged.questionReactions?.[keyQ2], {
    reaction: 'plan-together',
    updatedAt: 5000,
  });

  // Monotonic merge of cards, dialogue, challenges
  assert.equal(merged.modeProgress.cards.drawnCount, 4);
  assert.equal(merged.modeProgress.cards.sessionsCompleted, 1);
  assert.deepEqual(merged.modeProgress.cards.favoriteCardIds, ['card-wife-1', 'card-husband-1']);
  assert.deepEqual(merged.modeProgress.dialogue.discussedTopicIds, ['topic-1']);
  assert.equal(merged.modeProgress.challenges.sessionsCompleted, 2);
  assert.deepEqual(merged.modeProgress.challenges.completedChallengeIds, ['chal-1']);

  // Merging older husband card drawnCount cannot roll back
  let wifeAfterMore = recordCardDraw(merged, 6000);
  wifeAfterMore = completeCardsSession(wifeAfterMore, 6100);
  wifeAfterMore = markDialogueTopicDiscussed(wifeAfterMore, 'topic-2', 6200);
  wifeAfterMore = completeEveningChallenge(wifeAfterMore, 'chal-2', 6300);
  const afterStale = mergeIncomingSharedState(wifeAfterMore, husbandShared);
  assert.equal(afterStale.modeProgress.cards.drawnCount, 5);
  assert.equal(afterStale.modeProgress.cards.sessionsCompleted, 2);
  assert.deepEqual(afterStale.modeProgress.dialogue.discussedTopicIds, ['topic-1', 'topic-2']);
  assert.deepEqual(afterStale.modeProgress.challenges.completedChallengeIds, ['chal-1', 'chal-2']);

  // Also check husband receiving reaction removal cleanly via setQuestionReaction toggle
  let husbandLocal = createInitialProgress('husband', true);
  husbandLocal = setQuestionReaction(husbandLocal, firstSet.id, q1.id, 'close-to-heart', 4000);
  assert.equal(husbandLocal.questionReactions?.[keyQ1]?.reaction, 'close-to-heart');
});

test('MODE_REGISTRY aligns with GAME_MODES and feeds getPlatformProgress consistently', () => {
  assert.equal(MODE_REGISTRY.length, GAME_MODES.length);
  for (const mode of GAME_MODES) {
    const def = getModeDefinition(mode.id);
    assert.ok(def, `Missing ModeDefinition for ${mode.id}`);
    assert.ok(def.logTabLabel.trim().length > 0);
  }

  assert.equal(GAME_MODES[0]?.id, 'mode-magazine');
  assert.equal(GAME_MODES[1]?.id, 'mode-questions');

  const sampleRealms = createSampleRealms();
  let progress = createInitialProgress('wife', true);
  const firstSet = sampleRealms[0].sets[0];
  for (const q of firstSet.questions) {
    progress = confirmQuestionAnswer(progress, firstSet.id, q.id, [q.options[0].id], firstSet.questions.length);
  }
  progress = markMagazinePageExplored(progress, 'mag-01', 'mag-01-p1', ['mag-01-p1'], 900);
  progress = completeCardsSession(recordCardDraw(progress, 1000), 1100);
  progress = markDialogueTopicDiscussed(progress, 'topic-a', 1200);
  progress = completeEveningChallenge(progress, 'chal-a', 1300);

  const summary = getPlatformProgress(progress, GAME_MODES, sampleRealms);
  assert.equal(summary.totalModes, 5);
  assert.equal(summary.activeModesCount, 5);
  // 1 completed magazine issue + 1 completed set + 1 completed cards session = 3
  assert.equal(summary.totalRoundsCompleted, 3);
});

test('contentPacks lazily loads and caches realm, interactive, and magazine packs and clears cleanly', async () => {
  clearContentPackCaches();
  const realmsPack1 = await loadRealmContentPack();
  const realmsPack2 = await loadRealmContentPack();
  assert.equal(realmsPack1, realmsPack2);
  assert.equal(realmsPack1.realms.length, CORE_CONTENT_MANIFEST.realmIds.length);
  assert.equal(realmsPack1.modes.length, CORE_CONTENT_MANIFEST.modeIds.length);

  const interactivePack1 = await loadInteractiveContentPack();
  const interactivePack2 = await loadInteractiveContentPack();
  assert.equal(interactivePack1, interactivePack2);
  assert.ok(interactivePack1.cards.length > 0);
  assert.ok(interactivePack1.dialogueTopics.length > 0);
  assert.ok(interactivePack1.eveningChallenges.length > 0);

  const magazinePack1 = await loadMagazineContentPack();
  const magazinePack2 = await loadMagazineContentPack();
  assert.equal(magazinePack1, magazinePack2);
  assert.equal(magazinePack1.issues.length, 12);

  clearContentPackCaches();
  const realmsPack3 = await loadRealmContentPack();
  assert.notEqual(realmsPack3, realmsPack1);
  assert.equal(realmsPack3.realms.length, 24);
  assert.equal(GAME_REALMS.length, 24);

  const stage1 = await loadStageContentPack(1);
  assert.equal(stage1.length, 4);
  assert.equal(stage1[0].id, 'a01');
});

test('buildCloudInviteShareUrl honors explicit publicAppUrl even under Capacitor native mode', () => {
  const creds = generateCloudInviteCredentials();
  const shareUrl = buildCloudInviteShareUrl(creds.inviteCode, {
    isCapacitorNative: true,
    publicAppUrl: 'https://custom-couple-domain.example.com/app/',
    currentHref: 'capacitor://localhost/',
  });

  assert.ok(shareUrl);
  assert.ok(shareUrl.startsWith('https://custom-couple-domain.example.com/app/#joinVault='));
  assert.ok(shareUrl.includes(encodeURIComponent(creds.inviteCode)));
});

test('indexedDbArchive degrades safely when IndexedDB is unavailable in Node.js', async () => {
  await assert.doesNotReject(async () => {
    await archiveChatMessagesToIdb([
      {
        id: 'msg_test_archive_1',
        senderRole: 'wife',
        senderName: 'مريم',
        senderDeviceId: 'lw-test',
        text: 'رسالة أرشيفية',
        createdAt: 1000,
        deliveredVia: 'cloud',
        pendingNearbyAck: false,
        pendingCloudUpload: false,
      },
    ]);
  });
  const loaded = await loadArchivedChatMessagesFromIdb(Date.now() + 1, 50, 0);
  assert.deepEqual(loaded, []);
  await assert.doesNotReject(async () => {
    await clearArchivedChatMessagesFromIdb();
  });
});
