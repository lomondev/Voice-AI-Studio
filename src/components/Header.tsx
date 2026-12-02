import React, { useState } from 'react';
import { Music, Clock, FileText, Users, Type, ChevronDown, Filter, Sparkles, BookOpen, ShieldCheck, Globe, Mic } from 'lucide-react';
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
  onSelectLanguage,
  availablePresets,
  activeTab,
  setActiveTab,
  onSelectPreset,
  onOpenGuide,
  onOpenFilterModal,
  onOpenBudgetModal,
  selectedFont,
  setSelectedFont,
  fontScale,
  setFontScale,
}) => {
  const [showFontMenu, setShowFontMenu] = useState(false);

  const brandTitles = {
    lao: {
      name: 'LaoVoice AI Studio',
      sub: 'ສະຕູດິໂອສຽງພາສາລາວ AI • 12 ສຽງທຸກໄວ & ໂຄລນສຽງ',
      timelineTab: 'ທາມລາຍຕາມວິນາທີ',
      singleTab: 'ບົດເວົ້າດ່ຽວ',
      dialogueTab: 'ບົດສົນທະນາຫຼາຍໄວ',
      cloneTab: 'ໂຄລນສຽງ',
      presetLabel: 'ຕົວຢ່າງບົດ',
      guideLabel: 'ຄູ່ມື & AI Skill',
    },
    thai: {
      name: 'ThaiVoice AI Studio',
      sub: 'สตูดิโอเสียงภาษาไทย & ภาษาอีสาน AI • ทุกวัย & โคลนเสียงตัวคุณเอง',
      timelineTab: 'ไทม์ไลน์ตามวินาที',
      singleTab: 'บทพูดเดี่ยว',
      dialogueTab: 'บทสนทนาหลายวัย',
      cloneTab: 'โคลนเสียง',
      presetLabel: 'บทตัวอย่าง',
      guideLabel: 'คู่มือ & AI Skill',
    },
    english: {
      name: 'VoicePro AI Studio',
      sub: 'Multilingual AI Voice Studio • Natural Voices & Voice Cloning',
      timelineTab: 'Timeline Cues',
      singleTab: 'Single Script',
      dialogueTab: 'Dialogue Studio',
      cloneTab: 'Voice Clone',
      presetLabel: 'Sample Scripts',
      guideLabel: 'AI Skill & Guide',
    },
  };

  const currentCopy = brandTitles[currentLanguage] || brandTitles.lao;

  return (
    <header className="border-b border-[#1b2233] bg-[#0b0f17]/95 backdrop-blur-md sticky top-0 z-40 px-3 sm:px-6 py-2 transition-colors">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-2.5">
        {/* Brand & Language Switcher */}
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
            <Music className="w-4 h-4 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="font-semibold text-sm text-slate-100 tracking-tight">
                {currentCopy.name}
              </h1>
              <span className="text-[9px] font-mono tracking-wider text-amber-400 uppercase bg-amber-500/10 px-1 py-0.2 rounded border border-amber-500/20">
                PRO TTS
              </span>
            </div>
            <p className="text-[10px] text-slate-400 leading-none">
              {currentCopy.sub}
            </p>
          </div>
        </div>

        {/* Center: Language Mode Switcher */}
        <div className="flex items-center p-0.5 bg-[#0e131f] rounded-lg border border-[#222d44] text-xs font-medium">
          <button
            type="button"
            onClick={() => onSelectLanguage('lao')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-all ${
              currentLanguage === 'lao'
                ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="ປ່ຽນເປັນໂໝດພາສາລາວ (Lao Mode)"
          >
            <span>🇱🇦</span>
            <span>ພາສາລາວ</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectLanguage('thai')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-all ${
              currentLanguage === 'thai'
                ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="เปลี่ยนเป็นโหมดภาษาไทย (Thai Mode)"
          >
            <span>🇹🇭</span>
            <span>ภาษาไทย</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectLanguage('english')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-all ${
              currentLanguage === 'english'
                ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Switch to English Mode (US/UK Voices)"
          >
            <span>🇺🇸</span>
            <span>English</span>
          </button>
        </div>

        {/* Tab Switcher - Segmented Control */}
        <div className="flex items-center p-0.5 bg-[#101522] rounded-lg border border-[#1d263b] text-xs font-medium">
          <button
            onClick={() => setActiveTab('timeline')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-all ${
              activeTab === 'timeline'
                ? 'bg-[#222d44] text-amber-300 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{currentCopy.timelineTab}</span>
          </button>

          <button
            onClick={() => setActiveTab('single')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-all ${
              activeTab === 'single'
                ? 'bg-[#222d44] text-amber-300 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{currentCopy.singleTab}</span>
          </button>

          <button
            onClick={() => setActiveTab('dialogue')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-all ${
              activeTab === 'dialogue'
                ? 'bg-[#222d44] text-amber-300 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{currentCopy.dialogueTab}</span>
          </button>

          <button
            onClick={() => setActiveTab('clone')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-all ${
              activeTab === 'clone'
                ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                : 'text-amber-400/90 hover:text-amber-300 hover:bg-[#182133]'
            }`}
            title="ໂຄລນສຽງຂອງເຈົ້າເອງ (Record/Upload Voice Clone)"
          >
            <Mic className="w-3.5 h-3.5 stroke-[2.2]" />
            <span>{currentCopy.cloneTab}</span>
          </button>
        </div>

        {/* Studio Utilities */}
        <div className="flex items-center gap-1 flex-wrap justify-end">
          {/* Font Selector (Relevant for Lao/Thai) */}
          <div className="relative">
            <button
              onClick={() => setShowFontMenu(!showFontMenu)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#131926] hover:bg-[#182133] border border-[#222c42] text-xs text-slate-300 hover:text-white transition-colors"
              title="ຕັ້ງຄ່າຟອນ ແລະ ຂະໜາດຕົວໜັງສື"
            >
              <Type className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {selectedFont === 'noto-sans'
                  ? 'Noto Sans (ມາດຕະຖານ)'
                  : selectedFont === 'phetsarath'
                  ? 'Phetsarath'
                  : 'Noto Serif'}
              </span>
              <ChevronDown className="w-3 h-3 text-slate-500" />
            </button>

            {showFontMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowFontMenu(false)}
                />
                <div className="absolute right-0 mt-1.5 w-64 p-3 bg-[#111622] border border-[#222c42] rounded-xl shadow-2xl z-50 space-y-3">
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                      ເລືອກຟອນ / Font Family
                    </div>

                    <div className="space-y-1">
                      <button
                        onClick={() => {
                          setSelectedFont('noto-sans');
                          setShowFontMenu(false);
                        }}
                        className={`w-full text-left p-2 rounded-lg text-xs transition-colors flex items-center justify-between font-noto-sans ${
                          selectedFont === 'noto-sans'
                            ? 'bg-amber-500/15 text-amber-300 font-bold border border-amber-500/30'
                            : 'hover:bg-[#182133] text-slate-200'
                        }`}
                      >
                        <div>
                          <div className="font-medium">Noto Sans (ມາດຕະຖານ / มาตรฐาน)</div>
                          <div className="text-[10px] text-slate-400">
                            ອ່ານງ່າຍ ຄົມຊັດ ສະອາດຕາ (Lao/Thai/EN)
                          </div>
                        </div>
                        {selectedFont === 'noto-sans' && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-semibold">
                            Default
                          </span>
                        )}
                      </button>

                      <button
                        onClick={() => {
                          setSelectedFont('phetsarath');
                          setShowFontMenu(false);
                        }}
                        className={`w-full text-left p-2 rounded-lg text-xs transition-colors flex items-center justify-between font-phetsarath ${
                          selectedFont === 'phetsarath'
                            ? 'bg-amber-500/15 text-amber-300 font-bold border border-amber-500/30'
                            : 'hover:bg-[#182133] text-slate-200'
                        }`}
                      >
                        <div>
                          <div className="font-medium">Phetsarath (ເພັດສະລາດ)</div>
                          <div className="text-[10px] text-slate-400 font-sans">
                            ຟອນຕົວຂຽນລາວດັ້ງເດີມ
                          </div>
                        </div>
                        {selectedFont === 'phetsarath' && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-semibold">
                            Active
                          </span>
                        )}
                      </button>

                      <button
                        onClick={() => {
                          setSelectedFont('noto-serif');
                          setShowFontMenu(false);
                        }}
                        className={`w-full text-left p-2 rounded-lg text-xs transition-colors flex items-center justify-between font-noto-serif ${
                          selectedFont === 'noto-serif'
                            ? 'bg-amber-500/15 text-amber-300 font-bold border border-amber-500/30'
                            : 'hover:bg-[#182133] text-slate-200'
                        }`}
                      >
                        <div>
                          <div className="font-medium">Noto Serif (ເຊຣິຟ)</div>
                          <div className="text-[10px] text-slate-400">
                            ສຸພາບ ແບບປຶ້ມພິມ
                          </div>
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Font Scale control */}
                  <div className="pt-2 border-t border-[#1e273b]">
                    <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                      ຂະໜາດຕົວໜັງສື
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {[
                        { id: 'normal', label: 'A', desc: '100%' },
                        { id: 'medium', label: 'A+', desc: '108%' },
                        { id: 'large', label: 'A++', desc: '118%' },
                      ].map((s) => (
                        <button
                          key={s.id}
                          onClick={() => setFontScale(s.id as any)}
                          className={`py-1 rounded text-center text-xs font-bold transition-colors ${
                            fontScale === s.id
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-[#182133] text-slate-300 hover:bg-[#202b42]'
                          }`}
                        >
                          {s.label} <span className="text-[9px] font-normal opacity-70">({s.desc})</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Preset Selector */}
          <div className="relative group">
            <button className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#131926] hover:bg-[#182133] border border-[#222c42] text-xs text-slate-300 hover:text-white transition-colors">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>{currentCopy.presetLabel}</span>
            </button>
            <div className="absolute right-0 mt-1.5 w-72 p-2 bg-[#111622] border border-[#222c42] rounded-xl shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
              <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider px-2 py-1">
                {currentLanguage === 'thai'
                  ? 'เลือกบทตัวอย่าง (ไทย)'
                  : currentLanguage === 'english'
                  ? 'Sample Scripts (English)'
                  : 'ເລືອກບົດເວົ້າຕົວຢ່າງ (ລາວ)'}
              </div>
              <div className="space-y-0.5 mt-1">
                {availablePresets.map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => onSelectPreset(preset)}
                    className="w-full text-left p-2 rounded-lg hover:bg-[#182133] transition-colors text-xs"
                  >
                    <div className="font-medium text-slate-200">
                      {currentLanguage === 'english' ? preset.titleEn : preset.titleLao}
                    </div>
                    <div className="text-[10px] text-slate-400 line-clamp-1">{preset.description}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Guide Modal Trigger */}
          <button
            onClick={onOpenGuide}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#131926] hover:bg-[#182133] border border-[#222c42] text-xs text-slate-300 hover:text-white transition-colors"
            title="ຄຳແນະນຳການອອກສຽງ ແລະ ວັນນະຍຸດ"
          >
            <BookOpen className="w-3.5 h-3.5 text-blue-400" />
            <span className="hidden sm:inline">{currentCopy.guideLabel}</span>
          </button>

          {/* Budget Guard Trigger */}
          {onOpenBudgetModal && (
            <button
              onClick={onOpenBudgetModal}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#131926] hover:bg-[#182133] border border-[#222c42] text-xs text-slate-300 hover:text-white transition-colors"
              title="ລະບົບຄວບຄຸມງົບປະມານ API: $20.00 / ເດືອນ"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-mono text-[11px] text-emerald-400">$20/mo</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
