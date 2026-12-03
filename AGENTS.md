# AGENTS.md — Universal AI Agent Guide for LaoVoice AI Studio Pro

This file gives **any AI Agent** (Claude, ChatGPT, Gemini, OpenAI Codex, Cursor, Windsurf, Cline, Copilot, or MCP browser/API agents) exact instructions to operate **LaoVoice AI Studio Pro** accurately and safely without triggering Google AI TTS errors.

---

## 1. Machine-Readable Discovery
When the studio server is running (default `http://localhost:3000`):
- `GET /llms.txt` — Concise plain-text agent manual.
- `GET /api/agent-guide` — Complete JSON specification of endpoints, safe chunk limits, personas, and request examples.
- `GET /api/health` — Server readiness and active Gemini TTS model check.

---

## 2. How Long-Text Safe Chunking Works (Google AI Protection)
Google AI Gemini TTS models (`gemini-3.8-flash-lite-tts` for narration/long text, `gemini-3.8-flash-tts` for expressive dialogue/voice design) produce their cleanest, error-free audio when each request stays around **10–18 seconds of speech**.

To prevent hallucinations, skipped sentences, tone drift, or API timeouts:
- **Lao / Thai / Isan Safe Cap**: `240` characters per chunk (`short: 160`, `balanced: 240`, `long: 320`)
- **English Safe Cap**: `380` characters per chunk (`short: 240`, `balanced: 380`, `long: 480`)
- **Never cut mid-word**: The chunker (`src/utils/textChunker.ts`) cuts in strict priority order:
  1. Paragraph breaks (`\n\n`)
  2. Sentence punctuation (`. ! ? ฯ ຯ`)
  3. Clause punctuation (`, ; :`)
  4. Native Lao/Thai word boundaries via `Intl.Segmenter` (never splits combining vowels/tone marks)
- **Seamless Audio Stitching**: Every synthesized chunk is de-clicked with S-curve fades and stitched into a single 24kHz mono 16-bit WAV file with natural `180ms` breath gaps.

---

## 3. Choosing the Right Workflow

### A. Short or Long Solo Narration (10 seconds to 10+ minutes)
1. Optionally preview exact cuts first: `POST /api/tts/preview-chunks`.
2. Call `POST /api/tts/generate` with `autoChunk: true` and `chunkPreset: "balanced"`.
3. For scripts where you want different emotions per section (e.g., 3-minute YouTube narration with Hook -> Story -> Climax -> CTA) or SRT/VTT subtitles, use `POST /api/tts/generate-timeline` with 20–26 cues (7–10s each).

### B. Multi-Speaker Dialogue (Male + Female / Child / Elderly / Cloned Voices)
- Call `POST /api/tts/dialogue` with an array of `lines`.
- Use `mixMode: "sequential"` (default, 180ms turn gap, `volume: 100`) for normal back-and-forth speech.
- Use `mixMode: "overlap"` (120ms reaction offset, `volume: 75`) for natural interjections or reactions.
- Long individual dialogue lines are also auto-chunked safely on the server.

### C. Cloned Voices
- Query `GET /api/tts/cloned-voices` first to retrieve the user's saved personal voices, then reuse their `voiceName`, `nameLao`, `ageGroup`, `gender`, and `defaultInstruction` in any narration or dialogue call.

---

## 4. Script Hygiene Rules (Mandatory)
- **NO inline control tags** inside spoken text (no `<breath>`, `[pause]`, `(laugh)`, markdown symbols, or URLs).
- **YES natural punctuation**: Use commas (`,`) for short pauses and line breaks (`\n`) for breath pauses.
- **YES director notes**: Put tone, emotion, and regional accent guidance (e.g. Isan, Luang Prabang, formal news anchor) inside the `instruction` field.

---

## 5. Browser Automation Selectors (`data-agent-action`)
If controlling the UI via browser automation:
- Mode tabs: `[data-agent-action="tab-single"]`, `[data-agent-action="tab-timeline"]`, `[data-agent-action="tab-dialogue"]`, `[data-agent-action="tab-clone"]`
- Language switcher: `[data-agent-action="lang-lao"]`, `[data-agent-action="lang-thai"]`, `[data-agent-action="lang-english"]`
- Script editor: `[data-agent-action="single-script-input"]`
- Generate speech button: `[data-agent-action="generate-single-speech"]`
- Send split chunks to timeline: `[data-agent-action="send-chunks-to-timeline"]`
- Open AI Agent Guide: `[data-agent-action="open-agent-guide"]`
