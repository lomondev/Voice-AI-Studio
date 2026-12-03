import React, { useState, useRef, useEffect } from 'react';
import { Volume2, Check, Filter, Play, Square, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react';
import { VoicePersona, LanguageMode } from '../types';

interface VoiceSelectorProps {
  currentLanguage: LanguageMode;
  availableVoices: VoicePersona[];
  selectedVoice: VoicePersona;
  onSelectVoice: (voice: VoicePersona) => void;
  pacing: 'slow' | 'normal' | 'fast';
  setPacing: (p: 'slow' | 'normal' | 'fast') => void;
  emotion: string;
  setEmotion: (e: string) => void;
  onSaveSettings?: () => void;
}

const EMOTIONS_BY_LANG: Record<LanguageMode, Array<{ id: string; label: string }>> = {
  lao: [
    { id: 'natural', label: 'ທຳມະຊາດ' },
    { id: 'cheerful', label: 'ສົດໃສ' },
    { id: 'polite', label: 'ສຸພາບ' },
    { id: 'formal', label: 'ທາງການ' },
    { id: 'storyteller', label: 'ເລົ່ານິທານ' },
    { id: 'excited', label: 'ຕື່ນເຕັ້ນ' },
  ],
  thai: [
    { id: 'natural', label: 'ธรรมชาติ' },
    { id: 'cheerful', label: 'สดใส' },
    { id: 'polite', label: 'สุภาพ' },
    { id: 'formal', label: 'ทางการ' },
    { id: 'storyteller', label: 'เล่านิทาน' },
    { id: 'excited', label: 'ตื่นเต้น' },
  ],
  english: [
    { id: 'natural', label: 'Natural' },
    { id: 'cheerful', label: 'Cheerful' },
    { id: 'polite', label: 'Polite' },
    { id: 'formal', label: 'Formal' },
    { id: 'storyteller', label: 'Storyteller' },
    { id: 'excited', label: 'Excited' },
  ],
};

export const VoiceSelector: React.FC<VoiceSelectorProps> = ({
  currentLanguage,
  availableVoices,
  selectedVoice,
  onSelectVoice,
  pacing,
  setPacing,
  emotion,
  setEmotion,
}) => {
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [isGridExpanded, setIsGridExpanded] = useState<boolean>(false);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);
  const audioCacheRef = useRef<Record<string, string>>({});
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
    };
  }, []);

  const hasClonedVoices = availableVoices.some((v) => v.isCloned || v.id.startsWith('clone_'));

  const getFilterCategories = () => {
    const cloneTab = hasClonedVoices
      ? [
          {
            id: 'cloned',
            label:
              currentLanguage === 'english'
                ? '★ Cloned'
                : currentLanguage === 'thai'
                ? '★ เสียงโคลน'
                : '★ ສຽງໂຄລນ',
          },
        ]
      : [];

    if (currentLanguage === 'thai') {
      return [
        { id: 'all', label: 'ทั้งหมด' },
        ...cloneTab,
        { id: 'isan', label: 'ภาษาอีสาน' },
        { id: 'male', label: 'ผู้ชาย' },
        { id: 'female', label: 'ผู้หญิง' },
        { id: 'child', label: 'เด็ก' },
        { id: 'elderly', label: 'ผู้สูงอายุ' },
        { id: 'northern', label: 'ล้านนา/เหนือ' },
      ];
    }
    if (currentLanguage === 'english') {
      return [
        { id: 'all', label: 'All' },
        ...cloneTab,
        { id: 'male', label: 'Male' },
        { id: 'female', label: 'Female' },
        { id: 'child', label: 'Child' },
        { id: 'elderly', label: 'Elderly' },
        { id: 'american', label: 'US' },
        { id: 'british', label: 'UK' },
      ];
    }
    return [
      { id: 'all', label: 'ທັງໝົດ' },
      ...cloneTab,
      { id: 'male', label: 'ຜູ້ຊາຍ' },
      { id: 'female', label: 'ຜູ້ຍິງ' },
      { id: 'child', label: 'ເດັກນ້ອຍ' },
      { id: 'elderly', label: 'ຜູ້ເຖົ້າ' },
      { id: 'luangprabang', label: 'ຫຼວງພະບາງ' },
      { id: 'champasak', label: 'ພາກໃຕ້' },
    ];
  };

  const filteredVoices = availableVoices.filter((v) => {
    if (filterCategory === 'all') return true;
    if (filterCategory === 'cloned') return v.isCloned || v.id.startsWith('clone_');
    if (filterCategory === 'male') return v.gender === 'male' && v.ageGroup !== 'child' && v.ageGroup !== 'elderly';
    if (filterCategory === 'female') return v.gender === 'female' && v.ageGroup !== 'child' && v.ageGroup !== 'elderly';
    if (filterCategory === 'child') return v.ageGroup === 'child';
    if (filterCategory === 'elderly') return v.ageGroup === 'elderly';
    return v.dialect === filterCategory;
  });

  const handlePreviewVoice = async (e: React.MouseEvent, voice: VoicePersona) => {
    e.stopPropagation();
    if (previewingId === voice.id) {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
      }
      setPreviewingId(null);
      return;
    }

    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }

    setPreviewingId(voice.id);

    try {
      let audioBase64 = audioCacheRef.current[voice.id];
      if (!audioBase64 && voice.referenceAudioBase64) {
        audioBase64 = voice.referenceAudioBase64;
        audioCacheRef.current[voice.id] = audioBase64;
      }
      if (!audioBase64) {
        setLoadingPreviewId(voice.id);
        const textToSpeak = voice.previewIntroLao || `Hello, my name is ${voice.nameLao}`;
        const res = await fetch('/api/tts/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: textToSpeak,
            language: voice.language || currentLanguage,
            voiceName: voice.voiceName,
            persona: voice.nameLao,
            ageGroup: voice.ageGroup,
            gender: voice.gender,
            emotion: 'natural',
            pacing: voice.defaultPacing || 'normal',
            instruction: voice.defaultInstruction,
          }),
        });
        const data = await res.json().catch(() => ({}));
        setLoadingPreviewId(null);
        if (res.ok && data.audioBase64) {
          audioBase64 = data.audioBase64;
          audioCacheRef.current[voice.id] = audioBase64;
        }
      }

      if (audioBase64) {
        if (!previewAudioRef.current) {
          previewAudioRef.current = new Audio();
        }
        const audio = previewAudioRef.current;
        audio.src = `data:audio/wav;base64,${audioBase64}`;
        audio.onended = () => setPreviewingId(null);
        audio.onerror = () => setPreviewingId(null);
        await audio.play();
      } else {
        setPreviewingId(null);
      }
    } catch (err) {
      console.error('Error previewing voice:', err);
      setLoadingPreviewId(null);
      setPreviewingId(null);
    }
  };

  const emotions = EMOTIONS_BY_LANG[currentLanguage] || EMOTIONS_BY_LANG.lao;

  return (
    <div className="bg-[#111622] border border-[#1d263b] rounded-xl p-3 sm:p-3.5 space-y-2.5">
      {/* Top Header & Active Voice Quick Controls */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-2.5 pb-2.5 border-b border-[#1b2336]">
        {/* Active Voice Info */}
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#182133] border border-[#26334d] flex items-center justify-center font-bold text-xs text-amber-400 shrink-0">
            {selectedVoice.nameLao.charAt(0) || 'V'}
          </div>
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-xs text-slate-100">{selectedVoice.nameLao}</span>
              <span className="text-[10px] text-slate-400 font-mono">({selectedVoice.ageLabel})</span>
              <span className="text-[9px] font-mono text-amber-400/90 bg-amber-500/10 px-1.5 py-0.2 rounded border border-amber-500/20">
                {selectedVoice.badge}
              </span>
            </div>
            <p className="text-[10px] text-slate-400 max-w-sm sm:max-w-md line-clamp-1">
              {selectedVoice.description}
            </p>
          </div>

          {/* Quick Preview Button */}
          <button
            type="button"
            onClick={(e) => handlePreviewVoice(e, selectedVoice)}
            className="flex items-center gap-1 px-2 py-1 rounded-md bg-[#182133] hover:bg-[#202b42] text-amber-400 hover:text-amber-300 border border-[#26334d] text-xs transition-colors shrink-0 ml-1"
            title="ຟັງຕົວຢ່າງສຽງ / ทดลองฟังเสียง"
          >
            {loadingPreviewId === selectedVoice.id ? (
              <>
                <RefreshCw className="w-3 h-3 animate-spin text-amber-400" />
                <span className="text-[10px]">Loading...</span>
              </>
            ) : previewingId === selectedVoice.id ? (
              <>
                <Square className="w-3 h-3 fill-current text-rose-400" />
                <span className="text-[10px] text-rose-300">Stop</span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-current text-amber-400" />
                <span className="text-[10px]">
                  {currentLanguage === 'english' ? 'Sample' : currentLanguage === 'thai' ? 'ฟังเสียง' : 'ຟັງສຽງ'}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Voice Tuning: Emotion & Pacing */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Emotion */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-slate-400 font-medium">
              {currentLanguage === 'english' ? 'Emotion:' : currentLanguage === 'thai' ? 'อารมณ์:' : 'ອາລົມ:'}
            </span>
            <div className="flex items-center p-0.5 bg-[#0c1017] rounded-md border border-[#1e273b] text-xs">
              {emotions.map((em) => (
                <button
                  key={em.id}
                  type="button"
                  onClick={() => setEmotion(em.id)}
                  className={`px-1.5 py-0.5 rounded text-[10px] sm:text-[11px] transition-colors ${
                    emotion === em.id
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {em.label}
                </button>
              ))}
            </div>
          </div>

          {/* Pacing */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-slate-400 font-medium">
              {currentLanguage === 'english' ? 'Speed:' : currentLanguage === 'thai' ? 'ความเร็ว:' : 'ຄວາມໄວ:'}
            </span>
            <div className="flex items-center p-0.5 bg-[#0c1017] rounded-md border border-[#1e273b] text-xs">
              {[
                { id: 'slow', label: '0.85x' },
                { id: 'normal', label: '1.0x' },
                { id: 'fast', label: '1.2x' },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPacing(p.id as any)}
                  className={`px-1.5 py-0.5 rounded text-[10px] sm:text-[11px] font-mono transition-colors ${
                    pacing === p.id
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Collapse/Expand Toggle */}
          <button
            type="button"
            onClick={() => setIsGridExpanded(!isGridExpanded)}
            className="flex items-center gap-1 px-2 py-1 rounded-md bg-[#182133] hover:bg-[#202b42] text-slate-300 hover:text-white border border-[#26334d] text-xs transition-colors ml-auto lg:ml-0"
          >
            <span className="text-[11px]">
              {isGridExpanded
                ? currentLanguage === 'english'
                  ? 'Hide Voices'
                  : currentLanguage === 'thai'
                  ? 'ซ่อนรายชื่อ'
                  : 'ເຊື່ອງລາຍຊື່'
                : currentLanguage === 'english'
                ? `Change Voice (${availableVoices.length})`
                : currentLanguage === 'thai'
                ? `เปลี่ยนเสียง (${availableVoices.length})`
                : `ປ່ຽນສຽງ (${availableVoices.length})`}
            </span>
            {isGridExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Expandable Voice Persona Grid */}
      {isGridExpanded && (
        <div className="space-y-2.5 pt-0.5">
          {/* Category Filter Pills */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-[10px] text-slate-400 mr-1 flex items-center gap-1">
                <Filter className="w-3 h-3 text-slate-500" />
                <span>
                  {currentLanguage === 'english' ? 'Filter:' : currentLanguage === 'thai' ? 'หมวดหมู่:' : 'ໝວດໝູ່:'}
                </span>
              </span>
              {getFilterCategories().map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setFilterCategory(cat.id)}
                  className={`px-2 py-0.5 rounded text-[10px] sm:text-[11px] transition-colors ${
                    filterCategory === cat.id
                      ? 'bg-[#222d44] text-amber-300 font-medium'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-[#182133]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="text-[10px] text-slate-500 font-mono">
              {filteredVoices.length}{' '}
              {currentLanguage === 'english' ? 'voices' : currentLanguage === 'thai' ? 'เสียง' : 'ສຽງ'}
            </div>
          </div>

          {/* Persona Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {filteredVoices.map((voice) => {
              const isSelected = selectedVoice.id === voice.id;
              const isPreviewing = previewingId === voice.id;

              return (
                <div
                  key={voice.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  onClick={() => onSelectVoice(voice)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectVoice(voice);
                    }
                  }}
                  className={`relative cursor-pointer rounded-lg p-2.5 transition-all text-left border flex flex-col justify-between outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 focus-visible:ring-offset-1 focus-visible:ring-offset-[#0b0f17] ${
                    isSelected
                      ? 'bg-[#182030] border-amber-500/80 shadow-sm'
                      : 'bg-[#0f1420] hover:bg-[#151c2c] border-[#1d263b] hover:border-[#27334d]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-1.5 mb-1">
                      <div className="flex items-center gap-1.5">
                        <div className="w-6 h-6 rounded bg-[#1c263c] flex items-center justify-center text-[10px] font-semibold text-slate-200 shrink-0">
                          {voice.nameLao.charAt(0)}
                        </div>
                        <div>
                          <div className="font-semibold text-xs text-slate-100 truncate max-w-[100px] sm:max-w-[130px]">
                            {voice.nameLao}
                          </div>
                          <div className="text-[9px] text-slate-400 font-mono leading-none">
                            {voice.ageLabel}
                          </div>
                        </div>
                      </div>

                      {isSelected && (
                        <div className="w-3.5 h-3.5 rounded-full bg-amber-500 flex items-center justify-center text-slate-950 shrink-0">
                          <Check className="w-2 h-2 stroke-[3]" />
                        </div>
                      )}
                    </div>

                    <p className="text-[10px] text-slate-400 line-clamp-1 leading-relaxed">
                      {voice.description}
                    </p>
                  </div>

                  {/* Card Footer: Tag & Play */}
                  <div className="flex items-center justify-between pt-1.5 border-t border-[#1c263c] mt-1.5">
                    <span className="text-[9px] text-slate-500 font-mono">
                      {voice.badge}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => handlePreviewVoice(e, voice)}
                      className={`text-[9px] flex items-center gap-1 px-1.5 py-0.5 rounded transition-colors ${
                        isPreviewing
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'text-slate-400 hover:text-amber-300 hover:bg-[#1a2337]'
                      }`}
                      title={`Sample ${voice.nameLao}`}
                    >
                      {loadingPreviewId === voice.id ? (
                        <RefreshCw className="w-2.5 h-2.5 animate-spin text-amber-400" />
                      ) : isPreviewing ? (
                        <>
                          <Square className="w-2 h-2 fill-current text-rose-400" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-2 h-2 fill-current text-amber-400" />
                          <span>
                            {currentLanguage === 'english' ? 'Play' : currentLanguage === 'thai' ? 'ฟัง' : 'ຟັງ'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
