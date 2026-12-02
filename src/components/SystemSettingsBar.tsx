import React, { useState } from 'react';
import {
  Save,
  RotateCcw,
  Check,
  BookmarkCheck,
} from 'lucide-react';
import { LaoVoicePersona } from '../types';

interface SystemSettingsBarProps {
  selectedVoice: LaoVoicePersona;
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
  selectedVoice,
  emotion,
  pacing,
  instruction,
  onSaveSettings,
  onRestoreSettings,
  onResetDefaults,
  lastSavedAt,
  isDirty,
  hasSavedSettings,
}) => {
  const [justSaved, setJustSaved] = useState(false);

  const handleSave = () => {
    onSaveSettings();
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2000);
  };

  return (
    <div className="bg-[#111622] border border-[#1d263b] rounded-lg px-3 py-1.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
      {/* Left: Status & Active Voice Summary */}
      <div className="flex items-center gap-2.5 flex-wrap text-slate-300">
        <div className="flex items-center gap-1.5 font-medium">
          {justSaved ? (
            <span className="flex items-center gap-1.5 text-emerald-400 font-semibold">
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>ບັນທຶກຄ່າເລີ່ມຕົ້ນສຳເລັດແລ້ວ</span>
            </span>
          ) : hasSavedSettings && !isDirty ? (
            <span className="flex items-center gap-1.5 text-slate-400">
              <BookmarkCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>ຄ່າເລີ່ມຕົ້ນລະບົບ: <strong className="text-slate-200">{selectedVoice.nameLao}</strong></span>
              {lastSavedAt && <span className="text-[10px] text-slate-500 font-mono hidden md:inline">({lastSavedAt})</span>}
            </span>
          ) : isDirty ? (
            <span className="flex items-center gap-1.5 text-amber-300">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
              <span>ມີການປ່ຽນແປງຄ່າສຽງ (ກົດບັນທຶກເພື່ອຈື່ໄວ້ຮອບໜ້າ)</span>
            </span>
          ) : (
            <span className="text-slate-400">
              ສຽງຫຼັກ: <strong className="text-slate-200">{selectedVoice.nameLao}</strong>
            </span>
          )}
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1.5 self-end sm:self-auto">
        {hasSavedSettings && isDirty && (
          <button
            type="button"
            onClick={onRestoreSettings}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#182133] hover:bg-[#202b42] text-slate-300 hover:text-white border border-[#26334d] text-[11px] transition-colors"
            title="ໂຫຼດຄ່າສຽງ ແລະ ຄຳສັ່ງທີ່ເຄີຍບັນທຶກໄວ້"
          >
            <RotateCcw className="w-3 h-3 text-slate-400" />
            <span>ຄືນຄ່າ</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleSave}
          disabled={justSaved}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-[11px] font-semibold transition-all ${
            justSaved
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : isDirty
              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-sm'
              : 'bg-[#182133] text-slate-300 hover:text-white border border-[#26334d] hover:bg-[#202b42]'
          }`}
          title="ບັນທຶກສຽງ, ນ້ຳສຽງ, ຄວາມໄວ, ຄຳສັ່ງ ເປັນຄ່າເລີ່ມຕົ້ນ"
        >
          <Save className="w-3 h-3" />
          <span>{justSaved ? 'ບັນທຶກແລ້ວ' : isDirty ? 'ບັນທຶກຄ່າເລີ່ມຕົ້ນ' : 'ບັນທຶກ'}</span>
        </button>

        <button
          type="button"
          onClick={onResetDefaults}
          className="text-slate-500 hover:text-rose-400 px-2 py-1 text-[11px] transition-colors"
          title="ຣີເຊັດເປັນຄ່າເລີ່ມຕົ້ນ"
        >
          ຣີເຊັດ
        </button>
      </div>
    </div>
  );
};
