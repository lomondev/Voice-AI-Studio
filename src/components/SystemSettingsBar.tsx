import React from 'react';
import { Save, RotateCcw, RefreshCw, Check } from 'lucide-react';
import { VoicePersona, LanguageMode } from '../types';

interface SystemSettingsBarProps {
  currentLanguage: LanguageMode;
  onSelectLanguage: (lang: LanguageMode) => void;
  selectedVoice: VoicePersona;
  emotion: string;
  pacing: 'slow' | 'normal' | 'fast';
  instruction: string;
  onSaveSettings: () => void;
  onRestoreSettings: () => void;
  onResetDefaults: () => void;
  lastSavedAt: string | null;
  isDirty: boolean;
  hasSavedSettings: boolean;
}

export const SystemSettingsBar: React.FC<SystemSettingsBarProps> = ({
  currentLanguage,
  onSelectLanguage,
  onSaveSettings,
  onRestoreSettings,
  onResetDefaults,
  isDirty,
  hasSavedSettings,
}) => {
  const copy = {
    lao: {
      save: 'ບັນທຶກຄ່າ',
      saved: 'ບັນທຶກແລ້ວ',
      restore: 'ໂຫຼດຄ່າເກົ່າ',
      reset: 'ຣີເຊັດ',
      langLabel: 'ພາສາ:',
    },
    thai: {
      save: 'บันทึกค่า',
      saved: 'บันทึกแล้ว',
      restore: 'โหลดค่าเดิม',
      reset: 'รีเซ็ต',
      langLabel: 'ภาษา:',
    },
    english: {
      save: 'Save Defaults',
      saved: 'Saved',
      restore: 'Restore',
      reset: 'Reset',
      langLabel: 'Language:',
    },
  }[currentLanguage] || {
    save: 'Save Defaults',
    saved: 'Saved',
    restore: 'Restore',
    reset: 'Reset',
    langLabel: 'Language:',
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-[#111622] border border-[#1d263b] text-xs">
      {/* Left: Language Mode Switcher */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[11px] font-medium text-slate-400 hidden sm:inline">
          {copy.langLabel}
        </span>
        <div
          role="group"
          aria-label="Language mode switcher"
          className="flex items-center p-0.5 bg-[#0b0f17] rounded-lg border border-[#1f2940]"
        >
          <button
            type="button"
            data-agent-action="lang-lao"
            onClick={() => onSelectLanguage('lao')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              currentLanguage === 'lao'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            🇱🇦 ພາສາລາວ
          </button>

          <button
            type="button"
            data-agent-action="lang-thai"
            onClick={() => onSelectLanguage('thai')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              currentLanguage === 'thai'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            🇹🇭 ไทย & อีสาน
          </button>

          <button
            type="button"
            data-agent-action="lang-english"
            onClick={() => onSelectLanguage('english')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              currentLanguage === 'english'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            🇺🇸 English
          </button>
        </div>
      </div>

      {/* Right: Memory Actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        {hasSavedSettings && isDirty && (
          <button
            type="button"
            onClick={onRestoreSettings}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#161e2e] hover:bg-[#1e2940] text-slate-300 border border-[#243049] text-xs transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3 text-slate-400" />
            <span>{copy.restore}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onResetDefaults}
          className="flex items-center gap-1 px-2 py-1 rounded-md text-slate-400 hover:text-slate-200 hover:bg-[#161e2e] text-xs transition-colors whitespace-nowrap"
          title={copy.reset}
        >
          <RefreshCw className="w-3 h-3" />
          <span className="hidden sm:inline">{copy.reset}</span>
        </button>

        <button
          type="button"
          onClick={onSaveSettings}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
            isDirty
              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              : 'bg-[#161e2e] text-emerald-400 border border-emerald-500/30'
          }`}
        >
          {isDirty ? <Save className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
          <span>{isDirty ? copy.save : copy.saved}</span>
        </button>
      </div>
    </div>
  );
};
