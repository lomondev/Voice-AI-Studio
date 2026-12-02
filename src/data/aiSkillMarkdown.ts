export const AI_SKILL_MARKDOWN = `---
name: laovoice-studio-pro
description: Master workflow and production skill for operating LaoVoice & Multilingual AI Studio (Lao, Standard Thai, Isan dialect, English, and Cloned Voices). Use when writing or producing 3-minute long-form solo narration timelines, multi-speaker male/female dialogue scripts, voice-cloning prompts, or automating TTS synthesis via the studio API.
---

# LaoVoice & Multilingual AI Studio — Pro Production Skill

## 1. Studio Overview & Language Modes
This studio synthesizes broadcast-grade 24kHz Mono 16-bit WAV audio across **4 vocal modes**:
- **Lao (\`lao\`)**: 12 native personas (Vientiane, Luang Prabang, Southern Champasak; child, adult, elderly).
- **Thai (\`thai\`)**: Standard Central Thai + authentic Northeastern **Isan dialect (\`isan\`)** personas.
- **English (\`english\`)**: Natural US & UK narration personas.
- **Cloned Voices (\`clone_*\`)**: Personal voices cloned via microphone or uploaded audio (persisted in system storage).

---

## 2. Workflow A: 3-Minute Long-Form Solo Narration (~180 Seconds)

**Rule 1 — Never paste a 3-minute monologue into Single Script (\`QuickScriptStudio\`) as one giant block.**
Instead, always use the **Timeline Cue Sheet + Smart Text Filter & Splitter (\`TextFilterModal\`)** so every segment is S-curve cleaned, aligned to seconds, and exported with \`.srt\`/\`.vtt\` subtitles.

### A1. Target Script Length Formula (For Exactly ~3 Minutes)
| Language | Speaking Rate | 3-Minute Target Length | Recommended Cue Size |
| :--- | :--- | :--- | :--- |
| **Thai / Isan** | ~3.2 – 3.5 syllables/sec | **570 – 630 syllables** (~1,500–1,900 chars) | 20–26 cues @ 7–9s each |
| **Lao** | ~3.0 – 3.4 syllables/sec | **540 – 610 syllables** (~1,400–1,800 chars) | 20–26 cues @ 7–9s each |
| **English** | ~2.5 – 3.0 words/sec | **450 – 520 words** | 20–26 cues @ 7–9s each |

### A2. Script Hygiene Rules (Mandatory Before Synthesis)
1. **NO inline control tags in spoken text**: Never write \`<breath>\`, \`[pause 0.5s]\`, or \`(พักหายใจ)\` inside cue \`text\`. Use commas (\`,\`) or sentence breaks for natural pauses; the server automatically inserts **180ms zero-noise breath gaps** between sequential cues.
2. **Transliterate acronyms & foreign brands** when speaking Lao/Thai:
   - Examples: \`AI\` -> \`เอไอ\` / \`ເອໄອ\`, \`CEO\` -> \`ซีอีโอ\` / \`ຊີອີໂອ\`, \`50%\` -> \`50 เปอร์เซ็นต์\` / \`50 ເປີເຊັນ\`.
3. **Strip emojis, URLs, and bullet symbols** (\`•\`, \`▪\`, \`🚀\`). Replace URLs with spoken references (e.g., \`"เว็บไซต์ทางการ"\`).

### A3. 3-Minute Emotional Pacing Blueprint
Structure the 20–26 timeline cues into 4 dramatic acts:
1. **Act 1 — Hook (0:00 – 0:20, Cues 1–3)**: \`emotion: "cheerful"\` or \`"enthusiastic"\` — Energetic opening question or bold statement.
2. **Act 2 — Storytelling / Context (0:20 – 1:45, Cues 4–14)**: \`emotion: "storyteller"\` or \`"natural"\` — Steady, warm pacing (\`0.95x–1.0x\`), clear enunciation.
3. **Act 3 — Climax / Key Insight (1:45 – 2:35, Cues 15–21)**: \`emotion: "excited"\` or \`"formal"\` — Emphasize key takeaways with slightly shorter, punchier cues (4–6s per cue).
4. **Act 4 — Outro & Call-to-Action (2:35 – 3:00, Cues 22–24)**: \`emotion: "friendly"\` or \`"polite"\` — Warm closing with natural Lao/Thai particles (\`เด้อครับ\`, \`นะคะ\`, \`ເດີ້\`).

### A4. Step-by-Step Execution in UI
1. Select **Language Mode** (\`ພາສາລາວ\` / \`ภาษาไทย\` / \`English\`) and choose your narrator (or your **Cloned Voice**).
2. Set global **AI Director Instruction** (e.g. *"น้ำเสียงนักเล่าเรื่องมืออาชีพ อบอุ่น ชัดถ้อยชัดคำ เว้นจังหวะหายใจเป็นธรรมชาติ"*).
3. Open **Filter & Split (\`TextFilterModal\`)** -> Paste the 3-minute manuscript -> Select **\`medium (7–10s)\`** or **\`long (15–20s)\`** -> Click **Inspect & Split** -> Review flagged tokens -> **Apply Replace**.
4. Fine-tune individual cue \`emotion\` or \`instruction\` if needed.
5. Click **Synthesize Master WAV** (\`POST /api/tts/generate-timeline\`) -> Download **WAV (24kHz)** + **SRT / VTT**.

---

## 3. Workflow B: Multi-Speaker Dialogue (Male + Female + Multi-Age)

Use the **Dialogue Studio (\`DialogueStudio\`)** tab or \`POST /api/tts/dialogue\` to alternate or overlap voices line by line.

### B1. Voice Casting Matrix (Persona IDs)
| Language | Adult Male | Adult Female | Child | Elderly |
| :--- | :--- | :--- | :--- | :--- |
| **Lao** | \`somphone\` (Puck), \`aloun\` (Charon) | \`khamla\` (Kore), \`sengdeuane\` (Kore) | \`nong_ton\` (Puck), \`nong_noy\` (Zephyr) | \`photou_khamphan\` (Charon), \`maetou_bounmi\` (Zephyr) |
| **Thai (Standard)** | \`non\` (Puck), \`ek\` (Fenrir), \`wit\` (Charon) | \`fah\` (Kore), \`ploi\` (Aoede), \`kwan\` (Zephyr) | \`nong_phukhao\` (Puck), \`nong_mali\` (Zephyr) | \`ta_thong\` (Charon), \`yai_bua\` (Aoede) |
| **Thai (Isan)** | \`thao_kham\` (Puck) | \`dok_khoon\` (Kore) | \`nong_kham_pha\` (Puck) | \`pho_yai_khampan\` (Charon) |
| **English** | \`oliver\` (Puck), \`james\` (Fenrir) | \`emma\` (Aoede), \`sophia\` (Kore) | \`leo\` (Puck), \`lily\` (Zephyr) | \`arthur\` (Charon), \`margaret\` (Aoede) |
| **Personal Clone** | Any \`clone_*\` ID | Any \`clone_*\` ID | — | — |

### B2. Multi-Speaker Mixing Modes (\`mixMode\` & \`volume\`)
- **\`mixMode: "sequential"\`** (Default): Plays turns one after another with a clean **0.18s conversational gap**. Keep \`volume: 100\`.
- **\`mixMode: "overlap"\`**: Starts **0.12s after the previous speaker begins**, creating realistic interruptions, backchannel agreement (*"แม่นแล้วครับ!"*, *"จริงเหรอคะ!"*), or simultaneous laughter. Set overlapping interjection to **\`volume: 70–85\`** so the primary line stays clear.

### B3. Professional Male & Female Dialogue JSON Blueprint
\`\`\`json
{
  "language": "thai",
  "context": "Podcast host (Male) and AI specialist (Female) discussing voice technology",
  "lines": [
    {
      "speaker": "นนท์ (ผู้ชาย)",
      "personaId": "non",
      "voiceName": "Puck",
      "gender": "male",
      "ageGroup": "adult",
      "text": "สวัสดีครับคุณฟ้า วันนี้เรามาคุยกันเรื่องเทคนิคการสร้างเสียงพากย์ให้ฟังดูเป็นธรรมชาติที่สุดครับ",
      "emotion": "cheerful",
      "mixMode": "sequential",
      "volume": 100
    },
    {
      "speaker": "ฟ้า (ผู้หญิง)",
      "personaId": "fah",
      "voiceName": "Kore",
      "gender": "female",
      "ageGroup": "adult",
      "text": "สวัสดีค่ะคุณนนท์ หัวใจสำคัญเลยคือการแบ่งจังหวะประโยคสั้นยาวให้เหมือนคนพูดคุยกันจริงๆ ค่ะ",
      "emotion": "friendly",
      "mixMode": "sequential",
      "volume": 100
    },
    {
      "speaker": "นนท์ (ผู้ชาย)",
      "personaId": "non",
      "voiceName": "Puck",
      "gender": "male",
      "ageGroup": "adult",
      "text": "จริงเลยครับ เห็นด้วยมาก!",
      "emotion": "excited",
      "mixMode": "overlap",
      "volume": 80
    }
  ]
}
\`\`\`

---

## 4. Workflow C: Voice Cloning Studio
1. Open the **Voice Clone** tab.
2. Record 15–30s via microphone or upload WAV/MP3/M4A/OGG/WEBM.
3. Configure display name, language/dialect (\`lao\`, \`thai\`, \`isan\`, \`english\`), gender, age group, and tone directives.
4. Click **Create Cloned Voice Model** -> Automatically saved in system storage across page refreshes and usable across **Timeline**, **Single Script**, and **Dialogue**.

---

## 5. Backend API Reference (Automation)
- \`POST /api/tts/filter-inspect\` — Inspect & split long scripts (\`targetDurationMode\`: \`'short' | 'medium' | 'long' | 'paragraph'\`).
- \`POST /api/tts/optimize-script\` — AI script polishing & cue partitioning.
- \`POST /api/tts/preflight-verify\` — Pre-speech pronunciation gate.
- \`POST /api/tts/generate\` — Synthesize single clip (24kHz WAV base64).
- \`POST /api/tts/generate-timeline\` — Mix multi-cue timeline into Master WAV + aligned timestamps.
- \`POST /api/tts/dialogue\` — Synthesize & mix multi-speaker lines (\`sequential\` / \`overlap\`).
- \`POST /api/tts/clone-voice\` & \`GET /api/tts/cloned-voices\` — Create and load persisted cloned voices.
`;
