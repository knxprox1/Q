import {
  CURRENT_CHAT_SCHEMA_VERSION,
  type ChatMessage,
  type DeviceRole,
  type GameProgress,
} from '../data/types';
import { parseStoredProgress } from '../game/engine';
import { parseChatStoreWithArchive, type LocalChatStore } from './chatStorage';
import { base64ToBytes, bytesToBase64 } from './encoding';

export interface EncryptedLocalBackupEnvelope {
  format: 'layali-alward-backup';
  version: 1;
  exportedAt: number;
  role: DeviceRole;
  playerName: string;
  saltB64: string;
  ivB64: string;
  cipherTextB64: string;
  stats: {
    answeredCount: number;
    completedSetsCount: number;
    chatMessagesCount: number;
  };
}

export interface DecryptedLocalBackupResult {
  exportedAt: number;
  progress: GameProgress;
  chatStore: LocalChatStore;
  archivedChatMessages: ChatMessage[];
  stats: EncryptedLocalBackupEnvelope['stats'];
}

const BACKUP_AAD = new TextEncoder().encode('layali-alward-backup:v1');
const BACKUP_PBKDF2_ITERATIONS = 120_000;
const MIN_PASSPHRASE_LENGTH = 6;
export const MAX_BACKUP_FILE_BYTES = 4 * 1024 * 1024;

function getSubtleCrypto(): SubtleCrypto {
  const gCrypto = globalThis.crypto;
  if (!gCrypto || !gCrypto.subtle) {
    throw new Error('تشفير WebCrypto غير متاح في هذا المتصفح.');
  }
  return gCrypto.subtle;
}

function countAnsweredQuestions(answersBySet: Record<string, Record<string, string[]>>): number {
  let total = 0;
  for (const setAnswers of Object.values(answersBySet)) {
    if (!setAnswers || typeof setAnswers !== 'object') continue;
    for (const choices of Object.values(setAnswers)) {
      if (Array.isArray(choices) && choices.length > 0) {
        total += 1;
      }
    }
  }
  return total;
}

async function deriveBackupAesKey(
  passphrase: string,
  salt: Uint8Array,
  usage: KeyUsage[]
): Promise<CryptoKey> {
  const subtle = getSubtleCrypto();
  const keyMaterial = await subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: BACKUP_AAD.byteLength > 0 ? BACKUP_PBKDF2_ITERATIONS : 120_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    usage
  );
}

export function validateBackupPassphrase(passphrase: string): string | null {
  const normalized = passphrase.trim();
  if (normalized.length < MIN_PASSPHRASE_LENGTH) {
    return 'يجب أن تتكون كلمة مرور النسخة الاحتياطية من ٦ أحرف على الأقل.';
  }
  return null;
}

export async function encryptLocalBackupEnvelope(
  progress: GameProgress,
  chatStore: LocalChatStore,
  passphrase: string
): Promise<EncryptedLocalBackupEnvelope> {
  const errMsg = validateBackupPassphrase(passphrase);
  if (errMsg) {
    throw new Error(errMsg);
  }

  const cleanProgress = parseStoredProgress(JSON.stringify(progress));
  const cleanChatMessages: ChatMessage[] = Array.isArray(chatStore.messages)
    ? chatStore.messages
    : [];
  const exportedAt = Date.now();

  const innerPayload = JSON.stringify({
    progress: cleanProgress,
    chatStore: {
      schemaVersion: CURRENT_CHAT_SCHEMA_VERSION,
      clearedAt: chatStore.clearedAt ?? 0,
      pendingCloudClearAt: null,
      pendingCloudClearVaultId: null,
      messages: cleanChatMessages,
    },
  });

  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(salt);
  globalThis.crypto.getRandomValues(iv);

  const aesKey = await deriveBackupAesKey(passphrase.trim(), salt, ['encrypt']);
  const subtle = getSubtleCrypto();
  const cipherBuf = await subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv as BufferSource,
      additionalData: BACKUP_AAD as BufferSource,
    },
    aesKey,
    new TextEncoder().encode(innerPayload)
  );

  return {
    format: 'layali-alward-backup',
    version: 1,
    exportedAt,
    role: cleanProgress.role,
    playerName: cleanProgress.playerName,
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    cipherTextB64: bytesToBase64(new Uint8Array(cipherBuf)),
    stats: {
      answeredCount: countAnsweredQuestions(cleanProgress.answersBySet),
      completedSetsCount: cleanProgress.completedSetIds.length,
      chatMessagesCount: cleanChatMessages.length,
    },
  };
}

export async function decryptLocalBackupEnvelope(
  rawJsonText: string,
  passphrase: string
): Promise<DecryptedLocalBackupResult> {
  if (!rawJsonText || rawJsonText.length > MAX_BACKUP_FILE_BYTES) {
    throw new Error('ملف النسخة الاحتياطية غير صالح أو يتجاوز الحد المسموح.');
  }
  const passErr = validateBackupPassphrase(passphrase);
  if (passErr) {
    throw new Error(passErr);
  }

  let parsedEnvelope: unknown;
  try {
    parsedEnvelope = JSON.parse(rawJsonText);
  } catch {
    throw new Error('تعذّر قراءة ملف النسخة الاحتياطية؛ تأكّد من اختيار ملف .layali.json صحيح.');
  }

  if (
    !parsedEnvelope ||
    typeof parsedEnvelope !== 'object' ||
    Array.isArray(parsedEnvelope)
  ) {
    throw new Error('بنية ملف النسخة الاحتياطية غير صالحة.');
  }

  const env = parsedEnvelope as Partial<EncryptedLocalBackupEnvelope>;
  if (
    env.format !== 'layali-alward-backup' ||
    env.version !== 1 ||
    typeof env.saltB64 !== 'string' ||
    typeof env.ivB64 !== 'string' ||
    typeof env.cipherTextB64 !== 'string'
  ) {
    throw new Error('صيغة ملف النسخة الاحتياطية غير مدعومة.');
  }

  const salt = base64ToBytes(env.saltB64);
  const iv = base64ToBytes(env.ivB64);
  const cipherBytes = base64ToBytes(env.cipherTextB64);
  if (salt.length < 16 || iv.length !== 12 || cipherBytes.length < 16) {
    throw new Error('بيانات التشفير داخل الملف غير مكتملة.');
  }

  let plainText: string;
  try {
    const aesKey = await deriveBackupAesKey(passphrase.trim(), salt, ['decrypt']);
    const subtle = getSubtleCrypto();
    const plainBuf = await subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: iv as BufferSource,
        additionalData: BACKUP_AAD as BufferSource,
      },
      aesKey,
      cipherBytes as BufferSource
    );
    plainText = new TextDecoder().decode(plainBuf);
  } catch {
    throw new Error('كلمة المرور غير صحيحة أو أن ملف النسخة تالف.');
  }

  let inner: unknown;
  try {
    inner = JSON.parse(plainText);
  } catch {
    throw new Error('بيانات النسخة المستعادة تالفة.');
  }

  if (!inner || typeof inner !== 'object' || Array.isArray(inner)) {
    throw new Error('بيانات النسخة المستعادة غير صالحة.');
  }

  const innerObj = inner as { progress?: unknown; chatStore?: unknown };
  if (!innerObj.progress || typeof innerObj.progress !== 'object') {
    throw new Error('لا يحتوي الملف على بيانات تقدم صالحة.');
  }

  const restoredProgress = parseStoredProgress(JSON.stringify(innerObj.progress));
  const { store: restoredChatStore, archivedMessages: restoredArchivedMessages } =
    parseChatStoreWithArchive(
      innerObj.chatStore ? JSON.stringify(innerObj.chatStore) : null,
      { skipIdbArchive: true }
    );

  const exportedAt =
    typeof env.exportedAt === 'number' && Number.isFinite(env.exportedAt)
      ? env.exportedAt
      : Date.now();

  return {
    exportedAt,
    progress: restoredProgress,
    chatStore: restoredChatStore,
    archivedChatMessages: restoredArchivedMessages,
    stats: {
      answeredCount: countAnsweredQuestions(restoredProgress.answersBySet),
      completedSetsCount: restoredProgress.completedSetIds.length,
      chatMessagesCount: restoredChatStore.messages.length + restoredArchivedMessages.length,
    },
  };
}
