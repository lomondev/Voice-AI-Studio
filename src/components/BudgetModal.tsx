import React, { useState, useEffect } from 'react';
import { ShieldCheck, DollarSign, AlertTriangle, Check, RefreshCw, X, TrendingUp, Lock } from 'lucide-react';

interface BudgetData {
  monthKey: string;
  budgetLimitUsd: number;
  totalSpokenSeconds: number;
  totalEstimatedCostUsd: number;
  totalApiCalls: number;
  remainingUsd: number;
  percentUsed: number;
  isExceeded: boolean;
  hardStopEnabled: boolean;
}

interface BudgetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBudgetUpdated?: (newLimit: number) => void;
}

export const BudgetModal: React.FC<BudgetModalProps> = ({ isOpen, onClose, onBudgetUpdated }) => {
  const [budget, setBudget] = useState<BudgetData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [newLimitInput, setNewLimitInput] = useState<string>('20');
  const [hardStop, setHardStop] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchBudget = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/tts/budget');
      const data = await res.json();
      setBudget(data);
      setNewLimitInput(String(data.budgetLimitUsd || 20));
      setHardStop(data.hardStopEnabled ?? true);
    } catch (err: any) {
      console.warn('Could not fetch budget:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchBudget();
      setSaveSuccess(false);
      setErrorMsg(null);
    }
  }, [isOpen]);

  const handleSaveBudget = async () => {
    const parsed = parseFloat(newLimitInput);
    if (isNaN(parsed) || parsed < 1) {
      setErrorMsg('ກະລຸນາປ້ອນຈຳນວນເງິນງົບປະມານທີ່ຖືກຕ້ອງ (ຢ່າງໜ້ອຍ $1.00)');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    setSaveSuccess(false);

    try {
      const res = await fetch('/api/tts/budget', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          budgetLimitUsd: parsed,
          hardStopEnabled: hardStop,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update budget');

      setBudget(data);
      setSaveSuccess(true);
      if (onBudgetUpdated) {
        onBudgetUpdated(parsed);
      }
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'ເກີດຂໍ້ຜິດພາດໃນການບັນທຶກງົບປະມານ');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  const currentSpend = budget?.totalEstimatedCostUsd ?? 0;
  const limit = budget?.budgetLimitUsd ?? 20;
  const remaining = budget?.remainingUsd ?? Math.max(0, limit - currentSpend);
  const percent = Math.min(100, Math.max(0, budget?.percentUsed ?? (limit > 0 ? (currentSpend / limit) * 100 : 0)));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-lg bg-gray-900 border border-gray-800 rounded-2xl shadow-2xl p-6 overflow-hidden">
        {/* Glow Header Accent */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-amber-500 to-indigo-500" />

        {/* Top Header */}
        <div className="flex items-center justify-between pb-4 border-b border-gray-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                ລະບົບຄວບຄຸມງົບປະມານ API
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono font-normal">
                  Default $20.00 / ເດືອນ
                </span>
              </h2>
              <p className="text-xs text-gray-400">
                Monthly Google API Budget Guard • ล็อกเพดานค่าใช้จ่ายไม่ให้เกินงบ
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

        {/* Body Content */}
        <div className="py-5 space-y-5 text-sm">
          {/* Status Box */}
          <div className="p-4 rounded-xl bg-gray-950 border border-gray-800 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-400">
                ຮອບບິນປະຈຳເດືອນ: <strong className="text-white font-mono">{budget?.monthKey || 'ປະຈຸບັນ'}</strong>
              </span>
              <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                <Lock className="w-3.5 h-3.5" />
                <span>Hard-Stop Guard: ເປີດໃຊ້ງານ</span>
              </span>
            </div>

            {/* Spend vs Limit Metric */}
            <div className="flex items-end justify-between">
              <div>
                <div className="text-xs text-gray-400">ຍອດໃຊ້ຈ່າຍສະສົມໃນເດືອນນີ້</div>
                <div className="text-2xl font-extrabold text-white font-mono flex items-baseline gap-1">
                  <span>${currentSpend.toFixed(2)}</span>
                  <span className="text-sm font-normal text-gray-400">/ ${limit.toFixed(2)} USD</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-gray-400">ຍອດເຫຼືອໃຊ້ໄດ້ອີກ</div>
                <div className="text-lg font-bold text-emerald-400 font-mono">
                  ${remaining.toFixed(2)}
                </div>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="space-y-1">
              <div className="h-2.5 w-full bg-gray-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 rounded-full ${
                    percent > 90
                      ? 'bg-rose-500'
                      : percent > 75
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.max(3, percent)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-gray-500 font-mono">
                <span>0%</span>
                <span>{percent.toFixed(1)}% ຂອງງົບປະມານ</span>
                <span>100%</span>
              </div>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-900 text-xs text-gray-300">
              <div>
                ສຽງເວົ້າທີ່ສັງເຄາະແລ້ວ: <strong className="text-amber-400 font-mono">{budget?.totalSpokenSeconds.toFixed(1) || 0}s</strong> (~{((budget?.totalSpokenSeconds || 0) / 60).toFixed(1)} ນາທີ)
              </div>
              <div>
                ຈຳນວນຄຳຮ້ອງ API: <strong className="text-indigo-400 font-mono">{budget?.totalApiCalls || 0} ຄັ້ງ</strong>
              </div>
            </div>
          </div>

          {/* Budget Limit Configurer */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-gray-200">
              ກຳນົດງົບປະມານສູງສຸດຕໍ່ເດືອນ (Monthly Budget Cap):
            </label>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <DollarSign className="w-4 h-4" />
                </div>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={newLimitInput}
                  onChange={(e) => setNewLimitInput(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-gray-950 border border-gray-700 focus:border-amber-500 rounded-xl text-white font-mono text-sm focus:outline-none"
                  placeholder="20"
                />
              </div>

              {/* Quick Preset Buttons */}
              <button
                type="button"
                onClick={() => setNewLimitInput('20')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  newLimitInput === '20'
                    ? 'bg-amber-500 text-gray-950 border-amber-500'
                    : 'bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-750'
                }`}
              >
                $20 (Default)
              </button>
              <button
                type="button"
                onClick={() => setNewLimitInput('35')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  newLimitInput === '35'
                    ? 'bg-amber-500 text-gray-950 border-amber-500'
                    : 'bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-750'
                }`}
              >
                $35
              </button>
              <button
                type="button"
                onClick={() => setNewLimitInput('50')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  newLimitInput === '50'
                    ? 'bg-amber-500 text-gray-950 border-amber-500'
                    : 'bg-gray-800 text-gray-300 border-gray-700 hover:bg-gray-750'
                }`}
              >
                $50
              </button>
            </div>

            {/* Hard-Stop Guard Checkbox */}
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-gray-950 border border-gray-800/80 cursor-pointer">
              <input
                type="checkbox"
                checked={hardStop}
                onChange={(e) => setHardStop(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded text-amber-500 focus:ring-amber-400 bg-gray-900 border-gray-700"
              />
              <div className="text-xs">
                <span className="font-bold text-gray-200">
                  ເປີດລະບົບ Hard-Stop Guard (ປ້ອງກັນບໍ່ໃຫ້ເກີນງົບປະມານ 100%)
                </span>
                <p className="text-gray-400 mt-0.5 leading-relaxed text-[11px]">
                  ເມື່ອຍອດໃຊ້ຈ່າຍເຖິງ ${newLimitInput || 20} ໃນເດືອນນີ້ ລະບົບຈະຢຸດການຮຽກເກັບເງິນ API ອັດຕະໂນມັດ ແລະ ປ່ຽນໄປໃຊ້ <strong>Local Fallback Synthesizer</strong> ທີ່ຟຣີ 100% ທັນທີ ຮັບປະກັນວ່າຈະບໍ່ມີຄ່າໃຊ້ຈ່າຍເກີນເດັດຂາດ.
                </p>
              </div>
            </label>
          </div>

          {/* Feedback messages */}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {errorMsg}
            </div>
          )}

          {saveSuccess && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-400" />
              <span>ບັນທຶກງົບປະມານ ${newLimitInput} / ເດືອນ ສຳເລັດແລ້ວ! ລະບົບຈະຄວບຄຸມຄ່າໃຊ້ຈ່າຍຕາມຄ່ານີ້.</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-gray-800 gap-3">
          <div className="text-[11px] text-gray-500">
            * ທ່ານສາມາດປັບຂຶ້ນ ຫຼື ປັບລົງໄດ້ຕະຫຼອດເວລາ
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-semibold transition-colors"
            >
              ປິດ
            </button>
            <button
              onClick={handleSaveBudget}
              disabled={isSaving}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-500 hover:from-amber-400 hover:to-emerald-400 text-gray-950 text-xs font-bold shadow-lg shadow-emerald-500/20 transition-all disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>ກຳລັງບັນທຶກ...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>ບັນທຶກງົບປະມານ</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
