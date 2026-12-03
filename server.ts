import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { smartChunkTextForGemini } from './src/utils/textChunker.ts';
import type { ChunkDensityPreset } from './src/utils/textChunker.ts';
import { LLMS_TXT_CONTENT, buildAgentGuideJson } from './src/data/agentGuide.ts';
import {
  VOICE_CLONE_LIMITS,
  ALLOWED_LANGUAGES,
  ALLOWED_GENDERS,
  ALLOWED_AGE_GROUPS,
  ALLOWED_GEMINI_VOICES,
  detectAudioMimeFromBytes,
  extractWavDurationSec,
  validateVoiceCloneMetadata,
  validateAudioSampleSizeAndDuration,
} from './src/utils/voiceCloneValidation.ts';

dotenv.config();

const app = express();
const cliPortIdx = process.argv.indexOf('--port');
const cliPort = cliPortIdx !== -1 && process.argv[cliPortIdx + 1] ? parseInt(process.argv[cliPortIdx + 1], 10) : NaN;
const port = !Number.isNaN(cliPort)
  ? cliPort
  : process.env.PORT
  ? parseInt(process.env.PORT, 10)
  : 3000;

app.use(express.json({ limit: '25mb' }));

// Lazy-initialized Gemini AI instance with telemetry header
let aiInstancePromise: Promise<any> | null = null;
function getAiClient(): Promise<any> {
  if (!aiInstancePromise) {
    aiInstancePromise = import('@google/genai').then(({ GoogleGenAI }) => {
      return new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY || '',
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
    });
  }
  return aiInstancePromise;
}

/**
 * Utility: Create a standard 44-byte RIFF WAV header for 24kHz Mono 16-bit PCM
 */
function createWavHeader(dataLength: number, sampleRate = 24000, numChannels = 1, bitsPerSample = 16): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;

  header.write('RIFF', 0); // ChunkID
  header.writeUInt32LE(36 + dataLength, 4); // ChunkSize
  header.write('WAVE', 8); // Format
  header.write('fmt ', 12); // Subchunk1ID
  header.writeUInt32LE(16, 16); // Subchunk1Size (16 for PCM)
  header.writeUInt16LE(1, 20); // AudioFormat (1 for PCM)
  header.writeUInt16LE(numChannels, 22); // NumChannels
  header.writeUInt32LE(sampleRate, 24); // SampleRate
  header.writeUInt32LE(byteRate, 28); // ByteRate
  header.writeUInt16LE(blockAlign, 32); // BlockAlign
  header.writeUInt16LE(bitsPerSample, 34); // BitsPerSample
  header.write('data', 36); // Subchunk2ID
  header.writeUInt32LE(dataLength, 40); // Subchunk2Size

  return header;
}

/**
 * Sanitize text before sending to TTS so control tags (<breath>, (pause 0.5s), etc.)
 * and stray symbols are never spoken aloud as interfering noise between clauses.
 */
function sanitizeTextForTts(rawText: string): string {
  if (!rawText) return '';
  return rawText
    .replace(/<\s*\/?\s*breath\s*>/gi, ', ')
    .replace(/<\s*pause[^>]*>/gi, ', ')
    .replace(/\(\s*pause[^)]*\)/gi, ', ')
    .replace(/\[\s*pause[^\]]*\]/gi, ', ')
    .replace(/\(\s*ພັກຫາຍໃຈ[^)]*\)/g, ', ')
    .replace(/\[\s*ພັກຫາຍໃຈ[^\]]*\]/g, ', ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[•▪▸►—–]+/g, ', ')
    .replace(/\.{2,}/g, ', ')
    .replace(/\s*,\s*,+/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extract pure 16-bit PCM audio payload from a RIFF WAV buffer or raw PCM buffer.
 * Properly walks RIFF chunks to find the 'data' chunk so metadata chunks (LIST/fact/JUNK)
 * are never misinterpreted as audio static/clicks at segment boundaries.
 */
function extractPcmFromWav(wavBuffer: Buffer): Buffer {
  if (!wavBuffer || wavBuffer.length === 0) {
    return Buffer.alloc(0);
  }

  let pcmSlice = wavBuffer;

  if (
    wavBuffer.length >= 44 &&
    wavBuffer.toString('ascii', 0, 4) === 'RIFF' &&
    wavBuffer.toString('ascii', 8, 12) === 'WAVE'
  ) {
    let offset = 12;
    let foundData = false;

    while (offset + 8 <= wavBuffer.length) {
      const chunkId = wavBuffer.toString('ascii', offset, offset + 4);
      const chunkSize = wavBuffer.readUInt32LE(offset + 4);
      const dataStart = offset + 8;

      if (chunkId === 'data') {
        const safeEnd = Math.min(wavBuffer.length, dataStart + chunkSize);
        pcmSlice = wavBuffer.subarray(dataStart, safeEnd);
        foundData = true;
        break;
      }

      // Advance to next chunk (word-aligned)
      const paddedSize = chunkSize + (chunkSize % 2);
      if (paddedSize <= 0 && chunkSize !== 0) break;
      offset = dataStart + paddedSize;
    }

    if (!foundData) {
      pcmSlice = wavBuffer.subarray(44);
    }
  }

  // Enforce strict 2-byte (16-bit sample) alignment so byte shifts never create white noise
  const evenLength = pcmSlice.length - (pcmSlice.length % 2);
  return pcmSlice.subarray(0, evenLength);
}

/**
 * Clean, de-click, noise-gate internal pauses, and apply raised-cosine (S-curve) fades
 * to a 16-bit mono PCM buffer so joining segments produces zero clicks, pops, or interference.
 */
function cleanAndSmoothPcmSegment(rawPcm: Buffer, sampleRate = 24000): Buffer {
  const evenLen = rawPcm.length - (rawPcm.length % 2);
  const totalSamples = Math.floor(evenLen / 2);
  if (totalSamples < 64) {
    return Buffer.alloc(evenLen, 0);
  }

  // 1. Read samples and compute DC offset
  const samples = new Float64Array(totalSamples);
  let sum = 0;
  for (let i = 0; i < totalSamples; i++) {
    const val = rawPcm.readInt16LE(i * 2);
    samples[i] = val;
    sum += val;
  }
  const dcOffset = sum / totalSamples;

  // Remove DC offset and blank extreme 5ms frame-boundary vocoder clicks
  const edgeBlankSamples = Math.min(Math.floor(totalSamples * 0.05), Math.floor(sampleRate * 0.005));
  for (let i = 0; i < totalSamples; i++) {
    if (i < edgeBlankSamples || i >= totalSamples - edgeBlankSamples) {
      samples[i] = 0;
    } else {
      samples[i] = samples[i] - dcOffset;
    }
  }

  // 2. Trim noisy dead air at start and end using short-window energy detection
  const winSize = Math.max(16, Math.floor(sampleRate * 0.008)); // 8ms window
  const silenceThreshold = 210; // out of 32767 (~ -44dB)

  let firstActive = 0;
  for (let i = 0; i < totalSamples - winSize; i += Math.floor(winSize / 2)) {
    let energy = 0;
    for (let j = 0; j < winSize; j++) {
      energy += Math.abs(samples[i + j]);
    }
    if (energy / winSize > silenceThreshold) {
      firstActive = Math.max(0, i - Math.floor(sampleRate * 0.012)); // keep 12ms natural onset
      break;
    }
  }

  let lastActive = totalSamples - 1;
  for (let i = totalSamples - winSize - 1; i >= firstActive; i -= Math.floor(winSize / 2)) {
    let energy = 0;
    for (let j = 0; j < winSize; j++) {
      energy += Math.abs(samples[i + j]);
    }
    if (energy / winSize > silenceThreshold) {
      lastActive = Math.min(totalSamples - 1, i + winSize + Math.floor(sampleRate * 0.018)); // keep 18ms natural tail
      break;
    }
  }

  if (lastActive <= firstActive + 64) {
    firstActive = 0;
    lastActive = totalSamples - 1;
  }

  const trimmedLen = lastActive - firstActive + 1;
  const cleaned = Buffer.alloc(trimmedLen * 2);

  // 3. Soft-knee inter-clause noise gate + Raised-Cosine S-Curve Fade-In (24ms) & Fade-Out (32ms)
  const fadeInSamples = Math.min(Math.floor(trimmedLen * 0.25), Math.floor(sampleRate * 0.024));
  const fadeOutSamples = Math.min(Math.floor(trimmedLen * 0.25), Math.floor(sampleRate * 0.032));

  // Precompute local envelope (20ms window) to smoothly gate any vocoder hiss/clicks in mid-sentence pauses
  const envWin = Math.max(16, Math.floor(sampleRate * 0.02));
  let runningAbsSum = 0;
  for (let i = 0; i < Math.min(envWin, trimmedLen); i++) {
    runningAbsSum += Math.abs(samples[firstActive + i]);
  }

  let smoothGate = 1.0;
  const gateFloor = 140;
  const gateCeil = 320;

  for (let i = 0; i < trimmedLen; i++) {
    const addIdx = i + Math.floor(envWin / 2);
    const subIdx = i - Math.floor(envWin / 2);
    if (addIdx < trimmedLen) runningAbsSum += Math.abs(samples[firstActive + addIdx]);
    if (subIdx >= 0) runningAbsSum -= Math.abs(samples[firstActive + subIdx]);

    const localMeanAbs = runningAbsSum / envWin;
    const targetGate =
      localMeanAbs <= gateFloor
        ? 0.0
        : localMeanAbs >= gateCeil
        ? 1.0
        : (localMeanAbs - gateFloor) / (gateCeil - gateFloor);

    // Smooth gate envelope so transitions into/out of internal pauses are 100% click-free
    smoothGate = smoothGate * 0.992 + targetGate * 0.008;

    let env = smoothGate;

    // Raised-cosine S-curve fade-in at start of clause
    if (i < fadeInSamples && fadeInSamples > 0) {
      const fadeIn = 0.5 * (1 - Math.cos(Math.PI * (i / fadeInSamples)));
      env *= fadeIn;
    }

    // Raised-cosine S-curve fade-out at end of clause
    const distFromEnd = trimmedLen - 1 - i;
    if (distFromEnd < fadeOutSamples && fadeOutSamples > 0) {
      const fadeOut = 0.5 * (1 - Math.cos(Math.PI * (distFromEnd / fadeOutSamples)));
      env *= fadeOut;
    }

    const outSample = Math.max(-32767, Math.min(32767, Math.round(samples[firstActive + i] * env)));
    cleaned.writeInt16LE(outSample, i * 2);
  }

  return cleaned;
}

/**
 * Calculate duration in seconds for 24kHz mono 16-bit PCM
 */
function getPcmDuration(pcmBuffer: Buffer, sampleRate = 24000, bytesPerSample = 2): number {
  return pcmBuffer.length / (sampleRate * bytesPerSample);
}

/**
 * Additive 16-bit PCM Mixer with Soft Limiter: Mixes a segment buffer into a master PCM buffer
 * at a 2-byte aligned offset without clipping or boundary clicks.
 */
function mixPcmIntoMaster(
  masterPcm: Buffer,
  segmentPcm: Buffer,
  rawStartByteOffset: number,
  volumeScale = 1.0
): void {
  const startByteOffset = Math.max(0, Math.floor(rawStartByteOffset / 2) * 2);
  const maxBytes = Math.min(segmentPcm.length, masterPcm.length - startByteOffset);
  const sampleCount = Math.floor(maxBytes / 2);

  for (let i = 0; i < sampleCount; i++) {
    const srcOffset = i * 2;
    const destOffset = startByteOffset + srcOffset;
    if (destOffset + 1 >= masterPcm.length) break;

    const existing = masterPcm.readInt16LE(destOffset);
    const incoming = Math.round(segmentPcm.readInt16LE(srcOffset) * volumeScale);
    let sum = existing + incoming;

    // Smooth soft-knee limiter above 28000 so overlapping voices never hard-clip
    if (sum > 28000) {
      sum = 28000 + Math.round(4767 * Math.tanh((sum - 28000) / 8000));
    } else if (sum < -28000) {
      sum = -28000 - Math.round(4767 * Math.tanh((-sum - 28000) / 8000));
    }

    const mixed = Math.max(-32767, Math.min(32767, sum));
    masterPcm.writeInt16LE(mixed, destOffset);
  }
}

/**
 * Monthly API Budget & Safety Cap Guard
 * Defaults to $20.00 USD/month. Tracks speech duration and estimated API costs.
 * When monthly spend approaches or reaches the user's limit, it hard-stops paid API requests
 * and seamlessly switches to the high-quality Local Synthesizer so costs never exceed the limit.
 */
interface MonthlyBudgetState {
  monthKey: string;
  budgetLimitUsd: number;
  totalSpokenSeconds: number;
  totalEstimatedCostUsd: number;
  totalApiCalls: number;
  hardStopEnabled: boolean;
  lastUpdated: string;
}

const BUDGET_FILE = path.resolve('.budget-tracker.json');

function getCurrentMonthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function loadBudgetState(): MonthlyBudgetState {
  const currentMonth = getCurrentMonthKey();
  try {
    if (fs.existsSync(BUDGET_FILE)) {
      const raw = fs.readFileSync(BUDGET_FILE, 'utf-8');
      const data = JSON.parse(raw);
      if (data && data.monthKey === currentMonth) {
        return {
          monthKey: currentMonth,
          budgetLimitUsd: typeof data.budgetLimitUsd === 'number' ? data.budgetLimitUsd : 20.0,
          totalSpokenSeconds: Number(data.totalSpokenSeconds) || 0,
          totalEstimatedCostUsd: Number(data.totalEstimatedCostUsd) || 0,
          totalApiCalls: Number(data.totalApiCalls) || 0,
          hardStopEnabled: data.hardStopEnabled ?? true,
          lastUpdated: data.lastUpdated || new Date().toISOString(),
        };
      }
      // New month cycle: preserve user's custom limit and hardStop preference, reset monthly counter
      return {
        monthKey: currentMonth,
        budgetLimitUsd: typeof data.budgetLimitUsd === 'number' ? data.budgetLimitUsd : 20.0,
        totalSpokenSeconds: 0,
        totalEstimatedCostUsd: 0,
        totalApiCalls: 0,
        hardStopEnabled: data.hardStopEnabled ?? true,
        lastUpdated: new Date().toISOString(),
      };
    }
  } catch (err) {
    // fallback to default
  }

  return {
    monthKey: currentMonth,
    budgetLimitUsd: 20.0, // Default $20.00 USD / month as requested
    totalSpokenSeconds: 0,
    totalEstimatedCostUsd: 0,
    totalApiCalls: 0,
    hardStopEnabled: true,
    lastUpdated: new Date().toISOString(),
  };
}

let budgetState = loadBudgetState();

function saveBudgetState() {
  try {
    fs.writeFileSync(BUDGET_FILE, JSON.stringify(budgetState, null, 2), 'utf-8');
  } catch (err) {
    // ignore
  }
}

function checkBudgetAvailable(): boolean {
  const currentMonth = getCurrentMonthKey();
  if (budgetState.monthKey !== currentMonth) {
    budgetState = loadBudgetState();
  }
  if (!budgetState.hardStopEnabled) return true;
  return budgetState.totalEstimatedCostUsd < budgetState.budgetLimitUsd;
}

function recordApiUsage(durationSec: number) {
  const currentMonth = getCurrentMonthKey();
  if (budgetState.monthKey !== currentMonth) {
    budgetState = loadBudgetState();
  }
  // Audio output rate: ~$0.03 / min (~$0.0005 / sec)
  const cost = Math.round(durationSec * 0.0005 * 10000) / 10000;
  budgetState.totalSpokenSeconds = Math.round((budgetState.totalSpokenSeconds + durationSec) * 10) / 10;
  budgetState.totalEstimatedCostUsd = Math.round((budgetState.totalEstimatedCostUsd + cost) * 1000) / 1000;
  budgetState.totalApiCalls += 1;
  budgetState.lastUpdated = new Date().toISOString();
  saveBudgetState();
}

interface VoiceAcousticProfile {
  ageGroup?: string;
  gender?: string;
  persona?: string;
  language?: string;
}

/**
 * Local Synthesizer Fallback: Generates a phase-continuous, melodious vocal formant WAV audio
 * tuned to the speaker's language (Lao, Thai, English), age group (Child, Elderly, Adult) and gender (Male, Female)
 * with zero FM phase distortion and smooth syllable transitions.
 */
function generateHarmonicSpeechWav(
  text: string,
  tempo: 'slow' | 'normal' | 'fast' = 'normal',
  profile?: VoiceAcousticProfile
): { base64: string; duration: number } {
  const sampleRate = 24000;
  const cleanText = sanitizeTextForTts(text);
  const laoConsonants = (cleanText.match(/[\u0E81-\u0EAE]/g) || []).length;
  const thaiConsonants = (cleanText.match(/[\u0E01-\u0E2E]/g) || []).length;
  const enWords = (cleanText.match(/[a-zA-Z]+/g) || []).length;
  const totalWeight = laoConsonants + thaiConsonants + (enWords * 2.4);
  const syllables = Math.max(1, Math.round(totalWeight * 0.75));

  const personaStr = (profile?.persona || '').toLowerCase();
  const isChild =
    profile?.ageGroup === 'child' ||
    personaStr.includes('ນ້ອງ') ||
    personaStr.includes('ບັກຫຳ') ||
    personaStr.includes('เด็ก') ||
    personaStr.includes('มะลิ') ||
    personaStr.includes('ภูเขา') ||
    personaStr.includes('child') ||
    personaStr.includes('lily') ||
    personaStr.includes('leo');
  const isElderly =
    profile?.ageGroup === 'elderly' ||
    personaStr.includes('ພໍ່ຕູ້') ||
    personaStr.includes('ແມ່ຕູ້') ||
    personaStr.includes('ตาทอง') ||
    personaStr.includes('ยายบัว') ||
    personaStr.includes('elder') ||
    personaStr.includes('grandpa') ||
    personaStr.includes('grandma') ||
    personaStr.includes('arthur') ||
    personaStr.includes('margaret');
  const isMale =
    profile?.gender === 'male' ||
    personaStr.includes('ທ້າວ') ||
    personaStr.includes('ພໍ່ຕູ້') ||
    personaStr.includes('ບັກຫຳ') ||
    personaStr.includes('อาจารย์') ||
    personaStr.includes('นนท์') ||
    personaStr.includes('วิทย์') ||
    personaStr.includes('เอก') ||
    personaStr.includes('male') ||
    personaStr.includes('oliver') ||
    personaStr.includes('james') ||
    personaStr.includes('arthur');

  let rate = tempo === 'slow' ? 2.8 : tempo === 'fast' ? 4.5 : 3.5;
  if (isElderly) rate = Math.min(rate, 2.7);
  if (isChild) rate = Math.max(rate, 3.9);

  const durationSec = Math.max(1.4, Math.round((syllables / rate + 0.3) * 10) / 10);
  const totalSamples = Math.floor(durationSec * sampleRate);
  const pcmBuffer = Buffer.alloc(totalSamples * 2);

  let baseFreq = 195;
  if (isChild) {
    baseFreq = isMale ? 260 : 290;
  } else if (isElderly) {
    baseFreq = isMale ? 108 : 168;
  } else {
    baseFreq = isMale ? 128 : 212;
  }

  const syllableRateHz = isChild ? 4.0 : isElderly ? 2.6 : 3.3;

  // Integrate phase sample-by-sample so time-varying pitch is 100% smooth and free of FM warbling
  let phase = 0;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;

    // Raised-cosine global fade-in (40ms) and fade-out (60ms)
    const fadeInLen = 0.04 * sampleRate;
    const fadeOutLen = 0.06 * sampleRate;
    const globalFadeIn = i < fadeInLen ? 0.5 * (1 - Math.cos(Math.PI * (i / fadeInLen))) : 1.0;
    const globalFadeOut =
      totalSamples - 1 - i < fadeOutLen
        ? 0.5 * (1 - Math.cos(Math.PI * ((totalSamples - 1 - i) / fadeOutLen)))
        : 1.0;
    const globalFade = globalFadeIn * globalFadeOut;

    const syllableEnv = 0.62 + 0.38 * Math.sin(2 * Math.PI * syllableRateHz * t - Math.PI / 2);

    const elderlyTremor = isElderly ? 0.018 * Math.sin(2 * Math.PI * 5.2 * t) : 0;
    const pitchMod =
      1.0 +
      0.045 * Math.sin(2 * Math.PI * 1.4 * t) +
      0.02 * Math.sin(2 * Math.PI * 3.1 * t) +
      elderlyTremor;

    const f0 = baseFreq * pitchMod;
    phase += (2 * Math.PI * f0) / sampleRate;
    if (phase > 2 * Math.PI * 1000) {
      phase -= 2 * Math.PI * 1000;
    }

    const h1 = isChild ? 0.52 : 0.58;
    const h2 = isChild ? 0.28 : 0.25;
    const h3 = isChild ? 0.14 : 0.12;
    const h4 = 0.05;

    const sample =
      globalFade *
      syllableEnv *
      (h1 * Math.sin(phase) +
        h2 * Math.sin(phase * 2.0) +
        h3 * Math.sin(phase * 3.0) +
        h4 * Math.sin(phase * 4.0));

    const intSample = Math.max(-32767, Math.min(32767, Math.round(sample * 11500)));
    pcmBuffer.writeInt16LE(intSample, i * 2);
  }

  const header = createWavHeader(pcmBuffer.length, sampleRate, 1, 16);
  const fullWav = Buffer.concat([header, pcmBuffer]);
  return {
    base64: fullWav.toString('base64'),
    duration: durationSec,
  };
}

/**
 * Text Task Helper with Multi-Model Fallback (gemini-4-hydrogen -> gemini-3.1-flash-lite)
 */
async function callGeminiTextWithFallback(params: {
  contents: any;
  config?: any;
}): Promise<any> {
  const models = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  for (const model of models) {
    try {
      const aiClient = await getAiClient();
      return await aiClient.models.generateContent({
        model,
        contents: params.contents,
        config: params.config,
      });
    } catch (err: any) {
      continue;
    }
  }
  throw new Error('All text generation models temporarily unavailable');
}

let cloudTtsFailureCachedUntil = 0;
let cachedCloudErrorReason = '';

/**
 * Multi-tier Speech Synthesis with model fallback, text tag sanitization,
 * and automatic de-clicking / S-curve smoothing on every generated audio segment.
 */
async function generateSpeechAudio(
  text: string,
  style: string,
  voiceName: string,
  pacing: 'slow' | 'normal' | 'fast' = 'normal',
  profile?: VoiceAcousticProfile,
  preferFlagship = false
): Promise<{ audioBase64: string; duration: number; isQuotaFallback: boolean; budgetExceeded?: boolean; cloudErrorReason?: string }> {
  const models = preferFlagship
    ? ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts']
    : ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];
  const cleanText = sanitizeTextForTts(text) || text.trim();
  const sampleRate = 24000;
  let lastCloudError: string | undefined;

  // Monthly Budget Guard: If $20.00 limit reached, hard-stop paid API calls and use free Local Synth
  if (!checkBudgetAvailable()) {
    const fallback = generateHarmonicSpeechWav(cleanText, pacing, profile);
    return {
      audioBase64: fallback.base64,
      duration: fallback.duration,
      isQuotaFallback: true,
      budgetExceeded: true,
      cloudErrorReason: 'BUDGET_CAP_REACHED',
    };
  }

  // Prepayment / Quota Circuit Breaker: If cloud TTS returned 402/429 recently,
  // skip remote retries so multi-clip timelines (10, 20, 50+ cues) synthesize immediately without timeout.
  if (Date.now() < cloudTtsFailureCachedUntil) {
    const fallback = generateHarmonicSpeechWav(cleanText, pacing, profile);
    return {
      audioBase64: fallback.base64,
      duration: fallback.duration,
      isQuotaFallback: true,
      cloudErrorReason: cachedCloudErrorReason || '402_PREPAYMENT_DEPLETED',
    };
  }

  let enrichedStyle = `${style} Deliver smooth, continuous transitions between clauses with zero mouth clicks or harsh breaths.`;
  const detectedLang = profile?.language || (cleanText.match(/[\u0E01-\u0E2E]/) ? 'thai' : cleanText.match(/[a-zA-Z]{3,}/) ? 'english' : 'lao');
  if (profile?.ageGroup === 'child') {
    const langNote = detectedLang === 'thai' ? 'native Thai (ภาษาไทย)' : detectedLang === 'english' ? 'fluent English' : 'native Lao (ພາສາລາວ)';
    enrichedStyle = `Vocal Age Profile: Speak with a high-pitched, bright, cute 8-year-old child's voice in ${langNote}. ${enrichedStyle}`;
  } else if (profile?.ageGroup === 'elderly') {
    const langNote = detectedLang === 'thai' ? '70-year-old Thai grandparent (ภาษาไทย)' : detectedLang === 'english' ? '70-year-old grandfather/grandmother' : '70-year-old Lao grandparent (ພາສາລາວ)';
    enrichedStyle = `Vocal Age Profile: Speak with an aged, warm, slow-paced ${langNote}'s voice. ${enrichedStyle}`;
  }

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const aiClient = await getAiClient();
        const response = await aiClient.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: cleanText,
                  speechMetadata: {
                    style: enrichedStyle,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        });

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (base64Audio) {
          const rawBuffer = Buffer.from(base64Audio, 'base64');
          const rawPcm = extractPcmFromWav(rawBuffer);
          const smoothedPcm = cleanAndSmoothPcmSegment(rawPcm, sampleRate);
          const durationSec = getPcmDuration(smoothedPcm, sampleRate);
          const wavHeader = createWavHeader(smoothedPcm.length, sampleRate, 1, 16);
          const cleanWav = Buffer.concat([wavHeader, smoothedPcm]);

          // Record usage towards monthly budget
          recordApiUsage(durationSec);

          return {
            audioBase64: cleanWav.toString('base64'),
            duration: durationSec,
            isQuotaFallback: false,
          };
        }
        break;
      } catch (err: any) {
        if (err.status === 402 || (err.message && (err.message.includes('402') || err.message.includes('prepayment') || err.message.includes('depleted')))) {
          lastCloudError = '402_PREPAYMENT_DEPLETED';
          cloudTtsFailureCachedUntil = Date.now() + 15000;
          cachedCloudErrorReason = '402_PREPAYMENT_DEPLETED';
          break;
        }
        if (err.status === 429 || (err.message && err.message.includes('429'))) {
          lastCloudError = '429_RATE_LIMITED';
          cloudTtsFailureCachedUntil = Date.now() + 15000;
          cachedCloudErrorReason = '429_RATE_LIMITED';
          break;
        }
        // Retry once on transient 5xx / timeout errors before falling back to next model
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
      }
    }
    if (Date.now() < cloudTtsFailureCachedUntil) break;
  }

  // Cloud models quota exhausted -> Seamless age/gender-tuned harmonic speech fallback
  const fallback = generateHarmonicSpeechWav(cleanText, pacing, profile);
  return {
    audioBase64: fallback.base64,
    duration: fallback.duration,
    isQuotaFallback: true,
    cloudErrorReason: lastCloudError || 'QUOTA_EXHAUSTED',
  };
}

/**
 * Gemini-Safe Long-Text Synthesis Engine:
 * Automatically cuts long text into optimal Gemini TTS chunks (respecting paragraphs,
 * sentences, clauses, and Lao/Thai word boundaries), synthesizes sequentially, and
 * stitches all PCM segments into one seamless 24kHz WAV master with 180ms breath gaps.
 */
async function generateLongSpeechAudio(
  text: string,
  style: string,
  voiceName: string,
  pacing: 'slow' | 'normal' | 'fast' = 'normal',
  profile?: VoiceAcousticProfile,
  options?: {
    autoChunk?: boolean;
    chunkPreset?: ChunkDensityPreset;
    maxCharsPerChunk?: number;
    pauseMs?: number;
    preferFlagship?: boolean;
  }
): Promise<{
  audioBase64: string;
  duration: number;
  chunksCount: number;
  maxCharsPerChunk: number;
  chunks: Array<{ index: number; text: string; startSec: number; endSec: number; durationSec: number }>;
  isQuotaFallback: boolean;
  budgetExceeded?: boolean;
  cloudErrorReason?: string;
}> {
  const sampleRate = 24000;
  const pauseMs = Math.max(0, Math.min(1200, options?.pauseMs ?? 180));
  const pauseSec = pauseMs / 1000;
  const lang = (profile?.language as 'lao' | 'thai' | 'english') || undefined;

  const chunkPlan = smartChunkTextForGemini(text, {
    language: lang,
    preset: options?.chunkPreset || 'balanced',
    maxChars: options?.maxCharsPerChunk,
    pacing,
    pauseSec,
  });

  const shouldChunk = options?.autoChunk !== false && chunkPlan.chunks.length > 1;

  if (!shouldChunk) {
    const singleText = chunkPlan.cleanedText || text.trim();
    const res = await generateSpeechAudio(
      singleText,
      style,
      voiceName,
      pacing,
      profile,
      Boolean(options?.preferFlagship)
    );
    const dur = Math.round(res.duration * 100) / 100;
    return {
      audioBase64: res.audioBase64,
      duration: dur,
      chunksCount: 1,
      maxCharsPerChunk: chunkPlan.maxCharsPerChunk,
      chunks: [{ index: 1, text: singleText, startSec: 0, endSec: dur, durationSec: dur }],
      isQuotaFallback: res.isQuotaFallback,
      budgetExceeded: res.budgetExceeded,
      cloudErrorReason: res.cloudErrorReason,
    };
  }

  const pcmParts: Buffer[] = [];
  const chunkTimings: Array<{ index: number; text: string; startSec: number; endSec: number; durationSec: number }> = [];
  const silenceSamples = Math.floor(sampleRate * pauseSec);
  const silencePcm = silenceSamples > 0 ? Buffer.alloc(silenceSamples * 2, 0) : null;

  let cursorSec = 0;
  let anyFallback = false;
  let budgetExceeded = false;
  let lastCloudError: string | undefined;

  for (let i = 0; i < chunkPlan.chunks.length; i++) {
    const chunk = chunkPlan.chunks[i];
    const partStyle =
      chunkPlan.chunks.length > 1
        ? `${style} Maintain consistent vocal timbre, pitch, and steady cadence across segment ${i + 1} of ${chunkPlan.chunks.length}.`
        : style;

    const segRes = await generateSpeechAudio(
      chunk.text,
      partStyle,
      voiceName,
      pacing,
      profile,
      Boolean(options?.preferFlagship)
    );

    if (segRes.isQuotaFallback) anyFallback = true;
    if (segRes.budgetExceeded) budgetExceeded = true;
    if (segRes.cloudErrorReason) lastCloudError = segRes.cloudErrorReason;

    const pcm = extractPcmFromWav(Buffer.from(segRes.audioBase64, 'base64'));
    const segDuration = getPcmDuration(pcm, sampleRate);
    const startSec = Math.round(cursorSec * 100) / 100;
    const endSec = Math.round((cursorSec + segDuration) * 100) / 100;

    chunkTimings.push({
      index: i + 1,
      text: chunk.text,
      startSec,
      endSec,
      durationSec: Math.round(segDuration * 100) / 100,
    });

    pcmParts.push(pcm);
    cursorSec += segDuration;

    if (silencePcm && i < chunkPlan.chunks.length - 1) {
      pcmParts.push(silencePcm);
      cursorSec += pauseSec;
    }
  }

  const stitchedPcm = Buffer.concat(pcmParts);
  const totalDuration = Math.round(getPcmDuration(stitchedPcm, sampleRate) * 100) / 100;
  const wavHeader = createWavHeader(stitchedPcm.length, sampleRate, 1, 16);
  const masterWav = Buffer.concat([wavHeader, stitchedPcm]);

  return {
    audioBase64: masterWav.toString('base64'),
    duration: totalDuration,
    chunksCount: chunkTimings.length,
    maxCharsPerChunk: chunkPlan.maxCharsPerChunk,
    chunks: chunkTimings,
    isQuotaFallback: anyFallback,
    budgetExceeded,
    cloudErrorReason: lastCloudError,
  };
}

// -------------------------------------------------------------
// API Endpoints
// -------------------------------------------------------------

/**
 * Universal AI Agent Discovery: /llms.txt (Plain-text guide for ALL AI agents)
 */
app.get('/llms.txt', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(LLMS_TXT_CONTENT);
});

/**
 * Universal AI Agent Discovery: Structured JSON specification
 */
app.get('/api/agent-guide', (req: Request, res: Response) => {
  const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host') || `localhost:${port}`;
  const baseUrl = `${protocol}://${host}`;
  res.json(buildAgentGuideJson(baseUrl));
});

/**
 * Preview exact Google AI safe chunks before spending TTS quota
 */
app.post('/api/tts/preview-chunks', (req: Request, res: Response) => {
  const {
    text = '',
    language,
    chunkPreset = 'balanced',
    maxCharsPerChunk,
    pacing = 'normal',
    pauseMs = 180,
  } = req.body || {};

  if (!text || typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'Please provide text to preview chunks' });
  }

  const plan = smartChunkTextForGemini(text, {
    language,
    preset: chunkPreset,
    maxChars: typeof maxCharsPerChunk === 'number' ? maxCharsPerChunk : undefined,
    pacing,
    pauseSec: Math.max(0, Math.min(1200, Number(pauseMs) || 180)) / 1000,
  });

  return res.json(plan);
});

/**
 * Check API Health & Gemini status
 */
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    hasKey: Boolean(process.env.GEMINI_API_KEY),
    model: 'gemini-3.8-flash-lite-tts',
    flagshipModel: 'gemini-3.8-flash-tts',
    textModel: 'gemini-4-hydrogen',
    autoChunkingEnabled: true,
    agentGuideUrl: '/api/agent-guide',
    llmsTxtUrl: '/llms.txt',
  });
});

/**
 * Get Monthly API Budget & Usage Status (Default $20.00 / Month)
 */
app.get('/api/tts/budget', (req: Request, res: Response) => {
  const currentMonth = getCurrentMonthKey();
  if (budgetState.monthKey !== currentMonth) {
    budgetState = loadBudgetState();
  }
  const remainingUsd = Math.max(0, Math.round((budgetState.budgetLimitUsd - budgetState.totalEstimatedCostUsd) * 100) / 100);
  const percentUsed = Math.min(100, Math.round((budgetState.totalEstimatedCostUsd / budgetState.budgetLimitUsd) * 1000) / 10);
  res.json({
    ...budgetState,
    remainingUsd,
    percentUsed,
    isExceeded: budgetState.totalEstimatedCostUsd >= budgetState.budgetLimitUsd,
  });
});

/**
 * Update Monthly API Budget Cap (e.g. increase or set limit)
 */
app.post('/api/tts/budget', (req: Request, res: Response) => {
  const { budgetLimitUsd, hardStopEnabled } = req.body;
  if (typeof budgetLimitUsd === 'number' && budgetLimitUsd >= 1) {
    budgetState.budgetLimitUsd = Math.round(budgetLimitUsd * 100) / 100;
  }
  if (typeof hardStopEnabled === 'boolean') {
    budgetState.hardStopEnabled = hardStopEnabled;
  }
  budgetState.lastUpdated = new Date().toISOString();
  saveBudgetState();

  const remainingUsd = Math.max(0, Math.round((budgetState.budgetLimitUsd - budgetState.totalEstimatedCostUsd) * 100) / 100);
  const percentUsed = Math.min(100, Math.round((budgetState.totalEstimatedCostUsd / budgetState.budgetLimitUsd) * 1000) / 10);
  res.json({
    ...budgetState,
    remainingUsd,
    percentUsed,
    isExceeded: budgetState.totalEstimatedCostUsd >= budgetState.budgetLimitUsd,
    success: true,
  });
});

/**
 * Single & Long-Text Speech Generation (Supports Lao, Thai/Isan, and English)
 * Automatically cuts long scripts into Gemini-safe chunks and stitches seamlessly.
 */
app.post('/api/tts/generate', async (req: Request, res: Response) => {
  try {
    const {
      text,
      language = 'lao',
      voiceName = 'Kore',
      persona = 'Native Speaker',
      ageGroup = 'adult',
      gender = 'female',
      emotion = 'natural',
      pacing = 'normal',
      instruction = '',
      autoChunk = true,
      chunkPreset = 'balanced',
      maxCharsPerChunk,
      pauseMs = 180,
    } = req.body;

    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'ກະລຸນາປ້ອນຂໍ້ຄວາມ (Please provide text to speak)' });
    }

    let languageDirective = '';
    if (language === 'thai' || (!language && text.match(/[\u0E01-\u0E2E]/))) {
      const isIsan =
        persona?.toLowerCase().includes('isan') ||
        persona?.includes('อีสาน') ||
        instruction?.toLowerCase().includes('isan') ||
        instruction?.includes('อีสาน') ||
        text.match(/(เด้อ|บ่|แซ่บ|คัก|หลาย|สู|พะนะ|แม่น|เฮา|ไผ|กะ|จั่งซี่|ปานใด๋|เจ้า|ข้อย)/);
      if (isIsan) {
        languageDirective = `Speak naturally in authentic Northeastern Thai dialect (ภาษาไทยถิ่นอีสาน / สำเนียงอีสานแท้). Use natural Isan tonal contour, genuine colloquial inflections, friendly warmth, lively cadence, and correct local pronunciation.`;
      } else {
        languageDirective = `Speak naturally in authentic Thai language (ภาษาไทย) with clear standard Thai pronunciation, accurate tones (5 tones), natural phrasing, and smooth clause transitions.`;
      }
    } else if (language === 'english' || (!language && text.match(/[a-zA-Z]{4,}/))) {
      languageDirective = `Speak naturally in fluent, authentic English with natural human intonation, clear rhythm, and smooth clause transitions.`;
    } else {
      languageDirective = `Speak naturally in authentic Lao language (ພາສາລາວ) with authentic native pronunciation, accurate tone contours, correct vowel lengths, and smooth clause transitions. Do not sound Thai.`;
    }

    const directives = [
      languageDirective,
      `Persona: ${persona} (Age group: ${ageGroup}, Gender: ${gender}).`,
      `Emotion and tone: ${emotion}.`,
      `Pacing: ${pacing}.`,
    ];

    if (instruction && instruction.trim()) {
      directives.push(`AI Director Instruction: ${sanitizeTextForTts(instruction)}`);
    }

    const combinedStyle = directives.join(' ');
    const result = await generateLongSpeechAudio(
      text,
      combinedStyle,
      voiceName,
      pacing,
      {
        ageGroup,
        gender,
        persona,
        language,
      },
      {
        autoChunk: autoChunk !== false,
        chunkPreset,
        maxCharsPerChunk: typeof maxCharsPerChunk === 'number' ? maxCharsPerChunk : undefined,
        pauseMs: typeof pauseMs === 'number' ? pauseMs : 180,
      }
    );

    return res.json({
      audioBase64: result.audioBase64,
      mimeType: 'audio/wav',
      duration: result.duration,
      charCount: text.length,
      chunksCount: result.chunksCount,
      maxCharsPerChunk: result.maxCharsPerChunk,
      chunks: result.chunks,
      voiceName,
      persona,
      isQuotaFallback: result.isQuotaFallback,
      budgetExceeded: result.budgetExceeded,
      cloudErrorReason: result.cloudErrorReason,
    });
  } catch (error: any) {
    try {
      const fallback = generateHarmonicSpeechWav(req.body?.text || 'ສະບາຍດີ', req.body?.pacing || 'normal', {
        ageGroup: req.body?.ageGroup,
        gender: req.body?.gender,
        persona: req.body?.persona,
      });
      return res.json({
        audioBase64: fallback.base64,
        mimeType: 'audio/wav',
        duration: fallback.duration,
        charCount: (req.body?.text || '').length,
        chunksCount: 1,
        voiceName: req.body?.voiceName || 'Kore',
        persona: req.body?.persona || 'ນາງ ຄຳຫຼ້າ',
        isQuotaFallback: true,
      });
    } catch (fallbackError) {
      return res.status(500).json({
        error: error.message || 'ເກີດຂໍ້ຜິດພາດໃນການສ້າງສຽງ (TTS generation failed)',
      });
    }
  }
});

/**
 * Second-by-Second Cue Sheet Timeline Generation & Seamless Multi-Voice Mixer
 * Synthesizes each cue with its specific persona (Male, Female, Child, Elderly),
 * cleans & S-curve-fades every segment, and stitches clauses seamlessly with zero
 * mid-transition voice collisions or click artifacts.
 */
app.post('/api/tts/generate-timeline', async (req: Request, res: Response) => {
  try {
    const {
      cues,
      masterVoice = 'Kore',
      globalInstruction = '',
    } = req.body;

    if (!Array.isArray(cues) || cues.length === 0) {
      return res.status(400).json({ error: 'ກະລຸນາເພີ່ມທາມລາຍບົດເວົ້າ (Please provide timeline cues)' });
    }

    const sampleRate = 24000;
    const bytesPerSample = 2; // 16-bit mono
    const bytesPerSecond = sampleRate * bytesPerSample;

    const cueResults: any[] = [];
    const pcmSegments: {
      id: string;
      plannedStartSec: number;
      plannedEndSec: number;
      actualStartSec: number;
      actualEndSec: number;
      pcm: Buffer;
    }[] = [];

    const naturalClausePauseSec = 0.18; // Smooth 180ms zero-noise breath pause between sequential clauses
    let sequentialCursorSec = 0;

    for (let i = 0; i < cues.length; i++) {
      const cue = cues[i];
      if (!cue.text || !cue.text.trim()) continue;

      const cueVoice = cue.voiceName || masterVoice;
      const cuePersona = cue.persona || 'Speaker';
      const cueAgeGroup = cue.ageGroup || 'adult';
      const cueGender = cue.gender || 'female';
      const cueEmotion = cue.emotion || 'natural';
      const cueLanguage = cue.language || req.body.language || (cue.text.match(/[\u0E01-\u0E2E]/) ? 'thai' : cue.text.match(/[a-zA-Z]{4,}/) ? 'english' : 'lao');

      let langDirective = '';
      if (cueLanguage === 'thai') {
        const isIsanCue =
          cuePersona?.toLowerCase().includes('isan') ||
          cuePersona?.includes('อีสาน') ||
          cue.instruction?.toLowerCase().includes('isan') ||
          cue.instruction?.includes('อีสาน') ||
          globalInstruction?.toLowerCase().includes('isan') ||
          globalInstruction?.includes('อีสาน') ||
          cue.text.match(/(เด้อ|บ่|แซ่บ|คัก|หลาย|สู|พะนะ|แม่น|เฮา|ไผ|กะ|จั่งซี่|ปานใด๋|เจ้า|ข้อย)/);
        if (isIsanCue) {
          langDirective = `Speak in authentic Northeastern Thai dialect (ภาษาไทยถิ่นอีสาน / สำเนียงอีสานแท้) with natural Isan tones, colloquial charm, friendly cadence, and accurate local pronunciation.`;
        } else {
          langDirective = `Speak in authentic standard Thai language (ภาษาไทย) with natural tones, clear pronunciation, and smooth phrasing.`;
        }
      } else if (cueLanguage === 'english') {
        langDirective = `Speak in fluent, natural English with human-like rhythm, clear inflection, and smooth transitions.`;
      } else {
        langDirective = `Speak in authentic native Lao language (ພາສາລາວ) with native accent, accurate tones, and smooth rhythmic pacing.`;
      }

      const styleDirectives = [
        langDirective,
        `Persona: ${cuePersona} (Age group: ${cueAgeGroup}, Gender: ${cueGender}).`,
        `Emotion: ${cueEmotion}.`,
      ];
      if (cue.instruction) styleDirectives.push(`Cue note: ${sanitizeTextForTts(cue.instruction)}`);
      if (globalInstruction) styleDirectives.push(`Master director: ${sanitizeTextForTts(globalInstruction)}`);

      const speechRes = await generateLongSpeechAudio(
        cue.text.trim(),
        styleDirectives.join(' '),
        cueVoice,
        cue.pacing || (cueAgeGroup === 'elderly' ? 'slow' : cueAgeGroup === 'child' ? 'fast' : 'normal'),
        {
          ageGroup: cueAgeGroup,
          gender: cueGender,
          persona: cuePersona,
          language: cueLanguage,
        },
        {
          autoChunk: true,
          chunkPreset: 'balanced',
          pauseMs: 140,
        }
      );

      if (speechRes.audioBase64) {
        const rawWav = Buffer.from(speechRes.audioBase64, 'base64');
        const pcm = extractPcmFromWav(rawWav);
        const actualDuration = getPcmDuration(pcm, sampleRate);

        const plannedStart = typeof cue.startSec === 'number' ? cue.startSec : sequentialCursorSec;
        const plannedEnd = typeof cue.endSec === 'number' ? cue.endSec : plannedStart + actualDuration;

        // Detect if the user intentionally overlapped this cue with the previous cue's start
        // vs normal sequential clauses where overlapping would cause an unwanted voice collision
        const prevSeg = pcmSegments.length > 0 ? pcmSegments[pcmSegments.length - 1] : null;
        const isIntentionalOverlap =
          prevSeg !== null && plannedStart < prevSeg.plannedEndSec - 0.5 && plannedStart <= prevSeg.plannedStartSec + 0.4;

        let actualStartSec = 0;
        if (pcmSegments.length === 0) {
          actualStartSec = Math.max(0, Math.min(plannedStart, 0.5));
        } else if (isIntentionalOverlap && prevSeg) {
          actualStartSec = Math.max(0, prevSeg.actualStartSec + 0.12);
        } else {
          // Seamless sequential clause connection: never collide with previous clause, never leave a jarring gap
          actualStartSec = Math.round((sequentialCursorSec + naturalClausePauseSec) * 100) / 100;
        }

        const actualEndSec = Math.round((actualStartSec + actualDuration) * 100) / 100;
        sequentialCursorSec = Math.max(sequentialCursorSec, actualEndSec);

        pcmSegments.push({
          id: cue.id || `cue-${i + 1}`,
          plannedStartSec: plannedStart,
          plannedEndSec: plannedEnd,
          actualStartSec,
          actualEndSec,
          pcm,
        });

        cueResults.push({
          id: cue.id || `cue-${i + 1}`,
          startSec: actualStartSec,
          endSec: actualEndSec,
          actualDuration,
          text: cue.text,
          voiceName: cueVoice,
          persona: cuePersona,
          audioBase64: speechRes.audioBase64,
          isQuotaFallback: speechRes.isQuotaFallback,
        });
      }
    }

    if (pcmSegments.length === 0) {
      return res.status(400).json({ error: 'ບໍ່ສາມາດສ້າງສຽງສຳລັບທາມລາຍໄດ້ (No audio generated for cues)' });
    }

    let totalTimelineSeconds = 0;
    for (const seg of pcmSegments) {
      if (seg.actualEndSec > totalTimelineSeconds) {
        totalTimelineSeconds = seg.actualEndSec;
      }
    }

    totalTimelineSeconds = Math.round((totalTimelineSeconds + 0.2) * 100) / 100;
    const totalSamples = Math.ceil(totalTimelineSeconds * sampleRate);
    const masterPcm = Buffer.alloc(totalSamples * bytesPerSample, 0);

    // Mix each cleaned & S-curve-faded segment at its exact sample-aligned offset
    for (const seg of pcmSegments) {
      const startSample = Math.floor(seg.actualStartSec * sampleRate);
      mixPcmIntoMaster(masterPcm, seg.pcm, startSample * bytesPerSample, 1.0);
    }

    const masterHeader = createWavHeader(masterPcm.length, sampleRate, 1, 16);
    const masterWav = Buffer.concat([masterHeader, masterPcm]);
    const masterBase64 = masterWav.toString('base64');

    const hasAnyFallback = cueResults.some((c) => c.isQuotaFallback);
    return res.json({
      masterAudioBase64: masterBase64,
      totalDuration: totalTimelineSeconds,
      cues: cueResults,
      isFallback: hasAnyFallback,
      cloudErrorReason: hasAnyFallback ? (cachedCloudErrorReason || 'QUOTA_EXHAUSTED') : null,
    });
  } catch (error: any) {
    try {
      const sampleRate = 24000;
      const bytesPerSample = 2;
      const rawCues = req.body?.cues || [];
      const cueResults = [];
      const pcmSegments: { actualStartSec: number; actualEndSec: number; pcm: Buffer; id: string }[] = [];
      let cursorSec = 0;

      for (let i = 0; i < rawCues.length; i++) {
        const cue = rawCues[i];
        if (!cue.text || !cue.text.trim()) continue;
        const fallback = generateHarmonicSpeechWav(cue.text, cue.pacing || 'normal', {
          ageGroup: cue.ageGroup,
          gender: cue.gender,
          persona: cue.persona,
        });
        const rawWav = Buffer.from(fallback.base64, 'base64');
        const pcm = extractPcmFromWav(rawWav);
        const dur = getPcmDuration(pcm, sampleRate);
        const startSec = i === 0 ? 0 : Math.round((cursorSec + 0.18) * 100) / 100;
        const endSec = Math.round((startSec + dur) * 100) / 100;
        cursorSec = endSec;

        pcmSegments.push({
          id: cue.id || `cue-${i + 1}`,
          actualStartSec: startSec,
          actualEndSec: endSec,
          pcm,
        });
        cueResults.push({
          id: cue.id || `cue-${i + 1}`,
          startSec,
          endSec,
          actualDuration: dur,
          text: cue.text,
          voiceName: cue.voiceName || 'Kore',
          audioBase64: fallback.base64,
          isQuotaFallback: true,
        });
      }

      const totalSec = Math.max(1.5, Math.round((cursorSec + 0.2) * 100) / 100);
      const totalSamples = Math.ceil(totalSec * sampleRate);
      const masterPcm = Buffer.alloc(totalSamples * bytesPerSample, 0);

      for (const seg of pcmSegments) {
        const startSample = Math.floor(seg.actualStartSec * sampleRate);
        mixPcmIntoMaster(masterPcm, seg.pcm, startSample * bytesPerSample, 1.0);
      }

      const masterHeader = createWavHeader(masterPcm.length, sampleRate, 1, 16);
      const masterWav = Buffer.concat([masterHeader, masterPcm]);
      return res.json({
        masterAudioBase64: masterWav.toString('base64'),
        totalDuration: totalSec,
        cues: cueResults,
        isQuotaFallback: true,
      });
    } catch (fallbackMasterErr) {
      return res.status(500).json({ error: 'ບໍ່ສາມາດສ້າງທາມລາຍສຽງໄດ້' });
    }
  }
});

/**
 * AI Script Optimizer & Timeline Auto-Pacer
 * Uses Gemini 3.8 Flash to polish Lao scripts, suggest native particles (ເດີ, ນໍ, ໂດຍ, ເຈົ້າ),
 * insert natural breath points, and automatically partition text into second-by-second cues.
 */
app.post('/api/tts/optimize-script', async (req: Request, res: Response) => {
  try {
    const { rawScript, targetStyle = 'conversational', targetDurationSec = 0, language = 'lao' } = req.body;

    if (!rawScript || typeof rawScript !== 'string' || !rawScript.trim()) {
      return res.status(400).json({ error: 'ກະລຸນາປ້ອນຂໍ້ຄວາມທີ່ຕ້ອງການປັບແຕ່ງ (Please provide script to optimize)' });
    }

    const detectedLang = language || (rawScript.match(/[\u0E01-\u0E2E]/) ? 'thai' : rawScript.match(/[a-zA-Z]{4,}/) ? 'english' : 'lao');

    let systemInstruction = '';
    if (detectedLang === 'thai') {
      systemInstruction = `You are an expert Thai linguistic director and speech producer for Thai Text-to-Speech (ภาษาไทย).
Your goal is to optimize the provided script into highly authentic, natural native Thai pronunciation and cadence.
Key Thai natural rhythm principles:
1. Use authentic Thai particles and conversational markers where appropriate (e.g., ครับ, ค่ะ, นะคะ, นะครับ, จ้า, จ้ะ, นะ, เลย). If the script or requested style is Northeastern Thai / Isan (ภาษาไทยถิ่นอีสาน / เว้าอีสาน), preserve and enhance authentic Isan particles and colloquial expressions (เด้อ, เด้อครับ, เด้อค่ะ, น้อ, บ่, แซ่บ, คักๆ, แม่นบ่, สู).
2. Do NOT insert English tags like '<breath>' or '(pause 0.5s)' inside timelineCues text — keep timelineCues.text 100% pure words so there is no audio noise.
3. Partition the text into chronological second-by-second timeline cues (Cue 1: 0 to 3.5s, Cue 2: 3.8 to 7.0s, etc.). Thai speech averages 3 to 4 syllables per second.
4. Provide suggested AI system instruction for TTS to achieve the highest quality authentic tone and smooth clause transitions.

Return valid JSON with the following structure:
{
  "optimizedScript": "string with pure Thai text",
  "nativePointers": ["string", "string"],
  "recommendedAiInstruction": "string",
  "timelineCues": [
    {
      "startSec": 0,
      "endSec": 3.5,
      "speaker": "Speaker 1",
      "text": "Thai text segment",
      "emotion": "friendly | warm | formal | enthusiastic | calm",
      "pacingNote": "natural cadence"
    }
  ]
}`;
    } else if (detectedLang === 'english') {
      systemInstruction = `You are an expert English speech director and audio producer for English Text-to-Speech.
Your goal is to optimize the provided script into natural, human-like English cadence, engaging emphasis, and clear phrasing.
Key English natural rhythm principles:
1. Use natural conversational phrasing, punchy sentence breaks, and smooth clause structures.
2. Do NOT insert tags like '<breath>' inside timelineCues text — keep timelineCues.text 100% pure spoken words.
3. Partition the text into chronological second-by-second timeline cues (Cue 1: 0 to 3.5s, Cue 2: 3.8 to 7.0s, etc.). English speech rhythm averages 2.5 to 3.5 words per second.
4. Provide suggested AI system instruction for TTS to achieve the highest quality delivery.

Return valid JSON with the following structure:
{
  "optimizedScript": "string with pure English text",
  "nativePointers": ["string", "string"],
  "recommendedAiInstruction": "string",
  "timelineCues": [
    {
      "startSec": 0,
      "endSec": 3.5,
      "speaker": "Speaker 1",
      "text": "English text segment",
      "emotion": "friendly | warm | formal | enthusiastic | calm",
      "pacingNote": "natural cadence"
    }
  ]
}`;
    } else {
      systemInstruction = `You are an expert Lao linguistic director and speech producer for Lao Text-to-Speech (ພາສາລາວ).
Your goal is to optimize the provided script into highly authentic, natural native Lao pronunciation and cadence.
Key Lao natural rhythm principles:
1. Use authentic Lao particles and conversational markers where appropriate (e.g., ເດີ, ເດີ້, ນໍ, ໂດຍ, ເຈົ້າ, ແທ້ໆ, ເນາະ, ຊັ້ນ).
2. Do NOT insert English tags like '<breath>' or '(pause 0.5s)' inside timelineCues text — keep timelineCues.text 100% pure Lao words so there is no interference noise when speaking.
3. Partition the text into chronological second-by-second timeline cues (Cue 1: 0 to 3s, Cue 2: 3.2 to 6.5s, etc.). Lao speech rhythm averages 3 to 4 syllables per second.
4. Provide suggested AI system instruction for TTS to achieve the highest quality authentic tone and smooth clause transitions.

Return valid JSON with the following structure:
{
  "optimizedScript": "string with pure Lao text",
  "nativePointers": ["string", "string"],
  "recommendedAiInstruction": "string",
  "timelineCues": [
    {
      "startSec": 0,
      "endSec": 3,
      "speaker": "Speaker 1",
      "text": "Lao text segment",
      "emotion": "friendly | warm | formal | enthusiastic | calm",
      "pacingNote": "natural cadence"
    }
  ]
}`;
    }

    const prompt = `Optimize this script for Text-to-Speech (${detectedLang.toUpperCase()}):
Language: ${detectedLang}
Style: ${targetStyle}
Target Duration: ${targetDurationSec > 0 ? `${targetDurationSec} seconds` : 'Auto'}
Script:
"""${rawScript}"""`;

    try {
      const result = await callGeminiTextWithFallback({
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
        },
      });

      const parsed = JSON.parse(result.text || '{}');
      if (parsed && Array.isArray(parsed.timelineCues) && parsed.timelineCues.length > 0) {
        parsed.timelineCues = parsed.timelineCues.map((c: any) => ({
          ...c,
          text: sanitizeTextForTts(c.text || ''),
        }));
        return res.json(parsed);
      }
      throw new Error('Local fallback');
    } catch (llmErr) {
      const fallbackOptimized = fallbackLocalScriptOptimizer(rawScript, targetStyle, targetDurationSec);
      return res.json(fallbackOptimized);
    }
  } catch (error: any) {
    const fallbackOptimized = fallbackLocalScriptOptimizer(req.body?.rawScript || '', req.body?.targetStyle || 'conversational');
    return res.json(fallbackOptimized);
  }
});

/**
 * Multi-Voice Lao Dialogue & Character Mixer
 * Supports mixing Male, Female, Children (boy/girl), and Elderly (grandfather/grandmother) voices
 * with sequential turn-taking or simultaneous overlapping ('overlap' mode) and per-line volume scaling.
 */
app.post('/api/tts/dialogue', async (req: Request, res: Response) => {
  const {
    lines,
    speaker1Name = 'Alex',
    speaker1Voice = 'Puck',
    speaker2Name = 'Sam',
    speaker2Voice = 'Kore',
    context = 'Casual friendly Lao conversation',
  } = req.body || {};

  if (!Array.isArray(lines) || lines.length === 0) {
    return res.status(400).json({ error: 'ກະລຸນາເພີ່ມບົດສົນທະນາ' });
  }

  try {
    const sampleRate = 24000;
    const validLines = lines.filter((l: any) => l && typeof l.text === 'string' && l.text.trim().length > 0);
    if (validLines.length === 0) {
      return res.status(400).json({ error: 'ກະລຸນາປ້ອນຂໍ້ຄວາມບົດສົນທະນາ' });
    }

    const detectedLang =
      req.body.language ||
      (validLines.some((l: any) => l.text.match(/[\u0E01-\u0E2E]/))
        ? 'thai'
        : validLines.some((l: any) => l.text.match(/[a-zA-Z]{4,}/))
        ? 'english'
        : 'lao');
    const langLabel = detectedLang === 'thai' ? 'Central Thai' : detectedLang === 'english' ? 'English' : 'Lao';

    // Synthesize each line with its own character voice profile (Male, Female, Child, Elderly)
    const renderedSegments: Array<{
      pcm: Buffer;
      startSample: number;
      endSample: number;
      volumeScale: number;
      isFallback: boolean;
    }> = [];

    let currentCursorSample = 0;
    let lastSegmentStartSample = 0;
    let maxEndSample = 0;
    const pauseSamples = Math.floor(sampleRate * 0.18); // Smooth 0.18s zero-noise conversational turn gap
    const overlapOffsetSamples = Math.floor(sampleRate * 0.12); // slight 0.12s natural human reaction offset on overlap
    let usedFallback = false;

    for (let i = 0; i < validLines.length; i++) {
      const line = validLines[i];
      const isSpeaker1 = line.speaker === speaker1Name;
      const voiceName = line.voiceName || (isSpeaker1 ? speaker1Voice : speaker2Voice) || 'Kore';
      const ageGroup: 'child' | 'youth' | 'adult' | 'elderly' = line.ageGroup || 'adult';
      const gender: 'male' | 'female' = line.gender || (['Puck', 'Charon', 'Fenrir'].includes(voiceName) ? 'male' : 'female');

      const ageStyleHint =
        ageGroup === 'child'
          ? 'Speak with a bright, cheerful, high-pitched young child voice (8-9 years old)'
          : ageGroup === 'elderly'
          ? 'Speak with a warm, gentle, wise elderly grandparent voice (68-72 years old) with a deliberate cadence'
          : gender === 'male'
          ? 'Speak with a clear, natural adult male voice'
          : 'Speak with a clear, warm adult female voice';

      const stylePrompt = `${line.style || `Native ${langLabel} speaker (${line.speaker}) in ${context}`}. ${ageStyleHint}. Smooth transitions without clicks.`;
      const pacing = ageGroup === 'elderly' ? 'slow' : 'normal';

      const resAudio = await generateLongSpeechAudio(
        line.text.trim(),
        stylePrompt,
        voiceName,
        pacing,
        {
          ageGroup,
          gender,
          language: detectedLang,
        },
        {
          autoChunk: true,
          chunkPreset: 'balanced',
          pauseMs: 140,
          preferFlagship: true,
        }
      );

      if (resAudio.isQuotaFallback) {
        usedFallback = true;
      }

      const pcm = extractPcmFromWav(Buffer.from(resAudio.audioBase64, 'base64'));
      const numSamples = Math.floor(pcm.length / 2);

      const isOverlap = line.mixMode === 'overlap' && i > 0;
      const startSample = isOverlap
        ? Math.max(0, lastSegmentStartSample + overlapOffsetSamples)
        : currentCursorSample;

      const endSample = startSample + numSamples;
      const volumeScale = Math.max(0.3, Math.min(1.5, Number(line.volume ?? 100) / 100));

      renderedSegments.push({
        pcm,
        startSample,
        endSample,
        volumeScale,
        isFallback: Boolean(resAudio.isQuotaFallback),
      });

      if (!isOverlap) {
        lastSegmentStartSample = startSample;
      }
      if (endSample > maxEndSample) {
        maxEndSample = endSample;
      }
      currentCursorSample = Math.max(currentCursorSample, endSample + pauseSamples);
    }

    const totalSamples = Math.max(maxEndSample + Math.floor(sampleRate * 0.2), Math.floor(sampleRate * 1));
    const masterPcm = Buffer.alloc(totalSamples * 2, 0);

    for (const seg of renderedSegments) {
      mixPcmIntoMaster(masterPcm, seg.pcm, seg.startSample * 2, seg.volumeScale);
    }

    const header = createWavHeader(masterPcm.length, sampleRate, 1, 16);
    const masterWav = Buffer.concat([header, masterPcm]);
    const duration = getPcmDuration(masterPcm);

    return res.json({
      audioBase64: masterWav.toString('base64'),
      mimeType: 'audio/wav',
      duration,
      isFallback: usedFallback,
    });
  } catch (error: any) {
    const fallback = generateHarmonicSpeechWav(lines.map((l: any) => l.text).join(' '), 'normal');
    return res.json({
      audioBase64: fallback.base64,
      mimeType: 'audio/wav',
      duration: fallback.duration,
      isFallback: true,
    });
  }
});

/**
 * Persistent Cloned Voices Vault (.cloned-voices.json + .cloned-audio/)
 * Scoped per owner via HMAC-SHA256 signed HttpOnly session cookies, with
 * strict path confinement, CSRF checks, magic-byte audio validation, and
 * real Gemini multimodal audio analysis.
 */
const CLONED_VOICES_FILE = path.resolve('.cloned-voices.json');
const CLONED_AUDIO_DIR = path.resolve('.cloned-audio');
const OWNER_COOKIE_NAME = 'laovoice_owner';
const SESSION_SIGNING_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const STRICT_VOICE_ID_RE = /^clone_[a-zA-Z0-9_-]{4,64}$/;

function parseCookies(headerValue?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!headerValue) return result;
  for (const part of headerValue.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

function signOwnerId(ownerId: string): string {
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(ownerId)
    .digest('base64url');
  return `${ownerId}.${sig}`;
}

function verifyOwnerToken(token?: string): string | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.lastIndexOf('.');
  if (dotIdx <= 0) return null;
  const ownerId = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(ownerId) || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(ownerId)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  return ownerId;
}

function isSecureRequest(req: Request): boolean {
  const fwdProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || fwdProto === 'https' || process.env.NODE_ENV === 'production';
}

function getOrIssueOwnerSession(req: Request, res: Response): string {
  const cookies = parseCookies(req.headers.cookie);
  const existing = verifyOwnerToken(cookies[OWNER_COOKIE_NAME]);
  if (existing) return existing;

  const newOwnerId = `usr_${crypto.randomBytes(12).toString('base64url')}`;
  const signed = signOwnerId(newOwnerId);
  const cookieAttrs = isSecureRequest(req)
    ? `${OWNER_COOKIE_NAME}=${encodeURIComponent(signed)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=2592000`
    : `${OWNER_COOKIE_NAME}=${encodeURIComponent(signed)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`;
  res.setHeader('Set-Cookie', cookieAttrs);
  return newOwnerId;
}

function verifySameOriginOrHeader(req: Request): boolean {
  const customHeader = String(req.headers['x-requested-with'] || '');
  if (customHeader === 'LaoVoiceStudio') return true;

  const origin = req.headers.origin;
  if (!origin) return true; // Non-browser direct API/curl callers without browser cookies
  try {
    const parsedOrigin = new URL(origin);
    const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    return Boolean(expectedHost && parsedOrigin.host === expectedHost);
  } catch {
    return false;
  }
}

function loadClonedVoices(): any[] {
  try {
    if (fs.existsSync(CLONED_VOICES_FILE)) {
      const raw = fs.readFileSync(CLONED_VOICES_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    console.warn('Could not read cloned voices metadata file.');
  }
  return [];
}

function saveClonedVoices(voices: any[]): void {
  try {
    fs.writeFileSync(CLONED_VOICES_FILE, JSON.stringify(voices, null, 2), { encoding: 'utf-8', mode: 0o600 });
  } catch {
    console.warn('Could not persist cloned voices metadata file.');
  }
}

function resolveConfinedAudioPath(voiceId: string, ext: 'json' | 'b64' = 'json'): string | null {
  if (!STRICT_VOICE_ID_RE.test(voiceId)) return null;
  const resolved = path.resolve(CLONED_AUDIO_DIR, `${voiceId}.${ext}`);
  if (!resolved.startsWith(CLONED_AUDIO_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

function saveClonedAudioSample(voiceId: string, base64Audio: string, mimeType: string): boolean {
  try {
    const filePath = resolveConfinedAudioPath(voiceId, 'json');
    if (!filePath || !base64Audio) return false;
    if (!fs.existsSync(CLONED_AUDIO_DIR)) {
      fs.mkdirSync(CLONED_AUDIO_DIR, { recursive: true, mode: 0o700 });
    }
    const payload = JSON.stringify({ mimeType, audioBase64: base64Audio });
    fs.writeFileSync(filePath, payload, { encoding: 'utf-8', mode: 0o600 });
    return true;
  } catch {
    console.warn('Failed to store cloned audio reference sample.');
    return false;
  }
}

function readClonedAudioSample(voiceId: string): { audioBase64: string; mimeType: string } | null {
  const jsonPath = resolveConfinedAudioPath(voiceId, 'json');
  if (jsonPath && fs.existsSync(jsonPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
      if (parsed && typeof parsed.audioBase64 === 'string') {
        return {
          audioBase64: parsed.audioBase64,
          mimeType: typeof parsed.mimeType === 'string' ? parsed.mimeType : 'audio/wav',
        };
      }
    } catch {
      return null;
    }
  }
  // Legacy fallback for previously stored raw .b64 files
  const legacyPath = resolveConfinedAudioPath(voiceId, 'b64');
  if (legacyPath && fs.existsSync(legacyPath)) {
    try {
      const rawB64 = fs.readFileSync(legacyPath, 'utf-8').trim();
      const bytes = Buffer.from(rawB64, 'base64');
      const detected = detectAudioMimeFromBytes(bytes) || 'audio/webm';
      return { audioBase64: rawB64, mimeType: detected };
    } catch {
      return null;
    }
  }
  return null;
}

function deleteClonedAudioSample(voiceId: string): void {
  for (const ext of ['json', 'b64'] as const) {
    try {
      const filePath = resolveConfinedAudioPath(voiceId, ext);
      if (filePath && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      // ignore cleanup errors
    }
  }
}

function toPublicVoiceProfile(voice: any): any {
  if (!voice || typeof voice !== 'object') return voice;
  const { referenceAudioBase64, ownerId, ...rest } = voice;
  return {
    ...rest,
    isCloned: true,
    hasReferenceAudio: Boolean(voice.hasReferenceAudio || referenceAudioBase64),
  };
}

function sanitizeIncomingVoiceProfile(raw: any, ownerId: string): any | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' && STRICT_VOICE_ID_RE.test(raw.id) ? raw.id : null;
  if (!id) return null;

  const language = ALLOWED_LANGUAGES.includes(raw.language) ? raw.language : 'thai';
  const gender = ALLOWED_GENDERS.includes(raw.gender) ? raw.gender : 'male';
  const ageGroup = ALLOWED_AGE_GROUPS.includes(raw.ageGroup) ? raw.ageGroup : 'adult';
  const voiceName = ALLOWED_GEMINI_VOICES.includes(raw.voiceName) ? raw.voiceName : 'Puck';
  const nameLao = String(raw.nameLao || 'My Voice').trim().slice(0, 80);
  const nameEn = String(raw.nameEn || nameLao).trim().slice(0, 80);

  return {
    id,
    ownerId,
    language,
    nameLao,
    nameEn,
    gender,
    ageGroup,
    ageLabel: String(raw.ageLabel || '').slice(0, 60) || (gender === 'female' ? 'Cloned Female' : 'Cloned Male'),
    dialect: String(raw.dialect || 'standard').slice(0, 40),
    dialectLabel: String(raw.dialectLabel || 'Personal Clone').slice(0, 60),
    voiceName,
    badge: 'CLONED',
    description: String(raw.description || '').slice(0, 260),
    avatarColor: 'from-amber-400 via-rose-500 to-indigo-600',
    defaultPacing: ['slow', 'normal', 'fast'].includes(raw.defaultPacing) ? raw.defaultPacing : 'normal',
    defaultInstruction: String(raw.defaultInstruction || '').slice(0, 1000),
    previewIntroLao: String(raw.previewIntroLao || '').slice(0, 300),
    isCloned: true,
    hasReferenceAudio: Boolean(raw.hasReferenceAudio),
    referenceMimeType: typeof raw.referenceMimeType === 'string' ? raw.referenceMimeType.slice(0, 40) : undefined,
    sampleDurationSec: typeof raw.sampleDurationSec === 'number' && Number.isFinite(raw.sampleDurationSec) ? raw.sampleDurationSec : undefined,
    analysisMode: ['gemini-audio', 'profile-fallback', 'demo'].includes(raw.analysisMode) ? raw.analysisMode : 'demo',
    analysisSummary: typeof raw.analysisSummary === 'string' ? raw.analysisSummary.slice(0, 300) : undefined,
    sampleQuality: ['good', 'fair', 'noisy'].includes(raw.sampleQuality) ? raw.sampleQuality : undefined,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt.slice(0, 40) : new Date().toISOString(),
  };
}

/**
 * Analyze real user audio sample via Gemini multimodal audio understanding
 * to extract vocal timbre, pitch register, pacing, quality, and closest Gemini TTS persona.
 */
async function analyzeVoiceSampleWithGemini(params: {
  audioBase64: string;
  mimeType: string;
  name: string;
  language: string;
  gender: 'male' | 'female';
  ageGroup: string;
  accent: string;
  stylePrompt: string;
}): Promise<{
  voiceName: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr' | 'Aoede';
  pacing: 'slow' | 'normal' | 'fast';
  instruction: string;
  analysisSummary: string;
  sampleQuality: 'good' | 'fair' | 'noisy';
  analysisMode: 'gemini-audio' | 'profile-fallback';
}> {
  const defaultVoice: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr' | 'Aoede' =
    params.gender === 'female'
      ? params.ageGroup === 'child'
        ? 'Zephyr'
        : params.ageGroup === 'elderly'
        ? 'Aoede'
        : 'Kore'
      : params.ageGroup === 'child'
      ? 'Puck'
      : params.ageGroup === 'elderly'
      ? 'Charon'
      : 'Fenrir';

  const fallbackInstruction = `Voice Style Profile (${params.name}): ${params.gender} ${params.ageGroup} speaker, ${params.accent || 'standard'} accent. ${params.stylePrompt || 'Warm, clear articulation, steady natural storytelling cadence, and smooth breathing transitions.'}`;

  if (!process.env.GEMINI_API_KEY) {
    return {
      voiceName: defaultVoice,
      pacing: 'normal',
      instruction: fallbackInstruction,
      analysisSummary: 'Configured using manual speaker metadata (Gemini API key unavailable).',
      sampleQuality: 'fair',
      analysisMode: 'profile-fallback',
    };
  }

  try {
    const prompt = `Listen carefully to the attached voice recording and analyze the speaker's real vocal acoustics for Text-to-Speech voice design.
Speaker metadata provided by user:
- Display Name: ${params.name}
- Target Language: ${params.language} (accent/dialect: ${params.accent || 'standard'})
- User-indicated Gender: ${params.gender}, Age Group: ${params.ageGroup}
- User Style Notes: ${params.stylePrompt || 'None'}

Choose the SINGLE closest Gemini prebuilt base voice from:
- Female options: "Kore" (clear warm adult), "Aoede" (expressive smooth mature), "Zephyr" (bright youthful/light)
- Male options: "Fenrir" (resonant warm baritone), "Charon" (deep calm mature), "Puck" (lively energetic youthful)

Respond strictly as JSON with keys:
{
  "recommendedBaseVoice": "Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr" | "Aoede",
  "recommendedPacing": "slow" | "normal" | "fast",
  "sampleQuality": "good" | "fair" | "noisy",
  "analysisSummary": "Concise 1-sentence factual description of pitch register, warmth, speaking pace, and clarity heard in the recording (max 180 chars).",
  "voiceStylePrompt": "Detailed TTS style directive (max 420 chars) describing timbre, pitch inflection, articulation, cadence, and accent to closely match this speaker."
}`;

    const response = await callGeminiTextWithFallback({
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType: params.mimeType,
                data: params.audioBase64,
              },
            },
            { text: prompt },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
      },
    });

    const rawText = response?.text || '';
    const parsed = JSON.parse(rawText);

    const matchedVoice = ALLOWED_GEMINI_VOICES.includes(parsed.recommendedBaseVoice)
      ? (parsed.recommendedBaseVoice as 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr' | 'Aoede')
      : defaultVoice;
    const matchedPacing: 'slow' | 'normal' | 'fast' = ['slow', 'normal', 'fast'].includes(parsed.recommendedPacing)
      ? parsed.recommendedPacing
      : 'normal';
    const quality: 'good' | 'fair' | 'noisy' = ['good', 'fair', 'noisy'].includes(parsed.sampleQuality)
      ? parsed.sampleQuality
      : 'good';
    const summary =
      typeof parsed.analysisSummary === 'string' && parsed.analysisSummary.trim()
        ? parsed.analysisSummary.trim().slice(0, 240)
        : `Analyzed ${params.gender} ${params.ageGroup} voice matched to ${matchedVoice}.`;
    const styleDirective =
      typeof parsed.voiceStylePrompt === 'string' && parsed.voiceStylePrompt.trim()
        ? `${parsed.voiceStylePrompt.trim().slice(0, 500)}${params.stylePrompt ? ` Additional user direction: ${params.stylePrompt}` : ''}`
        : fallbackInstruction;

    return {
      voiceName: matchedVoice,
      pacing: matchedPacing,
      instruction: styleDirective,
      analysisSummary: summary,
      sampleQuality: quality,
      analysisMode: 'gemini-audio',
    };
  } catch {
    return {
      voiceName: defaultVoice,
      pacing: 'normal',
      instruction: fallbackInstruction,
      analysisSummary: 'Audio sample validated & stored; matched using speaker profile fallback (audio analysis temporarily unavailable).',
      sampleQuality: 'fair',
      analysisMode: 'profile-fallback',
    };
  }
}

/**
 * Get all persisted cloned voices scoped to the current owner session
 */
app.get('/api/tts/cloned-voices', (req: Request, res: Response) => {
  const ownerId = getOrIssueOwnerSession(req, res);
  const allVoices = loadClonedVoices();
  const ownedVoices = allVoices
    .filter((v) => v && v.ownerId === ownerId)
    .map(toPublicVoiceProfile);
  res.json({ voices: ownedVoices });
});

/**
 * Save or upsert a cloned voice profile (e.g., Demo clone or profile update) scoped to owner
 */
app.post('/api/tts/cloned-voices', (req: Request, res: Response) => {
  if (!verifySameOriginOrHeader(req)) {
    return res.status(403).json({ error: 'Cross-origin request rejected' });
  }

  try {
    const ownerId = getOrIssueOwnerSession(req, res);
    const rawVoice = req.body?.voice || req.body;
    const cleanProfile = sanitizeIncomingVoiceProfile(rawVoice, ownerId);
    if (!cleanProfile) {
      return res.status(400).json({ error: 'Invalid voice profile payload or ID format' });
    }

    const existing = loadClonedVoices();
    const conflictingOwner = existing.find((v) => v.id === cleanProfile.id && v.ownerId && v.ownerId !== ownerId);
    if (conflictingOwner) {
      return res.status(403).json({ error: 'You do not have permission to modify this voice profile' });
    }

    const ownerCount = existing.filter((v) => v.ownerId === ownerId && v.id !== cleanProfile.id).length;
    if (ownerCount >= VOICE_CLONE_LIMITS.MAX_CLONED_VOICES_PER_USER) {
      return res.status(400).json({
        error: `Maximum of ${VOICE_CLONE_LIMITS.MAX_CLONED_VOICES_PER_USER} saved cloned voices reached. Please delete an older voice first.`,
      });
    }

    const existingOwn = existing.find((v) => v.id === cleanProfile.id && v.ownerId === ownerId);
    const mergedProfile = {
      ...cleanProfile,
      hasReferenceAudio: Boolean(cleanProfile.hasReferenceAudio || existingOwn?.hasReferenceAudio),
      referenceMimeType: cleanProfile.referenceMimeType || existingOwn?.referenceMimeType,
    };

    const updated = [mergedProfile, ...existing.filter((v) => v.id !== mergedProfile.id)];
    saveClonedVoices(updated);

    const publicOwned = updated.filter((v) => v.ownerId === ownerId).map(toPublicVoiceProfile);
    return res.json({ success: true, voice: toPublicVoiceProfile(mergedProfile), voices: publicOwned });
  } catch {
    return res.status(500).json({ error: 'Failed to save cloned voice profile' });
  }
});

/**
 * Get private reference audio sample for an owned cloned voice
 */
app.get('/api/tts/cloned-voices/:id/audio', (req: Request, res: Response) => {
  const ownerId = getOrIssueOwnerSession(req, res);
  const voiceId = String(req.params.id || '');
  if (!STRICT_VOICE_ID_RE.test(voiceId)) {
    return res.status(400).json({ error: 'Invalid voice ID' });
  }

  const record = loadClonedVoices().find((v) => v.id === voiceId);
  if (!record || record.ownerId !== ownerId) {
    return res.status(404).json({ error: 'Reference audio not found' });
  }

  const sample = readClonedAudioSample(voiceId);
  if (!sample) {
    return res.status(404).json({ error: 'Reference audio not found' });
  }

  res.setHeader('Cache-Control', 'private, no-store');
  return res.json({ audioBase64: sample.audioBase64, mimeType: sample.mimeType });
});

/**
 * Delete a cloned voice and its private reference audio (owner-verified)
 */
app.delete('/api/tts/cloned-voices/:id', (req: Request, res: Response) => {
  if (!verifySameOriginOrHeader(req)) {
    return res.status(403).json({ error: 'Cross-origin request rejected' });
  }

  const ownerId = getOrIssueOwnerSession(req, res);
  const targetId = String(req.params.id || '');
  if (!STRICT_VOICE_ID_RE.test(targetId)) {
    return res.status(400).json({ error: 'Invalid voice ID' });
  }

  const existing = loadClonedVoices();
  const target = existing.find((v) => v.id === targetId);
  if (!target) {
    return res.status(404).json({ error: 'Cloned voice not found' });
  }
  if (target.ownerId !== ownerId) {
    return res.status(403).json({ error: 'You do not have permission to delete this voice' });
  }

  const updated = existing.filter((v) => v.id !== targetId);
  saveClonedVoices(updated);
  deleteClonedAudioSample(targetId);

  const publicOwned = updated.filter((v) => v.ownerId === ownerId).map(toPublicVoiceProfile);
  return res.json({ success: true, voices: publicOwned });
});

/**
 * AI Voice Profile Cloning (Gemini Multimodal Audio Analysis + Voice Design)
 * Strictly validates audio magic bytes, size, duration, metadata, and consent,
 * analyzes vocal traits with Gemini multimodal audio understanding,
 * and saves the profile & private reference sample scoped to the current owner.
 */
app.post('/api/tts/clone-voice', async (req: Request, res: Response) => {
  if (!verifySameOriginOrHeader(req)) {
    return res.status(403).json({ error: 'Cross-origin request rejected' });
  }

  try {
    const ownerId = getOrIssueOwnerSession(req, res);
    const {
      name = '',
      language = 'thai',
      gender = 'male',
      ageGroup = 'adult',
      accent = 'standard',
      stylePrompt = '',
      audioBase64,
      sampleDurationSec,
      consentConfirmed = false,
    } = req.body || {};

    // 1. Validate metadata & consent
    const metaErr = validateVoiceCloneMetadata({
      name,
      language,
      gender,
      ageGroup,
      stylePrompt,
      consentConfirmed,
    });
    if (metaErr) {
      return res.status(400).json({ error: metaErr.message, code: metaErr.code });
    }

    // 2. Validate raw base64 audio payload
    if (!audioBase64 || typeof audioBase64 !== 'string') {
      return res.status(400).json({
        error: 'Please record or upload a valid audio sample before creating a cloned voice.',
        code: 'MISSING_AUDIO',
      });
    }

    const strippedBase64 = audioBase64.includes(',')
      ? audioBase64.slice(audioBase64.indexOf(',') + 1).trim()
      : audioBase64.trim();

    if (!strippedBase64 || !/^[A-Za-z0-9+/=\s]+$/.test(strippedBase64)) {
      return res.status(400).json({
        error: 'Audio data is malformed. Please re-record or upload a valid audio file.',
        code: 'UNSUPPORTED_FORMAT',
      });
    }

    const audioBuffer = Buffer.from(strippedBase64, 'base64');
    const detectedMime = detectAudioMimeFromBytes(audioBuffer);
    if (!detectedMime) {
      return res.status(400).json({
        error: 'Unsupported or corrupted audio file. Please upload WAV, MP3, M4A, OGG, WebM, or FLAC audio.',
        code: 'UNSUPPORTED_FORMAT',
      });
    }

    // 3. Measure duration (exact for WAV, client-measured fallback for compressed formats)
    const wavDuration = extractWavDurationSec(audioBuffer);
    const clientDuration =
      typeof sampleDurationSec === 'number' && Number.isFinite(sampleDurationSec) && sampleDurationSec > 0
        ? Math.round(sampleDurationSec * 10) / 10
        : null;
    const effectiveDurationSec = wavDuration ?? clientDuration;

    const audioErr = validateAudioSampleSizeAndDuration({
      byteLength: audioBuffer.length,
      durationSec: effectiveDurationSec,
    });
    if (audioErr) {
      return res.status(400).json({ error: audioErr.message, code: audioErr.code });
    }

    // 4. Enforce per-owner vault capacity
    const existingVoices = loadClonedVoices();
    const ownerVoicesCount = existingVoices.filter((v) => v.ownerId === ownerId).length;
    if (ownerVoicesCount >= VOICE_CLONE_LIMITS.MAX_CLONED_VOICES_PER_USER) {
      return res.status(400).json({
        error: `Maximum of ${VOICE_CLONE_LIMITS.MAX_CLONED_VOICES_PER_USER} saved cloned voices reached. Delete an unused voice to create a new one.`,
        code: 'LIMIT_REACHED',
      });
    }

    const trimmedName = String(name).trim().slice(0, VOICE_CLONE_LIMITS.MAX_NAME_LENGTH);
    const cleanStylePrompt = String(stylePrompt || '').trim().slice(0, VOICE_CLONE_LIMITS.MAX_STYLE_NOTE_LENGTH);
    const cleanAccent = String(accent || 'standard').trim().slice(0, 40);

    // 5. Real Gemini multimodal audio analysis
    const analysis = await analyzeVoiceSampleWithGemini({
      audioBase64: strippedBase64,
      mimeType: detectedMime,
      name: trimmedName,
      language,
      gender,
      ageGroup,
      accent: cleanAccent,
      stylePrompt: cleanStylePrompt,
    });

    const newVoiceId = `clone_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const savedAudio = saveClonedAudioSample(newVoiceId, strippedBase64, detectedMime);

    const previewIntroByLang =
      language === 'lao'
        ? `ສະບາຍດີ! ຂ້ອຍແມ່ນ ${trimmedName} ສຽງໂຄລນ AI ສ່ວນຕົວ.`
        : language === 'english'
        ? `Hello! I am ${trimmedName}, your personalized AI voice profile.`
        : `สวัสดีครับ/ค่ะ นี่คือ ${trimmedName} เสียงโคลน AI ประจำตัวของคุณ`;

    const clonedVoiceProfile = {
      id: newVoiceId,
      ownerId,
      language,
      nameLao: trimmedName,
      nameEn: trimmedName,
      gender,
      ageGroup,
      ageLabel:
        language === 'english'
          ? `${gender === 'female' ? 'Female' : 'Male'} · ${ageGroup}`
          : gender === 'female'
          ? 'ສຽງຍິງໂຄລນ / หญิง'
          : 'ສຽງຊາຍໂຄລນ / ชาย',
      dialect: cleanAccent,
      dialectLabel: cleanAccent === 'isan' ? 'Isan / อีสาน' : 'Personal Voice Profile',
      voiceName: analysis.voiceName,
      badge: 'CLONED',
      description: analysis.analysisSummary,
      avatarColor: 'from-amber-400 via-rose-500 to-indigo-600',
      defaultPacing: analysis.pacing,
      defaultInstruction: analysis.instruction,
      previewIntroLao: previewIntroByLang,
      isCloned: true,
      hasReferenceAudio: savedAudio,
      referenceMimeType: detectedMime,
      sampleDurationSec: effectiveDurationSec ?? undefined,
      analysisMode: analysis.analysisMode,
      analysisSummary: analysis.analysisSummary,
      sampleQuality: analysis.sampleQuality,
      createdAt: new Date().toISOString(),
    };

    saveClonedVoices([clonedVoiceProfile, ...existingVoices]);

    return res.json({
      success: true,
      clonedVoice: toPublicVoiceProfile(clonedVoiceProfile),
      sampleDurationSec: effectiveDurationSec,
      detectedMimeType: detectedMime,
      analysisMode: analysis.analysisMode,
      analysisSummary: analysis.analysisSummary,
      sampleQuality: analysis.sampleQuality,
      message:
        analysis.analysisMode === 'gemini-audio'
          ? 'Audio sample analyzed with Gemini and saved to your voice vault.'
          : 'Audio sample validated and saved using profile calibration.',
    });
  } catch {
    console.error('Voice clone processing failed.');
    return res.status(500).json({
      error: 'Unable to process voice sample right now. Please try again.',
    });
  }
});

/**
 * Smart Text Filter, Pronunciation Inspector, & Long-Text Splitter
 * Detects unpronounceable/inappropriate words, offers substitutions,
 * and partitions long manuscripts into multi-second or multi-minute timeline cues.
 */
app.post('/api/tts/filter-inspect', async (req: Request, res: Response) => {
  try {
    const {
      rawText,
      targetDurationMode = 'medium', // 'short' (3-5s), 'medium' (7-10s), 'long' (15-20s), 'paragraph'
      filterProfanity = true,
      convertForeignWords = true,
      convertSymbols = true,
      removeUnreadableTokens = true,
    } = req.body;

    if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
      return res.status(400).json({ error: 'ກະລຸນາປ້ອນຂໍ້ຄວາມເພື່ອທຳການກັ່ນຕອງ' });
    }

    const systemInstruction = `You are an expert Lao linguistic editor, pronunciation inspector, and speech producer for Text-to-Speech (ພາສາລາວ).
The user provides a text (article, news, tech report, speech script).

Your duties:
1. INSPECT & FILTER UNPRONOUNCEABLE WORDS & TOKENS:
   - Lao TTS engines struggle with or cannot pronounce raw English names, Latin acronyms, tech jargon, bullet symbols, emojis, and unreadable punctuation.
   - You MUST identify and transcribe all such tokens into native Lao phonetics (ຄຳອ່ານພາສາລາວ) so the speech engine sounds 100% natural and fluid:
     * Proper Names & Companies: e.g. "Charles Schwab" -> "ຊາລສ໌ ຊວາບ", "Jamie Dimon" -> "ເຈມີ່ ໄດມ່ອນ", "JPMorgan" -> "ເຈພີ ມໍແກນ", "Meta" -> "ເມຕ້າ", "Muse" -> "ມິວສ໌", "Charley" -> "ຊາລີ", "Arnfar" -> "ອານຟາ", "Microsoft" -> "ໄມໂຄຣຊັອບ", "Google" -> "ກູເກິ້ນ", "Apple" -> "ແອບເປີ້ນ".
     * Tech Terms & Acronyms: e.g. "AI" / "AI agent" -> "ເອໄອ" / "ເອໄອ ເອເຈັ້ນ", "CEO" -> "ຊີອີໂອ", "MCP" -> "ເອັມຊີພີ", "rogue agent" -> "ໂຣກ ເອເຈັ້ນ", "Cloud" -> "ຄລາວ", "Online" -> "ອອນລາຍ", "App" -> "ແອັບ".
     * Emojis: e.g. "🏦", "🚀", "💡", "👉" -> Remove them (action: "remove") as Lao TTS cannot pronounce emoji pictograms.
     * Bullet Symbols: e.g. "•", "▪", "—" -> Replace with clean spoken transition (e.g. "ຂໍ້ທຳອິດ", "ຂໍ້ຕໍ່ມາ", or simply remove).
     * Symbols & Numbers: e.g. "%" -> "ເປີເຊັນ", "$" -> "ໂດລາ", "&" -> "ແລະ", "@" -> "ແອັດ", "#" -> "ແຮຊແທັກ".
     * Colons & Quotes: e.g. replace awkward colons with natural spaces.
     * Profanity / inappropriate words: flag and replace with polite terms or mark for removal.

2. RETURN FLAGGED ITEMS:
   - For every flagged token, return:
     {
       "id": "flag-1",
       "original": string,
       "suggested": string (Lao phonetic pronunciation or replacement),
       "reason": string (Explanation in Lao, e.g. "ຊື່ສະເພາະພາສາອັງກິດ - ປ່ຽນເປັນຄຳອ່ານລາວ", "ສັນຍະລັກ Emoji - ຕັດອອກເພື່ອບໍ່ໃຫ້ສຽງສະດຸດ"),
       "action": "replace" | "remove" | "caution"
     }

3. SMART TIMELINE SPLITTER (MULTIPLE SECONDS / MINUTES):
   - Partition the text into chronological cues according to targetDurationMode:
     - 'short': ~3 to 5 seconds per cue (~10-18 syllables) - suitable for Reels/TikTok
     - 'medium': ~7 to 10 seconds per cue (~25-35 syllables) - suitable for news, video voiceover
     - 'long': ~15 to 25 seconds per cue (~50-80 syllables) - suitable for stories, podcasts, multi-minute audiobooks
     - 'paragraph': split by natural semantic sentence and topic pauses
   - Calculate chronological startSec and endSec for each cue (average Lao rate: ~3.3 syllables/sec, plus 0.2s breathing pause between cues).
   - Format total duration into total seconds and human readable Lao string (e.g., "2 ນາທີ 35 ວິນາທີ").

Return valid JSON with schema:
{
  "totalCharacters": number,
  "totalEstimatedSec": number,
  "humanDuration": string,
  "totalCues": number,
  "flaggedItems": [
    {
      "id": "item-1",
      "original": "AI",
      "suggested": "ເອໄອ",
      "reason": "ຕົວຫຍໍ້ພາສາອັງກິດ - ປ່ຽນເປັນຄຳອ່ານລາວເພື່ອໃຫ້ສຽງເວົ້າຊັດເຈນ",
      "action": "replace"
    }
  ],
  "cleanedFullScript": "string with all replacements applied",
  "timelineCues": [
    {
      "startSec": 0,
      "endSec": 5.2,
      "text": "Lao text segment",
      "emotion": "natural",
      "pacingNote": "cadence note"
    }
  ]
}`;

    const prompt = `Inspect, filter, and partition this long Lao text:
Target Duration Mode: ${targetDurationMode}
Filter Options:
- Filter Profanity: ${filterProfanity}
- Convert Foreign Words: ${convertForeignWords}
- Convert Symbols: ${convertSymbols}
- Remove Unreadable Tokens: ${removeUnreadableTokens}

Source Text:
"""${rawText}"""`;

    try {
      const result = await callGeminiTextWithFallback({
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
        },
      });

      const parsed = JSON.parse(result.text || '{}');
      if (parsed && Array.isArray(parsed.timelineCues) && parsed.timelineCues.length > 0) {
        parsed.timelineCues = parsed.timelineCues.map((c: any) => ({
          ...c,
          text: sanitizeTextForTts(c.text || ''),
        }));
        return res.json(parsed);
      }
      throw new Error('LLM output format fallback');
    } catch (llmError: any) {
      const fallbackResult = fallbackLocalFilterAndSplit(rawText, targetDurationMode);
      return res.json(fallbackResult);
    }
  } catch (error: any) {
    const fallbackResult = fallbackLocalFilterAndSplit(req.body?.rawText || '', req.body?.targetDurationMode || 'medium');
    return res.json(fallbackResult);
  }
});

/**
 * Robust Local Lao Script Optimizer Fallback
 */
function fallbackLocalScriptOptimizer(
  rawScript: string,
  targetStyle: string = 'conversational',
  targetDurationSec: number = 0
) {
  const cleanedInput = sanitizeTextForTts(rawScript);
  const rawSegments = cleanedInput
    .split(/\n+|(?<=[.!?؟\u0EAF])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const conversationalParticles = ['ເດີ', 'ນໍ', 'ເນາະ', 'ແທ້ໆ', 'ໂດຍ'];
  const optimizedCues: Array<{
    startSec: number;
    endSec: number;
    speaker: string;
    text: string;
    emotion: string;
    pacingNote: string;
  }> = [];

  let currentStart = 0;
  const processedSegments: string[] = [];

  rawSegments.forEach((seg, idx) => {
    let cleanSeg = sanitizeTextForTts(seg);
    if (targetStyle === 'conversational' && !/[!?.\u0EAF]/.test(cleanSeg) && !cleanSeg.endsWith('ເດີ') && !cleanSeg.endsWith('ເຈົ້າ')) {
      const particle = conversationalParticles[idx % conversationalParticles.length];
      if (idx === 0) {
        cleanSeg = `${cleanSeg} ${particle}`;
      }
    }

    const consonants = (cleanSeg.match(/[\u0E81-\u0EAE]/g) || []).length;
    const syllables = Math.max(1, Math.round(consonants * 0.75));
    const duration = Math.max(2.2, Math.round((syllables / 3.4 + 0.3) * 10) / 10);
    const startSec = Math.round(currentStart * 10) / 10;
    const endSec = Math.round((startSec + duration) * 10) / 10;
    currentStart = Math.round((endSec + 0.18) * 100) / 100;

    processedSegments.push(cleanSeg);

    optimizedCues.push({
      startSec,
      endSec,
      speaker: 'Speaker 1',
      text: cleanSeg,
      emotion: targetStyle === 'excited' ? 'enthusiastic' : targetStyle === 'formal' ? 'formal' : 'friendly',
      pacingNote: 'ເຊື່ອມຕໍ່ສຽງລະຫວ່າງວັກຢ່າງລື່ນໄຫຼ (Seamless transition)',
    });
  });

  return {
    optimizedScript: processedSegments.join(' '),
    nativePointers: [
      'ເພີ່ມຄຳລົງທ້າຍພາສາລາວ (ເດີ, ນໍ, ໂດຍ) ເພື່ອໃຫ້ສຽງຟັງເປັນກັນເອງ',
      'ເຊື່ອມຕໍ່ຈັງຫວະລະຫວ່າງວັກດ້ວຍ S-Curve Fade ປາສະຈາກສຽງລົບກວນ',
      'ກຳນົດທາມລາຍວິນາທີທີ່ເໝາະສົມກັບຈຳນວນພະຍາງພາສາລາວ',
    ],
    recommendedAiInstruction: `ເວົ້າພາສາລາວສຳນຽງພື້ນເມືອງ ດ້ວຍນ້ຳສຽງ${targetStyle === 'formal' ? 'ທາງການ' : 'ອົບອຸ່ນ ແລະ ເປັນກັນເອງ'}, ເຊື່ອມຕໍ່ແຕ່ລະວັກຢ່າງລື່ນໄຫຼບໍ່ໃຫ້ສະດຸດ`,
    timelineCues: optimizedCues,
  };
}

/**
 * Robust Local Lao Linguistic & Pronunciation Filter Fallback
 */
function fallbackLocalFilterAndSplit(
  rawText: string,
  targetDurationMode: 'short' | 'medium' | 'long' | 'paragraph' = 'medium'
) {
  const dictionary: Array<{ pattern: RegExp; replacement: string; reason: string; action: 'replace' | 'remove' }> = [
    { pattern: /\bAI\s+agent\b/gi, replacement: 'ເອໄອ ເອເຈັ້ນ', reason: 'ຄຳສັບເທັກໂນໂລຊີ AI agent - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /\brogue\s+agent\b/gi, replacement: 'ໂຣກ ເອເຈັ້ນ', reason: 'ສັບເຕັກນິກ rogue agent - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /\bCharles\s+Schwab\b/gi, replacement: 'ຊາລສ໌ ຊວາບ', reason: 'ຊື່ສະເພາະ Charles Schwab - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /\bSchwab\b/gi, replacement: 'ຊວາບ', reason: 'ຊື່ທະນາຄານ Schwab - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /\bJamie\s+Dimon\b/gi, replacement: 'ເຈມີ່ ໄດມ່ອນ', reason: 'ຊື່ບຸກຄົນ Jamie Dimon - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /\bJPMorgan\b/gi, replacement: 'ເຈພີ ມໍແກນ', reason: 'ຊື່ທະນາຄານ JPMorgan - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /\bMeta\b/gi, replacement: 'ເມຕ້າ', reason: 'ຊື່ບໍລິສັດ Meta - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /\bMuse\b/gi, replacement: 'ມິວສ໌', reason: 'ຊື່ໂມເດວ Muse - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /\bCharley\b/gi, replacement: 'ຊາລີ', reason: 'ຊື່ຜູ້ຊ່ວຍ Charley - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /\bArnfar\b/gi, replacement: 'ອານຟາ', reason: 'ຊື່ຊ່ອງ Arnfar - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /\bCEO\b/gi, replacement: 'ຊີອີໂອ', reason: 'ຕົວຫຍໍ້ CEO - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /\bMCP\b/gi, replacement: 'ເອັມຊີພີ', reason: 'ຕົວຫຍໍ້ MCP - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /\bAI\b/gi, replacement: 'ເອໄອ', reason: 'ຕົວຫຍໍ້ AI - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /\bTikTok\b/gi, replacement: 'ຕິກຕອກ', reason: 'ຊື່ແອັບ TikTok - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /\bFacebook\b/gi, replacement: 'ເຟສບຸກ', reason: 'ຊື່ແອັບ Facebook - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /\bSmart\s*Phone\b/gi, replacement: 'ສະມາດໂຟນ', reason: 'ຄຳສັບ Smart Phone - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /\bCloud\b/gi, replacement: 'ຄລາວ', reason: 'ຄຳສັບ Cloud - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /\bonline\b/gi, replacement: 'ອອນລາຍ', reason: 'ຄຳສັບ Online - ປ່ຽນເປັນຄຳອ່ານລາວ', action: 'replace' },
    { pattern: /%/g, replacement: ' ເປີເຊັນ ', reason: 'ສັນຍະລັກເປີເຊັນ - ປ່ຽນເປັນຄຳເວົ້າ', action: 'replace' },
    { pattern: /\$/g, replacement: ' ໂດລາ ', reason: 'ສັນຍະລັກສະກຸນເງິນ - ປ່ຽນເປັນຄຳເວົ້າ', action: 'replace' },
    { pattern: /&/g, replacement: ' ແລະ ', reason: 'ສັນຍະລັກ & - ປ່ຽນເປັນຄຳວ່າ ແລະ', action: 'replace' },
    { pattern: /•\s*/g, replacement: '', reason: 'ສັນຍະລັກຫົວຂໍ້ • - ຕັດອອກເພື່ອຄວາມລື່ນໄຫຼ', action: 'remove' },
    { pattern: /[\uD83C-\uDBFF\uDC00-\uDFFF]+/g, replacement: '', reason: 'ສັນຍະລັກ Emoji - ຕັດອອກເພາະ TTS ອ່ານບໍ່ໄດ້', action: 'remove' },
  ];

  let cleaned = sanitizeTextForTts(rawText);
  const flaggedItems: any[] = [];
  let flagIdx = 1;

  for (const item of dictionary) {
    const matches = cleaned.match(item.pattern);
    if (matches && matches.length > 0) {
      flaggedItems.push({
        id: `flag-${flagIdx++}`,
        original: matches[0],
        suggested: item.replacement.trim(),
        reason: item.reason,
        action: item.action,
      });
      cleaned = cleaned.replace(item.pattern, item.replacement);
    }
  }

  // Partition into sentences / segments
  const rawSegments = cleaned
    .split(/\n+|(?<=[.!?؟\u0EAF])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const maxChars =
    targetDurationMode === 'short'
      ? 55
      : targetDurationMode === 'long'
      ? 180
      : targetDurationMode === 'paragraph'
      ? 260
      : 100;

  const grouped: string[] = [];
  let buffer = '';

  for (const seg of rawSegments) {
    if (!buffer) {
      buffer = seg;
    } else if (buffer.length + seg.length <= maxChars) {
      buffer += ' ' + seg;
    } else {
      grouped.push(buffer);
      buffer = seg;
    }
  }
  if (buffer) grouped.push(buffer);

  let currentStart = 0;
  const timelineCues = grouped.map((text) => {
    const consonants = (text.match(/[\u0E81-\u0EAE]/g) || []).length;
    const syllables = Math.max(1, Math.round(consonants * 0.75));
    const duration = Math.max(2.0, Math.round((syllables / 3.3 + 0.3) * 10) / 10);
    const startSec = Math.round(currentStart * 10) / 10;
    const endSec = Math.round((startSec + duration) * 10) / 10;
    currentStart = Math.round((endSec + 0.18) * 100) / 100;

    return {
      startSec,
      endSec,
      text,
      emotion: 'natural',
      pacingNote: 'ລື່ນໄຫຼທຳມະຊາດ',
    };
  });

  const totalEstimatedSec = Math.round(currentStart * 10) / 10;
  const minutes = Math.floor(totalEstimatedSec / 60);
  const seconds = Math.round(totalEstimatedSec % 60);
  const humanDuration =
    minutes > 0 ? `${minutes} ນາທີ ${seconds} ວິນາທີ` : `${seconds} ວິນາທີ`;

  return {
    totalCharacters: rawText.length,
    totalEstimatedSec,
    humanDuration,
    totalCues: timelineCues.length,
    flaggedItems,
    cleanedFullScript: cleaned,
    timelineCues,
  };
}

/**
 * Pre-Flight 100% TTS Compatibility Verification
 * Automatically inspects text before speaking.
 * Transliterates foreign words, and if any unpronounceable token is removed,
 * it replaces it with analogous contextual reference information.
 */
app.post('/api/tts/preflight-verify', async (req: Request, res: Response) => {
  try {
    const { text, cues } = req.body;

    const rawSource = text || (Array.isArray(cues) ? cues.map((c: any) => c.text).join('\n') : '');
    const sourceText = sanitizeTextForTts(rawSource);

    if (!sourceText || !sourceText.trim()) {
      return res.json({ isClean: true, totalIssues: 0, issues: [], convertedText: '', convertedCues: cues || [] });
    }

    // Quick regex check if sanitized text contains foreign alphabet, emojis, bullets, or symbols
    const hasForeignChars = /[A-Za-z]/.test(sourceText);
    const hasEmojis = /[\uD83C-\uDBFF\uDC00-\uDFFF]/.test(sourceText);
    const hasSymbols = /[%$&@#•*]/.test(sourceText);
    const hasUrls = /(https?:\/\/[^\s]+|www\.[^\s]+)/.test(sourceText);

    if (!hasForeignChars && !hasEmojis && !hasSymbols && !hasUrls) {
      return res.json({
        isClean: true,
        totalIssues: 0,
        issues: [],
        convertedText: text || '',
        convertedCues: cues || [],
      });
    }

    // Detailed verification using Gemini LLM with local fallback
    const systemInstruction = `You are an expert Lao linguistic editor and pre-speech verification gate for Lao Text-to-Speech (TTS).
Your objective: Verify and transform text into 100% natural, pronounceable Lao.
CRITICAL USER RULE:
1. Every foreign word (names, acronyms, software, terms) MUST be transliterated into natural Lao phonetics (e.g. Charles Schwab -> ຊາລສ໌ ຊວາບ, AI agent -> ເອໄອ ເອເຈັ້ນ, CEO -> ຊີອີໂອ).
2. ANY token that cannot be spoken (such as URLs, emojis, broken code) MUST BE SEPARATED.
3. IF YOU DELETE/REMOVE an unreadable token (like a URL or code), YOU MUST FIND AND INSERT ANALOGOUS CONTEXTUAL REFERENCE INFORMATION in Lao so the listener still understands what it refers to (e.g. replace 'www.laotech.la' with 'ເວັບໄຊ ຂອງ ລາວເທັກ' with reason: 'ທີ່ຢູ່ເວັບໄຊອ່ານຍາກ - ອ້າງອີງເປັນ ເວັບໄຊຂອງລາວເທັກ ເພື່ອໃຫ້ຜູ້ຟັງເຂົ້າໃຈງ່າຍ').

Return JSON:
{
  "totalIssues": number,
  "issues": [
    {
      "id": "iss-1",
      "original": "token",
      "replacement": "Lao phonetic or contextual reference",
      "type": "transliterate" | "contextual_reference" | "symbol_clean",
      "reason": "Clear explanation of why it was changed and the contextual reference used"
    }
  ],
  "convertedText": "string with all conversions applied",
  "convertedCues": [
    {
      "id": "cue id if cues provided",
      "text": "converted Lao text segment"
    }
  ]
}`;

    try {
      const prompt = `Pre-flight verify and convert this text for 100% Lao TTS compatibility:
${text ? `Single Text:\n"""${text}"""` : `Timeline Cues:\n${JSON.stringify(cues)}`}`;

      const result = await callGeminiTextWithFallback({
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
        },
      });

      const parsed = JSON.parse(result.text || '{}');
      if (parsed && Array.isArray(parsed.issues)) {
        return res.json({
          isClean: parsed.issues.length === 0,
          totalIssues: parsed.issues.length,
          issues: parsed.issues,
          convertedText: parsed.convertedText || text,
          convertedCues: parsed.convertedCues || cues,
        });
      }
      throw new Error('LLM preflight fallback');
    } catch (llmErr: any) {
      // Local fallback with contextual references
      const localVerification = localPreflightVerify(text, cues);
      return res.json(localVerification);
    }
  } catch (error: any) {
    const localVerification = localPreflightVerify(req.body?.text, req.body?.cues);
    return res.json(localVerification);
  }
});

function localPreflightVerify(text?: string, cues?: any[]) {
  const dictionary: Array<{
    pattern: RegExp;
    replacement: string;
    reason: string;
    type: 'transliterate' | 'contextual_reference' | 'symbol_clean';
  }> = [
    { pattern: /\bAI\s+agent\b/gi, replacement: 'ເອໄອ ເອເຈັ້ນ', reason: 'ຄຳສັບເທັກໂນໂລຊີ AI agent - ປ່ຽນເປັນຄຳອ່ານລາວ 100%', type: 'transliterate' },
    { pattern: /\brogue\s+agent\b/gi, replacement: 'ໂຣກ ເອເຈັ້ນ', reason: 'ສັບເຕັກນິກ rogue agent - ປ່ຽນເປັນຄຳອ່ານລາວ', type: 'transliterate' },
    { pattern: /\bCharles\s+Schwab\b/gi, replacement: 'ຊາລສ໌ ຊວາບ', reason: 'ຊື່ສະເພາະ Charles Schwab - ປ່ຽນເປັນຄຳອ່ານລາວ', type: 'transliterate' },
    { pattern: /\bSchwab\b/gi, replacement: 'ຊວາບ', reason: 'ຊື່ທະນາຄານ Schwab - ປ່ຽນເປັນຄຳອ່ານລາວ', type: 'transliterate' },
    { pattern: /\bJamie\s+Dimon\b/gi, replacement: 'ເຈມີ່ ໄດມ່ອນ', reason: 'ຊື່ບຸກຄົນ Jamie Dimon - ປ່ຽນເປັນຄຳອ່ານລາວ', type: 'transliterate' },
    { pattern: /\bJPMorgan\b/gi, replacement: 'ເຈພີ ມໍແກນ', reason: 'ຊື່ສະຖາບັນການເງິນ JPMorgan - ປ່ຽນເປັນຄຳອ່ານລາວ', type: 'transliterate' },
    { pattern: /\bMeta\b/gi, replacement: 'ເມຕ້າ', reason: 'ຊື່ບໍລິສັດ Meta - ປ່ຽນເປັນຄຳອ່ານລາວ', type: 'transliterate' },
    { pattern: /\bMuse\b/gi, replacement: 'ມິວສ໌', reason: 'ຊື່ໂມເດວ Muse - ປ່ຽນເປັນຄຳອ່ານລາວ', type: 'transliterate' },
    { pattern: /\bCharley\b/gi, replacement: 'ຊາລີ', reason: 'ຊື່ຜູ້ຊ່ວຍ Charley - ປ່ຽນເປັນຄຳອ່ານລາວ', type: 'transliterate' },
    { pattern: /\bArnfar\b/gi, replacement: 'ອານຟາ', reason: 'ຊື່ຊ່ອງ Arnfar - ປ່ຽນເປັນຄຳອ່ານລາວ', type: 'transliterate' },
    { pattern: /\bCEO\b/gi, replacement: 'ຊີອີໂອ', reason: 'ຕົວຫຍໍ້ CEO - ປ່ຽນເປັນຄຳອ່ານລາວ', type: 'transliterate' },
    { pattern: /\bMCP\b/gi, replacement: 'ເອັມຊີພີ', reason: 'ຕົວຫຍໍ້ MCP - ປ່ຽນເປັນຄຳອ່ານລາວ', type: 'transliterate' },
    { pattern: /\bAI\b/gi, replacement: 'ເອໄອ', reason: 'ຕົວຫຍໍ້ AI - ປ່ຽນເປັນຄຳອ່ານລາວ', type: 'transliterate' },
    { pattern: /\bTikTok\b/gi, replacement: 'ຕິກຕອກ', reason: 'ຊື່ແອັບ TikTok - ປ່ຽນເປັນຄຳອ່ານລາວ', type: 'transliterate' },
    { pattern: /\bFacebook\b/gi, replacement: 'ເຟສບຸກ', reason: 'ຊື່ແອັບ Facebook - ປ່ຽນເປັນຄຳອ່ານລາວ', type: 'transliterate' },
    { pattern: /(https?:\/\/[^\s]+|www\.[^\s]+)/gi, replacement: 'ເວັບໄຊທາງການ', reason: 'ທີ່ຢູ່ລິ້ງເວັບໄຊອ່ານບໍ່ໄດ້ - ແທນທີ່ດ້ວຍຂໍ້ມູນອ້າງອີງ "ເວັບໄຊທາງການ" ເພື່ອຮັກສາຄວາມໝາຍ', type: 'contextual_reference' },
    { pattern: /%/g, replacement: ' ເປີເຊັນ ', reason: 'ສັນຍະລັກເປີເຊັນ - ປ່ຽນເປັນຄຳເວົ້າ', type: 'symbol_clean' },
    { pattern: /\$/g, replacement: ' ໂດລາ ', reason: 'ສັນຍະລັກສະກຸນເງິນ - ປ່ຽນເປັນຄຳເວົ້າ', type: 'symbol_clean' },
    { pattern: /&/g, replacement: ' ແລະ ', reason: 'ສັນຍະລັກ & - ປ່ຽນເປັນຄຳວ່າ ແລະ', type: 'symbol_clean' },
    { pattern: /•\s*/g, replacement: '', reason: 'ສັນຍະລັກຫົວຂໍ້ • - ຕັດອອກເພື່ອຄວາມລື່ນໄຫຼ', type: 'symbol_clean' },
    { pattern: /[\uD83C-\uDBFF\uDC00-\uDFFF]+/g, replacement: '', reason: 'ສັນຍະລັກ Emoji - ຕັດອອກເພາະ TTS ອ່ານບໍ່ໄດ້', type: 'symbol_clean' },
  ];

  const transformString = (input: string) => {
    let result = input;
    const issues: any[] = [];
    let idx = 1;

    for (const item of dictionary) {
      const matches = input.match(item.pattern);
      if (matches && matches.length > 0) {
        issues.push({
          id: `preflight-${idx++}`,
          original: matches[0],
          replacement: item.replacement.trim(),
          type: item.type,
          reason: item.reason,
        });
        result = result.replace(item.pattern, item.replacement);
      }
    }
    return { result, issues };
  };

  if (text) {
    const { result, issues } = transformString(text);
    return {
      isClean: issues.length === 0,
      totalIssues: issues.length,
      issues,
      convertedText: result,
      convertedCues: cues || [],
    };
  }

  if (Array.isArray(cues)) {
    const allIssues: any[] = [];
    const convertedCues = cues.map((cue) => {
      const { result, issues } = transformString(cue.text || '');
      allIssues.push(...issues);
      return { ...cue, text: result };
    });

    const uniqueIssues = Array.from(
      new Map(allIssues.map((item) => [item.original, item])).values()
    );

    return {
      isClean: uniqueIssues.length === 0,
      totalIssues: uniqueIssues.length,
      issues: uniqueIssues,
      convertedText: '',
      convertedCues,
    };
  }

  return { isClean: true, totalIssues: 0, issues: [], convertedText: '', convertedCues: cues || [] };
}

// -------------------------------------------------------------
// Vite Frontend Integration
// -------------------------------------------------------------
function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';
  const disableHmr = process.env.DISABLE_HMR === 'true';
  let vitePromise: Promise<any> | null = null;
  let httpServer: ReturnType<typeof app.listen> | null = null;

  const ensureVite = () => {
    if (!vitePromise) {
      vitePromise = import('vite').then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: true,
            ws: disableHmr ? false : undefined,
            hmr: disableHmr ? false : httpServer ? { server: httpServer } : false,
            watch: disableHmr ? null : undefined,
          },
          appType: 'spa',
        })
      );
    }
    return vitePromise;
  };

  if (!isProduction) {
    app.use(async (req: Request, res: Response, next) => {
      try {
        const vite = await ensureVite();
        return vite.middlewares(req, res, next);
      } catch (err) {
        return next(err);
      }
    });
  } else {
    app.use(express.static('dist'));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.resolve('dist/index.html'));
    });
  }

  httpServer = app.listen(port, '0.0.0.0', () => {
    console.log(`LaoVoice AI Studio server running on port ${port}`);
    if (!isProduction) {
      ensureVite().catch((err) => {
        console.error('Vite middleware initialization error:', err);
      });
    }
  });

  httpServer.on('error', (err) => {
    console.error('Server listen error:', err);
  });
}

startServer();
