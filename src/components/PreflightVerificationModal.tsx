import React, { useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  Check,
  X,
  Volume2,
  HelpCircle,
  Sparkles,
  Info,
  RefreshCw,
} from 'lucide-react';
import { TimelineCue } from '../types';

export interface PreflightIssue {
  id: string;
  original: string;
  replacement: string;
  type: 'transliterate' | 'contextual_reference' | 'symbol_clean';
  reason: string;
}

interface PreflightVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  issues: PreflightIssue[];
  convertedCues: TimelineCue[];
  convertedText?: string;
  onConfirmAndGenerate: (updatedCues?: TimelineCue[], updatedText?: string) => void;
  isSynthesizing: boolean;
}

export const PreflightVerificationModal: React.FC<PreflightVerificationModalProps> = ({
  isOpen,
  onClose,
  issues,
  convertedCues,
  convertedText,
  onConfirmAndGenerate,
  isSynthesizing,
}) => {
  const [activeTab, setActiveTab] = useState<'review' | 'preview'>('review');
  const [editableIssues, setEditableIssues] = useState<PreflightIssue[]>(issues);

  if (!isOpen) return null;

  const handleUpdateReplacement = (id: string, newReplacement: string) => {
    setEditableIssues((prev) =>
      prev.map((iss) => (iss.id === id ? { ...iss, replacement: newReplacement } : iss))
    );
  };

  const handleConfirm = () => {
    onConfirmAndGenerate(convertedCues, convertedText);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
      <div className="bg-gray-900 border-2 border-amber-500/50 rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-800 bg-gradient-to-r from-gray-900 via-gray-900 to-amber-950/30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center text-gray-950 font-bold shadow-lg shadow-amber-500/20">
              <ShieldCheck className="w-6 h-6 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-white text-base">
                  ກວດສອບຄວາມພ້ອມ 100% ກ່ອນສ້າງສຽງ (100% TTS Pre-flight Gate)
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono font-bold border border-amber-500/30">
                  {issues.length} ຈຸດທີ່ປັບປຸງ
                </span>
              </div>
              <p className="text-xs text-gray-400 mt-0.5">
                ແປງຄຳສັບຕ່າງປະເທດເປັນຄຳອ່ານລາວ, ແລະ ແທນທີ່ຄຳທີ່ອ່ານບໍ່ໄດ້ດ້ວຍຂໍ້ມູນອ້າງອີງທີ່ຄ້າຍຄືກັນ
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

        {/* Tab Switcher */}
        <div className="px-6 pt-3 flex items-center gap-2 border-b border-gray-800 bg-gray-950/60">
          <button
            onClick={() => setActiveTab('review')}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'review'
                ? 'border-amber-500 text-amber-400'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span>ລາຍການຄຳສັບທີ່ປັບປຸງ ({issues.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('preview')}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'preview'
                ? 'border-amber-500 text-amber-400'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-400" />
            <span>ຕົວຢ່າງບົດເວົ້າ 100% ພ້ອມອອກສຽງ</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {activeTab === 'review' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-200 flex items-start gap-2 leading-relaxed">
                <Info className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                <div>
                  <strong>ຫຼັກການກວດສອບ 100%:</strong> ທຸກຄຳສັບພາສາອັງກິດ ແລະ ຊື່ສະເພາະ ຈະຖືກແປງເປັນສຽງອ່ານພາສາລາວ.
                  ຫາກມີລິ້ງ ຫຼື ສັນຍະລັກທີ່ອ່ານບໍ່ໄດ້ຖືກລຶບອອກ ລະບົບຈະ <strong>ດຶງຂໍ້ມູນອ້າງອີງທີ່ຄ້າຍຄືກັນມາແທນທີ່</strong> ເພື່ອໃຫ້ຜູ້ຟັງເຂົ້າໃຈຄວາມໝາຍໄດ້ 100%.
                </div>
              </div>

              {/* Issues List Cards */}
              <div className="divide-y divide-gray-800 border border-gray-800 rounded-xl overflow-hidden bg-gray-950">
                {issues.map((iss) => (
                  <div
                    key={iss.id}
                    className="p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-semibold border border-rose-500/30">
                          {iss.original}
                        </span>

                        <ArrowRight className="w-3.5 h-3.5 text-gray-500" />

                        <span className="font-medium px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-sans border border-emerald-500/30">
                          {iss.replacement ? iss.replacement : '(ຕັດສັນຍະລັກອອກ)'}
                        </span>

                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded ${
                            iss.type === 'contextual_reference'
                              ? 'bg-blue-500/20 text-blue-300'
                              : iss.type === 'transliterate'
                              ? 'bg-purple-500/20 text-purple-300'
                              : 'bg-gray-800 text-gray-400'
                          }`}
                        >
                          {iss.type === 'contextual_reference'
                            ? 'ຂໍ້ມູນອ້າງອີງທີ່ຄ້າຍຄືກັນ'
                            : iss.type === 'transliterate'
                            ? 'ຄຳອ່ານລາວ 100%'
                            : 'ຕັດສັນຍະລັກ'}
                        </span>
                      </div>

                      <div className="text-[11px] text-gray-400 pl-1">
                        • {iss.reason}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 self-end sm:self-auto">
                      <span className="text-[10px] text-emerald-400 font-mono flex items-center gap-1">
                        <Check className="w-3 h-3" />
                        <span>ພ້ອມອອກສຽງ</span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'preview' && (
            <div className="space-y-3">
              <div className="text-xs text-gray-300 font-semibold">
                ບົດເວົ້າທີ່ປັບແຕ່ງແລ້ວ (100% Cleaned Lao Script for TTS):
              </div>

              {convertedCues && convertedCues.length > 0 ? (
                <div className="space-y-2 border border-gray-800 rounded-xl p-3 bg-gray-950 max-h-72 overflow-y-auto">
                  {convertedCues.map((cue, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-gray-900 border border-gray-800 flex items-start gap-2.5 text-xs"
                    >
                      <span className="font-mono text-amber-400 font-bold min-w-[50px]">
                        #{idx + 1}
                      </span>
                      <span className="text-gray-100 flex-1 leading-relaxed">{cue.text}</span>
                      <span className="text-[10px] font-mono text-gray-500">
                        {cue.startSec.toFixed(1)}s - {cue.endSec.toFixed(1)}s
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-gray-950 border border-gray-800 text-xs text-gray-100 leading-relaxed font-sans">
                  {convertedText || 'ບໍ່ມີຂໍ້ຄວາມ'}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-800 bg-gray-900 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-gray-400">
            ✓ ປັບແຕ່ງທັງໝົດ {issues.length} ຈຸດ ໃຫ້ພ້ອມອອກສຽງ 100%
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              onClick={onClose}
              disabled={isSynthesizing}
              className="px-4 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-semibold transition-colors"
            >
              ຍົກເລີກ / ແກ້ໄຂເອງ
            </button>

            <button
              onClick={handleConfirm}
              disabled={isSynthesizing}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-400 hover:to-rose-500 text-gray-950 font-bold text-xs shadow-lg shadow-amber-500/20 transition-all disabled:opacity-50"
            >
              {isSynthesizing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>ກຳລັງສັງເຄາະສຽງ...</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" />
                  <span>ອະນຸມັດ & ສ້າງສຽງທັນທີ (Confirm & Generate)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
