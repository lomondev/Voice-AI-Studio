export const LLMS_TXT_CONTENT = `# LaoVoice AI Studio Pro

> Multilingual AI Voice Synthesis, Long-Text Safe Auto-Chunking, Timeline Dubbing, Multi-Speaker Dialogue, and Voice Cloning Studio for Lao, Central Thai, Isan (Northeastern Thai), and English — powered by Google AI Gemini TTS (gemini-3.8-flash-lite-tts & gemini-3.8-flash-tts).

## Discovery & Machine-Readable Endpoints
- Full JSON tool & workflow spec: GET /api/agent-guide
- Health & active model check: GET /api/health
- Monthly API budget guard: GET /api/tts/budget
- List saved cloned voices: GET /api/tts/cloned-voices

## Google AI Safety Rules (CRITICAL FOR ALL AI AGENTS)
1. NEVER send an unchunked multi-minute script as a single monolithic prompt to raw TTS models — long single requests cause tone drift, skipped phrases, or truncation.
2. SAFE CHUNK LIMITS (automatically enforced by this studio's backend):
   - Lao / Thai / Isan: <= 240 chars per chunk (short: 160, balanced: 240 [recommended], long: 320)
   - English: <= 380 chars per chunk (short: 240, balanced: 380 [recommended], long: 480)
3. All synthesis routes (/api/tts/generate, /api/tts/generate-timeline, /api/tts/dialogue) automatically split long text on paragraph, sentence, clause, and Lao/Thai word boundaries, synthesize sequentially with S-curve de-clicking, and stitch into one seamless 24kHz WAV master with 180ms breath gaps.
4. NEVER put control tags like <breath>, [pause], URLs, or emojis inside spoken text. Put delivery notes in the "instruction" field and use commas or newlines for natural pauses.

## Core API Endpoints
- POST /api/tts/preview-chunks
  Preview exact Gemini-safe chunks & estimated timestamps before generating audio.
  Body: { "text": "...", "language": "lao|thai|english", "chunkPreset": "short|balanced|long", "pacing": "slow|normal|fast" }

- POST /api/tts/generate
  Synthesize short OR arbitrarily long text (e.g. 3–10 min scripts). Auto-chunks safely for Google AI and stitches into a single WAV master.
  Body: { "text": "...", "language": "lao|thai|english", "voiceName": "Kore|Puck|Charon|Fenrir|Zephyr|Aoede", "persona": "...", "ageGroup": "child|youth|adult|elderly", "gender": "male|female", "emotion": "natural|cheerful|polite|formal|storyteller|excited", "pacing": "slow|normal|fast", "instruction": "...", "autoChunk": true, "chunkPreset": "balanced" }
  Returns: { "audioBase64": "...", "mimeType": "audio/wav", "duration": 180.4, "chunksCount": 8, "chunks": [...] }

- POST /api/tts/generate-timeline
  Render second-by-second multi-cue timeline (with per-cue voice, emotion, and SRT/VTT timing alignment). Oversized cues are safely sub-chunked automatically.
  Body: { "language": "lao|thai|english", "masterVoice": "Kore", "globalInstruction": "...", "cues": [{ "id": "cue-1", "startSec": 0, "endSec": 7.5, "text": "...", "voiceName": "Kore", "persona": "...", "emotion": "storyteller" }] }

- POST /api/tts/dialogue
  Render multi-speaker male/female/child/elderly/cloned-voice dialogues with sequential turn-taking or simultaneous overlap ("mixMode": "sequential" | "overlap", "volume": 30-150).
  Body: { "language": "lao|thai|english", "context": "...", "lines": [{ "speaker": "Host M", "voiceName": "Puck", "gender": "male", "ageGroup": "adult", "text": "...", "mixMode": "sequential", "volume": 100 }] }

- POST /api/tts/filter-inspect
  Clean raw scripts (convert foreign words/numbers/abbreviations to phonetic speech & split into timed cues).

- POST /api/tts/preflight-verify
  Inspect cues for untranslated acronyms, URLs, or symbols before rendering.

- GET /api/tts/cloned-voices | POST /api/tts/clone-voice | DELETE /api/tts/cloned-voices/:id
  Manage persistent custom cloned voice profiles.

## Recommended Voice Pairs (Male & Female)
- Lao: Male = somphone (Charon) / khamsing (Fenrir), Female = khamla (Kore) / champa (Aoede)
- Central Thai: Male = non (Charon) / bhum (Fenrir), Female = fah (Kore) / pim (Aoede)
- Isan (Northeastern Thai): Male = thao_kham (Puck), Female = dokkhun (Zephyr)
- English: Male = oliver (Charon) / marcus (Fenrir), Female = emma (Aoede) / sophia (Kore)
`;

export const AGENTS_MD_CONTENT = `# AGENTS.md — Universal AI Agent Guide for LaoVoice AI Studio Pro

This file gives **any AI Agent** (Claude, ChatGPT, Gemini, OpenAI Codex, Cursor, Windsurf, Cline, Copilot, or MCP browser/API agents) exact instructions to operate **LaoVoice AI Studio Pro** accurately and safely without triggering Google AI TTS errors.

---

## 1. Machine-Readable Discovery
When the studio server is running (default \`http://localhost:3000\`):
- \`GET /llms.txt\` — Concise plain-text agent manual.
- \`GET /api/agent-guide\` — Complete JSON specification of endpoints, safe chunk limits, personas, and request examples.
- \`GET /api/health\` — Server readiness and active Gemini TTS model check.

---

## 2. How Long-Text Safe Chunking Works (Google AI Protection)
Google AI Gemini TTS models (\`gemini-3.8-flash-lite-tts\` for narration/long text, \`gemini-3.8-flash-tts\` for expressive dialogue/voice design) produce their cleanest, error-free audio when each request stays around **10–18 seconds of speech**.

To prevent hallucinations, skipped sentences, tone drift, or API timeouts:
- **Lao / Thai / Isan Safe Cap**: \`240\` characters per chunk (\`short: 160\`, \`balanced: 240\`, \`long: 320\`)
- **English Safe Cap**: \`380\` characters per chunk (\`short: 240\`, \`balanced: 380\`, \`long: 480\`)
- **Never cut mid-word**: The chunker (\`src/utils/textChunker.ts\`) cuts in strict priority order:
  1. Paragraph breaks (\`\\n\\n\`)
  2. Sentence punctuation (\`. ! ? ฯ ຯ\`)
  3. Clause punctuation (\`, ; :\`)
  4. Native Lao/Thai word boundaries via \`Intl.Segmenter\` (never splits combining vowels/tone marks)
- **Seamless Audio Stitching**: Every synthesized chunk is de-clicked with S-curve fades and stitched into a single 24kHz mono 16-bit WAV file with natural \`180ms\` breath gaps.

---

## 3. Choosing the Right Workflow

### A. Short or Long Solo Narration (10 seconds to 10+ minutes)
1. Optionally preview exact cuts first: \`POST /api/tts/preview-chunks\`.
2. Call \`POST /api/tts/generate\` with \`autoChunk: true\` and \`chunkPreset: "balanced"\`.
3. For scripts where you want different emotions per section (e.g., 3-minute YouTube narration with Hook -> Story -> Climax -> CTA) or SRT/VTT subtitles, use \`POST /api/tts/generate-timeline\` with 20–26 cues (7–10s each).

### B. Multi-Speaker Dialogue (Male + Female / Child / Elderly / Cloned Voices)
- Call \`POST /api/tts/dialogue\` with an array of \`lines\`.
- Use \`mixMode: "sequential"\` (default, 180ms turn gap, \`volume: 100\`) for normal back-and-forth speech.
- Use \`mixMode: "overlap"\` (120ms reaction offset, \`volume: 75\`) for natural interjections or reactions.
- Long individual dialogue lines are also auto-chunked safely on the server.

### C. Cloned Voices
- Query \`GET /api/tts/cloned-voices\` first to retrieve the user's saved personal voices, then reuse their \`voiceName\`, \`nameLao\`, \`ageGroup\`, \`gender\`, and \`defaultInstruction\` in any narration or dialogue call.

---

## 4. Script Hygiene Rules (Mandatory)
- **NO inline control tags** inside spoken text (no \`<breath>\`, \`[pause]\`, \`(laugh)\`, markdown symbols, or URLs).
- **YES natural punctuation**: Use commas (\`,\`) for short pauses and line breaks (\`\\n\`) for breath pauses.
- **YES director notes**: Put tone, emotion, and regional accent guidance (e.g. Isan, Luang Prabang, formal news anchor) inside the \`instruction\` field.

---

## 5. Browser Automation Selectors (\`data-agent-action\`)
If controlling the UI via browser automation:
- Mode tabs: \`[data-agent-action="tab-single"]\`, \`[data-agent-action="tab-timeline"]\`, \`[data-agent-action="tab-dialogue"]\`, \`[data-agent-action="tab-clone"]\`
- Language switcher: \`[data-agent-action="lang-lao"]\`, \`[data-agent-action="lang-thai"]\`, \`[data-agent-action="lang-english"]\`
- Script editor: \`[data-agent-action="single-script-input"]\`
- Generate speech button: \`[data-agent-action="generate-single-speech"]\`
- Send split chunks to timeline: \`[data-agent-action="send-chunks-to-timeline"]\`
- Open AI Agent Guide: \`[data-agent-action="open-agent-guide"]\`
`;

export function buildAgentGuideJson(baseUrl = 'http://localhost:3000') {
  return {
    schemaVersion: '2.0',
    app: {
      name: 'LaoVoice AI Studio Pro',
      description:
        'Multilingual AI TTS, Long-Text Safe Auto-Chunking, Timeline Dubbing, Multi-Speaker Dialogue, and Voice Cloning Studio (Lao, Central Thai, Isan, English).',
      baseUrl,
      models: {
        narrationPrimary: 'gemini-3.8-flash-lite-tts',
        dialogueAndVoiceDesign: 'gemini-3.8-flash-tts',
        textOptimization: 'gemini-4-hydrogen',
      },
    },
    googleAiSafetyRules: {
      autoChunkEnabledByDefault: true,
      recommendedMaxCharsPerChunk: {
        lao: { short: 160, balanced: 240, long: 320 },
        thai: { short: 160, balanced: 240, long: 320 },
        english: { short: 240, balanced: 380, long: 480 },
      },
      pauseBetweenChunksMs: 180,
      audioFormat: 'audio/wav (24kHz, 16-bit PCM, mono, S-curve de-clicked)',
      hygieneRules: [
        'Never place control tags (<breath>, [pause]) or URLs inside spoken text.',
        'Put tone, emotion, and dialect guidance in the instruction field.',
        'Use commas or newlines for natural breathing pauses.',
      ],
    },
    discoveryUrls: {
      llmsTxt: `${baseUrl}/llms.txt`,
      agentGuideJson: `${baseUrl}/api/agent-guide`,
      health: `${baseUrl}/api/health`,
      budget: `${baseUrl}/api/tts/budget`,
      clonedVoices: `${baseUrl}/api/tts/cloned-voices`,
    },
    endpoints: [
      {
        method: 'POST',
        path: '/api/tts/preview-chunks',
        summary: 'Preview how long text will be safely cut for Google AI Gemini TTS without spending quota.',
        requestBody: {
          text: 'string (required)',
          language: "'lao' | 'thai' | 'english'",
          chunkPreset: "'short' | 'balanced' | 'long'",
          maxCharsPerChunk: 'number (optional, 80-600)',
          pacing: "'slow' | 'normal' | 'fast'",
        },
      },
      {
        method: 'POST',
        path: '/api/tts/generate',
        summary:
          'Synthesize short or multi-minute long text. Automatically splits long text into Gemini-safe chunks and stitches into one seamless WAV master.',
        requestBody: {
          text: 'string (required, supports any length)',
          language: "'lao' | 'thai' | 'english'",
          voiceName: "'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr' | 'Aoede'",
          persona: 'string',
          ageGroup: "'child' | 'youth' | 'adult' | 'elderly'",
          gender: "'male' | 'female'",
          emotion: "'natural' | 'cheerful' | 'polite' | 'formal' | 'storyteller' | 'excited'",
          pacing: "'slow' | 'normal' | 'fast'",
          instruction: 'string (optional director notes)',
          autoChunk: 'boolean (default: true)',
          chunkPreset: "'short' | 'balanced' | 'long' (default: 'balanced')",
        },
      },
      {
        method: 'POST',
        path: '/api/tts/generate-timeline',
        summary:
          'Synthesize a second-by-second cue sheet into a single master WAV with aligned timestamps. Oversized cues are safely sub-chunked automatically.',
        requestBody: {
          language: "'lao' | 'thai' | 'english'",
          masterVoice: 'string',
          globalInstruction: 'string',
          cues: [
            {
              id: 'string',
              startSec: 'number',
              endSec: 'number',
              text: 'string',
              voiceName: 'string',
              persona: 'string',
              emotion: 'string',
              instruction: 'string',
            },
          ],
        },
      },
      {
        method: 'POST',
        path: '/api/tts/dialogue',
        summary:
          'Synthesize multi-speaker dialogue (male, female, child, elderly, cloned voices) with sequential or overlapping turn-taking.',
        requestBody: {
          language: "'lao' | 'thai' | 'english'",
          context: 'string',
          lines: [
            {
              speaker: 'string',
              voiceName: 'string',
              gender: "'male' | 'female'",
              ageGroup: "'child' | 'youth' | 'adult' | 'elderly'",
              text: 'string',
              mixMode: "'sequential' | 'overlap'",
              volume: 'number (30-150)',
              style: 'string',
            },
          ],
        },
      },
      {
        method: 'POST',
        path: '/api/tts/filter-inspect',
        summary: 'Clean raw script text, convert foreign acronyms/numbers to spoken phonetics, and split into cues.',
      },
      {
        method: 'POST',
        path: '/api/tts/preflight-verify',
        summary: 'Verify cues for untranslated symbols or acronyms before synthesis.',
      },
      {
        method: 'GET',
        path: '/api/tts/cloned-voices',
        summary: 'Retrieve all persisted custom cloned voice profiles.',
      },
    ],
    recommendedVoicePairs: {
      lao: {
        male: [
          { id: 'somphone', voiceName: 'Charon', name: 'ທ້າວ ສົມພອນ (Somphone)' },
          { id: 'khamsing', voiceName: 'Fenrir', name: 'ອ້າຍ ຄຳສິງ (Khamsing)' },
        ],
        female: [
          { id: 'khamla', voiceName: 'Kore', name: 'ນາງ ຄຳຫຼ້າ (Khamla)' },
          { id: 'champa', voiceName: 'Aoede', name: 'ນາງ ຈຳປາ (Champa)' },
        ],
      },
      thai: {
        male: [
          { id: 'non', voiceName: 'Charon', name: 'นนท์ (Non)' },
          { id: 'thao_kham', voiceName: 'Puck', name: 'ท้าวคำ (Isan Male)' },
        ],
        female: [
          { id: 'fah', voiceName: 'Kore', name: 'ฟ้า (Fah)' },
          { id: 'dokkhun', voiceName: 'Zephyr', name: 'ดอกคูณ (Isan Female)' },
        ],
      },
      english: {
        male: [
          { id: 'oliver', voiceName: 'Charon', name: 'Oliver (UK)' },
          { id: 'marcus', voiceName: 'Fenrir', name: 'Marcus (US)' },
        ],
        female: [
          { id: 'emma', voiceName: 'Aoede', name: 'Emma (US)' },
          { id: 'sophia', voiceName: 'Kore', name: 'Sophia (UK)' },
        ],
      },
    },
  };
}
