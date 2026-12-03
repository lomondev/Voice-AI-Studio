import React, { useState } from 'react';
import {
  Music,
  Clock,
  FileText,
  Users,
  Mic,
  BookOpen,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Type,
} from 'lucide-react';
import { PresetScript, LanguageMode } from '../types';

interface HeaderProps {
  currentLanguage: LanguageMode;
  onSelectLanguage: (lang: LanguageMode) => void;
  availablePresets: PresetScript[];
  activeTab: 'timeline' | 'single' | 'dialogue' | 'clone';
  setActiveTab: (tab: 'timeline' | 'single' | 'dialogue' | 'clone') => void;
  onSelectPreset: (preset: PresetScript) => void;
  onOpenGuide: () => void;
  onOpenFilterModal?: () => void;
  onOpenBudgetModal?: () => void;
  selectedFont: 'phetsarath' | 'noto-sans' | 'noto-serif';
  setSelectedFont: (font: 'phetsarath' | 'noto-sans' | 'noto-serif') => void;
  fontScale: 'normal' | 'medium' | 'large';
  setFontScale: (scale: 'normal' | 'medium' | 'large') => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentLanguage,
  availablePresets,
  activeTab,
  setActiveTab,
  onSelectPreset,
  onOpenGuide,
  onOpenBudgetModal,
  selectedFont,
  setSelectedFont,
  fontScale,
  setFontScale,
}) => {
  const [showStudioMenu, setShowStudioMenu] = useState(false);

  const brandTitles = {
    lao: {
      name: 'LaoVoice Studio',
      singleTab: 'ບົດເວົ້າສັ້ນ-ຍາວ',
      timelineTab: 'ທາມລາຍ',
      dialogueTab: 'ບົດສົນທະນາ',
      cloneTab: 'ໂຄລນສຽງ',
      guideLabel: 'AI Agents & ຄູ່ມື',
      toolsLabel: 'ຕັ້ງຄ່າ & ຕົວຢ່າງ',
    },
    thai: {
      name: 'ThaiVoice Studio',
      singleTab: 'บทพูดสั้น-ยาว',
      timelineTab: 'ไทม์ไลน์',
      dialogueTab: 'บทสนทนา',
      cloneTab: 'โคลนเสียง',
      guideLabel: 'AI Agents & คู่มือ',
      toolsLabel: 'ตั้งค่า & ตัวอย่าง',
    },
    english: {
      name: 'VoicePro Studio',
      singleTab: 'Script Studio',
      timelineTab: 'Timeline',
      dialogueTab: 'Dialogue',
      cloneTab: 'Voice Clone',
      guideLabel: 'AI Agents & Guide',
      toolsLabel: 'Presets & Font',
    },
  };

  const copy = brandTitles[currentLanguage] || brandTitles.lao;

  return (
    <header className="border-b border-[#1b2233] bg-[#0b0f17]/95 backdrop-blur-md sticky top-0 z-40 px-3 sm:px-6 h-14 flex items-center">
      <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-3">
        {/* Left: Clean Brand Wordmark */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
            <Music className="w-4 h-4 stroke-[2.2]" />
          </div>
          <h1 className="font-semibold text-sm text-slate-100 tracking-tight whitespace-nowrap">
            {copy.name}
          </h1>
        </div>

        {/* Center: Primary Workspace Mode Tabs */}
        <nav
          aria-label="Studio workspace modes"
          className="flex items-center p-0.5 bg-[#101522] rounded-lg border border-[#1d263b] text-xs font-medium overflow-x-auto"
        >
          <button
            type="button"
            data-agent-action="tab-single"
            onClick={() => setActiveTab('single')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'single'
                ? 'bg-[#222d44] text-amber-300 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{copy.singleTab}</span>
          </button>

          <button
            type="button"
            data-agent-action="tab-timeline"
            onClick={() => setActiveTab('timeline')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'timeline'
                ? 'bg-[#222d44] text-amber-300 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{copy.timelineTab}</span>
          </button>

          <button
            type="button"
            data-agent-action="tab-dialogue"
            onClick={() => setActiveTab('dialogue')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'dialogue'
                ? 'bg-[#222d44] text-amber-300 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{copy.dialogueTab}</span>
          </button>

          <button
            type="button"
            data-agent-action="tab-clone"
            onClick={() => setActiveTab('clone')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'clone'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-amber-300'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            <span>{copy.cloneTab}</span>
          </button>
        </nav>

        {/* Right: Concise Utilities */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-agent-action="open-agent-guide"
            onClick={onOpenGuide}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#131926] hover:bg-[#1a2234] border border-[#222c42] text-xs text-slate-200 transition-colors whitespace-nowrap shrink-0"
            title="AI Agents Guide (AGENTS.md / llms.txt / SKILL.md)"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden md:inline">{copy.guideLabel}</span>
          </button>

          {onOpenBudgetModal && (
            <button
              type="button"
              data-agent-action="open-budget-guard"
              onClick={onOpenBudgetModal}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#131926] hover:bg-[#1a2234] border border-[#222c42] text-xs text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
              title="Monthly API Budget Guard ($20.00/mo)"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-mono tabular-nums text-[11px] text-emerald-400">$20/mo</span>
            </button>
          )}

          {/* Presets + Font Settings Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowStudioMenu(!showStudioMenu)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#131926] hover:bg-[#1a2234] border border-[#222c42] text-xs text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
              title={copy.toolsLabel}
              aria-label="Presets and display font settings"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
              <span className="hidden lg:inline">{copy.toolsLabel}</span>
            </button>

            {showStudioMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowStudioMenu(false)}
                />
                <div className="absolute right-0 mt-2 w-72 p-3 bg-[#111622] border border-[#222c42] rounded-xl shadow-2xl z-50 space-y-3">
                  {/* Sample Scripts */}
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                      <Sparkles className="w-3 h-3 text-amber-400" />
                      <span>
                        {currentLanguage === 'thai'
                          ? 'บทตัวอย่าง'
                          : currentLanguage === 'english'
                          ? 'Sample Scripts'
                          : 'ຕົວຢ່າງບົດ'}
                      </span>
                    </div>
                    <div className="space-y-1 max-h-44 overflow-y-auto">
                      {availablePresets.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            onSelectPreset(preset);
                            setShowStudioMenu(false);
                          }}
                          className="w-full text-left p-2 rounded-lg hover:bg-[#182133] transition-colors text-xs"
                        >
                          <div className="font-medium text-slate-200">
                            {currentLanguage === 'english' ? preset.titleEn : preset.titleLao}
                          </div>
                          <div className="text-[11px] text-slate-400 line-clamp-1">
                            {preset.description}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Font Family & Scale */}
                  <div className="pt-2.5 border-t border-[#1e273b] space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      <Type className="w-3 h-3 text-amber-400" />
                      <span>Font & Size</span>
                    </div>

                    <div className="grid grid-cols-3 gap-1">
                      {[
                        { id: 'noto-sans', label: 'Noto Sans' },
                        { id: 'phetsarath', label: 'Phetsarath' },
                        { id: 'noto-serif', label: 'Serif' },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setSelectedFont(f.id as any)}
                          className={`py-1.5 px-1.5 rounded text-[11px] font-medium transition-colors ${
                            selectedFont === f.id
                              ? 'bg-amber-500 text-slate-950 font-semibold'
                              : 'bg-[#182133] text-slate-300 hover:bg-[#202b42]'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-3 gap-1">
                      {[
                        { id: 'normal', label: 'A (100%)' },
                        { id: 'medium', label: 'A+ (108%)' },
                        { id: 'large', label: 'A++ (118%)' },
                      ].map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setFontScale(s.id as any)}
                          className={`py-1 rounded text-[11px] font-mono tabular-nums transition-colors ${
                            fontScale === s.id
                              ? 'bg-[#24314a] text-amber-300 border border-amber-500/40 font-semibold'
                              : 'bg-[#0e131e] text-slate-400 hover:text-slate-200 border border-[#1e273b]'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
