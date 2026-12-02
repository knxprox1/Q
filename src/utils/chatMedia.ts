import type { ChatMediaAttachment, ChatMediaKind } from '../data/types';
import { toArabicDigits } from '../game/engine';

export const MAX_CHAT_MEDIA_RAW_BYTES = 450 * 1024; // 450 KB raw binary
export const MAX_CHAT_MEDIA_DATA_URL_LEN = 640_000; // ~450 KB binary -> ~615 KB data URL
export const MAX_CHAT_MEDIA_NAME_CHARS = 80;
export const MAX_VOICE_DURATION_SEC = 90;
export const MAX_IMAGE_DIMENSION_PX = 1280;

const ALLOWED_IMAGE_BASE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_AUDIO_BASE_MIMES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/aac',
  'audio/x-m4a',
  'audio/m4a',
  'audio/opus',
  'video/webm', // Some Chromium recorders report video/webm for audio-only streams
]);

const BLOCKED_DANGEROUS_MIMES = new Set([
  'text/html',
  'application/xhtml+xml',
  'image/svg+xml',
  'application/javascript',
  'text/javascript',
  'application/x-javascript',
  'application/ecmascript',
  'text/ecmascript',
  'application/x-msdownload',
  'application/x-msdos-program',
  'application/x-sh',
  'application/x-csh',
  'application/x-bat',
  'application/vnd.android.package-archive',
]);

const BLOCKED_DANGEROUS_EXTENSIONS = new Set([
  'html',
  'htm',
  'xhtml',
  'svg',
  'svgz',
  'js',
  'mjs',
  'cjs',
  'jsx',
  'ts',
  'tsx',
  'exe',
  'msi',
  'bat',
  'cmd',
  'ps1',
  'vbs',
  'vbe',
  'sh',
  'bash',
  'zsh',
  'apk',
  'ipa',
  'scr',
  'com',
  'pif',
  'jar',
  'php',
  'asp',
  'aspx',
  'jsp',
]);

const DATA_URL_RE = /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+(?:;[a-z0-9.=_-]+)*);base64,([A-Za-z0-9+/=]+)$/i;

export function extractBaseMimeType(mime: string): string {
  return mime.split(';')[0]?.trim().toLowerCase() ?? '';
}

export function getFileExtension(name: string): string {
  const clean = name.trim();
  const dotIdx = clean.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === clean.length - 1) return '';
  return clean.slice(dotIdx + 1).toLowerCase();
}

export function sanitizeMediaFileName(name: string, fallback: string): string {
  const cleaned = name
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned || fallback).slice(0, MAX_CHAT_MEDIA_NAME_CHARS);
}

export function estimateBase64ByteLength(b64: string): number {
  const len = b64.length;
  if (len === 0) return 0;
  let padding = 0;
  if (b64.endsWith('==')) padding = 2;
  else if (b64.endsWith('=')) padding = 1;
  return Math.max(0, Math.floor((len * 3) / 4) - padding);
}

export function isValidSafeDataUrl(
  dataUrl: string,
  expectedKind: ChatMediaKind
): { ok: true; baseMime: string; approxBytes: number } | { ok: false } {
  if (typeof dataUrl !== 'string' || dataUrl.length === 0 || dataUrl.length > MAX_CHAT_MEDIA_DATA_URL_LEN) {
    return { ok: false };
  }
  const match = DATA_URL_RE.exec(dataUrl);
  if (!match) return { ok: false };

  const fullMime = match[1].toLowerCase();
  const baseMime = extractBaseMimeType(fullMime);
  const b64Payload = match[2];

  if (!baseMime || BLOCKED_DANGEROUS_MIMES.has(baseMime)) {
    return { ok: false };
  }

  if (expectedKind === 'image' && !ALLOWED_IMAGE_BASE_MIMES.has(baseMime)) {
    return { ok: false };
  }
  if (expectedKind === 'audio' && !ALLOWED_AUDIO_BASE_MIMES.has(baseMime)) {
    return { ok: false };
  }

  const approxBytes = estimateBase64ByteLength(b64Payload);
  if (approxBytes <= 0 || approxBytes > MAX_CHAT_MEDIA_RAW_BYTES) {
    return { ok: false };
  }

  return { ok: true, baseMime, approxBytes };
}

export function sanitizeChatMedia(
  raw: unknown,
  options?: { allowEmptyDataUrl?: boolean }
): ChatMediaAttachment | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;

  if (src.kind !== 'image' && src.kind !== 'audio' && src.kind !== 'file') {
    return undefined;
  }
  const kind: ChatMediaKind = src.kind;

  if (typeof src.mimeType !== 'string' || !src.mimeType.trim()) {
    return undefined;
  }
  const rawMime = src.mimeType.trim().slice(0, 80);
  const baseMime = extractBaseMimeType(rawMime);
  if (!baseMime || BLOCKED_DANGEROUS_MIMES.has(baseMime)) {
    return undefined;
  }
  if (kind === 'image' && !ALLOWED_IMAGE_BASE_MIMES.has(baseMime)) {
    return undefined;
  }
  if (kind === 'audio' && !ALLOWED_AUDIO_BASE_MIMES.has(baseMime)) {
    return undefined;
  }

  const fallbackName =
    kind === 'image' ? 'image.webp' : kind === 'audio' ? 'voice-note.webm' : 'attachment';
  const name =
    typeof src.name === 'string'
      ? sanitizeMediaFileName(src.name, fallbackName)
      : fallbackName;

  if (kind === 'file') {
    const ext = getFileExtension(name);
    if (ext && BLOCKED_DANGEROUS_EXTENSIONS.has(ext)) {
      return undefined;
    }
  }

  const dataUrlRaw = typeof src.dataUrl === 'string' ? src.dataUrl : '';
  let sizeBytes =
    typeof src.sizeBytes === 'number' &&
    Number.isFinite(src.sizeBytes) &&
    src.sizeBytes > 0 &&
    src.sizeBytes <= MAX_CHAT_MEDIA_RAW_BYTES
      ? Math.floor(src.sizeBytes)
      : 0;

  if (dataUrlRaw.length === 0) {
    if (!options?.allowEmptyDataUrl || sizeBytes <= 0) {
      return undefined;
    }
  } else {
    const check = isValidSafeDataUrl(dataUrlRaw, kind);
    if (!check.ok) return undefined;
    if (sizeBytes <= 0) {
      sizeBytes = check.approxBytes;
    }
  }

  const clean: ChatMediaAttachment = {
    kind,
    name,
    mimeType: rawMime,
    sizeBytes,
    dataUrl: dataUrlRaw,
  };

  if (
    kind === 'audio' &&
    typeof src.durationSec === 'number' &&
    Number.isFinite(src.durationSec) &&
    src.durationSec >= 0 &&
    src.durationSec <= 3600
  ) {
    clean.durationSec = Math.round(src.durationSec * 10) / 10;
  }

  if (
    kind === 'image' &&
    typeof src.width === 'number' &&
    Number.isFinite(src.width) &&
    src.width >= 1 &&
    src.width <= 10000
  ) {
    clean.width = Math.floor(src.width);
  }
  if (
    kind === 'image' &&
    typeof src.height === 'number' &&
    Number.isFinite(src.height) &&
    src.height >= 1 &&
    src.height <= 10000
  ) {
    clean.height = Math.floor(src.height);
  }

  return clean;
}

function toArabicDigitString(value: string): string {
  return value.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)] ?? d);
}

export function formatAudioDuration(seconds?: number): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
    return '٠٠:٠٠';
  }
  const total = Math.max(0, Math.round(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  const raw = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return toArabicDigitString(raw);
}

export function formatMediaBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '٠ ب';
  if (bytes < 1024) {
    return `${toArabicDigits(Math.round(bytes))} ب`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    const rounded = kb < 10 ? kb.toFixed(1).replace(/\.0$/, '') : String(Math.round(kb));
    return `${toArabicDigitString(rounded)} ك.ب`;
  }
  const mb = kb / 1024;
  return `${toArabicDigitString(mb.toFixed(1).replace(/\.0$/, ''))} م.ب`;
}

export function getMediaAttachmentFallbackText(media: ChatMediaAttachment): string {
  switch (media.kind) {
    case 'image':
      return `📷 صورة: ${media.name}`;
    case 'audio':
      return typeof media.durationSec === 'number' && media.durationSec > 0
        ? `🎤 رسالة صوتية (${formatAudioDuration(media.durationSec)})`
        : `🎤 رسالة صوتية: ${media.name}`;
    case 'file':
      return `📎 ملف: ${media.name}`;
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('تعذّر قراءة الملف المختار.'));
      }
    };
    reader.onerror = () => reject(new Error('تعذّر قراءة الملف المختار.'));
    reader.readAsDataURL(blob);
  });
}

function loadImageElementFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('تعذّر قراءة هذه الصورة.'));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

export async function prepareImageAttachment(file: File): Promise<ChatMediaAttachment> {
  const baseMime = extractBaseMimeType(file.type || '');
  const ext = getFileExtension(file.name);
  if (
    baseMime === 'image/svg+xml' ||
    ext === 'svg' ||
    ext === 'svgz' ||
    (baseMime && !ALLOWED_IMAGE_BASE_MIMES.has(baseMime))
  ) {
    throw new Error('صيغة الصورة غير مدعومة؛ يُسمح بصور JPG وPNG وWebP وGIF فقط.');
  }

  const safeName = sanitizeMediaFileName(file.name, 'image.jpg');

  // Preserve animated GIFs when they already fit cleanly
  if (baseMime === 'image/gif' && file.size <= MAX_CHAT_MEDIA_RAW_BYTES) {
    const dataUrl = await blobToDataUrl(file);
    return {
      kind: 'image',
      name: safeName,
      mimeType: 'image/gif',
      sizeBytes: file.size,
      dataUrl,
    };
  }

  // Try resizing & compressing via Canvas so even multi-megabyte phone photos fit cleanly in E2EE sync
  if (typeof document !== 'undefined') {
    try {
      const img = await loadImageElementFromBlob(file);
      const naturalW = img.naturalWidth || img.width || 800;
      const naturalH = img.naturalHeight || img.height || 600;
      const maxInitialDim = Math.max(naturalW, naturalH);
      const scaleCandidates = [
        maxInitialDim > MAX_IMAGE_DIMENSION_PX ? MAX_IMAGE_DIMENSION_PX / maxInitialDim : 1,
        maxInitialDim > 960 ? 960 / maxInitialDim : 0.78,
        maxInitialDim > 680 ? 680 / maxInitialDim : 0.56,
      ];
      const qualityCandidates = [0.82, 0.68, 0.54];
      const targetMimeCandidates = ['image/webp', 'image/jpeg'];

      for (const scale of scaleCandidates) {
        const w = Math.max(1, Math.round(naturalW * scale));
        const h = Math.max(1, Math.round(naturalH * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) break;
        ctx.drawImage(img, 0, 0, w, h);

        for (const outMime of targetMimeCandidates) {
          for (const q of qualityCandidates) {
            const blob = await canvasToBlob(canvas, outMime, q);
            if (!blob || blob.size === 0) continue;
            if (blob.size <= MAX_CHAT_MEDIA_RAW_BYTES) {
              const dataUrl = await blobToDataUrl(blob);
              if (dataUrl.length <= MAX_CHAT_MEDIA_DATA_URL_LEN) {
                const normalizedName =
                  outMime === 'image/webp'
                    ? safeName.replace(/\.[^.]+$/, '') + '.webp'
                    : safeName.replace(/\.[^.]+$/, '') + '.jpg';
                return {
                  kind: 'image',
                  name: sanitizeMediaFileName(normalizedName, 'photo.webp'),
                  mimeType: outMime,
                  sizeBytes: blob.size,
                  dataUrl,
                  width: w,
                  height: h,
                };
              }
            }
          }
        }
      }
    } catch (err) {
      if (file.size > MAX_CHAT_MEDIA_RAW_BYTES) {
        throw err instanceof Error
          ? err
          : new Error('تعذّر ضغط الصورة؛ يرجى اختيار صورة أصغر حجماً.');
      }
    }
  }

  if (file.size <= MAX_CHAT_MEDIA_RAW_BYTES) {
    const resolvedMime =
      baseMime && ALLOWED_IMAGE_BASE_MIMES.has(baseMime) ? baseMime : 'image/jpeg';
    const dataUrl = await blobToDataUrl(file);
    if (dataUrl.length <= MAX_CHAT_MEDIA_DATA_URL_LEN) {
      return {
        kind: 'image',
        name: safeName,
        mimeType: resolvedMime,
        sizeBytes: file.size,
        dataUrl,
      };
    }
  }

  throw new Error('حجم الصورة كبير جداً حتى بعد الضغط؛ يرجى اختيار صورة أصغر.');
}

export function probeAudioDurationSec(blob: Blob): Promise<number | undefined> {
  if (typeof document === 'undefined' || typeof Audio === 'undefined') {
    return Promise.resolve(undefined);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: number | undefined) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(objectUrl);
      resolve(val);
    };
    const objectUrl = URL.createObjectURL(blob);
    const audio = new Audio();
    const timeoutId = window.setTimeout(() => finish(undefined), 1800);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      window.clearTimeout(timeoutId);
      const dur = audio.duration;
      finish(
        typeof dur === 'number' && Number.isFinite(dur) && dur > 0 && dur <= 3600
          ? Math.round(dur * 10) / 10
          : undefined
      );
    };
    audio.onerror = () => {
      window.clearTimeout(timeoutId);
      finish(undefined);
    };
    audio.src = objectUrl;
  });
}

export async function prepareAudioBlobAttachment(
  blob: Blob,
  durationSec?: number,
  customName?: string
): Promise<ChatMediaAttachment> {
  const rawMime = (blob.type || 'audio/webm').trim();
  const baseMime = extractBaseMimeType(rawMime);
  const normalizedMime =
    baseMime === 'video/webm' ? 'audio/webm' : rawMime;
  const resolvedBase = extractBaseMimeType(normalizedMime);

  if (!ALLOWED_AUDIO_BASE_MIMES.has(resolvedBase)) {
    throw new Error('صيغة الصوت غير مدعومة.');
  }
  if (blob.size <= 0) {
    throw new Error('التسجيل الصوتي فارغ.');
  }
  if (blob.size > MAX_CHAT_MEDIA_RAW_BYTES) {
    throw new Error(
      `حجم المقطع الصوتي يتجاوز الحد المسموح (${formatMediaBytes(MAX_CHAT_MEDIA_RAW_BYTES)}).`
    );
  }

  const dataUrl = await blobToDataUrl(blob);
  if (dataUrl.length > MAX_CHAT_MEDIA_DATA_URL_LEN) {
    throw new Error('حجم المقطع الصوتي يتجاوز الحد المسموح للمزامنة.');
  }

  const measuredDuration =
    typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 0
      ? Math.round(durationSec * 10) / 10
      : await probeAudioDurationSec(blob);

  const ext =
    resolvedBase === 'audio/mp4' || resolvedBase === 'audio/m4a' || resolvedBase === 'audio/x-m4a'
      ? 'm4a'
      : resolvedBase === 'audio/ogg'
        ? 'ogg'
        : resolvedBase === 'audio/mpeg' || resolvedBase === 'audio/mp3'
          ? 'mp3'
          : resolvedBase === 'audio/wav' || resolvedBase === 'audio/x-wav'
            ? 'wav'
            : 'webm';

  const safeName = sanitizeMediaFileName(
    customName || `رسالة_صوتية.${ext}`,
    `voice-note.${ext}`
  );

  return {
    kind: 'audio',
    name: safeName,
    mimeType: normalizedMime,
    sizeBytes: blob.size,
    dataUrl,
    ...(measuredDuration !== undefined ? { durationSec: measuredDuration } : {}),
  };
}

export async function prepareGenericFileAttachment(file: File): Promise<ChatMediaAttachment> {
  const rawMime = (file.type || 'application/octet-stream').trim();
  const baseMime = extractBaseMimeType(rawMime);
  const ext = getFileExtension(file.name);

  if (BLOCKED_DANGEROUS_MIMES.has(baseMime) || (ext && BLOCKED_DANGEROUS_EXTENSIONS.has(ext))) {
    throw new Error('هذا النوع من الملفات غير مسموح به حرصاً على أمان الجهاز.');
  }

  // Route image or audio files through their specialized handlers automatically
  if (ALLOWED_IMAGE_BASE_MIMES.has(baseMime)) {
    return prepareImageAttachment(file);
  }
  if (
    ALLOWED_AUDIO_BASE_MIMES.has(baseMime) ||
    ext === 'mp3' ||
    ext === 'm4a' ||
    ext === 'wav' ||
    ext === 'ogg' ||
    ext === 'aac'
  ) {
    const fallbackAudioMime =
      baseMime && ALLOWED_AUDIO_BASE_MIMES.has(baseMime)
        ? rawMime
        : ext === 'mp3'
          ? 'audio/mpeg'
          : ext === 'm4a'
            ? 'audio/mp4'
            : ext === 'wav'
              ? 'audio/wav'
              : ext === 'ogg'
                ? 'audio/ogg'
                : 'audio/aac';
    const typedBlob = file.type ? file : new Blob([file], { type: fallbackAudioMime });
    return prepareAudioBlobAttachment(typedBlob, undefined, file.name);
  }

  if (file.size <= 0) {
    throw new Error('الملف المختار فارغ.');
  }
  if (file.size > MAX_CHAT_MEDIA_RAW_BYTES) {
    throw new Error(
      `حجم الملف يتجاوز الحد المسموح للمزامنة (${formatMediaBytes(MAX_CHAT_MEDIA_RAW_BYTES)}).`
    );
  }

  const safeName = sanitizeMediaFileName(file.name, 'attachment');
  const dataUrl = await blobToDataUrl(file);
  if (dataUrl.length > MAX_CHAT_MEDIA_DATA_URL_LEN) {
    throw new Error('حجم الملف يتجاوز الحد المسموح للمزامنة.');
  }

  return {
    kind: 'file',
    name: safeName,
    mimeType: rawMime || 'application/octet-stream',
    sizeBytes: file.size,
    dataUrl,
  };
}

export function triggerSafeMediaDownload(media: ChatMediaAttachment): boolean {
  if (!media.dataUrl || typeof document === 'undefined') return false;
  try {
    const match = DATA_URL_RE.exec(media.dataUrl);
    if (!match) return false;
    const b64 = match[2];
    const binaryStr = atob(b64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i += 1) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: media.mimeType || 'application/octet-stream' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = sanitizeMediaFileName(media.name, 'layali-attachment');
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    return true;
  } catch {
    return false;
  }
}

export function pickSupportedAudioRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4;codecs=mp4a.40.2',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  return candidates.find((mime) => {
    try {
      return MediaRecorder.isTypeSupported(mime);
    } catch {
      return false;
    }
  });
}
