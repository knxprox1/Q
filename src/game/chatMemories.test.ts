import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameProgress } from '../data/types';
import { createInitialProgress } from './engine';
import {
  applyIncomingChatLike,
  buildCardRefForMemory,
  deleteSpecialMemory,
  findMatchingMemory,
  getCardAttachmentFallbackText,
  mergeChatMessageLikesMap,
  mergeSpecialMemories,
  normalizeChatDiscussInput,
  sanitizeChatCardRef,
  sanitizeChatReplyRef,
  saveSpecialMemory,
  toggleChatMessageLike,
} from './chatMemories';
import {
  buildLiveEventPacket,
  buildSharedStatePacket,
  parseSyncPacket,
} from '../sync/protocol';
import {
  decryptChatMessageFromCloud,
  encryptChatMessageForCloud,
  generateCloudInviteCredentials,
} from '../utils/cloudCrypto';
import {
  formatAudioDuration,
  getMediaAttachmentFallbackText,
  sanitizeChatMedia,
} from '../utils/chatMedia';
import {
  createInitialChatStore,
  createLocalChatMessage,
  mergeIncomingChatMessage,
  parseChatStore,
} from '../utils/chatStorage';

test('sanitizes cardRef, replyTo, discuss input, and builds attachment fallback text', () => {
  const validRef = sanitizeChatCardRef({
    kind: 'card',
    title: '  رسالة حب سريعة  ',
    subtitle: '  اكتب ثلاث كلمات تصف بها يومنا  ',
    badge: '  بطاقة الجرأة ',
    accentHex: '#D6286C',
    modeId: 'mode-cards',
    itemId: 'dare_01',
    questionNumber: 3.9,
  });
  assert.ok(validRef);
  assert.equal(validRef.kind, 'card');
  assert.equal(validRef.title, 'رسالة حب سريعة');
  assert.equal(validRef.questionNumber, 3);
  assert.equal(validRef.accentHex, '#D6286C');

  assert.equal(sanitizeChatCardRef({ kind: 'unknown', title: 'اختبار' }), undefined);
  assert.equal(sanitizeChatCardRef({ kind: 'card', title: '   ' }), undefined);
  assert.equal(
    sanitizeChatCardRef({ kind: 'card', title: 'أ', accentHex: 'javascript:alert(1)' })?.accentHex,
    undefined
  );

  const validReply = sanitizeChatReplyRef({
    messageId: 'msg_1234',
    senderName: '  ليلى ',
    excerpt: '  أحببت هذه البطاقة كثيراً  ',
  });
  assert.deepEqual(validReply, {
    messageId: 'msg_1234',
    senderName: 'ليلى',
    excerpt: 'أحببت هذه البطاقة كثيراً',
  });
  assert.equal(sanitizeChatReplyRef({ messageId: 'bad', excerpt: 'نص' }), undefined);

  const strPayload = normalizeChatDiscussInput('  رسالة مباشرة  ');
  assert.deepEqual(strPayload, { text: 'رسالة مباشرة' });

  const objPayload = normalizeChatDiscussInput({
    text: '  ما رأيك؟ ',
    cardRef: validRef,
  });
  assert.equal(objPayload.text, 'ما رأيك؟');
  assert.equal(objPayload.cardRef?.itemId, 'dare_01');

  assert.equal(getCardAttachmentFallbackText(validRef), 'بطاقة الجرأة «رسالة حب سريعة»');
});

test('toggles chat likes per role with monotonic timestamps and guards stale incoming updates', () => {
  let wifeProgress: GameProgress = { ...createInitialProgress(), role: 'wife' };
  wifeProgress = toggleChatMessageLike(wifeProgress, 'msg_abc1', 1000);
  assert.equal(wifeProgress.chatMessageLikes?.msg_abc1?.wife, true);
  assert.equal(wifeProgress.chatMessageLikes?.msg_abc1?.wifeUpdatedAt, 1000);

  // Toggling again even with smaller timestamp advances monotonically
  wifeProgress = toggleChatMessageLike(wifeProgress, 'msg_abc1', 900);
  assert.equal(wifeProgress.chatMessageLikes?.msg_abc1?.wife, false);
  assert.equal(wifeProgress.chatMessageLikes?.msg_abc1?.wifeUpdatedAt, 1001);

  // Partner incoming like updates only husband slot
  wifeProgress = applyIncomingChatLike(wifeProgress, 'husband', 'msg_abc1', true, 2000);
  assert.equal(wifeProgress.chatMessageLikes?.msg_abc1?.husband, true);
  assert.equal(wifeProgress.chatMessageLikes?.msg_abc1?.wife, false);

  // Stale partner update is ignored
  const afterStale = applyIncomingChatLike(wifeProgress, 'husband', 'msg_abc1', false, 1500);
  assert.equal(afterStale.chatMessageLikes?.msg_abc1?.husband, true);
});

test('merges concurrent wife and husband chat likes without clobbering either side', () => {
  const localMap = {
    msg_001: { wife: true, wifeUpdatedAt: 1200, husband: false, husbandUpdatedAt: 900 },
    msg_002: { wife: true, wifeUpdatedAt: 1300 },
  };
  const incomingMap = {
    msg_001: { wife: false, wifeUpdatedAt: 800, husband: true, husbandUpdatedAt: 1500 },
    msg_003: { husband: true, husbandUpdatedAt: 1600 },
  };

  const merged = mergeChatMessageLikesMap(localMap, incomingMap, 'wife', 'husband');
  assert.equal(merged.msg_001?.wife, true);
  assert.equal(merged.msg_001?.wifeUpdatedAt, 1200);
  assert.equal(merged.msg_001?.husband, true);
  assert.equal(merged.msg_001?.husbandUpdatedAt, 1500);
  assert.equal(merged.msg_002?.wife, true);
  assert.equal(merged.msg_003?.husband, true);
});

test('saves, matches, deletes, and merges special memories using 2P-Set tombstones', () => {
  let wifeProgress: GameProgress = { ...createInitialProgress(), role: 'wife' };
  const saveRes = saveSpecialMemory(
    wifeProgress,
    {
      id: 'mem_dare_01',
      sourceKind: 'card',
      title: 'بطاقة مميزة',
      excerpt: 'كلمة صادقة قبل النوم',
      note: 'ضحكنا كثيراً هنا',
      accentHex: '#D6286C',
      cardRef: {
        kind: 'card',
        title: 'بطاقة مميزة',
        modeId: 'mode-cards',
        itemId: 'dare_01',
      },
    },
    5000
  );
  assert.equal(saveRes.added, true);
  wifeProgress = saveRes.progress;
  assert.equal(wifeProgress.specialMemories?.length, 1);

  const duplicateRes = saveSpecialMemory(
    wifeProgress,
    {
      id: 'mem_dare_01',
      sourceKind: 'card',
      title: 'بطاقة مميزة',
      excerpt: 'كلمة صادقة قبل النوم',
    },
    5100
  );
  assert.equal(duplicateRes.added, false);

  const found = findMatchingMemory(wifeProgress.specialMemories, {
    sourceKind: 'card',
    itemId: 'dare_01',
  });
  assert.equal(found?.id, 'mem_dare_01');
  assert.equal(buildCardRefForMemory(saveRes.memory).itemId, 'dare_01');

  const deletedProgress = deleteSpecialMemory(wifeProgress, 'mem_dare_01', 6000);
  assert.equal(deletedProgress.specialMemories?.length, 0);
  assert.deepEqual(deletedProgress.deletedMemoryIds, ['mem_dare_01']);

  // Merging with stale incoming snapshot containing the deleted memory does NOT resurrect it
  const merged = mergeSpecialMemories(
    deletedProgress.specialMemories,
    deletedProgress.deletedMemoryIds,
    [
      saveRes.memory,
      {
        id: 'mem_other',
        sourceKind: 'custom',
        title: 'ذكرى عشاء',
        excerpt: 'تحت ضوء الشموع',
        createdByRole: 'husband',
        createdAt: 7000,
      },
    ],
    []
  );
  assert.equal(merged.specialMemories.length, 1);
  assert.equal(merged.specialMemories[0].id, 'mem_other');
  assert.ok(merged.deletedMemoryIds.includes('mem_dare_01'));
});

test('round-trips sync packets with cardRef, replyTo, CHAT_LIKE, memories, and SYNC_SHARED_STATE', () => {
  const progress = {
    ...createInitialProgress(),
    role: 'wife' as const,
    chatMessageLikes: { msg_1001: { wife: true, wifeUpdatedAt: 1000 } },
    specialMemories: [
      {
        id: 'mem_q_1',
        sourceKind: 'question' as const,
        title: 'أول لقاء',
        excerpt: 'ابتسامتك لا تُنسى',
        createdByRole: 'wife' as const,
        createdAt: 2000,
        cardRef: {
          kind: 'question' as const,
          title: 'أول لقاء',
          realmId: 'realm-1',
          setId: 'set-1',
          questionId: 'q-1',
          questionNumber: 1,
        },
      },
    ],
    deletedMemoryIds: ['mem_old_1'],
    memoriesUpdatedAt: 2000,
  };

  const chatPacket = buildLiveEventPacket(progress, {
    type: 'CHAT_MESSAGE',
    messageId: 'msg_1001',
    senderName: 'ليلى',
    text: 'تذكري هذا السؤال',
    cardRef: {
      kind: 'question',
      title: 'أول لقاء',
      realmId: 'realm-1',
      setId: 'set-1',
      questionId: 'q-1',
      questionNumber: 1,
    },
    replyTo: {
      messageId: 'msg_0999',
      senderName: 'عمر',
      excerpt: 'أكيد أذكره',
    },
    createdAt: 3000,
  });
  const parsedChat = parseSyncPacket(JSON.stringify(chatPacket));
  assert.equal(parsedChat?.kind, 'LIVE_EVENT');
  if (parsedChat?.kind === 'LIVE_EVENT' && parsedChat.event.type === 'CHAT_MESSAGE') {
    assert.equal(parsedChat.event.cardRef?.questionId, 'q-1');
    assert.equal(parsedChat.event.replyTo?.messageId, 'msg_0999');
  }

  const likePacket = buildLiveEventPacket(progress, {
    type: 'CHAT_LIKE',
    messageId: 'msg_1001',
    liked: true,
    updatedAt: 3100,
  });
  const parsedLike = parseSyncPacket(JSON.stringify(likePacket));
  assert.equal(parsedLike?.kind, 'LIVE_EVENT');

  const memSavedPacket = buildLiveEventPacket(progress, {
    type: 'MEMORY_SAVED',
    memory: progress.specialMemories[0],
    updatedAt: 3200,
  });
  assert.equal(parseSyncPacket(JSON.stringify(memSavedPacket))?.kind, 'LIVE_EVENT');

  const memDeletedPacket = buildLiveEventPacket(progress, {
    type: 'MEMORY_DELETED',
    memoryId: 'mem_old_1',
    deletedAt: 3300,
  });
  assert.equal(parseSyncPacket(JSON.stringify(memDeletedPacket))?.kind, 'LIVE_EVENT');

  const sharedPacket = buildSharedStatePacket(progress);
  const parsedShared = parseSyncPacket(JSON.stringify(sharedPacket));
  assert.equal(parsedShared?.kind, 'SYNC_SHARED_STATE');
  if (parsedShared?.kind === 'SYNC_SHARED_STATE') {
    assert.equal(parsedShared.chatMessageLikes?.msg_1001?.wife, true);
    assert.equal(parsedShared.specialMemories?.length, 1);
    assert.deepEqual(parsedShared.deletedMemoryIds, ['mem_old_1']);
  }
});

test('encrypts and decrypts long Arabic chat messages with full cardRef and replyTo within Firestore 4096-byte bound', async () => {
  const { vaultKey } = generateCloudInviteCredentials();
  const longArabicText = 'أحب هذه اللحظات الدافئة بيننا كثيراً، '.repeat(35).slice(0, 1000);
  const msg = {
    id: 'msg_cloud_long_1',
    text: longArabicText,
    senderName: 'سارة المحبوبة',
    createdAt: Date.now(),
    cardRef: {
      kind: 'dialogue' as const,
      title: 'محور الحوار العميق حول أحلامنا القادمة ومستقبل بيتنا الهادئ'.repeat(2),
      subtitle: 'تحدثا بصراحة عن أجمل رحلة تتمنيان خوضها معاً هذا العام بكل تفاصيلها الصغيرة'.repeat(2),
      badge: 'محور حوار مفضل',
      accentHex: '#B8336A',
      modeId: 'mode-dialogue' as const,
      itemId: 'topic_04',
    },
    replyTo: {
      messageId: 'msg_prev_99',
      senderName: 'كريم',
      excerpt: 'كلامك هذا لامس قلبي جداً وأتمنى أن نرتب لها معاً في أقرب وقت'.repeat(2),
    },
  };

  const encrypted = await encryptChatMessageForCloud(msg, vaultKey);
  assert.ok(
    encrypted.cipherText.length <= 4096,
    `Expected cipherText <= 4096 bytes, got ${encrypted.cipherText.length}`
  );

  const decrypted = await decryptChatMessageFromCloud(
    encrypted.cipherText,
    encrypted.cipherIv,
    vaultKey
  );
  assert.ok(decrypted);
  assert.equal(decrypted.id, msg.id);
  assert.equal(decrypted.cardRef?.kind, 'dialogue');
  assert.equal(decrypted.cardRef?.itemId, 'topic_04');
  assert.equal(decrypted.replyTo?.messageId, 'msg_prev_99');
});

test('sanitizes safe image/audio/file chat media, rejects dangerous payloads, and syncs over Cloud E2EE & Nearby protocol', async () => {
  const samplePngB64 = Buffer.from('layali-png-bytes').toString('base64');
  const sampleAudioB64 = Buffer.from('layali-audio-bytes').toString('base64');
  const samplePdfB64 = Buffer.from('%PDF-1.4 layali').toString('base64');

  const safeImage = sanitizeChatMedia({
    kind: 'image',
    name: 'sunset<script>.png',
    mimeType: 'image/png',
    sizeBytes: 16,
    dataUrl: `data:image/png;base64,${samplePngB64}`,
    width: 800,
    height: 600,
  });
  assert.ok(safeImage);
  assert.equal(safeImage.kind, 'image');
  assert.equal(safeImage.width, 800);

  const safeAudio = sanitizeChatMedia({
    kind: 'audio',
    name: 'همسة.webm',
    mimeType: 'audio/webm;codecs=opus',
    sizeBytes: 18,
    durationSec: 12.4,
    dataUrl: `data:audio/webm;codecs=opus;base64,${sampleAudioB64}`,
  });
  assert.ok(safeAudio);
  assert.equal(safeAudio.durationSec, 12.4);
  assert.equal(formatAudioDuration(65), '٠١:٠٥');

  const safeFile = sanitizeChatMedia({
    kind: 'file',
    name: 'خطة_السفر.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 15,
    dataUrl: `data:application/pdf;base64,${samplePdfB64}`,
  });
  assert.ok(safeFile);
  assert.ok(getMediaAttachmentFallbackText(safeFile).includes('خطة_السفر.pdf'));

  // Reject dangerous SVG, HTML, JS, EXE/APK payloads
  assert.equal(
    sanitizeChatMedia({
      kind: 'image',
      name: 'evil.svg',
      mimeType: 'image/svg+xml',
      sizeBytes: 20,
      dataUrl: `data:image/svg+xml;base64,${samplePngB64}`,
    }),
    undefined
  );
  assert.equal(
    sanitizeChatMedia({
      kind: 'file',
      name: 'payload.html',
      mimeType: 'text/html',
      sizeBytes: 20,
      dataUrl: `data:text/html;base64,${samplePdfB64}`,
    }),
    undefined
  );
  assert.equal(
    sanitizeChatMedia({
      kind: 'file',
      name: 'installer.apk',
      mimeType: 'application/octet-stream',
      sizeBytes: 20,
      dataUrl: `data:application/octet-stream;base64,${samplePdfB64}`,
    }),
    undefined
  );

  // Local store creation + parse round-trip
  let store = createInitialChatStore();
  const localAudioMsg = createLocalChatMessage({
    senderRole: 'wife',
    senderName: 'سارة',
    senderDeviceId: 'dev_w',
    text: '',
    media: safeAudio,
    createdAt: 5000,
    needsCloudUpload: true,
    needsNearbyAck: true,
  });
  assert.ok(localAudioMsg.text.includes('رسالة صوتية'));
  store = mergeIncomingChatMessage(store, localAudioMsg);
  const reparsed = parseChatStore(JSON.stringify(store), { skipIdbArchive: true });
  assert.equal(reparsed.messages[0]?.media?.kind, 'audio');

  // Nearby P2P packet validation with media
  const progress = createInitialProgress('wife', true);
  const packet = buildLiveEventPacket(progress, {
    type: 'CHAT_MESSAGE',
    messageId: localAudioMsg.id,
    senderName: 'سارة',
    text: '',
    media: safeImage,
    createdAt: 5001,
  });
  const parsedPacket = parseSyncPacket(JSON.stringify(packet));
  assert.equal(parsedPacket?.kind, 'LIVE_EVENT');
  if (parsedPacket?.kind === 'LIVE_EVENT' && parsedPacket.event.type === 'CHAT_MESSAGE') {
    assert.equal(parsedPacket.event.media?.kind, 'image');
  }

  // E2EE Cloud encryption & decryption round-trip
  const { vaultKey } = generateCloudInviteCredentials();
  const encrypted = await encryptChatMessageForCloud(
    {
      id: localAudioMsg.id,
      text: localAudioMsg.text,
      senderName: 'سارة',
      createdAt: 5000,
      media: safeAudio,
    },
    vaultKey
  );
  assert.ok(encrypted.cipherText.length <= 786432);
  const decrypted = await decryptChatMessageFromCloud(
    encrypted.cipherText,
    encrypted.cipherIv,
    vaultKey
  );
  assert.ok(decrypted);
  assert.equal(decrypted.media?.kind, 'audio');
  assert.equal(decrypted.media?.dataUrl, safeAudio.dataUrl);
});
