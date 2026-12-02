import { TimelineCue } from '../types';

/**
 * Format seconds to SRT timestamp format: HH:MM:SS,mmm
 */
export function formatSrtTime(seconds: number): string {
  const pad = (num: number, size = 2) => String(Math.floor(num)).padStart(size, '0');
  const hours = pad(seconds / 3600);
  const minutes = pad((seconds % 3600) / 60);
  const secs = pad(seconds % 60);
  const millis = String(Math.floor((seconds % 1) * 1000)).padStart(3, '0');
  return `${hours}:${minutes}:${secs},${millis}`;
}

/**
 * Generate SRT subtitle string from timeline cues
 */
export function generateSrt(cues: TimelineCue[]): string {
  return cues
    .map((cue, idx) => {
      const start = formatSrtTime(cue.startSec);
      const end = formatSrtTime(cue.endSec);
      return `${idx + 1}\n${start} --> ${end}\n${cue.text}\n`;
    })
    .join('\n');
}

/**
 * Generate WebVTT subtitle string
 */
export function generateVtt(cues: TimelineCue[]): string {
  const body = cues
    .map((cue, idx) => {
      const start = formatSrtTime(cue.startSec).replace(',', '.');
      const end = formatSrtTime(cue.endSec).replace(',', '.');
      return `${idx + 1}\n${start} --> ${end}\n${cue.text}\n`;
    })
    .join('\n');
  return `WEBVTT\n\n${body}`;
}

/**
 * Trigger download of a text/blob file in browser
 */
export function downloadFile(content: string | Blob, filename: string, mimeType = 'text/plain') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Download Base64 Audio as WAV file
 */
export function downloadBase64Wav(base64: string, filename: string) {
  const byteCharacters = atob(base64);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  const blob = new Blob([byteArray], { type: 'audio/wav' });
  downloadFile(blob, filename, 'audio/wav');
}

/**
 * Estimate Lao syllables in a text string
 * Lao words don't have spaces between words, but vowels and tone marks give accurate count
 */
export function estimateLaoSyllables(text: string): number {
  if (!text) return 0;
  // Lao Unicode range: \u0E80-\u0EFF
  const laoVowelsAndConsonants = text.match(/[\u0E81-\u0EAE]/g);
  // An average Lao syllable contains 1 main consonant
  const count = laoVowelsAndConsonants ? laoVowelsAndConsonants.length : 0;
  // Conservative estimate: ~1 consonant per syllable (accounting for clusters)
  return Math.max(1, Math.round(count * 0.75));
}

/**
 * Estimate natural Lao speaking time in seconds based on syllables
 * Average Lao conversational tempo is ~3.5 syllables per second
 */
export function estimateLaoDurationSec(text: string, tempo: 'slow' | 'normal' | 'fast' = 'normal'): number {
  const syllables = estimateLaoSyllables(text);
  const rate = tempo === 'slow' ? 2.8 : tempo === 'fast' ? 4.5 : 3.5;
  const rawSec = syllables / rate;
  // Add small pause padding
  return Math.max(1.5, Math.round((rawSec + 0.4) * 10) / 10);
}
