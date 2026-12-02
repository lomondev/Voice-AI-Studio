import React, { useState } from 'react';
import {
  X,
  Filter,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Edit3,
  Clock,
  Scissors,
  ArrowRight,
  Check,
  RefreshCw,
  FileText,
  HelpCircle,
} from 'lucide-react';
import { TimelineCue, LaoVoicePersona } from '../types';
import { estimateLaoSyllables } from '../utils/exportUtils';

interface FlaggedItem {
  id: string;
  original: string;
  suggested: string;
  reason: string;
  action: 'replace' | 'remove' | 'caution';
  status?: 'applied' | 'removed' | 'kept';
  customReplacement?: string;
}

interface TextFilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyCues: (newCues: TimelineCue[], mode: 'replace' | 'append') => void;
  masterVoice: LaoVoicePersona;
}

export const TextFilterModal: React.FC<TextFilterModalProps> = ({
  isOpen,
  onClose,
  onApplyCues,
  masterVoice,
}) => {
  const [rawText, setRawText] = useState<string>('');
  const [targetDurationMode, setTargetDurationMode] = useState<'short' | 'medium' | 'long' | 'paragraph'>('medium');
  const [filterProfanity, setFilterProfanity] = useState(true);
  const [convertForeignWords, setConvertForeignWords] = useState(true);
  const [convertSymbols, setConvertSymbols] = useState(true);
  const [removeUnreadableTokens, setRemoveUnreadableTokens] = useState(true);

  const [isProcessing, setIsProcessing] = useState(false);
  const [inspectionResult, setInspectionResult] = useState<{
    totalCharacters: number;
    totalEstimatedSec: number;
    humanDuration: string;
    totalCues: number;
    flaggedItems: FlaggedItem[];
    cleanedFullScript: string;
    timelineCues: Array<{
      startSec: number;
      endSec: number;
      text: string;
      emotion: string;
      pacingNote?: string;
    }>;
  } | null>(null);

  const [applyMode, setApplyMode] = useState<'replace' | 'append'>('replace');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  // Sample long text: Banking AI Agent (Charles Schwab, JPMorgan, Meta, Arnfar)
  const handleLoadBankingAiSample = () => {
    setRawText(
      `ທະນາຄານໃຫຍ່ໃນອາເມລິກາເລີ່ມບລັອກ AI agent ທີ່ພະຍາຍາມເຂົ້າບັນຊີ ແລະ ໂອນເງິນແທນລູກຄ້າແລ້ວ.
Charles Schwab ບອກວ່າມີການບລັອກ agent ຈາກພາຍນອກ ລວມທັງ Muse ຂອງ Meta, ຫຼາຍສິບຄັ້ງໃນທຸກອາທິດ. ບັນຫາຫຼັກແມ່ນລູກຄ້າເອົາລະຫັດເຂົ້າບັນຊີໃຫ້ AI ໄປໃຊ້ແທນ. CEO ຂອງ Schwab ຖາມຄຳຖາມທີ່ຍັງບໍ່ມີໃຜຕອບໄດ້: ຖ້າເກີດຜິດພາດຂຶ້ນມາ ໃຜຈະຮັບຜິດຊອບ?
ສ່ວນ Jamie Dimon CEO ຂອງ JPMorgan ກໍບອກໃນການປະກາດຜົນປະກອບການວ່າ ທະນາຄານຈະບໍ່ໃຫ້ AI agent ຈາກພາຍນອກເຂົ້າມາເຮັດທຸລະກຳໃນລະບົບ ແລະ ເຕືອນເຖິງ "rogue agent" ຫຼື AI ທີ່ເຮັດນອກຄຳສັ່ງ.
ແຕ່ທະນາຄານບໍ່ໄດ້ປິດປະຕູທັງໝົດ:
• Schwab ຈະເປີດຊ່ອງທາງ MCP ໃຫ້ AI ກວດຍອດເງິນ ແລະ ຄົ້ນຂໍ້ມູນໄດ້ ແຕ່ຍ້າຍເງິນບໍ່ໄດ້
• JPMorgan ໃຫ້ເຄື່ອງມືບາງຕົວເບິ່ງຂໍ້ມູນບັນຊີໄດ້ ແຕ່ໂອນເງິນ ຫຼື ຈ່າຍບິນບໍ່ໄດ້
• Schwab ຢາກໃຫ້ລູກຄ້າໃຊ້ Charley ຜູ້ຊ່ວຍ AI ຂອງທະນາຄານເອງແທນ
ເລື່ອງນີ້ກ່ຽວກັບລາວໂດຍກົງ. ເມື່ອ AI agent ເລີ່ມເຮັດວຽກແທນຄົນໄດ້ ທະນາຄານ ແລະ ແອັບຈ່າຍເງິນໃນລາວ ກໍຈະຕ້ອງຕັດສິນໃຈຄືກັນ ວ່າຈະໃຫ້ AI ເຮັດຫຍັງໄດ້ ແລະ ເຮັດຫຍັງບໍ່ໄດ້. ສຳລັບຜູ້ໃຊ້ ກົດທີ່ງ່າຍທີ່ສຸດຍັງຄືເກົ່າ: ຢ່າເອົາລະຫັດເຂົ້າແອັບທະນາຄານໃຫ້ໃຜ ລວມທັງ AI.
ທ່ານຈະກ້າໃຫ້ AI ຈ່າຍບິນແທນທ່ານບໍ ຖ້າທະນາຄານອະນຸຍາດ? 🏦
ຕິດຕາມ Arnfar ໄວ້ ມີຂ່າວເຕັກໃໝ່ໆທຸກມື້.`
    );
  };

  // Sample 2: General social media & cloud
  const handleLoadSample = () => {
    setRawText(
      `ສະບາຍດີທຸກຄົນ! ມື້ນີ້ເຮົາຈະມາລົມກັນເລື່ອງ ເຕັກໂນໂລຊີ AI ແລະ ລະບົບ Cloud ໃນປີ 2026. ປະຈຸບັນນີ້ ປະຊາຊົນລາວຫຼາຍກວ່າ 85% ໄດ້ຫັນມາໃຊ້ Smart Phone ແລະ ແອັບຕ່າງໆເຊັ່ນ TikTok ແລະ Facebook ເພື່ອຄ້າຂາຍ online. ນອກຈາກນີ້ ການແພດຍັງມີລະບົບ Tele-medicine ທີ່ຊ່ວຍປິ່ນປົວຄົນເຈັບໄດ້ໄວຂຶ້ນ 100%. ຂໍແນະນຳໃຫ້ທຸກຄົນຕິດຕາມຊ່ອງ @LaoTech ແລະ ເວັບໄຊ www.laotech.la ເດີ! ຢ່າລືມກົດ Like & Share ເດີ້!`
    );
  };

  const handleInspectAndFilter = async () => {
    if (!rawText.trim()) {
      setErrorMessage('ກະລຸນາປ້ອນ ຫຼື ວາງຂໍ້ຄວາມທີ່ຕ້ອງການກັ່ນຕອງ');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/tts/filter-inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText,
          targetDurationMode,
          filterProfanity,
          convertForeignWords,
          convertSymbols,
          removeUnreadableTokens,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ບໍ່ສາມາດກັ່ນຕອງຂໍ້ຄວາມໄດ້');
      }

      // Initialize status for each flagged item
      const flaggedWithStatus = (data.flaggedItems || []).map((item: FlaggedItem) => ({
        ...item,
        status: item.action === 'remove' ? 'removed' : 'applied',
        customReplacement: item.suggested,
      }));

      setInspectionResult({
        ...data,
        flaggedItems: flaggedWithStatus,
      });
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || 'ເກີດຂໍ້ຜິດພາດໃນການກັ່ນຕອງ');
    } finally {
      setIsProcessing(false);
    }
  };

  // Toggle item status (Applied, Kept Original, Removed)
  const handleUpdateItemStatus = (itemId: string, newStatus: 'applied' | 'kept' | 'removed') => {
    if (!inspectionResult) return;

    setInspectionResult({
      ...inspectionResult,
      flaggedItems: inspectionResult.flaggedItems.map((item) =>
        item.id === itemId ? { ...item, status: newStatus } : item
      ),
    });
  };

  // Update custom replacement text
  const handleUpdateCustomReplacement = (itemId: string, text: string) => {
    if (!inspectionResult) return;

    setInspectionResult({
      ...inspectionResult,
      flaggedItems: inspectionResult.flaggedItems.map((item) =>
        item.id === itemId ? { ...item, customReplacement: text, status: 'applied' } : item
      ),
    });
  };

  // Apply to Master Timeline
  const handleApplyToTimeline = () => {
    if (!inspectionResult || !inspectionResult.timelineCues) return;

    // Convert to TimelineCue array
    const newCues: TimelineCue[] = inspectionResult.timelineCues.map((tc, idx) => ({
      id: `cue-filt-${Date.now()}-${idx}`,
      startSec: tc.startSec,
      endSec: tc.endSec,
      text: tc.text,
      voiceName: masterVoice.voiceName,
      persona: masterVoice.nameLao,
      emotion: tc.emotion || 'natural',
      instruction: tc.pacingNote || '',
    }));

    onApplyCues(newCues, applyMode);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-800 bg-gray-900/90 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-rose-600 flex items-center justify-center text-gray-950 font-bold shadow-md shadow-amber-500/20">
              <Filter className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-white text-base flex items-center gap-2">
                ກັ່ນຕອງຄຳເວົ້າ & ແບ່ງຂໍ້ຄວາມຍາວ (Smart Text Filter & Segmenter)
              </h3>
              <p className="text-xs text-gray-400">
                ກວດຈັບຄຳທີ່ລະບົບສຽງອ່ານບໍ່ໄດ້, ປັບປ່ຽນເປັນຄຳອ່ານລາວ, ແລະ ແບ່ງເປັນທ່ອນຕາມວິນາທີ ຫຼື ຫຼາຍນາທີ
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Top Options & Sample Buttons */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
            <span className="text-xs font-semibold text-gray-300 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-amber-400" />
              <span>ວາງຂໍ້ຄວາມຂະໜາດໃຫຍ່ (ບົດຄວາມ, ຂ່າວ, ປຶ້ມ, ສະຄຣິບ)</span>
            </span>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={handleLoadBankingAiSample}
                className="text-xs px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition-colors font-medium"
                title="ໂຫຼດຕົວຢ່າງຂ່າວ Charles Schwab, JPMorgan, AI agent, Meta"
              >
                + ໂຫຼດຕົວຢ່າງ: ຂ່າວ AI ທະນາຄານ (Schwab & JPMorgan)
              </button>

              <button
                type="button"
                onClick={handleLoadSample}
                className="text-xs px-2.5 py-1 rounded-lg bg-gray-800 hover:bg-gray-750 text-gray-300 border border-gray-700 transition-colors"
              >
                + ຕົວຢ່າງທົ່ວໄປ
              </button>
            </div>
          </div>

          {/* Large Text Ingestion Area */}
          <div className="relative">
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              rows={6}
              placeholder="ວາງເນື້ອຫາຂໍ້ຄວາມພາສາລາວຂະໜາດຍາວທີ່ນີ້... (ລະບົບຈະກັ່ນຕອງຄຳສັບພາສາອັງກິດ, ຕົວເລກ, ສັນຍະລັກ, emoji ແລະ ຄຳທີ່ອ່ານຍາກ ໃຫ້ອັດຕະໂນມັດ)"
              className="w-full bg-gray-950 border border-gray-800 focus:border-amber-500 rounded-xl p-4 text-xs sm:text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-amber-500 leading-relaxed font-sans"
            />
            <div className="absolute right-3 bottom-3 text-[11px] font-mono text-gray-500">
              {rawText.length} ຕົວອັກສອນ • ~{estimateLaoSyllables(rawText)} ພະຍາງ
            </div>
          </div>

          {/* Filter Preferences & Duration Targeting */}
          <div className="p-4 rounded-xl bg-gray-950 border border-gray-800/80 space-y-3">
            <div className="text-xs font-bold text-gray-300 flex items-center gap-2">
              <Scissors className="w-4 h-4 text-amber-400" />
              <span>ຕັ້ງຄ່າການກັ່ນຕອງ & ຄວາມຍາວຂອງແຕ່ລະທ່ອນ (Splitting Preference):</span>
            </div>

            {/* Target Duration Mode Radios */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'short', label: 'ສັ້ນ (3-5 ວິນາທີ)', desc: 'TikTok, Shorts, Reels' },
                { id: 'medium', label: 'ປານກາງ (7-10 ວິນາທີ)', desc: 'ຂ່າວສານ, ວິດີໂອອະທິບາຍ' },
                { id: 'long', label: 'ຍາວ (15-25 ວິນາທີ)', desc: 'ນິທານ, ປຶ້ມສຽງ, ຫຼາຍນາທີ' },
                { id: 'paragraph', label: 'ຕາມວັກຕອນ', desc: 'ແບ່ງຕາມວັກທຳມະຊາດ' },
              ].map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setTargetDurationMode(mode.id as any)}
                  className={`p-2.5 rounded-xl text-left border transition-all ${
                    targetDurationMode === mode.id
                      ? 'bg-amber-500/15 border-amber-500 text-amber-300 font-semibold'
                      : 'bg-gray-900 border-gray-800 text-gray-400 hover:text-gray-200'
                  }`}
                >
                  <div className="text-xs">{mode.label}</div>
                  <div className="text-[10px] text-gray-400 font-normal mt-0.5">{mode.desc}</div>
                </button>
              ))}
            </div>

            {/* Unlimited Clips Reassurance Badge */}
            <div className="flex items-center gap-2 p-2 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-[11px] text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                ບໍ່ຈຳກັດຈຳນວນຄລິບ: ລະບົບຮອງຮັບການແບ່ງຂໍ້ຄວາມຍາວເປັນ 20, 50, ຫຼື 100+ ທ່ອນໄດ້ຢ່າງອິດສະຫຼະ (ບໍ່ມີການຈຳກັດ 10 ຄລິບ)
              </span>
            </div>

            {/* Checkbox Options */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-gray-900 text-xs text-gray-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={convertForeignWords}
                  onChange={(e) => setConvertForeignWords(e.target.checked)}
                  className="rounded bg-gray-900 border-gray-700 text-amber-500 focus:ring-0"
                />
                <span>ແປງຄຳຕ່າງປະເທດ/ຕົວຫຍໍ້ເປັນຄຳອ່ານລາວ (AI ➔ ເອໄອ)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={convertSymbols}
                  onChange={(e) => setConvertSymbols(e.target.checked)}
                  className="rounded bg-gray-900 border-gray-700 text-amber-500 focus:ring-0"
                />
                <span>ແປງສັນຍະລັກ ແລະ ຕົວເລກ (% ➔ ເປີເຊັນ, $ ➔ ໂດລາ)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterProfanity}
                  onChange={(e) => setFilterProfanity(e.target.checked)}
                  className="rounded bg-gray-900 border-gray-700 text-amber-500 focus:ring-0"
                />
                <span>ກັ່ນຕອງຄຳຫຍາບ / ປ່ຽນເປັນຄຳສຸພາບ (Profanity Filter)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={removeUnreadableTokens}
                  onChange={(e) => setRemoveUnreadableTokens(e.target.checked)}
                  className="rounded bg-gray-900 border-gray-700 text-amber-500 focus:ring-0"
                />
                <span>ຕັດ Emoji, URLs, ແລະ ສັນຍະລັກທີ່ລະບົບສຽງອ່ານບໍ່ໄດ້</span>
              </label>
            </div>
          </div>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {errorMessage}
            </div>
          )}

          {/* Trigger Filter & Inspect Button */}
          <div className="flex justify-end">
            <button
              onClick={handleInspectAndFilter}
              disabled={isProcessing || !rawText.trim()}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-400 hover:to-rose-500 text-gray-950 font-bold text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition-all disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>ກຳລັງກັ່ນຕອງຄຳເວົ້າ & ແຍກທາມລາຍ...</span>
                </>
              ) : (
                <>
                  <Filter className="w-4 h-4" />
                  <span>ກັ່ນຕອງຄຳສັບ & ແບ່ງວິນາທີ (Filter & Segment)</span>
                </>
              )}
            </button>
          </div>

          {/* Inspection Results Section */}
          {inspectionResult && (
            <div className="space-y-4 pt-4 border-t border-gray-800 animate-fadeIn">
              {/* Summary Stats Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-gray-950 border border-gray-800">
                  <div className="text-[11px] text-gray-400">ຈຳນວນທ່ອນເວົ້າ</div>
                  <div className="text-base font-bold text-amber-400 mt-0.5">
                    {inspectionResult.totalCues} ທ່ອນ
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-gray-950 border border-gray-800">
                  <div className="text-[11px] text-gray-400">ລວມເວລາທັງໝົດ</div>
                  <div className="text-base font-bold text-amber-400 mt-0.5">
                    {inspectionResult.humanDuration}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-gray-950 border border-gray-800">
                  <div className="text-[11px] text-gray-400">ຄຳທີ່ພົບ & ກັ່ນຕອງ</div>
                  <div className="text-base font-bold text-rose-400 mt-0.5">
                    {inspectionResult.flaggedItems.length} ຈຸດ
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-gray-950 border border-gray-800">
                  <div className="text-[11px] text-gray-400">ຄວາມຍາວຕໍ່ທ່ອນ</div>
                  <div className="text-base font-bold text-emerald-400 mt-0.5">
                    ~{(inspectionResult.totalEstimatedSec / Math.max(1, inspectionResult.totalCues)).toFixed(1)} ວິ/ທ່ອນ
                  </div>
                </div>
              </div>

              {/* Table of Flagged Words / Pronunciation Issues */}
              {inspectionResult.flaggedItems.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-gray-200 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      <span>ລາຍການຄຳທີ່ກັ່ນຕອງ & ຄຳແນະນຳການປັບປ່ຽນ (Flagged Words):</span>
                    </h4>
                    <span className="text-[11px] text-gray-400">
                      ສາມາດກົດຍອມຮັບ, ແກ້ໄຂ, ຫຼື ລຶບອອກໄດ້
                    </span>
                  </div>

                  <div className="border border-gray-800 rounded-xl overflow-hidden divide-y divide-gray-800 bg-gray-950">
                    {inspectionResult.flaggedItems.map((item) => (
                      <div
                        key={item.id}
                        className="p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 line-through">
                            {item.original}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-gray-500" />
                          <input
                            type="text"
                            value={item.customReplacement || item.suggested}
                            onChange={(e) => handleUpdateCustomReplacement(item.id, e.target.value)}
                            className="bg-gray-900 border border-gray-700 rounded px-2 py-1 text-amber-300 font-medium focus:outline-none focus:border-amber-500 w-36 sm:w-44"
                          />
                          <span className="text-[11px] text-gray-400 italic">({item.reason})</span>
                        </div>

                        {/* Status buttons */}
                        <div className="flex items-center gap-1.5 self-end sm:self-auto">
                          <button
                            type="button"
                            onClick={() => handleUpdateItemStatus(item.id, 'applied')}
                            className={`px-2 py-1 rounded text-[11px] flex items-center gap-1 ${
                              item.status === 'applied'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold'
                                : 'bg-gray-800 text-gray-400 hover:text-white'
                            }`}
                          >
                            <Check className="w-3 h-3" />
                            <span>ປ່ຽນຄຳນີ້</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleUpdateItemStatus(item.id, 'removed')}
                            className={`px-2 py-1 rounded text-[11px] flex items-center gap-1 ${
                              item.status === 'removed'
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 font-bold'
                                : 'bg-gray-800 text-gray-400 hover:text-rose-300'
                            }`}
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>ລຶບອອກ</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleUpdateItemStatus(item.id, 'kept')}
                            className={`px-2 py-1 rounded text-[11px] ${
                              item.status === 'kept'
                                ? 'bg-gray-700 text-white font-bold'
                                : 'bg-gray-800 text-gray-400 hover:text-white'
                            }`}
                          >
                            ຮັກສາຄຳເດີມ
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Timeline Cues Partition Preview */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-gray-200 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-blue-400" />
                  <span>ຕົວຢ່າງທ່ອນເວົ້າທີ່ຈະຖືກສົ່ງເຂົ້າສູ່ທາມລາຍ ({inspectionResult.timelineCues.length} ທ່ອນ):</span>
                </h4>

                <div className="max-h-56 overflow-y-auto space-y-1.5 border border-gray-800 rounded-xl p-3 bg-gray-950">
                  {inspectionResult.timelineCues.map((cue, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-lg bg-gray-900 border border-gray-800/80 flex items-start gap-2.5 text-xs"
                    >
                      <span className="font-mono text-amber-400 font-bold min-w-[70px]">
                        [{cue.startSec.toFixed(1)}s - {cue.endSec.toFixed(1)}s]
                      </span>
                      <span className="text-gray-200 flex-1 leading-relaxed">{cue.text}</span>
                      <span className="text-[10px] text-gray-400 font-mono">
                        {(cue.endSec - cue.startSec).toFixed(1)}s
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-gray-800 bg-gray-900/90 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-gray-400">ວິທີນຳເຂົ້າທາມລາຍ:</span>
            <div className="flex items-center gap-1 bg-gray-950 p-1 rounded-lg border border-gray-800">
              <button
                type="button"
                onClick={() => setApplyMode('replace')}
                className={`px-2.5 py-1 rounded text-xs transition-colors ${
                  applyMode === 'replace'
                    ? 'bg-amber-500 text-gray-950 font-bold'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                ແທນທີ່ທັງໝົດ
              </button>
              <button
                type="button"
                onClick={() => setApplyMode('append')}
                className={`px-2.5 py-1 rounded text-xs transition-colors ${
                  applyMode === 'append'
                    ? 'bg-amber-500 text-gray-950 font-bold'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                ຕໍ່ທ້າຍທາມລາຍ
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-semibold transition-colors"
            >
              ຍົກເລີກ
            </button>

            <button
              onClick={handleApplyToTimeline}
              disabled={!inspectionResult || !inspectionResult.timelineCues.length}
              className="flex items-center gap-2 px-6 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-xs shadow-lg transition-colors disabled:opacity-40"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>ນຳໃຊ້ເຂົ້າສູ່ທາມລາຍ ({inspectionResult?.totalCues || 0} ທ່ອນ)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
