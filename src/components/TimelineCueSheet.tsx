import React, { useState } from 'react';
import {
  Clock,
  Plus,
  Trash2,
  Copy,
  Play,
  Square,
  ArrowDownUp,
  RefreshCw,
  Filter,
  Layers,
  Sparkles,
} from 'lucide-react';
import { TimelineCue, VoicePersona, LanguageMode } from '../types';
import { estimateLaoSyllables, estimateLaoDurationSec } from '../utils/exportUtils';
import { ALL_VOICE_PERSONAS } from '../data/voices';

interface TimelineCueSheetProps {
  currentLanguage?: LanguageMode;
  availableVoices?: VoicePersona[];
  cues: TimelineCue[];
  setCues: React.Dispatch<React.SetStateAction<TimelineCue[]>>;
  masterVoice: VoicePersona;
  currentPlayTime: number;
  isPlayingMaster: boolean;
  onSynthesizeTimeline: () => void;
  isSynthesizing: boolean;
  onPreviewCue: (cue: TimelineCue) => void;
  previewingCueId: string | null;
  onOpenFilterModal?: () => void;
}

export const TimelineCueSheet: React.FC<TimelineCueSheetProps> = ({
  currentLanguage = 'lao',
  availableVoices,
  cues,
  setCues,
  masterVoice,
  currentPlayTime,
  isPlayingMaster,
  onSynthesizeTimeline,
  isSynthesizing,
  onPreviewCue,
  previewingCueId,
  onOpenFilterModal,
}) => {
  const [activeCueId, setActiveCueId] = useState<string | null>(null);

  const voicesPool = availableVoices && availableVoices.length > 0 ? availableVoices : ALL_VOICE_PERSONAS;

  // Compute total duration of the timeline based on last cue endSec
  const totalDuration = cues.reduce((max, c) => Math.max(max, c.endSec), 0);

  // Add new cue
  const handleAddCue = () => {
    const lastCue = cues[cues.length - 1];
    const startSec = lastCue ? Math.round((lastCue.endSec + 0.3) * 10) / 10 : 0;
    const endSec = Math.round((startSec + 3.0) * 10) / 10;

    const newCue: TimelineCue = {
      id: `cue-${Date.now()}`,
      startSec,
      endSec,
      text: '',
      language: currentLanguage,
      personaId: masterVoice.id,
      voiceName: masterVoice.voiceName,
      persona: masterVoice.nameLao,
      ageGroup: masterVoice.ageGroup,
      gender: masterVoice.gender,
      emotion: 'natural',
    };

    setCues([...cues, newCue]);
    setActiveCueId(newCue.id);
  };

  // Duplicate cue
  const handleDuplicateCue = (idx: number) => {
    const target = cues[idx];
    const duration = target.endSec - target.startSec;
    const newStart = Math.round((target.endSec + 0.3) * 10) / 10;
    const newEnd = Math.round((newStart + duration) * 10) / 10;

    const duplicated: TimelineCue = {
      ...target,
      id: `cue-${Date.now()}`,
      startSec: newStart,
      endSec: newEnd,
      audioBase64: undefined,
    };

    const newCues = [...cues];
    newCues.splice(idx + 1, 0, duplicated);
    setCues(newCues);
  };

  // Delete cue
  const handleDeleteCue = (id: string) => {
    if (cues.length <= 1) return;
    setCues(cues.filter((c) => c.id !== id));
  };

  // Update a field in a cue
  const handleUpdateCue = (id: string, updates: Partial<TimelineCue>) => {
    setCues((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          const updated = { ...c, ...updates };
          if (
            updates.text !== undefined ||
            updates.startSec !== undefined ||
            updates.personaId !== undefined ||
            updates.voiceName !== undefined
          ) {
            updated.audioBase64 = undefined;
          }
          return updated;
        }
        return c;
      })
    );
  };

  // Auto-calculate sequential timings based on syllables
  const handleAutoAlignTimings = () => {
    let currentStart = 0;
    const updated = cues.map((c) => {
      const estimatedSec = estimateLaoDurationSec(c.text || 'Sample');
      const start = Math.round(currentStart * 10) / 10;
      const end = Math.round((start + estimatedSec) * 10) / 10;
      currentStart = end + 0.4;
      return {
        ...c,
        startSec: start,
        endSec: end,
        audioBase64: undefined,
      };
    });
    setCues(updated);
  };

  // Multi-Voice Mix Helper
  const handleApplyVoiceMixPattern = (personaIds: string[]) => {
    const personas = personaIds
      .map((id) => voicesPool.find((v) => v.id === id) || ALL_VOICE_PERSONAS.find((v) => v.id === id))
      .filter((v): v is VoicePersona => Boolean(v));
    if (personas.length === 0) return;

    setCues((prev) =>
      prev.map((cue, idx) => {
        const p = personas[idx % personas.length];
        return {
          ...cue,
          personaId: p.id,
          voiceName: p.voiceName,
          persona: p.nameLao,
          ageGroup: p.ageGroup,
          gender: p.gender,
          instruction: p.defaultInstruction,
          audioBase64: undefined,
        };
      })
    );
  };

  // Load 4-generation family sample based on language
  const handleLoad4GenFamilyDemo = () => {
    let demoLines: Array<{ personaId: string; text: string; emotion: string }> = [];

    if (currentLanguage === 'thai') {
      demoLines = [
        {
          personaId: 'nong_mali',
          text: 'คุณตาขา วันนี้เล่านิทานสนุกๆ ให้หนูฟังอีกนะคะ!',
          emotion: 'excited',
        },
        {
          personaId: 'ta_thong',
          text: 'มาๆ หลานรัก มานั่งข้างๆ ตานี่ เดี๋ยวตาจะเล่าเรื่องป่าหิมพานต์ให้ฟังนะ',
          emotion: 'warm',
        },
        {
          personaId: 'non',
          text: 'พ่อกับแม่เตรียมขนมอร่อยๆ กับน้ำผลไม้มาให้ทุกคนทานด้วยครับ',
          emotion: 'friendly',
        },
        {
          personaId: 'fah',
          text: 'ใช่แล้วค่ะ นั่งฟังนิทานด้วยกัน ทานขนมด้วยกัน อบอุ่นจังเลยนะคะ',
          emotion: 'cheerful',
        },
      ];
    } else if (currentLanguage === 'english') {
      demoLines = [
        {
          personaId: 'lily',
          text: 'Grandpa, could you please tell us that magical adventure story again?',
          emotion: 'excited',
        },
        {
          personaId: 'arthur',
          text: 'Of course, my dear. Gather round the fireplace, and let us begin our journey.',
          emotion: 'warm',
        },
        {
          personaId: 'oliver',
          text: 'I have brought hot cocoa and fresh cookies for everyone to enjoy.',
          emotion: 'friendly',
        },
        {
          personaId: 'emma',
          text: 'Wonderful! There is nothing better than family storytime together.',
          emotion: 'cheerful',
        },
      ];
    } else {
      demoLines = [
        {
          personaId: 'nong_noy',
          text: 'ພໍ່ຕູ້ເຈົ້າຂາ! ມື້ນີ້ເລົ່ານິທານພື້ນບ້ານລາວ ໃຫ້ຫຼານຟັງແດ່ເດີ້!',
          emotion: 'excited',
        },
        {
          personaId: 'photou_khamphan',
          text: 'ໂອ້... ມາໆ ຫຼານຮັກ, ມານັ່ງໃກ້ໆພໍ່ຕູ້ພີ້ເດີ ດຽວພໍ່ຕູ້ຊິເລົ່າເລື່ອງພະຍານາກແມ່ນ້ຳຂອງໃຫ້ຟັງ.',
          emotion: 'warm',
        },
        {
          personaId: 'somphone',
          text: 'ອີ່ພໍ່ກັບອີ່ແມ່ ກໍເອົາໝາກໄມ້ສົດໆ ມາໃຫ້ກິນນຳກັນແລ້ວເດີ ທຸກຄົນ!',
          emotion: 'cheerful',
        },
        {
          personaId: 'khamla',
          text: 'ແມ່ນແລ້ວເຈົ້າ, ຟັງນິທານພໍ່ຕູ້ໄປນຳ ກິນໝາກມ່ວງຫວານໆໄປນຳ ມ່ວນແທ້ໆເນາະ!',
          emotion: 'friendly',
        },
      ];
    }

    let curStart = 0;
    const builtCues: TimelineCue[] = demoLines.map((item, i) => {
      const p = voicesPool.find((v) => v.id === item.personaId) || ALL_VOICE_PERSONAS.find((v) => v.id === item.personaId) || masterVoice;
      const dur = estimateLaoDurationSec(item.text, p.defaultPacing);
      const startSec = Math.round(curStart * 10) / 10;
      const endSec = Math.round((startSec + dur) * 10) / 10;
      curStart = endSec + 0.4;
      return {
        id: `cue-mix-${Date.now()}-${i}`,
        startSec,
        endSec,
        text: item.text,
        language: currentLanguage,
        personaId: p.id,
        voiceName: p.voiceName,
        persona: p.nameLao,
        ageGroup: p.ageGroup,
        gender: p.gender,
        emotion: item.emotion,
        instruction: p.defaultInstruction,
      };
    });

    setCues(builtCues);
  };

  const resolveCuePersona = (cue: TimelineCue): VoicePersona => {
    if (cue.personaId) {
      const byId = voicesPool.find((v) => v.id === cue.personaId) || ALL_VOICE_PERSONAS.find((v) => v.id === cue.personaId);
      if (byId) return byId;
    }
    if (cue.persona) {
      const byName = voicesPool.find((v) => v.nameLao === cue.persona) || ALL_VOICE_PERSONAS.find((v) => v.nameLao === cue.persona);
      if (byName) return byName;
    }
    if (cue.voiceName) {
      const byVoice = voicesPool.find((v) => v.voiceName === cue.voiceName) || ALL_VOICE_PERSONAS.find((v) => v.voiceName === cue.voiceName);
      if (byVoice) return byVoice;
    }
    return masterVoice;
  };

  const cueSheetLabels = {
    lao: {
      title: 'ທາມລາຍມິກສຽງ (Timeline Cue Sheet)',
      unit: 'ທ່ອນ',
      quickMix: 'ມິກສຽງດ່ວນ',
      filter: 'ກັ່ນຕອງບົດ',
      align: 'ຈັດເວລາ',
      add: 'ເພີ່ມທ່ອນ',
      synthesize: 'ມິກສຽງທັງໝົດ',
      mixDemo: '+ ໂຫຼດບົດຕົວຢ່າງຄອບຄົວ 4 ໄວ',
      allMain: 'ໃຊ້ສຽງຫຼັກທັງໝົດ',
    },
    thai: {
      title: 'ไทม์ไลน์มิกซ์เสียง (Timeline Cue Sheet)',
      unit: 'ท่อน',
      quickMix: 'มิกซ์เสียงด่วน',
      filter: 'กรองและแบ่งบท',
      align: 'จัดเวลาออโต้',
      add: 'เพิ่มท่อน',
      synthesize: 'มิกซ์เสียงทั้งหมด',
      mixDemo: '+ โหลดบทตัวอย่างครอบครัว 4 วัย',
      allMain: 'ใช้เสียงหลักทั้งหมด',
    },
    english: {
      title: 'Timeline Cue Sheet (Multi-Voice Mixer)',
      unit: 'cues',
      quickMix: 'Quick Mix',
      filter: 'Filter & Split',
      align: 'Auto Align',
      add: 'Add Cue',
      synthesize: 'Master Mix',
      mixDemo: '+ Load 4-Gen Family Demo',
      allMain: 'Apply Master Voice to All',
    },
  };

  const labels = cueSheetLabels[currentLanguage] || cueSheetLabels.lao;

  return (
    <div className="bg-[#111622] border border-[#1d263b] rounded-xl p-3 sm:p-4 space-y-3">
      {/* Top Bar: Title, Count & Studio Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-400 shrink-0" />
          <h2 className="text-xs sm:text-sm font-semibold text-slate-100">
            {labels.title}
          </h2>
          <span className="text-[11px] font-mono text-slate-400">
            • {cues.length} {labels.unit} ({totalDuration.toFixed(1)}s)
          </span>
        </div>

        {/* Action Toolbar */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Quick Voice Mix Dropdown/Menu */}
          <div className="relative group">
            <button
              type="button"
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#161f30] hover:bg-[#202c42] border border-[#232f48] text-xs text-slate-300 hover:text-white transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>{labels.quickMix}</span>
            </button>
            <div className="absolute right-0 mt-1.5 w-60 p-1.5 bg-[#0f1420] border border-[#232f48] rounded-lg shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-30 space-y-0.5">
              <button
                type="button"
                onClick={() =>
                  currentLanguage === 'thai'
                    ? handleApplyVoiceMixPattern(['non', 'fah'])
                    : currentLanguage === 'english'
                    ? handleApplyVoiceMixPattern(['oliver', 'emma'])
                    : handleApplyVoiceMixPattern(['somphone', 'khamla'])
                }
                className="w-full text-left px-2.5 py-1.5 rounded text-xs text-slate-300 hover:text-white hover:bg-[#1a2336] transition-colors"
              >
                {currentLanguage === 'english' ? 'Male + Female Alternating' : 'ຊາຍ + ຍິງ ສະຫຼັບກັນ'}
              </button>
              <button
                type="button"
                onClick={() =>
                  currentLanguage === 'thai'
                    ? handleApplyVoiceMixPattern(['nong_mali', 'ta_thong', 'non', 'fah', 'yai_bua'])
                    : currentLanguage === 'english'
                    ? handleApplyVoiceMixPattern(['lily', 'arthur', 'oliver', 'emma', 'margaret'])
                    : handleApplyVoiceMixPattern(['nong_noy', 'photou_khamphan', 'somphone', 'khamla', 'maetou_bounmi'])
                }
                className="w-full text-left px-2.5 py-1.5 rounded text-xs text-slate-300 hover:text-white hover:bg-[#1a2336] transition-colors"
              >
                {currentLanguage === 'english' ? '4-Generation Family Mix' : 'ມິກ 4 ໄວ (ເດັກ + ຜູ້ເຖົ້າ + ຊາຍ + ຍິງ)'}
              </button>
              <button
                type="button"
                onClick={handleLoad4GenFamilyDemo}
                className="w-full text-left px-2.5 py-1.5 rounded text-xs text-amber-400 hover:bg-[#1a2336] transition-colors font-medium"
              >
                {labels.mixDemo}
              </button>
              <button
                type="button"
                onClick={() => handleApplyVoiceMixPattern([masterVoice.id])}
                className="w-full text-left px-2.5 py-1.5 rounded text-xs text-slate-400 hover:text-slate-200 hover:bg-[#1a2336] transition-colors"
              >
                {labels.allMain}
              </button>
            </div>
          </div>

          {/* Filter & Split Modal */}
          {onOpenFilterModal && (
            <button
              type="button"
              onClick={onOpenFilterModal}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#161f30] hover:bg-[#202c42] border border-[#232f48] text-xs text-slate-300 hover:text-white transition-colors"
              title="ກັ່ນຕອງຄຳສັບ ແລະ ແບ່ງຂໍ້ຄວາມຍາວ"
            >
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <span>{labels.filter}</span>
            </button>
          )}

          {/* Auto Align */}
          <button
            type="button"
            onClick={handleAutoAlignTimings}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#161f30] hover:bg-[#202c42] border border-[#232f48] text-xs text-slate-300 hover:text-white transition-colors"
            title="ຈັດເວລາອັດຕະໂນມັດ"
          >
            <ArrowDownUp className="w-3.5 h-3.5 text-slate-400" />
            <span>{labels.align}</span>
          </button>

          {/* Add Cue */}
          <button
            type="button"
            onClick={handleAddCue}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#182338] hover:bg-[#21304d] border border-[#28395c] text-xs text-amber-300 hover:text-amber-200 font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{labels.add}</span>
          </button>

          {/* Master Mix Button */}
          <button
            type="button"
            onClick={onSynthesizeTimeline}
            disabled={isSynthesizing || cues.length === 0}
            className="flex items-center gap-1.5 px-3 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs shadow-sm transition-all disabled:opacity-50"
          >
            {isSynthesizing ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Generating...</span>
              </>
            ) : (
              <>
                <Layers className="w-3.5 h-3.5" />
                <span>{labels.synthesize}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Visual Timeline Track Ruler */}
      <div className="bg-[#0b0f17] border border-[#1d263b] rounded-lg p-2.5 relative overflow-hidden">
        <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 mb-1.5">
          <span>00:00.0</span>
          <span className="text-slate-400">
            {totalDuration.toFixed(1)}s
          </span>
        </div>

        {/* Timeline Bar with Visual Blocks */}
        <div className="relative h-9 bg-[#111622] rounded overflow-hidden border border-[#1b2336] flex items-center">
          {/* Subtle Ruler Ticks */}
          <div className="absolute inset-0 flex justify-between px-2 pointer-events-none opacity-15">
            {Array.from({ length: 11 }).map((_, i) => (
              <div key={i} className="h-full border-r border-slate-400 w-0" />
            ))}
          </div>

          {/* Cue Blocks plotted on timeline */}
          {cues.map((cue, idx) => {
            const maxTrackDuration = Math.max(totalDuration, 1);
            const leftPct = (cue.startSec / maxTrackDuration) * 100;
            const widthPct = Math.max(2, ((cue.endSec - cue.startSec) / maxTrackDuration) * 100);
            const isActive =
              currentPlayTime >= cue.startSec && currentPlayTime <= cue.endSec;
            const cuePersona = resolveCuePersona(cue);

            return (
              <div
                key={cue.id}
                onClick={() => setActiveCueId(cue.id)}
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                className={`absolute top-1 bottom-1 rounded cursor-pointer transition-all border px-1.5 flex items-center justify-between text-[9px] font-mono truncate ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 font-bold border-amber-300 z-20'
                    : activeCueId === cue.id
                    ? 'bg-[#253248] text-slate-100 border-amber-500/50 z-10'
                    : 'bg-[#161f30] text-slate-300 border-[#24314c] hover:bg-[#1d2940]'
                }`}
                title={`Cue #${idx + 1} [${cuePersona.nameLao}]: ${cue.startSec}s - ${cue.endSec}s`}
              >
                <span className="font-semibold">{idx + 1}</span>
                <span className="truncate ml-1 hidden sm:inline text-slate-400">
                  {cuePersona.nameLao.split(' ')[0]}
                </span>
                <span className="text-[8px] opacity-70">
                  {(cue.endSec - cue.startSec).toFixed(1)}s
                </span>
              </div>
            );
          })}

          {/* Current Playhead Scrubber */}
          {totalDuration > 0 && (
            <div
              style={{
                left: `${Math.min(100, (currentPlayTime / totalDuration) * 100)}%`,
              }}
              className="absolute top-0 bottom-0 w-0.5 bg-amber-400 z-30 pointer-events-none transition-all duration-75"
            >
              <div className="w-2 h-2 rounded-full bg-amber-400 -ml-[3px] -mt-0.5" />
            </div>
          )}
        </div>
      </div>

      {/* Cues Editor List */}
      <div className="space-y-2.5">
        {cues.map((cue, index) => {
          const duration = Math.round((cue.endSec - cue.startSec) * 10) / 10;
          const syllables = estimateLaoSyllables(cue.text);
          const isCurrentActive =
            currentPlayTime >= cue.startSec && currentPlayTime <= cue.endSec;
          const isPreviewing = previewingCueId === cue.id;
          const activePersona = resolveCuePersona(cue);

          return (
            <div
              key={cue.id}
              className={`rounded-lg p-2.5 border transition-all ${
                isCurrentActive
                  ? 'bg-[#161e2e] border-amber-500/80 shadow-sm'
                  : activeCueId === cue.id
                  ? 'bg-[#131a28] border-[#293752]'
                  : 'bg-[#0f1420] border-[#1c263c] hover:border-[#26334e]'
              }`}
            >
              {/* Cue Header Row */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1.5 mb-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  {/* Index badge */}
                  <span className="w-5 h-5 rounded bg-[#182336] text-slate-300 font-mono text-[11px] font-semibold flex items-center justify-center">
                    {String(index + 1).padStart(2, '0')}
                  </span>

                  {/* Persona Selector Dropdown */}
                  <select
                    value={activePersona.id}
                    onChange={(e) => {
                      const chosen = voicesPool.find((vp) => vp.id === e.target.value) || ALL_VOICE_PERSONAS.find((vp) => vp.id === e.target.value);
                      if (chosen) {
                        handleUpdateCue(cue.id, {
                          personaId: chosen.id,
                          voiceName: chosen.voiceName,
                          persona: chosen.nameLao,
                          ageGroup: chosen.ageGroup,
                          gender: chosen.gender,
                          instruction: chosen.defaultInstruction,
                        });
                      }
                    }}
                    className="bg-[#161f30] border border-[#24314c] rounded px-2 py-0.5 text-xs text-amber-300 font-medium focus:outline-none focus:border-amber-500"
                  >
                    <optgroup label="Female">
                      {voicesPool
                        .filter((vp) => vp.gender === 'female' && vp.ageGroup !== 'child' && vp.ageGroup !== 'elderly')
                        .map((vp) => (
                          <option key={vp.id} value={vp.id}>
                            {vp.nameLao} ({vp.badge})
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="Male">
                      {voicesPool
                        .filter((vp) => vp.gender === 'male' && vp.ageGroup !== 'child' && vp.ageGroup !== 'elderly')
                        .map((vp) => (
                          <option key={vp.id} value={vp.id}>
                            {vp.nameLao} ({vp.badge})
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="Children">
                      {voicesPool
                        .filter((vp) => vp.ageGroup === 'child')
                        .map((vp) => (
                          <option key={vp.id} value={vp.id}>
                            {vp.nameLao} ({vp.badge})
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="Elderly">
                      {voicesPool
                        .filter((vp) => vp.ageGroup === 'elderly')
                        .map((vp) => (
                          <option key={vp.id} value={vp.id}>
                            {vp.nameLao} ({vp.badge})
                          </option>
                        ))}
                    </optgroup>
                  </select>

                  {/* Timing Inputs */}
                  <div className="flex items-center gap-1 text-[11px] font-mono text-slate-400 bg-[#0c1017] px-2 py-0.5 rounded border border-[#1e273b]">
                    <span>Start:</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={cue.startSec}
                      onChange={(e) =>
                        handleUpdateCue(cue.id, {
                          startSec: Math.max(0, parseFloat(e.target.value) || 0),
                        })
                      }
                      className="w-12 bg-transparent text-slate-200 text-center focus:outline-none"
                    />
                    <span>s</span>
                    <span className="text-slate-600">➔</span>
                    <span>End:</span>
                    <input
                      type="number"
                      step="0.1"
                      min={cue.startSec + 0.5}
                      value={cue.endSec}
                      onChange={(e) =>
                        handleUpdateCue(cue.id, {
                          endSec: Math.max(cue.startSec + 0.5, parseFloat(e.target.value) || cue.startSec + 1),
                        })
                      }
                      className="w-12 bg-transparent text-slate-200 text-center focus:outline-none"
                    />
                    <span>s</span>
                    <span className="text-slate-500 ml-1">({duration.toFixed(1)}s)</span>
                  </div>

                  {cue.text && (
                    <span className="text-[10px] text-slate-500 font-mono hidden md:inline">
                      ~{syllables} syll
                    </span>
                  )}
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-1 self-end sm:self-auto">
                  {/* Single Cue Preview */}
                  <button
                    type="button"
                    onClick={() => onPreviewCue(cue)}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                      isPreviewing
                        ? 'bg-rose-500 text-white'
                        : 'bg-[#182133] hover:bg-[#202c42] text-amber-300'
                    }`}
                    title="Play Cue"
                  >
                    {isPreviewing ? (
                      <>
                        <Square className="w-2.5 h-2.5 fill-current" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-2.5 h-2.5 fill-current" />
                        <span>Play</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDuplicateCue(index)}
                    className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-[#182133] transition-colors"
                    title="Duplicate"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteCue(cue.id)}
                    disabled={cues.length <= 1}
                    className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-[#182133] disabled:opacity-30 transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Text Input */}
              <div className="relative">
                <textarea
                  value={cue.text}
                  onChange={(e) => handleUpdateCue(cue.id, { text: e.target.value })}
                  placeholder={`Script for ${cue.startSec}s - ${cue.endSec}s...`}
                  rows={2}
                  className="w-full bg-[#0c1017] border border-[#1e273b] focus:border-amber-500/80 rounded-md p-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500/30 leading-relaxed"
                />
              </div>

              {/* Sub-row: Emotion & Director Note */}
              <div className="mt-1.5 flex flex-wrap items-center gap-2 pt-1.5 border-t border-[#161f30] text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-slate-500">Emotion:</span>
                  <input
                    type="text"
                    value={cue.emotion || 'natural'}
                    onChange={(e) => handleUpdateCue(cue.id, { emotion: e.target.value })}
                    placeholder="natural, cheerful..."
                    className="bg-[#0c1017] border border-[#1e273b] rounded px-2 py-0.5 text-[11px] text-slate-300 w-24 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="flex items-center gap-1.5 flex-1 min-w-[160px]">
                  <span className="text-[10px] text-slate-500">Note:</span>
                  <input
                    type="text"
                    value={cue.instruction || ''}
                    onChange={(e) => handleUpdateCue(cue.id, { instruction: e.target.value })}
                    placeholder="Accent note or nuance..."
                    className="bg-[#0c1017] border border-[#1e273b] rounded px-2 py-0.5 text-[11px] text-slate-300 flex-1 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
