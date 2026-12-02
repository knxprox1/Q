import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { GAME_MODES, GAME_REALMS, HOME_ARTWORK_SRC } from '../data/gameData';
import {
  DEFAULT_PUBLIC_WEB_APP_URL,
  buildCloudInviteShareUrl,
} from '../utils/cloudCrypto';
import {
  attemptPinUnlock,
  createInitialSecurityConfig,
  generatePinSalt,
  hashPinWithSalt,
  sealLocalStoragePayload,
  unsealLocalStoragePayload,
  verifyPinDigest,
  type SecurityConfig,
} from '../utils/security';
import { MAX_BACKUP_FILE_BYTES } from '../utils/localBackup';
import { formatCloudErrorMessage } from '../utils/cloudErrors';

const ROOT_DIR = path.resolve(new URL('../..', import.meta.url).pathname);

test('artwork thumbnails parity: every mode, realm, and splash image has a matching non-empty thumb asset', () => {
  const artworkPaths = [
    HOME_ARTWORK_SRC,
    ...GAME_MODES.map((m) => m.artworkSrc),
    ...GAME_REALMS.map((r) => r.artworkSrc),
  ];

  for (const src of artworkPaths) {
    const cleanRel = src.replace(/^\//, '');
    const fullPath = path.join(ROOT_DIR, cleanRel);
    const thumbRel = cleanRel.replace('src/assets/images/', 'src/assets/images/thumbs/');
    const thumbPath = path.join(ROOT_DIR, thumbRel);

    assert.ok(fs.existsSync(fullPath), `Missing full artwork: ${cleanRel}`);
    assert.ok(fs.statSync(fullPath).size > 1000, `Full artwork too small: ${cleanRel}`);
    assert.ok(fs.existsSync(thumbPath), `Missing thumbnail artwork: ${thumbRel}`);
    assert.ok(fs.statSync(thumbPath).size > 500, `Thumbnail artwork too small: ${thumbRel}`);
  }
});

test('security.ts: hardened LWV1:v3 uses 64-char HMAC tag & SHA-256 CTR while remaining backwards-compatible with 16-char v3 tags', () => {
  const seed = 'device-vault-seed-xyz';
  const payload = JSON.stringify({ secret: 'بيانات خاصة جداً', count: 42 });

  const sealed = sealLocalStoragePayload(payload, seed);
  assert.ok(sealed.startsWith('LWV1:v3:'));
  const parts = sealed.slice('LWV1:v3:'.length).split(':');
  assert.equal(parts.length, 3);
  const [nonceB64, tag, cipherB64] = parts;
  assert.ok(nonceB64.length >= 12);
  assert.equal(tag.length, 64, 'Expected full 256-bit HMAC-SHA256 hex tag');
  assert.ok(cipherB64.length > 0);

  assert.equal(unsealLocalStoragePayload(sealed, seed), payload);

  // Tamper tag or ciphertext
  const badTag = `${tag.slice(0, -1)}${tag.endsWith('0') ? '1' : '0'}`;
  assert.throws(() => unsealLocalStoragePayload(`LWV1:v3:${nonceB64}:${badTag}:${cipherB64}`, seed));

  // Verify legacy 16-char v3 payload still unseals cleanly
  const wordsBuf = createHash('sha256').update(`layali-vault-v2:v3:${seed}:${nonceB64}`).digest();
  let s0 = (wordsBuf.readUInt32BE(0) ^ wordsBuf.readUInt32BE(16) ^ 0x9e3779b9) >>> 0;
  let s1 = (wordsBuf.readUInt32BE(4) ^ wordsBuf.readUInt32BE(20) ^ 0x7f4a7c15) >>> 0;
  let s2 = (wordsBuf.readUInt32BE(8) ^ wordsBuf.readUInt32BE(24) ^ 0x85ebca6b) >>> 0;
  let s3 = (wordsBuf.readUInt32BE(12) ^ wordsBuf.readUInt32BE(28) ^ 0xc2b2ae35) >>> 0;
  const plainBytes = Buffer.from(payload, 'utf8');
  const legacyCipher = Buffer.alloc(plainBytes.length);
  let offset = 0;
  let counter = 1;
  while (offset < plainBytes.length) {
    s0 = (s0 + Math.imul(s1 ^ counter, 0x85ebca6b)) >>> 0;
    s1 = (((s1 << 13) | (s1 >>> 19)) ^ s2) >>> 0;
    s2 = (s2 + Math.imul(s3 ^ s0, 0xc2b2ae35)) >>> 0;
    s3 = (((s3 << 7) | (s3 >>> 25)) ^ s0) >>> 0;
    const z = (s0 ^ s1 ^ s2 ^ s3) >>> 0;
    for (let b = 0; b < 4 && offset < plainBytes.length; b += 1) {
      legacyCipher[offset] = plainBytes[offset] ^ ((z >>> (b * 8)) & 0xff);
      offset += 1;
    }
    counter += 1;
  }
  const legacyCipherB64 = legacyCipher.toString('base64');
  const legacyTag16 = createHash('sha256')
    .update(`layali-vault-v3-mac:${seed}:${nonceB64}:${legacyCipherB64}`)
    .digest('hex')
    .slice(0, 16);
  const legacyV3 = `LWV1:v3:${nonceB64}:${legacyTag16}:${legacyCipherB64}`;
  assert.equal(unsealLocalStoragePayload(legacyV3, seed), payload);
});

test('security.ts: PIN hashing uses v3 (60k rounds), upgrades v2 hashes on unlock, and escalates lockout progressively', () => {
  const salt = generatePinSalt();
  const hashV3 = hashPinWithSalt('1947', salt);
  assert.ok(hashV3.startsWith('v3:'));
  assert.equal(verifyPinDigest('1947', salt, hashV3), true);
  assert.equal(verifyPinDigest('0000', salt, hashV3), false);

  // Build an authentic v2 PIN hash (20k rounds) and verify transparent upgrade to v3
  let v2Digest = `layali:pin:v2:${salt}:2580`;
  for (let i = 0; i < 20_000; i += 1) {
    v2Digest = createHash('sha256').update(`${v2Digest}:${i}`).digest('hex');
  }
  const cfgV2 = {
    ...createInitialSecurityConfig(),
    pinEnabled: true,
    pinSalt: salt,
    pinHash: `v2:${v2Digest}`,
  };
  assert.equal(verifyPinDigest('2580', salt, cfgV2.pinHash), true);
  const upgraded = attemptPinUnlock(cfgV2, '2580', 'dev_1', 10_000);
  assert.equal(upgraded.unlocked, true);
  assert.ok(upgraded.nextConfig.pinHash?.startsWith('v3:'));

  // Progressive lockout: 1st lockout = 30s, 2nd = 120s, 3rd = 300s
  let sec: SecurityConfig = {
    ...createInitialSecurityConfig(),
    pinEnabled: true,
    pinSalt: salt,
    pinHash: hashV3,
  };
  let now = 1_000_000;
  for (let i = 0; i < 5; i += 1) {
    sec = attemptPinUnlock(sec, '0000', 'dev_1', now).nextConfig;
  }
  assert.equal((sec.lockedUntil ?? 0) - now, 30_000);
  assert.equal(sec.lockoutCount, 1);

  now += 31_000;
  for (let i = 0; i < 5; i += 1) {
    sec = attemptPinUnlock(sec, '0000', 'dev_1', now).nextConfig;
  }
  assert.equal((sec.lockedUntil ?? 0) - now, 120_000);
  assert.equal(sec.lockoutCount, 2);

  now += 121_000;
  for (let i = 0; i < 5; i += 1) {
    sec = attemptPinUnlock(sec, '0000', 'dev_1', now).nextConfig;
  }
  assert.equal((sec.lockedUntil ?? 0) - now, 300_000);

  // Successful unlock after cooldown resets lockoutCount
  const ok = attemptPinUnlock(sec, '1947', 'dev_1', now + 301_000);
  assert.equal(ok.unlocked, true);
  assert.equal(ok.nextConfig.lockoutCount, 0);
});

test('config & rules parity: DEFAULT_PUBLIC_WEB_APP_URL matches .env.example and firestore.rules scopes sharedState delete', () => {
  const envExample = fs.readFileSync(path.join(ROOT_DIR, '.env.example'), 'utf8');
  assert.ok(envExample.includes(DEFAULT_PUBLIC_WEB_APP_URL));

  const share = buildCloudInviteShareUrl('lw_12345678.abcdef1234567890', {
    isCapacitorNative: true,
  });
  assert.ok(share?.startsWith(`${DEFAULT_PUBLIC_WEB_APP_URL}/#joinVault=`));

  const rules = fs.readFileSync(path.join(ROOT_DIR, 'firestore.rules'), 'utf8');
  const sharedStateSection = rules.slice(rules.indexOf('match /sharedState/{stateId}'));
  assert.ok(sharedStateSection.includes("stateId == 'wife' && getVaultData(vaultId).wifeUid == request.auth.uid"));
  assert.ok(sharedStateSection.includes("stateId == 'husband' && getVaultData(vaultId).husbandUid == request.auth.uid"));
  assert.ok(sharedStateSection.includes('getVaultData(vaultId).ownerUid == request.auth.uid'));

  const blueprint = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'firebase-blueprint.json'), 'utf8')) as {
    entities: Record<string, { required?: string[] }>;
    firestore: Record<string, unknown>;
  };
  assert.deepEqual(
    Object.keys(blueprint.firestore).sort(),
    [
      '/users/{userId}',
      '/vaults/{vaultId}',
      '/vaults/{vaultId}/messages/{messageId}',
      '/vaults/{vaultId}/sharedState/{stateId}',
    ]
  );
  assert.ok(MAX_BACKUP_FILE_BYTES === 4 * 1024 * 1024);
  assert.ok(formatCloudErrorMessage(new Error('resource-exhausted')).includes('الحد اليومي'));
  assert.ok(formatCloudErrorMessage(new Error('permission-denied')).includes('الخزنة'));
});
