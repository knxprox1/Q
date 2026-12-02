import assert from 'node:assert/strict';
import test from 'node:test';
import { GAME_MODES, GAME_REALMS } from '../data/gameData';
import type { ChatMessage } from '../data/types';
import {
  DARE_CARDS_DECK,
  DIALOGUE_TOPICS,
  EVENING_CHALLENGES,
} from '../data/interactiveModes';
import { LiveSessionBus, type SyncTransport } from '../sync/liveBus';
import {
  buildSharedStatePacket,
  parseSyncPacket,
  type SyncPacket,
} from '../sync/protocol';
import {
  computeBatchOverlayPopCount,
  computeCollapseToHomeDelta,
  findBackDelta,
  getImmediateParentScreen,
  type AppHistoryEntry,
} from '../utils/backNavigation';
import {
  createInitialChatStore,
  createLocalChatMessage,
  MAX_CHAT_HISTORY,
} from '../utils/chatStorage';
import {
  archiveChatMessagesToIdb,
  clearArchivedChatMessagesFromIdb,
  clearArchivedChatMessagesUpToFromIdb,
  loadArchivedChatMessagesFromIdb,
} from '../utils/indexedDbArchive';
import {
  decryptLocalBackupEnvelope,
  encryptLocalBackupEnvelope,
} from '../utils/localBackup';
import {
  completeCardsSession,
  completeChallengesSession,
  completeDialogueSession,
  completeEveningChallenge,
  createInitialProgress,
  getPlatformProgress,
  getQuestionReactionKey,
  markDialogueTopicDiscussed,
  mergeIncomingSharedState,
  recordCardDraw,
  setQuestionReaction,
} from './engine';
import { getModeDefinition } from './modeRegistry';

function installInMemoryIndexedDbShim(): { restore: () => void } {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const records = new Map<string, ChatMessage>();

  const schedule = (fn: () => void) => {
    queueMicrotask(fn);
  };

  const makeIndexCursor = (
    sorted: ChatMessage[],
    rangeUpperBound: number | null
  ) => {
    const filtered =
      rangeUpperBound === null
        ? sorted
        : sorted.filter((item) => item.createdAt <= rangeUpperBound);
    const req: {
      result: unknown;
      onsuccess: (() => void) | null;
      onerror: (() => void) | null;
    } = {
      result: null,
      onsuccess: null,
      onerror: null,
    };

    let idx = 0;
    const emitNext = () => {
      schedule(() => {
        if (idx >= filtered.length) {
          req.result = null;
          req.onsuccess?.();
          return;
        }
        const current = filtered[idx];
        req.result = {
          value: current,
          continue: () => {
            idx += 1;
            emitNext();
          },
          delete: () => {
            records.delete(current.id);
          },
        };
        req.onsuccess?.();
      });
    };

    emitNext();
    return req;
  };

  const makeTx = () => {
    let pendingCursors = 0;
    let txCompleted = false;
    const maybeComplete = () => {
      if (!txCompleted && pendingCursors === 0) {
        txCompleted = true;
        tx.oncomplete?.();
      }
    };

    const tx = {
      oncomplete: null as (() => void) | null,
      onerror: null as (() => void) | null,
      onabort: null as (() => void) | null,
      objectStore: () => ({
        put: (msg: ChatMessage) => {
          records.set(msg.id, { ...msg });
        },
        clear: () => {
          records.clear();
        },
        index: () => ({
          openCursor: (range: unknown, direction?: 'next' | 'prev') => {
            pendingCursors += 1;
            const upperBound =
              range && typeof range === 'object' && 'upper' in range
                ? Number((range as { upper: number }).upper)
                : null;
            const list = Array.from(records.values()).sort((a, b) =>
              direction === 'prev'
                ? b.createdAt - a.createdAt || b.id.localeCompare(a.id)
                : a.createdAt - b.createdAt || a.id.localeCompare(b.id)
            );
            const cursorReq = makeIndexCursor(list, upperBound);
            const origScheduleNext = cursorReq;
            const finishCursor = () => {
              pendingCursors = Math.max(0, pendingCursors - 1);
              schedule(maybeComplete);
            };
            const wrappedReq = new Proxy(origScheduleNext, {
              set(target, prop, value) {
                if (prop === 'onsuccess' && typeof value === 'function') {
                  target.onsuccess = () => {
                    value();
                    if (!target.result) {
                      finishCursor();
                    }
                  };
                  return true;
                }
                (target as Record<string | symbol, unknown>)[prop] = value;
                return true;
              },
            });
            return wrappedReq;
          },
        }),
      }),
    };
    schedule(() => {
      schedule(maybeComplete);
    });
    return tx;
  };

  const fakeIdb = {
    open: () => {
      const req = {
        result: {
          objectStoreNames: { contains: () => true },
          createObjectStore: () => ({ createIndex: () => {} }),
          transaction: () => makeTx(),
          close: () => {},
        },
        onupgradeneeded: null as (() => void) | null,
        onsuccess: null as (() => void) | null,
        onerror: null as (() => void) | null,
      };
      schedule(() => {
        req.onsuccess?.();
      });
      return req;
    },
  };

  (globalThis as { window?: unknown }).window = {
    ...(typeof prevWindow === 'object' && prevWindow ? prevWindow : {}),
    indexedDB: fakeIdb,
  };

  return {
    restore: () => {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    },
  };
}

test('IndexedDB archive pagination respects beforeCreatedAt, limitCount, minCreatedAt, and range clear', async () => {
  const shim = installInMemoryIndexedDbShim();
  try {
    const batch: ChatMessage[] = Array.from({ length: 10 }, (_, idx) =>
      createLocalChatMessage({
        id: `msg_page_${String(idx + 1).padStart(2, '0')}`,
        senderRole: idx % 2 === 0 ? 'wife' : 'husband',
        senderName: idx % 2 === 0 ? 'مريم' : 'كريم',
        senderDeviceId: 'lw-test',
        text: `رسالة رقم ${idx + 1}`,
        createdAt: 1_000 + idx * 100,
        needsCloudUpload: false,
        needsNearbyAck: false,
      })
    );

    await archiveChatMessagesToIdb(batch);

    // Page 1: newest 3 messages strictly before 1900 (so 1600, 1700, 1800)
    const page1 = await loadArchivedChatMessagesFromIdb(1_900, 3, 0);
    assert.deepEqual(
      page1.map((m) => m.createdAt),
      [1_600, 1_700, 1_800]
    );

    // Page 2: strictly older than 1600 and strictly newer than clearedAt=1200 (so 1300, 1400, 1500)
    const page2 = await loadArchivedChatMessagesFromIdb(1_600, 5, 1_200);
    assert.deepEqual(
      page2.map((m) => m.createdAt),
      [1_300, 1_400, 1_500]
    );

    // Clear messages up to 1500 and verify only 1600..1900 remain
    await clearArchivedChatMessagesUpToFromIdb(1_500);
    const remaining = await loadArchivedChatMessagesFromIdb(10_000, 50, 0);
    assert.deepEqual(
      remaining.map((m) => m.createdAt),
      [1_600, 1_700, 1_800, 1_900]
    );

    await clearArchivedChatMessagesFromIdb();
    const afterFullClear = await loadArchivedChatMessagesFromIdb(10_000, 50, 0);
    assert.deepEqual(afterFullClear, []);
  } finally {
    shim.restore();
  }
});

test('Encrypted backup export/import preserves messages beyond MAX_CHAT_HISTORY via archivedChatMessages', async () => {
  const progress = createInitialProgress('wife', true);
  const totalCount = MAX_CHAT_HISTORY + 35;
  const allMessages: ChatMessage[] = Array.from({ length: totalCount }, (_, i) =>
    createLocalChatMessage({
      id: `msg_bulk_${String(i + 1).padStart(4, '0')}`,
      senderRole: i % 2 === 0 ? 'wife' : 'husband',
      senderName: i % 2 === 0 ? 'سارة' : 'خالد',
      senderDeviceId: 'lw-bulk',
      text: `رسالة طويلة رقم ${i + 1}`,
      createdAt: 1_700_000_000_000 + i * 1000,
      needsCloudUpload: false,
      needsNearbyAck: false,
    })
  );

  const combinedStore = {
    ...createInitialChatStore(),
    messages: allMessages,
  };

  const envelope = await encryptLocalBackupEnvelope(progress, combinedStore, 'backup-pass-99');
  assert.equal(envelope.stats.chatMessagesCount, totalCount);

  const restored = await decryptLocalBackupEnvelope(
    JSON.stringify(envelope),
    'backup-pass-99'
  );
  assert.equal(restored.chatStore.messages.length, MAX_CHAT_HISTORY);
  assert.equal(restored.archivedChatMessages.length, 35);
  assert.equal(restored.stats.chatMessagesCount, totalCount);
  assert.equal(restored.archivedChatMessages[0]?.id, 'msg_bulk_0001');
  assert.equal(
    restored.chatStore.messages[restored.chatStore.messages.length - 1]?.id,
    `msg_bulk_${String(totalCount).padStart(4, '0')}`
  );
});

test('LiveSessionBus exchanges SYNC_SHARED_STATE cleanly across roles and triggers chatClearedAt reconciliation', async () => {
  let husbandProgress = createInitialProgress('husband', true);
  husbandProgress = recordCardDraw(husbandProgress, 4000);
  husbandProgress = completeCardsSession(husbandProgress, 4100);
  husbandProgress = setQuestionReaction(husbandProgress, 'r1_s1', 'r1_s1_q1', 'admired', 4200);

  let wifeProgress = createInitialProgress('wife', true);
  let wifeChatClearedAt = 0;

  const wifeSent: SyncPacket[] = [];
  const husbandSent: SyncPacket[] = [];

  const wifeTransport: SyncTransport = {
    kind: 'capacitor-nearby',
    sendPacket: async (packet) => {
      wifeSent.push(packet);
    },
    disconnect: async () => {},
  };
  const husbandTransport: SyncTransport = {
    kind: 'capacitor-nearby',
    sendPacket: async (packet) => {
      husbandSent.push(packet);
    },
    disconnect: async () => {},
  };

  const wifeBus = new LiveSessionBus(() => wifeProgress, () => wifeChatClearedAt);
  const husbandBus = new LiveSessionBus(() => husbandProgress, () => 5000);

  let wifeReceivedClearAt = 0;
  wifeBus.subscribeSharedState((packet) => {
    wifeProgress = mergeIncomingSharedState(wifeProgress, packet);
    if (packet.chatClearedAt && packet.chatClearedAt > wifeChatClearedAt) {
      wifeChatClearedAt = packet.chatClearedAt;
      wifeReceivedClearAt = packet.chatClearedAt;
    }
  });

  await wifeBus.attachTransport(wifeTransport);
  await husbandBus.attachTransport(husbandTransport);

  // Verify protocol round-trip on SYNC_SHARED_STATE emitted by husband
  const husbandSharedRaw = husbandSent.find((p) => p.kind === 'SYNC_SHARED_STATE');
  assert.ok(husbandSharedRaw, 'Husband should emit SYNC_SHARED_STATE on transport attach');
  const parsedPacket = parseSyncPacket(JSON.stringify(husbandSharedRaw));
  assert.ok(parsedPacket && parsedPacket.kind === 'SYNC_SHARED_STATE');

  await wifeBus.handleIncomingPacket(parsedPacket);

  assert.equal(wifeProgress.modeProgress.cards.drawnCount, 1);
  assert.equal(wifeProgress.modeProgress.cards.sessionsCompleted, 1);
  assert.equal(
    wifeProgress.questionReactions?.[getQuestionReactionKey('r1_s1', 'r1_s1_q1')]?.reaction,
    'admired'
  );
  assert.equal(wifeReceivedClearAt, 5000);

  // Standalone builder respects explicit chatClearedAt and filters role reactions properly
  const wifePacket = buildSharedStatePacket(wifeProgress, 5500);
  assert.equal(wifePacket.kind, 'SYNC_SHARED_STATE');
  if (wifePacket.kind === 'SYNC_SHARED_STATE') {
    assert.equal(wifePacket.chatClearedAt, 5500);
    assert.equal(wifePacket.questionReactions, undefined);
  }
  assert.ok(wifeSent.some((p) => p.kind === 'SYNC_ANSWERS'));
});

test('Interactive mode registry computes proportional progress percentages rather than jumping to 100% after one round', () => {
  let progress = createInitialProgress('wife', true);
  progress = completeCardsSession(recordCardDraw(progress, 1000), 1100);
  progress = completeDialogueSession(markDialogueTopicDiscussed(progress, 'topic-1', 1200), 1300);
  progress = completeChallengesSession(
    completeEveningChallenge(progress, 'chal-1', 1400),
    1500
  );

  const cardsDef = getModeDefinition('mode-cards')!;
  const dialogueDef = getModeDefinition('mode-dialogue')!;
  const challengesDef = getModeDefinition('mode-challenges')!;
  const ctx = {
    questionsPercent: 0,
    questionsAnswered: 0,
    questionsTotal: 100,
    questionsCompletedSets: 0,
    totalSets: 20,
    realmsCount: GAME_REALMS.length,
  };

  const cardsPct = cardsDef.getPercent(progress, ctx);
  const dialoguePct = dialogueDef.getPercent(progress, ctx);
  const challengesPct = challengesDef.getPercent(progress, ctx);

  assert.ok(cardsPct > 0 && cardsPct < 30, `Expected gradual cards %, got ${cardsPct}`);
  assert.ok(dialoguePct > 0 && dialoguePct < 30, `Expected gradual dialogue %, got ${dialoguePct}`);
  assert.ok(challengesPct > 0 && challengesPct < 30, `Expected gradual challenges %, got ${challengesPct}`);

  const summary = getPlatformProgress(progress, GAME_MODES, GAME_REALMS);
  assert.ok(summary.overallPercent > 0 && summary.overallPercent < 25);

  // Saturating interactive decks yields 100%
  for (let i = 0; i < DARE_CARDS_DECK.length; i += 1) {
    progress = recordCardDraw(progress, 2000 + i);
  }
  progress = completeCardsSession(completeCardsSession(progress, 2500), 2600);
  for (let i = 0; i < DIALOGUE_TOPICS.length; i += 1) {
    progress = markDialogueTopicDiscussed(progress, DIALOGUE_TOPICS[i].id, 3000 + i);
  }
  for (let i = 0; i < EVENING_CHALLENGES.length; i += 1) {
    progress = completeEveningChallenge(progress, EVENING_CHALLENGES[i].id, 4000 + i);
  }

  assert.equal(cardsDef.getPercent(progress, ctx), 100);
  assert.equal(dialogueDef.getPercent(progress, ctx), 100);
  assert.equal(challengesDef.getPercent(progress, ctx), 100);
});

test('Back navigation helpers compute multi-overlay pop counts, back deltas, and root collapse cleanly', () => {
  const stack: AppHistoryEntry[] = [
    { seq: 1, screen: 'home' },
    { seq: 2, screen: 'modes' },
    { seq: 3, screen: 'realms', realmId: 'r1' },
    { seq: 4, screen: 'realms', overlayId: 'realm-sheet' },
    { seq: 5, screen: 'realms', overlayId: 'sync-modal' },
  ];

  assert.equal(getImmediateParentScreen(stack), 'modes');
  assert.equal(findBackDelta(stack, 'modes'), -3);
  assert.equal(findBackDelta(stack, 'log'), 0);
  assert.equal(computeCollapseToHomeDelta(stack), -4);
  assert.equal(computeBatchOverlayPopCount(stack, new Set([4, 5])), 2);
  assert.equal(computeBatchOverlayPopCount(stack, new Set([4])), 0);
});
