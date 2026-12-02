import React, { useState } from 'react';
import { Sliders, Wand2, PlusCircle, HelpCircle, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react';
import { LANGUAGE_INSTRUCTION_TEMPLATES, LANGUAGE_PARTICLES } from '../data/voices';
import { LanguageMode } from '../types';

interface InstructionDirectorProps {
  currentLanguage?: LanguageMode;
  instruction: string;
  setInstruction: (ins: string) => void;
  onInsertParticle: (particle: string) => void;
  onOptimizeScript?: () => void;
  isOptimizing?: boolean;
  onSaveSettings?: () => void;
  isSaved?: boolean;
}

export const InstructionDirector: React.FC<InstructionDirectorProps> = ({
  currentLanguage = 'lao',
  instruction,
  setInstruction,
  onInsertParticle,
  onOptimizeScript,
  isOptimizing = false,
}) => {
  const [showParticleHelp, setShowParticleHelp] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const templates = LANGUAGE_INSTRUCTION_TEMPLATES[currentLanguage] || LANGUAGE_INSTRUCTION_TEMPLATES.lao;
  const particles = LANGUAGE_PARTICLES[currentLanguage] || LANGUAGE_PARTICLES.lao;

  const labels = {
    lao: {
      title: 'ຄຳສັ່ງກຳກັບ AI & ສຳນຽງ (Director Prompt)',
      sub: '• ກຳນົດລັກສະນະນ້ຳສຽງ ແລະ ຈັງຫວະເວົ້າ',
      optimizeBtn: 'AI ຊ່ວຍເກົາບົດ & ແບ່ງວິນາທີ',
      optimizing: 'ກຳລັງວິເຄາະ...',
      tplLabel: 'ແມ່ແບບ:',
      particleLabel: 'ແທັກຈັງຫວະ:',
      helpLabel: 'ຄຳອະທິບາຍແທັກ',
      placeholder: 'ຕົວຢ່າງ: ເວົ້າພາສາລາວສຳນຽງວຽງຈັນແທ້ໆ ອອກສຽງວັນນະຍຸດ 5 ສຽງໃຫ້ຊັດເຈນ...',
    },
    thai: {
      title: 'คำสั่งกำกับ AI & สำเนียง (Director Prompt)',
      sub: '• กำหนดโทนเสียง อารมณ์ และจังหวะการพูด',
      optimizeBtn: 'AI ช่วยเกลาบท & จัดไทม์ไลน์',
      optimizing: 'กำลังวิเคราะห์...',
      tplLabel: 'แม่แบบคำสั่ง:',
      particleLabel: 'คำลงท้าย/จังหวะ:',
      helpLabel: 'คำอธิบายแท็ก',
      placeholder: 'ตัวอย่าง: พูดภาษาไทยสำเนียงกรุงเทพฯ วรรณยุกต์ชัดเจน สดใส นุ่มนวล ลงท้ายด้วยค่ะ/ครับ...',
    },
    english: {
      title: 'AI Speech Director & Cadence Prompt',
      sub: '• Direct vocal style, pacing, and regional accent',
      optimizeBtn: 'AI Polish & Auto-Pace',
      optimizing: 'Analyzing...',
      tplLabel: 'Templates:',
      particleLabel: 'Rhythm Tags:',
      helpLabel: 'Tag Guide',
      placeholder: 'e.g. Speak in natural Standard American English with warm inflection and conversational pauses...',
    },
  };

  const currentLabel = labels[currentLanguage] || labels.lao;

  return (
    <div className="bg-[#111622] border border-[#1d263b] rounded-xl p-3 sm:p-3.5 space-y-2">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sliders className="w-3.5 h-3.5 text-amber-400" />
          <h3 className="text-xs font-semibold text-slate-100">
            {currentLabel.title}
          </h3>
          <span className="text-[10px] text-slate-400 hidden md:inline">
            {currentLabel.sub}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {onOptimizeScript && (
            <button
              type="button"
              onClick={onOptimizeScript}
              disabled={isOptimizing}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors disabled:opacity-50"
            >
              {isOptimizing ? (
                <>
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  <span className="text-[11px]">{currentLabel.optimizing}</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-3 h-3" />
                  <span className="text-[11px]">{currentLabel.optimizeBtn}</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-[11px] text-slate-400 hover:text-slate-200 px-2 py-0.5 rounded transition-colors flex items-center gap-1"
          >
            <span>
              {isExpanded
                ? currentLanguage === 'thai'
                  ? 'ย่อ'
                  : currentLanguage === 'english'
                  ? 'Collapse'
                  : 'ຍຸບ'
                : currentLanguage === 'thai'
                  ? 'ปรับแต่ง'
                  : currentLanguage === 'english'
                  ? 'Customize'
                  : 'ປັບແຕ່ງ'}
            </span>
            {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Preset Instruction Templates (Compact) */}
      <div className="flex items-center gap-1 flex-wrap">
        <span className="text-[10px] text-slate-500 font-medium mr-0.5">{currentLabel.tplLabel}</span>
        {templates.map((tpl, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setInstruction(tpl.instruction)}
            className="text-[10px] sm:text-[11px] px-1.5 py-0.5 rounded bg-[#161f30] hover:bg-[#202c42] text-slate-300 hover:text-amber-300 border border-[#232f48] transition-colors"
            title={tpl.description}
          >
            {tpl.title}
          </button>
        ))}
      </div>

      {/* Textarea - Expands or compact default */}
      <div className="relative">
        <textarea
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          rows={isExpanded ? 3 : 2}
          placeholder={currentLabel.placeholder}
          className="w-full bg-[#0c1017] border border-[#1e273b] focus:border-amber-500/80 rounded-lg p-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500/40 leading-relaxed"
        />
      </div>

      {/* Particles & Rhythm Tools */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1.5 pt-1 border-t border-[#1a2336] text-xs">
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-[10px] text-slate-500 flex items-center gap-1">
            <PlusCircle className="w-3 h-3 text-amber-400" />
            <span>{currentLabel.particleLabel}</span>
          </span>

          {particles.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onInsertParticle(p.text)}
              className="text-[10px] sm:text-[11px] px-1.5 py-0.5 rounded bg-[#161f30] hover:bg-[#202c42] text-slate-300 hover:text-amber-300 border border-[#232f48] font-mono transition-colors"
              title={p.desc}
            >
              +{p.text}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowParticleHelp(!showParticleHelp)}
          className="text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1"
        >
          <HelpCircle className="w-3 h-3 text-slate-500" />
          <span>{currentLabel.helpLabel}</span>
        </button>
      </div>

      {/* Particle help tooltip drawer */}
      {showParticleHelp && (
        <div className="p-3 rounded-lg bg-[#0c1017] border border-[#1e273b] text-xs text-slate-300 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {particles.map((p, i) => (
            <div key={i} className="flex items-start gap-1.5">
              <span className="font-mono text-amber-400 font-bold">{p.text}</span>
              <span className="text-slate-400 text-[11px]">: {p.desc}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
