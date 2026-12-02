import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildCloudInviteShareUrl,
  DEFAULT_PUBLIC_WEB_APP_URL,
  generateCloudInviteCredentials,
} from '../utils/cloudCrypto';
import {
  decryptLocalBackupEnvelope,
  encryptLocalBackupEnvelope,
  validateBackupPassphrase,
} from '../utils/localBackup';
import {
  confirmQuestionAnswer,
  createInitialProgress,
  lockInitialDeviceRole,
} from './engine';
import {
  createInitialChatStore,
  createLocalChatMessage,
} from '../utils/chatStorage';

const ROOT_DIR = path.resolve(new URL('../..', import.meta.url).pathname);

test('launch readiness: canonical public web URL & invite link builder avoid stale hosts', () => {
  assert.ok(DEFAULT_PUBLIC_WEB_APP_URL.startsWith('https://'));
  assert.equal(DEFAULT_PUBLIC_WEB_APP_URL.includes('europe-west3'), false);
  assert.ok(DEFAULT_PUBLIC_WEB_APP_URL.includes('europe-west2.run.app'));

  const { inviteCode } = generateCloudInviteCredentials();
  const nativeUrl = buildCloudInviteShareUrl(inviteCode, {
    isCapacitorNative: true,
    publicAppUrl: '',
  });
  assert.ok(nativeUrl);
  assert.ok(nativeUrl.startsWith(DEFAULT_PUBLIC_WEB_APP_URL));
  assert.ok(nativeUrl.includes('#joinVault='));

  const customUrl = buildCloudInviteShareUrl(inviteCode, {
    isCapacitorNative: true,
    publicAppUrl: 'https://layali.example.com/',
  });
  assert.ok(customUrl);
  assert.ok(customUrl.startsWith('https://layali.example.com/#joinVault='));

  assert.equal(buildCloudInviteShareUrl('invalid-code'), null);
});

test('launch readiness: metadata.json declares accurate identity without unused AI capability', () => {
  const raw = fs.readFileSync(path.join(ROOT_DIR, 'metadata.json'), 'utf8');
  const parsed = JSON.parse(raw) as {
    name?: string;
    description?: string;
    majorCapabilities?: string[];
  };
  assert.ok(typeof parsed.name === 'string' && parsed.name.includes('ليالي الورد'));
  assert.ok(typeof parsed.description === 'string' && parsed.description.length > 20);
  assert.deepEqual(parsed.majorCapabilities, []);
});

test('launch readiness: PWA icon assets and RTL HTML entry tags are present', () => {
  const requiredPublicAssets = [
    'public/icon.svg',
    'public/apple-touch-icon.png',
    'public/pwa-192x192.png',
    'public/pwa-512x512.png',
    'public/pwa-maskable-512x512.png',
  ];
  for (const relPath of requiredPublicAssets) {
    const absPath = path.join(ROOT_DIR, relPath);
    assert.ok(fs.existsSync(absPath), `Missing PWA asset: ${relPath}`);
    assert.ok(fs.statSync(absPath).size > 200, `PWA asset looks empty: ${relPath}`);
  }

  const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('<html lang="ar" dir="rtl">'));
  assert.ok(indexHtml.includes('name="theme-color"'));
  assert.ok(indexHtml.includes('href="/apple-touch-icon.png"'));
  assert.ok(indexHtml.includes('href="/icon.svg"'));
  assert.ok(indexHtml.includes('property="og:image"'));
  assert.ok(indexHtml.includes('name="twitter:image"'));
  assert.ok(indexHtml.includes('name="twitter:title"'));
});

test('launch readiness: firestore.rules enforces verified auth, security_spec invariants, and blueprint parity', () => {
  const rules = fs.readFileSync(path.join(ROOT_DIR, 'firestore.rules'), 'utf8');
  assert.ok(rules.includes('allow read, write: if false;'));
  assert.ok(rules.includes('function isSignedIn()'));
  assert.ok(rules.includes('function isVerifiedEmail()'));
  assert.ok(rules.includes('function isValidId('));
  assert.ok(rules.includes('function isVaultMember('));
  assert.ok(rules.includes('match /users/{userId}'));
  assert.ok(rules.includes('match /vaults/{vaultId}'));
  assert.ok(rules.includes('match /messages/{messageId}'));
  assert.ok(rules.includes('match /sharedState/{stateId}'));
  assert.ok(rules.includes('allow list: if false;'));
  assert.ok(rules.includes('allow update: if false;'));
  assert.ok(rules.includes('incoming().joinProofHash == existing().joinTokenHash'));
  assert.ok(rules.includes('keys().hasOnly('));
  assert.ok(rules.includes('affectedKeys().hasOnly('));
  assert.ok(rules.includes('request.time'));
  assert.ok(rules.includes('131072'));
  assert.ok(rules.includes('786432'));
  assert.ok(rules.includes('65536'));

  const blueprint = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'firebase-blueprint.json'), 'utf8')
  ) as { firestore?: Record<string, unknown> };
  const paths = Object.keys(blueprint.firestore ?? {});
  assert.ok(paths.includes('/users/{userId}'));
  assert.ok(paths.includes('/vaults/{vaultId}'));
  assert.ok(paths.includes('/vaults/{vaultId}/messages/{messageId}'));
  assert.ok(paths.includes('/vaults/{vaultId}/sharedState/{stateId}'));
});

test('launch readiness: encrypted local backup validates passphrase, round-trips data, and rejects tampering', async () => {
  assert.ok(validateBackupPassphrase('12345') !== null);
  assert.equal(validateBackupPassphrase('123456'), null);

  let progress = lockInitialDeviceRole(createInitialProgress('wife', false), 'wife', 'سارة');
  progress = confirmQuestionAnswer(progress, 'r1_s1', 'r1_s1_q1', ['إجابة تجريبية', ''], 3);

  let chatStore = createInitialChatStore();
  chatStore = {
    ...chatStore,
    messages: [
      createLocalChatMessage({
        senderRole: 'wife',
        senderName: 'سارة',
        senderDeviceId: 'device_test_1',
        text: 'رسالة اختبارية مشفّرة',
        createdAt: 1_700_000_000_000,
        needsCloudUpload: false,
        needsNearbyAck: false,
      }),
    ],
  };

  await assert.rejects(
    () => encryptLocalBackupEnvelope(progress, chatStore, '123'),
    /٦ أحرف/
  );

  const envelope = await encryptLocalBackupEnvelope(progress, chatStore, 'rose-secret-99');
  assert.equal(envelope.format, 'layali-alward-backup');
  assert.equal(envelope.version, 1);
  assert.equal(envelope.stats.answeredCount, 1);
  assert.equal(envelope.stats.chatMessagesCount, 1);

  const serialized = JSON.stringify(envelope);
  assert.equal(serialized.includes('رسالة اختبارية مشفّرة'), false);
  assert.equal(serialized.includes('إجابة تجريبية'), false);

  const restored = await decryptLocalBackupEnvelope(serialized, 'rose-secret-99');
  assert.equal(restored.progress.playerName, 'سارة');
  assert.equal(restored.progress.role, 'wife');
  assert.deepEqual(restored.progress.answersBySet['r1_s1']?.['r1_s1_q1'], ['إجابة تجريبية']);
  assert.equal(restored.chatStore.messages.length, 1);
  assert.equal(restored.chatStore.messages[0]?.text, 'رسالة اختبارية مشفّرة');

  await assert.rejects(
    () => decryptLocalBackupEnvelope(serialized, 'wrong-password-123'),
    /غير صحيحة/
  );

  const tampered = {
    ...envelope,
    cipherTextB64:
      envelope.cipherTextB64.slice(0, -2) +
      (envelope.cipherTextB64.endsWith('AA') ? 'BB' : 'AA'),
  };
  await assert.rejects(
    () => decryptLocalBackupEnvelope(JSON.stringify(tampered), 'rose-secret-99'),
    /تالف/
  );
});
