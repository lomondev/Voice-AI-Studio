import type { LanguageMode, VoiceAgeGroup } from '../types';

export const VOICE_CLONE_LIMITS = {
  MIN_AUDIO_BYTES: 1024, // 1 KB
  MAX_AUDIO_BYTES: 10 * 1024 * 1024, // 10 MB
  MIN_DURATION_SEC: 3,
  RECOMMENDED_MIN_SEC: 15,
  RECOMMENDED_MAX_SEC: 60,
  MAX_DURATION_SEC: 180,
  MAX_NAME_LENGTH: 60,
  MAX_STYLE_NOTE_LENGTH: 400,
  MAX_CLONED_VOICES_PER_USER: 25,
} as const;

export const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/ogg',
  'audio/webm',
  'audio/flac',
  'audio/aac',
]);

export const ALLOWED_AUDIO_EXTENSIONS = /\.(wav|mp3|m4a|ogg|webm|flac|aac)$/i;

export const ALLOWED_LANGUAGES: readonly LanguageMode[] = ['lao', 'thai', 'english'] as const;
export const ALLOWED_GENDERS = ['male', 'female'] as const;
export const ALLOWED_AGE_GROUPS: readonly VoiceAgeGroup[] = ['child', 'youth', 'adult', 'elderly'] as const;
export const ALLOWED_GEMINI_VOICES = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr', 'Aoede'] as const;

export function normalizeAudioMimeType(rawMime?: string | null): string {
  if (!rawMime || typeof rawMime !== 'string') return '';
  const base = rawMime.split(';')[0].trim().toLowerCase();
  if (base === 'audio/wave' || base === 'audio/x-wav') return 'audio/wav';
  if (base === 'audio/mp3') return 'audio/mpeg';
  if (base === 'audio/x-m4a' || base === 'audio/m4a') return 'audio/mp4';
  return base;
}

export function isSupportedAudioMimeOrName(mimeType?: string | null, fileName?: string | null): boolean {
  const normalized = normalizeAudioMimeType(mimeType);
  if (normalized && ALLOWED_AUDIO_MIME_TYPES.has(normalized)) {
    return true;
  }
  if (fileName && ALLOWED_AUDIO_EXTENSIONS.test(fileName.trim())) {
    return true;
  }
  return false;
}

/**
 * Inspect binary magic bytes to confirm payload is genuine audio and identify canonical MIME type.
 * Returns null if the buffer does not match any supported audio container signature.
 */
export function detectAudioMimeFromBytes(bytes: Uint8Array): string | null {
  if (!bytes || bytes.length < 12) return null;

  // RIFF....WAVE (WAV)
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x41 &&
    bytes[10] === 0x56 &&
    bytes[11] === 0x45
  ) {
    return 'audio/wav';
  }

  // OggS (OGG / Opus / Vorbis)
  if (bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53) {
    return 'audio/ogg';
  }

  // EBML header: 1A 45 DF A3 (WebM / Matroska)
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return 'audio/webm';
  }

  // fLaC (FLAC)
  if (bytes[0] === 0x66 && bytes[1] === 0x4c && bytes[2] === 0x61 && bytes[3] === 0x43) {
    return 'audio/flac';
  }

  // ID3v2 header (MP3)
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    return 'audio/mpeg';
  }

  // Raw MPEG / ADTS frame sync (MP3 / AAC): 0xFF followed by 0xE0..0xFF
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) {
    return 'audio/mpeg';
  }

  // ISO Base Media container: ....ftyp (M4A / MP4 audio)
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    return 'audio/mp4';
  }

  return null;
}

/**
 * Accurately read duration from a PCM WAV header if present. Returns null for non-WAV or malformed headers.
 */
export function extractWavDurationSec(bytes: Uint8Array): number | null {
  if (detectAudioMimeFromBytes(bytes) !== 'audio/wav' || bytes.length < 44) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let byteRate = 0;
  let dataSize = 0;
  let offset = 12;

  while (offset + 8 <= bytes.length) {
    const id =
      String.fromCharCode(bytes[offset]) +
      String.fromCharCode(bytes[offset + 1]) +
      String.fromCharCode(bytes[offset + 2]) +
      String.fromCharCode(bytes[offset + 3]);
    const chunkSize = view.getUint32(offset + 4, true);

    if (id === 'fmt ' && offset + 16 <= bytes.length) {
      byteRate = view.getUint32(offset + 16, true);
    } else if (id === 'data') {
      dataSize = Math.min(chunkSize, bytes.length - (offset + 8));
      break;
    }

    const paddedSize = chunkSize + (chunkSize % 2);
    offset += 8 + paddedSize;
    if (paddedSize === 0) break;
  }

  if (byteRate > 0 && dataSize > 0) {
    return Math.round((dataSize / byteRate) * 10) / 10;
  }
  return null;
}

export interface VoiceCloneValidationError {
  code:
    | 'MISSING_NAME'
    | 'NAME_TOO_LONG'
    | 'CONSENT_REQUIRED'
    | 'MISSING_AUDIO'
    | 'UNSUPPORTED_FORMAT'
    | 'AUDIO_TOO_SMALL'
    | 'AUDIO_TOO_LARGE'
    | 'DURATION_TOO_SHORT'
    | 'DURATION_TOO_LONG'
    | 'INVALID_FIELD';
  message: string;
}

export function validateVoiceCloneMetadata(input: {
  name?: unknown;
  language?: unknown;
  gender?: unknown;
  ageGroup?: unknown;
  stylePrompt?: unknown;
  consentConfirmed?: unknown;
}): VoiceCloneValidationError | null {
  if (input.consentConfirmed !== true) {
    return {
      code: 'CONSENT_REQUIRED',
      message: 'Voice rights and consent confirmation is required before creating a cloned voice.',
    };
  }

  const trimmedName = typeof input.name === 'string' ? input.name.trim() : '';
  if (!trimmedName) {
    return {
      code: 'MISSING_NAME',
      message: 'Please provide a display name for your cloned voice.',
    };
  }
  if (trimmedName.length > VOICE_CLONE_LIMITS.MAX_NAME_LENGTH) {
    return {
      code: 'NAME_TOO_LONG',
      message: `Voice name must be ${VOICE_CLONE_LIMITS.MAX_NAME_LENGTH} characters or fewer.`,
    };
  }

  if (input.language !== undefined && !ALLOWED_LANGUAGES.includes(input.language as LanguageMode)) {
    return {
      code: 'INVALID_FIELD',
      message: 'Unsupported language mode. Choose Lao, Thai, or English.',
    };
  }

  if (input.gender !== undefined && !ALLOWED_GENDERS.includes(input.gender as 'male' | 'female')) {
    return {
      code: 'INVALID_FIELD',
      message: 'Invalid gender selection.',
    };
  }

  if (input.ageGroup !== undefined && !ALLOWED_AGE_GROUPS.includes(input.ageGroup as VoiceAgeGroup)) {
    return {
      code: 'INVALID_FIELD',
      message: 'Invalid age group selection.',
    };
  }

  if (
    typeof input.stylePrompt === 'string' &&
    input.stylePrompt.length > VOICE_CLONE_LIMITS.MAX_STYLE_NOTE_LENGTH
  ) {
    return {
      code: 'INVALID_FIELD',
      message: `Style notes must be ${VOICE_CLONE_LIMITS.MAX_STYLE_NOTE_LENGTH} characters or fewer.`,
    };
  }

  return null;
}

export function validateAudioSampleSizeAndDuration(params: {
  byteLength: number;
  durationSec?: number | null;
}): VoiceCloneValidationError | null {
  if (params.byteLength < VOICE_CLONE_LIMITS.MIN_AUDIO_BYTES) {
    return {
      code: 'AUDIO_TOO_SMALL',
      message: 'Audio sample is empty or too short. Please record or upload at least 3 seconds of clear speech.',
    };
  }

  if (params.byteLength > VOICE_CLONE_LIMITS.MAX_AUDIO_BYTES) {
    return {
      code: 'AUDIO_TOO_LARGE',
      message: 'Audio file exceeds the 10 MB limit. Please upload a shorter clip (15–60 seconds recommended).',
    };
  }

  if (typeof params.durationSec === 'number' && Number.isFinite(params.durationSec) && params.durationSec > 0) {
    if (params.durationSec < VOICE_CLONE_LIMITS.MIN_DURATION_SEC) {
      return {
        code: 'DURATION_TOO_SHORT',
        message: `Audio sample is too short (${params.durationSec.toFixed(1)}s). Record or upload at least ${VOICE_CLONE_LIMITS.MIN_DURATION_SEC} seconds (15–60s recommended).`,
      };
    }
    if (params.durationSec > VOICE_CLONE_LIMITS.MAX_DURATION_SEC) {
      return {
        code: 'DURATION_TOO_LONG',
        message: `Audio sample exceeds the ${VOICE_CLONE_LIMITS.MAX_DURATION_SEC}-second limit. Please trim your sample to 15–60 seconds.`,
      };
    }
  }

  return null;
}
