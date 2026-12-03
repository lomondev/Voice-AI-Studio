import React, { useState, useEffect, useMemo } from 'react';
import {
  Download,
  RefreshCw,
  Volume2,
  FileText,
  Scissors,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  ShieldCheck,
  Subtitles,
} from 'lucide-react';
import { VoicePersona, LanguageMode, TimelineCue } from '../types';
import {
  downloadBase64Wav,
  downloadFile,
  generateSrt,
} from '../utils/exportUtils';
import {
  smartChunkTextForGemini,
  ChunkDensityPreset,
} from '../utils/textChunker';

interface QuickScriptStudioProps {
  language?: LanguageMode;
  selectedVoice: VoicePersona;
  instruction: string;
  emotion: string;
  pacing: 'slow' | 'normal' | 'fast';
  onInsertParticle: (particle: string) => void;
  onSendChunksToTimeline?: (cues: TimelineCue[]) => void;
}

const DEFAULT_TEXT_BY_LANG: Record<LanguageMode, string> = {
  lao: 'ສະບາຍດີທ່ານຜູ້ຟັງທຸກໆທ່ານ! ຍິນດີຕ້ອນຮັບສູ່ສະຕູດິໂອສຽງພາສາລາວ AI ລະດັບມືອາຊີບ. ທ່ານສາມາດວາງບົດເວົ້າສັ້ນ ຫຼື ບົດເວົ້າຍາວ 3 ຫາ 10 ນາທີໄດ້ເລີຍ, ລະບົບຈະຕັດແບ່ງທ່ອນອັດຕະໂນມັດໃຫ້ເໝາະສົມກັບ Google AI ເພື່ອບໍ່ໃຫ້ສຽງຜິດພາດ.',
  thai: 'สวัสดีครับ/ค่ะ ยินดีต้อนรับสู่สตูดิโอเสียงภาษาไทยและอีสาน AI ระดับมืออาชีพ คุณสามารถวางบทพูดสั้นหรือสคริปต์ยาว 3 ถึง 10 นาทีได้เลย ระบบจะตัดแบ่งท่อนอัตโนมัติให้พอดีกับโมเดล Google AI เพื่อป้องกันเสียงเพี้ยนหรือตัดคำกลางประโยคครับ!',
  english: 'Hello and welcome to VoicePro AI Studio! Paste a quick line or a full 3 to 10 minute script here. Our Gemini Safe-Chunk engine automatically cuts long text on natural sentence boundaries so Google AI synthesizes crisp, error-free audio every time.',
};

function formatSecondsToMinSec(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const QuickScriptStudio: React.FC<QuickScriptStudioProps> = ({
  language = 'lao',
  selectedVoice,
  instruction,
  emotion,
  pacing,
  onSendChunksToTimeline,
}) => {
  const [text, setText] = useState<string>(() => DEFAULT_TEXT_BY_LANG[language] || DEFAULT_TEXT_BY_LANG.lao);
  const [chunkPreset, setChunkPreset] = useState<ChunkDensityPreset>('balanced');
  const [showChunkPreview, setShowChunkPreview] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [generatedDuration, setGeneratedDuration] = useState<number | null>(null);
  const [generatedChunks, setGeneratedChunks] = useState<
    Array<{ index: number; text: string; startSec: number; endSec: number; durationSec: number }>
  >([]);
  const [isQuotaFallback, setIsQuotaFallback] = useState<boolean>(false);
  const [cloudErrorReason, setCloudErrorReason] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setText(DEFAULT_TEXT_BY_LANG[language] || DEFAULT_TEXT_BY_LANG.lao);
    setAudioBase64(null);
    setGeneratedChunks([]);
  }, [language]);

  const chunkPlan = useMemo(
    () =>
      smartChunkTextForGemini(text, {
        language,
        preset: chunkPreset,
        pacing,
        pauseSec: 0.18,
      }),
    [text, language, chunkPreset, pacing]
  );

  const handleGenerate = async () => {
    if (!text.trim()) return;
    setIsGenerating(true);
    setErrorMessage(null);
    setIsQuotaFallback(false);
    setCloudErrorReason(null);

    try {
      const res = await fetch('/api/tts/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text.trim(),
          language: selectedVoice.language || language,
          voiceName: selectedVoice.voiceName,
          persona: selectedVoice.nameLao,
          ageGroup: selectedVoice.ageGroup,
          gender: selectedVoice.gender,
          emotion,
          pacing,
          instruction,
          autoChunk: true,
          chunkPreset,
          pauseMs: 180,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate audio');
      }

      setAudioBase64(data.audioBase64);
      setGeneratedDuration(data.duration);
      setGeneratedChunks(Array.isArray(data.chunks) ? data.chunks : []);
      setIsQuotaFallback(Boolean(data.isQuotaFallback));
      if (data.cloudErrorReason) {
        setCloudErrorReason(data.cloudErrorReason);
      }
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || 'Error synthesizing audio');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSendToTimeline = () => {
    if (!onSendChunksToTimeline || chunkPlan.chunks.length === 0) return;
    const cues: TimelineCue[] = chunkPlan.chunks.map((c, idx) => ({
      id: `cue-chunk-${Date.now()}-${idx}`,
      startSec: c.startSec,
      endSec: c.endSec,
      text: c.text,
      personaId: selectedVoice.id,
      voiceName: selectedVoice.voiceName,
      persona: selectedVoice.nameLao,
      ageGroup: selectedVoice.ageGroup,
      gender: selectedVoice.gender,
      emotion,
      instruction,
    }));
    onSendChunksToTimeline(cues);
  };

  const handleDownloadSrt = () => {
    const sourceChunks =
      generatedChunks.length > 0
        ? generatedChunks
        : chunkPlan.chunks.map((c) => ({
            index: c.index,
            text: c.text,
            startSec: c.startSec,
            endSec: c.endSec,
          }));
    if (sourceChunks.length === 0) return;
    const cuesForSrt: TimelineCue[] = sourceChunks.map((c) => ({
      id: `srt-${c.index}`,
      startSec: c.startSec,
      endSec: c.endSec,
      text: c.text,
      voiceName: selectedVoice.voiceName,
      persona: selectedVoice.nameLao,
      emotion,
    }));
    const srt = generateSrt(cuesForSrt);
    downloadFile(srt, `script-${Date.now()}.srt`, 'text/plain;charset=utf-8');
  };

  const labels = {
    lao: {
      title: 'ສະຕູດິໂອບົດເວົ້າ (ຮອງຮັບບົດສັ້ນ ຫາ ບົດຍາວ 10+ ນາທີ)',
      subtitle: 'ຕັດແບ່ງຂໍ້ຄວາມອັດຕະໂນມັດໃຫ້ເໝາະກັບ Google AI ເພື່ອປ້ອງກັນສຽງຜິດພາດ ແລະ ຕໍ່ສຽງໃຫ້ເນຽນເປັນໄຟລ໌ດຽວ',
      placeholder: 'ພິມ ຫຼື ວາງບົດເວົ້າສັ້ນ ຫຼື ບົດເວົ້າຍາວທີ່ນີ້...',
      generate: 'ສ້າງສຽງເວົ້າ (Auto-Chunk)',
      generating: 'ກຳລັງສັງເຄາະ & ຕໍ່ສຽງ...',
      previewBtn: 'ເບິ່ງທ່ອນທີ່ຕັດ',
      hidePreviewBtn: 'ເຊື່ອງທ່ອນທີ່ຕັດ',
      sendTimeline: 'ສົ່ງໄປທາມລາຍ',
      chunkSizeLabel: 'ຂະໜາດທ່ອນ Google AI:',
      short: 'ສັ້ນ',
      balanced: 'ພໍດີ (ແນະນຳ)',
      long: 'ຍາວ',
      chunksUnit: 'ທ່ອນປອດໄພ',
      charsUnit: 'ຕົວອັກສອນ',
    },
    thai: {
      title: 'สตูดิโอบทพูด (รองรับสคริปต์สั้น ถึง บทยาว 10+ นาที)',
      subtitle: 'ตัดแบ่งข้อความอัตโนมัติให้เหมาะกับ Google AI เพื่อป้องกันเสียงเพี้ยนหรือหลุด และต่อไฟล์เสียงเนียนเป็นชิ้นเดียว',
      placeholder: 'พิมพ์หรือวางบทพูดสั้น หรือสคริปต์ยาว 3–10 นาทีที่นี่ได้เลย...',
      generate: 'สร้างเสียงพูด (Auto-Chunk)',
      generating: 'กำลังสร้างและต่อเสียง...',
      previewBtn: 'ดูจุดตัดท่อน',
      hidePreviewBtn: 'ซ่อนจุดตัดท่อน',
      sendTimeline: 'ส่งไปไทม์ไลน์',
      chunkSizeLabel: 'ขนาดท่อน Google AI:',
      short: 'สั้น',
      balanced: 'สมดุล (แนะนำ)',
      long: 'ยาว',
      chunksUnit: 'ท่อนปลอดภัย',
      charsUnit: 'ตัวอักษร',
    },
    english: {
      title: 'Script Studio (Short & Long-Form Auto-Chunk)',
      subtitle: 'Automatically splits long scripts into Google AI-safe chunks on sentence boundaries and stitches one seamless WAV.',
      placeholder: 'Type or paste a short line or a full 3–10 minute script here...',
      generate: 'Generate Speech',
      generating: 'Synthesizing & Stitching...',
      previewBtn: 'Preview Cuts',
      hidePreviewBtn: 'Hide Cuts',
      sendTimeline: 'Open in Timeline',
      chunkSizeLabel: 'Google AI Chunk Size:',
      short: 'Short',
      balanced: 'Balanced (Best)',
      long: 'Long',
      chunksUnit: 'safe chunks',
      charsUnit: 'chars',
    },
  }[language] || {
    title: 'Script Studio',
    subtitle: 'Automatic Google AI safe chunking for short and long scripts.',
    placeholder: 'Type or paste your script here...',
    generate: 'Generate Speech',
    generating: 'Synthesizing...',
    previewBtn: 'Preview Cuts',
    hidePreviewBtn: 'Hide Cuts',
    sendTimeline: 'Open in Timeline',
    chunkSizeLabel: 'Google AI Chunk Size:',
    short: 'Short',
    balanced: 'Balanced (Best)',
    long: 'Long',
    chunksUnit: 'safe chunks',
    charsUnit: 'chars',
  };

  return (
    <section
      aria-label="Single and Long Script Studio"
      className="bg-[#111622] border border-[#1d263b] rounded-xl p-4 sm:p-5 space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-3 border-b border-[#1b2336]">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-100">{labels.title}</h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">{labels.subtitle}</p>
        </div>

        {/* Live Tabular Metrics */}
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-400 shrink-0">
          <span>
            <strong className="text-slate-200">{chunkPlan.totalChars.toLocaleString()}</strong> {labels.charsUnit}
          </span>
          <span className="text-slate-600">·</span>
          <span>
            <strong className="text-amber-300">{formatSecondsToMinSec(chunkPlan.estimatedTotalSec)}</strong>
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-emerald-400">
            {chunkPlan.chunks.length} {labels.chunksUnit}
          </span>
        </div>
      </div>

      {/* Main Script Editor */}
      <div>
        <textarea
          data-agent-action="single-script-input"
          aria-label="Speech script editor"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={7}
          placeholder={labels.placeholder}
          className="w-full bg-[#0b0f17] border border-[#1e273b] focus:border-amber-500/80 rounded-lg p-3.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500/30 leading-relaxed resize-y min-h-[160px]"
        />
      </div>

      {/* Google AI Safe-Chunk Control Strip */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#0c111b] border border-[#1c2538] text-xs">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>{labels.chunkSizeLabel}</span>
          </div>

          <div className="flex items-center p-0.5 bg-[#121826] rounded-md border border-[#222d44]">
            {(
              [
                { id: 'short', label: labels.short },
                { id: 'balanced', label: labels.balanced },
                { id: 'long', label: labels.long },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setChunkPreset(opt.id)}
                className={`px-2 py-0.5 rounded text-[11px] transition-colors whitespace-nowrap ${
                  chunkPreset === opt.id
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            ≤{chunkPlan.maxCharsPerChunk} chars/chunk
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowChunkPreview(!showChunkPreview)}
            disabled={chunkPlan.chunks.length === 0}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#151d2e] hover:bg-[#1c273d] border border-[#24314a] text-slate-200 text-xs transition-colors disabled:opacity-40 whitespace-nowrap"
          >
            <Scissors className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {showChunkPreview ? labels.hidePreviewBtn : `${labels.previewBtn} (${chunkPlan.chunks.length})`}
            </span>
            {showChunkPreview ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>

          {onSendChunksToTimeline && (
            <button
              type="button"
              data-agent-action="send-chunks-to-timeline"
              onClick={handleSendToTimeline}
              disabled={chunkPlan.chunks.length === 0}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#151d2e] hover:bg-[#1c273d] border border-[#24314a] text-amber-300 text-xs font-medium transition-colors disabled:opacity-40 whitespace-nowrap"
            >
              <span>{labels.sendTimeline}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Expandable Chunk Cut Preview */}
      {showChunkPreview && chunkPlan.chunks.length > 0 && (
        <div className="rounded-lg bg-[#0b0f17] border border-[#1d263b] divide-y divide-[#182032] max-h-64 overflow-y-auto">
          {chunkPlan.chunks.map((chunk) => (
            <div key={chunk.index} className="px-3.5 py-2.5 flex items-start gap-3 text-xs">
              <div className="font-mono tabular-nums text-[11px] text-amber-400 shrink-0 w-24 pt-0.5">
                #{chunk.index} · {chunk.startSec.toFixed(1)}s–{chunk.endSec.toFixed(1)}s
              </div>
              <p className="text-slate-200 leading-relaxed flex-1">{chunk.text}</p>
              <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0 pt-0.5">
                {chunk.charCount}c
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Error Message */}
      {errorMessage && (
        <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-800/50 text-rose-300 text-xs">
          {errorMessage}
        </div>
      )}

      {/* Quota Fallback Notice */}
      {isQuotaFallback && (
        <div className="p-3 rounded-lg bg-[#141b29] border border-[#232f48] text-slate-300 text-xs space-y-1">
          <div className="font-semibold text-amber-300">
            {cloudErrorReason === '402_PREPAYMENT_DEPLETED'
              ? 'Google Cloud Prepayment Credits Depleted (HTTP 402)'
              : 'Local Harmonic Synthesizer Activated'}
          </div>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            Fallback speech audio was stitched across {generatedChunks.length || chunkPlan.chunks.length} safe segment(s).
          </p>
        </div>
      )}

      {/* Primary Action Row */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
        <div className="text-xs text-slate-400 flex items-center gap-2 flex-wrap">
          <span>
            <strong className="text-slate-200">{selectedVoice.nameLao}</strong>
          </span>
          <span className="text-slate-600">·</span>
          <span>{emotion}</span>
          <span className="text-slate-600">·</span>
          <span className="font-mono tabular-nums text-slate-300">
            {pacing === 'slow' ? '0.85x' : pacing === 'fast' ? '1.2x' : '1.0x'}
          </span>
        </div>

        <button
          type="button"
          data-agent-action="generate-single-speech"
          onClick={handleGenerate}
          disabled={isGenerating || !text.trim()}
          className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {isGenerating ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>
                {labels.generating} ({chunkPlan.chunks.length})
              </span>
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4" />
              <span>
                {labels.generate}
                {chunkPlan.needsChunking ? ` (${chunkPlan.chunks.length})` : ''}
              </span>
            </>
          )}
        </button>
      </div>

      {/* Generated Master Audio Card */}
      {audioBase64 && (
        <div className="p-3.5 rounded-lg bg-[#0b0f17] border border-[#1e273b] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 w-full sm:w-auto flex-1">
            <audio
              controls
              src={`data:audio/wav;base64,${audioBase64}`}
              className="w-full sm:max-w-md accent-amber-500"
            />
            {generatedDuration !== null && (
              <div className="text-xs font-mono tabular-nums text-slate-400 hidden sm:flex items-center gap-2 shrink-0">
                <span className="text-slate-200">{formatSecondsToMinSec(generatedDuration)}</span>
                {generatedChunks.length > 1 && (
                  <span className="text-emerald-400">({generatedChunks.length} chunks stitched)</span>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={handleDownloadSrt}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#161f30] hover:bg-[#1f2c44] border border-[#263450] text-slate-200 text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Subtitles className="w-3.5 h-3.5 text-amber-400" />
              <span>SRT</span>
            </button>

            <button
              type="button"
              onClick={() => downloadBase64Wav(audioBase64, `speech-${Date.now()}.wav`)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download WAV</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
