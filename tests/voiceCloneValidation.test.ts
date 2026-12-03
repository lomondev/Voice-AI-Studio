import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VOICE_CLONE_LIMITS,
  detectAudioMimeFromBytes,
  extractWavDurationSec,
  isSupportedAudioMimeOrName,
  normalizeAudioMimeType,
  validateAudioSampleSizeAndDuration,
  validateVoiceCloneMetadata,
} from '../src/utils/voiceCloneValidation';

function createPcmWavBuffer(durationSec: number, sampleRate = 24000, channels = 1, bitsPerSample = 16): Uint8Array {
  const bytesPerSample = bitsPerSample / 8;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * channels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i += 1) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);

  // Fill with a gentle 220 Hz sine wave so the sample contains real audio frames
  for (let i = 0; i < numSamples; i += 1) {
    const sample = Math.round(Math.sin((2 * Math.PI * 220 * i) / sampleRate) * 6000);
    view.setInt16(44 + i * 2, sample, true);
  }

  return new Uint8Array(buffer);
}

test('detectAudioMimeFromBytes identifies supported containers and rejects non-audio payloads', () => {
  assert.equal(detectAudioMimeFromBytes(createPcmWavBuffer(1)), 'audio/wav');
  assert.equal(
    detectAudioMimeFromBytes(new Uint8Array([0x49, 0x44, 0x33, 0x04, 0, 0, 0, 0, 0, 0, 0, 0])),
    'audio/mpeg',
  );
  assert.equal(
    detectAudioMimeFromBytes(new Uint8Array([0x4f, 0x67, 0x67, 0x53, 0, 0, 0, 0, 0, 0, 0, 0])),
    'audio/ogg',
  );
  assert.equal(
    detectAudioMimeFromBytes(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0])),
    'audio/webm',
  );
  assert.equal(
    detectAudioMimeFromBytes(new Uint8Array([0x66, 0x4c, 0x61, 0x43, 0, 0, 0, 0, 0, 0, 0, 0])),
    'audio/flac',
  );
  assert.equal(
    detectAudioMimeFromBytes(new Uint8Array([0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20])),
    'audio/mp4',
  );

  const htmlPayload = new TextEncoder().encode('<!doctype html><script>alert(1)</script>');
  assert.equal(detectAudioMimeFromBytes(htmlPayload), null);
  assert.equal(detectAudioMimeFromBytes(new Uint8Array(4)), null);
});

test('extractWavDurationSec calculates accurate PCM WAV duration and ignores malformed headers', () => {
  assert.equal(extractWavDurationSec(createPcmWavBuffer(4.5)), 4.5);
  assert.equal(extractWavDurationSec(createPcmWavBuffer(12)), 12);
  assert.equal(extractWavDurationSec(new TextEncoder().encode('not-a-wav-file-at-all')), null);
});

test('normalizeAudioMimeType and isSupportedAudioMimeOrName handle aliases and codec parameters', () => {
  assert.equal(normalizeAudioMimeType('audio/webm;codecs=opus'), 'audio/webm');
  assert.equal(normalizeAudioMimeType('audio/x-wav'), 'audio/wav');
  assert.equal(normalizeAudioMimeType('audio/x-m4a'), 'audio/mp4');
  assert.equal(isSupportedAudioMimeOrName('audio/webm;codecs=opus', 'recording.webm'), true);
  assert.equal(isSupportedAudioMimeOrName('', 'voice-sample.m4a'), true);
  assert.equal(isSupportedAudioMimeOrName('text/plain', 'notes.txt'), false);
});

test('validateVoiceCloneMetadata enforces consent, display name, length caps, and allowlists', () => {
  assert.equal(
    validateVoiceCloneMetadata({ name: 'My Voice', consentConfirmed: false })?.code,
    'CONSENT_REQUIRED',
  );
  assert.equal(
    validateVoiceCloneMetadata({ name: '   ', consentConfirmed: true })?.code,
    'MISSING_NAME',
  );
  assert.equal(
    validateVoiceCloneMetadata({
      name: 'A'.repeat(VOICE_CLONE_LIMITS.MAX_NAME_LENGTH + 1),
      consentConfirmed: true,
    })?.code,
    'NAME_TOO_LONG',
  );
  assert.equal(
    validateVoiceCloneMetadata({
      name: 'Host Voice',
      language: 'french',
      consentConfirmed: true,
    })?.code,
    'INVALID_FIELD',
  );
  assert.equal(
    validateVoiceCloneMetadata({
      name: 'Host Voice',
      stylePrompt: 'x'.repeat(VOICE_CLONE_LIMITS.MAX_STYLE_NOTE_LENGTH + 1),
      consentConfirmed: true,
    })?.code,
    'INVALID_FIELD',
  );
  assert.equal(
    validateVoiceCloneMetadata({
      name: 'Studio Narrator',
      language: 'lao',
      gender: 'female',
      ageGroup: 'adult',
      stylePrompt: 'Warm, steady documentary pacing',
      consentConfirmed: true,
    }),
    null,
  );
});

test('validateAudioSampleSizeAndDuration enforces file size and duration bounds', () => {
  assert.equal(
    validateAudioSampleSizeAndDuration({ byteLength: 512, durationSec: 10 })?.code,
    'AUDIO_TOO_SMALL',
  );
  assert.equal(
    validateAudioSampleSizeAndDuration({
      byteLength: VOICE_CLONE_LIMITS.MAX_AUDIO_BYTES + 1,
      durationSec: 20,
    })?.code,
    'AUDIO_TOO_LARGE',
  );
  assert.equal(
    validateAudioSampleSizeAndDuration({ byteLength: 64_000, durationSec: 1.5 })?.code,
    'DURATION_TOO_SHORT',
  );
  assert.equal(
    validateAudioSampleSizeAndDuration({ byteLength: 500_000, durationSec: 210 })?.code,
    'DURATION_TOO_LONG',
  );
  assert.equal(
    validateAudioSampleSizeAndDuration({ byteLength: 480_000, durationSec: 18 }),
    null,
  );
});
