import { LanguageMode } from '../types';

export type ChunkDensityPreset = 'short' | 'balanced' | 'long';

export interface SmartTextChunk {
  index: number;
  text: string;
  charCount: number;
  estimatedSec: number;
  startSec: number;
  endSec: number;
}

export interface SmartChunkResult {
  chunks: SmartTextChunk[];
  cleanedText: string;
  totalChars: number;
  estimatedTotalSec: number;
  maxCharsPerChunk: number;
  needsChunking: boolean;
  language: LanguageMode;
}

/**
 * Optimal character caps per chunk for Google AI Gemini TTS models
 * (gemini-3.8-flash-lite-tts / gemini-3.8-flash-tts).
 * Keeping each request within 10–18 seconds of speech eliminates tone drift,
 * skipped words, mid-sentence artifacts, and long-context truncation errors.
 */
export const GEMINI_SAFE_CHUNK_LIMITS: Record<LanguageMode, Record<ChunkDensityPreset, number>> = {
  lao: {
    short: 160,
    balanced: 240,
    long: 320,
  },
  thai: {
    short: 160,
    balanced: 240,
    long: 320,
  },
  english: {
    short: 240,
    balanced: 380,
    long: 480,
  },
};

export function getSafeChunkLimit(
  language: LanguageMode = 'lao',
  preset: ChunkDensityPreset = 'balanced',
  customMaxChars?: number
): number {
  if (typeof customMaxChars === 'number' && Number.isFinite(customMaxChars)) {
    return Math.max(80, Math.min(600, Math.round(customMaxChars)));
  }
  const langTable = GEMINI_SAFE_CHUNK_LIMITS[language] || GEMINI_SAFE_CHUNK_LIMITS.lao;
  return langTable[preset] || langTable.balanced;
}

/**
 * Clean control tags, URLs, and excess formatting that confuse Gemini TTS
 * without stripping meaningful Lao, Thai, or English punctuation.
 */
export function normalizeTextForSafeChunking(rawText: string): string {
  if (!rawText) return '';
  return rawText
    .replace(/\r\n/g, '\n')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/<[^>]{1,40}>/g, ' ')
    .replace(/\[[^\]]{1,40}\]/g, ' ')
    .replace(/\|([^|\n]{1,20})\|/g, '$1')
    .replace(/[*_`~#]+/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Estimate duration of a chunk in seconds based on language & pacing.
 */
export function estimateChunkDurationSec(
  text: string,
  language: LanguageMode = 'lao',
  pacing: 'slow' | 'normal' | 'fast' = 'normal'
): number {
  const clean = text.trim();
  if (!clean) return 0;

  const pacingMultiplier = pacing === 'slow' ? 1.2 : pacing === 'fast' ? 0.85 : 1.0;

  if (language === 'english') {
    const words = clean.split(/\s+/).filter(Boolean).length;
    const baseSec = words / 2.65; // ~159 WPM broadcast average
    return Math.max(1.2, Math.round(baseSec * pacingMultiplier * 10) / 10);
  }

  // Lao / Thai: ~10.5 chars/sec (~3.1–3.4 syllables/sec) at normal speaking pace
  const nonSpaceChars = clean.replace(/\s+/g, '').length;
  const baseSec = nonSpaceChars / 10.5;
  return Math.max(1.2, Math.round(baseSec * pacingMultiplier * 10) / 10);
}

const COMBINING_LAO_THAI_MARKS = /^[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\u0EB1\u0EB4-\u0EBC\u0EC8-\u0ECD]/;

/**
 * Split an overly long single clause without breaking Lao/Thai words or combining marks.
 */
function splitOversizedSegment(segment: string, maxChars: number, language: LanguageMode): string[] {
  const trimmed = segment.trim();
  if (trimmed.length <= maxChars) return trimmed ? [trimmed] : [];

  // 1. Try splitting on clause punctuation (, ; : — –)
  const clauseParts = trimmed.split(/(?<=[,;:\u2014\u2013])\s*/).filter(Boolean);
  if (clauseParts.length > 1) {
    const grouped = packUnits(clauseParts, maxChars, ' ');
    if (grouped.every((g) => g.length <= maxChars)) {
      return grouped;
    }
  }

  // 2. Try Intl.Segmenter for Thai/Lao/English word-level safe boundaries
  const IntlAny = Intl as unknown as {
    Segmenter?: new (locale: string, opts: { granularity: 'word' | 'grapheme' }) => {
      segment(input: string): Iterable<{ segment: string }>;
    };
  };

  if (typeof IntlAny?.Segmenter === 'function') {
    try {
      const locale = language === 'thai' ? 'th' : language === 'lao' ? 'lo' : 'en';
      const segmenter = new IntlAny.Segmenter(locale, { granularity: 'word' });
      const tokens: string[] = [];
      for (const item of segmenter.segment(trimmed)) {
        tokens.push(item.segment);
      }
      if (tokens.length > 1) {
        return packWordTokens(tokens, maxChars);
      }
    } catch {
      // Fall through to space / grapheme-safe split
    }
  }

  // 3. Space-based split
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    return packUnits(words, maxChars, ' ');
  }

  // 4. Hard character fallback that never breaks before a combining vowel/tone mark
  const result: string[] = [];
  let cursor = 0;
  while (cursor < trimmed.length) {
    let end = Math.min(trimmed.length, cursor + maxChars);
    while (end < trimmed.length && COMBINING_LAO_THAI_MARKS.test(trimmed[end])) {
      end++;
    }
    const piece = trimmed.slice(cursor, end).trim();
    if (piece) result.push(piece);
    cursor = end;
  }
  return result;
}

function packWordTokens(tokens: string[], maxChars: number): string[] {
  const chunks: string[] = [];
  let current = '';

  for (const token of tokens) {
    if (!current) {
      current = token.trimStart();
      continue;
    }
    if ((current + token).length <= maxChars) {
      current += token;
    } else {
      const finalized = current.trim();
      if (finalized) chunks.push(finalized);
      current = token.trimStart();
    }
  }
  const last = current.trim();
  if (last) chunks.push(last);
  return chunks;
}

function packUnits(units: string[], maxChars: number, separator: string): string[] {
  const chunks: string[] = [];
  let current = '';

  for (const rawUnit of units) {
    const unit = rawUnit.trim();
    if (!unit) continue;

    if (!current) {
      current = unit;
    } else if (current.length + separator.length + unit.length <= maxChars) {
      current = `${current}${separator}${unit}`;
    } else {
      chunks.push(current);
      current = unit;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

/**
 * Automatically cut arbitrary-length scripts into safe, Google AI Gemini-optimal chunks
 * respecting paragraphs, sentences, clauses, and Lao/Thai word boundaries.
 */
export function smartChunkTextForGemini(
  rawText: string,
  options?: {
    language?: LanguageMode;
    preset?: ChunkDensityPreset;
    maxChars?: number;
    pacing?: 'slow' | 'normal' | 'fast';
    pauseSec?: number;
  }
): SmartChunkResult {
  const cleanedText = normalizeTextForSafeChunking(rawText);
  const detectedLanguage: LanguageMode =
    options?.language ||
    (/[\u0E01-\u0E2E]/.test(cleanedText)
      ? 'thai'
      : /[\u0E81-\u0EAE]/.test(cleanedText)
      ? 'lao'
      : /[a-zA-Z]{4,}/.test(cleanedText)
      ? 'english'
      : 'lao');

  const maxCharsPerChunk = getSafeChunkLimit(
    detectedLanguage,
    options?.preset || 'balanced',
    options?.maxChars
  );
  const pacing = options?.pacing || 'normal';
  const pauseSec = options?.pauseSec ?? 0.18;

  if (!cleanedText) {
    return {
      chunks: [],
      cleanedText: '',
      totalChars: 0,
      estimatedTotalSec: 0,
      maxCharsPerChunk,
      needsChunking: false,
      language: detectedLanguage,
    };
  }

  const rawChunks: string[] = [];
  const paragraphs = cleanedText
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  for (const para of paragraphs) {
    if (para.length <= maxCharsPerChunk) {
      // Try merging short adjacent paragraphs if combined stays comfortably under 85% of cap
      const lastIdx = rawChunks.length - 1;
      if (
        lastIdx >= 0 &&
        rawChunks[lastIdx].length + 1 + para.length <= Math.floor(maxCharsPerChunk * 0.85)
      ) {
        rawChunks[lastIdx] = `${rawChunks[lastIdx]} ${para}`;
      } else {
        rawChunks.push(para);
      }
      continue;
    }

    // Split paragraph into sentences
    const sentences = para
      .split(/(?<=[.!?\u0E2F\u0EAF])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    let buffer = '';
    for (const sentence of sentences) {
      if (sentence.length > maxCharsPerChunk) {
        if (buffer) {
          rawChunks.push(buffer);
          buffer = '';
        }
        const subParts = splitOversizedSegment(sentence, maxCharsPerChunk, detectedLanguage);
        rawChunks.push(...subParts);
        continue;
      }

      if (!buffer) {
        buffer = sentence;
      } else if (buffer.length + 1 + sentence.length <= maxCharsPerChunk) {
        buffer = `${buffer} ${sentence}`;
      } else {
        rawChunks.push(buffer);
        buffer = sentence;
      }
    }

    if (buffer) {
      rawChunks.push(buffer);
    }
  }

  let cursorSec = 0;
  const chunks: SmartTextChunk[] = rawChunks.map((chunkText, idx) => {
    const estimatedSec = estimateChunkDurationSec(chunkText, detectedLanguage, pacing);
    const startSec = Math.round(cursorSec * 10) / 10;
    const endSec = Math.round((startSec + estimatedSec) * 10) / 10;
    cursorSec = endSec + pauseSec;
    return {
      index: idx + 1,
      text: chunkText,
      charCount: chunkText.length,
      estimatedSec,
      startSec,
      endSec,
    };
  });

  const estimatedTotalSec =
    chunks.length > 0 ? Math.round(chunks[chunks.length - 1].endSec * 10) / 10 : 0;

  return {
    chunks,
    cleanedText,
    totalChars: cleanedText.length,
    estimatedTotalSec,
    maxCharsPerChunk,
    needsChunking: chunks.length > 1,
    language: detectedLanguage,
  };
}
