import React, { useState, useEffect } from 'react';
import { Download, RefreshCw, Volume2, FileText } from 'lucide-react';
import { VoicePersona, LanguageMode } from '../types';
import { estimateLaoSyllables, estimateLaoDurationSec, downloadBase64Wav } from '../utils/exportUtils';

interface QuickScriptStudioProps {
  language?: LanguageMode;
  selectedVoice: VoicePersona;
  instruction: string;
  emotion: string;
  pacing: 'slow' | 'normal' | 'fast';
  onInsertParticle: (particle: string) => void;
}

const DEFAULT_TEXT_BY_LANG: Record<LanguageMode, string> = {
  lao: 'ສະບາຍດີທ່ານຜູ້ຟັງທຸກໆທ່ານ! ຍິນດີຕ້ອນຮັບສູ່ສະຕູດິໂອສຽງພາສາລາວ AI ລະດັບມືອາຊີບ. ລະບົບນີ້ອອກແບບມາເພື່ອອອກສຽງພາສາລາວໃຫ້ມີສຳນຽງພື້ນເມືອງທີ່ເປັນທຳມະຊາດທີ່ສຸດ.',
  thai: 'สวัสดีครับ/ค่ะ ยินดีต้อนรับสู่สตูดิโอเสียงภาษาไทย & ภาษาอีสาน AI ระดับมืออาชีพ รองรับทั้งสำเนียงไทยกลางมาตรฐานและภาษาไทยถิ่นอีสาน ม่วนซื่นโฮแซว เป็นธรรมชาติที่สุดเด้อครับ!',
  english: 'Hello and welcome to the AI Voice Studio! Experience state-of-the-art multilingual speech synthesis designed for authentic cadence, crystal clarity, and natural human emotion.',
};

export const QuickScriptStudio: React.FC<QuickScriptStudioProps> = ({
  language = 'lao',
  selectedVoice,
  instruction,
  emotion,
  pacing,
}) => {
  const [text, setText] = useState<string>(() => DEFAULT_TEXT_BY_LANG[language] || DEFAULT_TEXT_BY_LANG.lao);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [generatedDuration, setGeneratedDuration] = useState<number | null>(null);
  const [isQuotaFallback, setIsQuotaFallback] = useState<boolean>(false);
  const [cloudErrorReason, setCloudErrorReason] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setText(DEFAULT_TEXT_BY_LANG[language] || DEFAULT_TEXT_BY_LANG.lao);
    setAudioBase64(null);
  }, [language]);

  const syllables = estimateLaoSyllables(text);
  const estimatedSec = estimateLaoDurationSec(text, pacing);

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
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate audio');
      }

      setAudioBase64(data.audioBase64);
      setGeneratedDuration(data.duration);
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

  const labels = {
    lao: {
      title: 'ສະຕູດິໂອບົດເວົ້າດ່ຽວ (Quick Script)',
      placeholder: 'ພິມ ຫຼື ວາງຂໍ້ຄວາມທີ່ນີ້...',
      generate: 'ສ້າງສຽງເວົ້າ',
      generating: 'ກຳລັງສັງເຄາະສຽງ...',
      voice: 'ສຽງ:',
      emotion: 'ນ້ຳສຽງ:',
      speed: 'ຄວາມໄວ:',
    },
    thai: {
      title: 'สตูดิโอบทพูดเดี่ยว (Quick Script)',
      placeholder: 'พิมพ์หรือวางข้อความที่นี่...',
      generate: 'สร้างเสียงพูด',
      generating: 'กำลังสร้างเสียง...',
      voice: 'เสียง:',
      emotion: 'อารมณ์:',
      speed: 'ความเร็ว:',
    },
    english: {
      title: 'Single Script Studio (Quick Speech)',
      placeholder: 'Type or paste your script here...',
      generate: 'Generate Speech',
      generating: 'Synthesizing audio...',
      voice: 'Voice:',
      emotion: 'Tone:',
      speed: 'Speed:',
    },
  };

  const currentLabel = labels[language] || labels.lao;

  return (
    <div className="bg-[#111622] border border-[#1d263b] rounded-xl p-4 sm:p-5 space-y-3">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-slate-100">
            {currentLabel.title}
          </h2>
        </div>

        {/* Syllable and duration estimation */}
        <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
          <span>~{syllables} {language === 'english' ? 'syllables' : 'พยางค์'}</span>
          <span>•</span>
          <span className="text-slate-300">~{estimatedSec}s</span>
        </div>
      </div>

      {/* Script Textarea */}
      <div className="relative">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          placeholder={currentLabel.placeholder}
          className="w-full bg-[#0c1017] border border-[#1e273b] focus:border-amber-500/80 rounded-lg p-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500/30 leading-relaxed"
        />
      </div>

      {/* Error message */}
      {errorMessage && (
        <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-800/50 text-rose-300 text-xs">
          {errorMessage}
        </div>
      )}

      {/* Quota / Billing Fallback Notice */}
      {isQuotaFallback && (
        <div className="p-3 rounded-lg bg-[#141b29] border border-[#232f48] text-slate-300 text-xs space-y-1.5">
          <div className="flex items-center gap-2 font-semibold text-amber-300">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            <span>
              {cloudErrorReason === '402_PREPAYMENT_DEPLETED'
                ? 'Google Cloud Prepayment Credits Depleted (HTTP 402)'
                : 'Local Harmonic Synthesizer Activated'}
            </span>
          </div>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            Automatic harmonic audio fallback was generated successfully with natural formant tuning.
          </p>
        </div>
      )}

      {/* Active Settings Summary & Action Row */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
        <div className="text-xs text-slate-400 flex items-center gap-2 flex-wrap">
          <span>{currentLabel.voice} <strong className="text-slate-200">{selectedVoice.nameLao}</strong></span>
          <span className="text-slate-700">•</span>
          <span>{currentLabel.emotion} <span className="text-slate-300">{emotion}</span></span>
          <span className="text-slate-700">•</span>
          <span>{currentLabel.speed} <span className="font-mono text-slate-300">{pacing === 'slow' ? '0.85x' : pacing === 'fast' ? '1.2x' : '1.0x'}</span></span>
        </div>

        <button
          onClick={handleGenerate}
          disabled={isGenerating || !text.trim()}
          className="flex items-center justify-center gap-2 px-5 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs shadow-sm transition-all disabled:opacity-50"
        >
          {isGenerating ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>{currentLabel.generating}</span>
            </>
          ) : (
            <>
              <Volume2 className="w-3.5 h-3.5" />
              <span>{currentLabel.generate}</span>
            </>
          )}
        </button>
      </div>

      {/* Generated Audio Card */}
      {audioBase64 && (
        <div className="mt-4 p-3 rounded-lg bg-[#0c1017] border border-[#1e273b] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <audio
              controls
              src={`data:audio/wav;base64,${audioBase64}`}
              className="w-full sm:w-72 accent-amber-500"
            />
            {generatedDuration && (
              <span className="text-xs font-mono text-slate-400 hidden sm:inline">
                {generatedDuration.toFixed(1)}s
              </span>
            )}
          </div>

          <button
            onClick={() => downloadBase64Wav(audioBase64, `speech-${Date.now()}.wav`)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors shadow-sm self-end sm:self-auto"
          >
            <Download className="w-3 h-3" />
            <span>Download WAV</span>
          </button>
        </div>
      )}
    </div>
  );
};
