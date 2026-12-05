import { AlertTriangle, Check, ArrowRightLeft } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { getTranslations } from '../i18n/translations';
import { calculateRemittanceBdt, formatCurrency, round2 } from '../lib/financeEngine';
import { saveMonthlyCycle } from '../lib/firestoreService';
import type { FeeMode, Language, MonthlyCycle } from '../types/finance';

interface MonthlyIncomeSplitCardProps {
  uid: string;
  monthKey: string;
  cycle: MonthlyCycle | null;
  lang: Language;
}

export const MonthlyIncomeSplitCard: React.FC<MonthlyIncomeSplitCardProps> = ({
  uid,
  monthKey,
  cycle,
  lang,
}) => {
  const t = getTranslations(lang);
  const [salaryQar, setSalaryQar] = useState<string>('0');
  const [overtimeBonusQar, setOvertimeBonusQar] = useState<string>('0');
  const [keptInQatarQar, setKeptInQatarQar] = useState<string>('0');
  const [sentToBdQar, setSentToBdQar] = useState<string>('0');
  const [exchangeRate, setExchangeRate] = useState<string>('33.25');
  const [transferFeeQar, setTransferFeeQar] = useState<string>('15');
  const [feeMode, setFeeMode] = useState<FeeMode>('from_sent');
  const [notes, setNotes] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setSalaryQar(String(cycle?.salaryQar ?? 0));
    setOvertimeBonusQar(String(cycle?.overtimeBonusQar ?? 0));
    setKeptInQatarQar(String(cycle?.keptInQatarQar ?? 0));
    setSentToBdQar(String(cycle?.sentToBdQar ?? 0));
    setExchangeRate(String(cycle?.exchangeRate ?? 33.25));
    setTransferFeeQar(String(cycle?.transferFeeQar ?? 15));
    setFeeMode(cycle?.feeMode ?? 'from_sent');
    setNotes(cycle?.notes ?? '');
    setSavedFlag(false);
    setErrorMsg(null);
  }, [monthKey, cycle]);

  const numSalary = Math.max(0, Number(salaryQar) || 0);
  const numOvertime = Math.max(0, Number(overtimeBonusQar) || 0);
  const totalIncome = round2(numSalary + numOvertime);
  const numKept = Math.max(0, Number(keptInQatarQar) || 0);
  const numSent = Math.max(0, Number(sentToBdQar) || 0);
  const numRate = Math.max(0, Number(exchangeRate) || 0);
  const numFee = Math.max(0, Number(transferFeeQar) || 0);

  const splitExceeds = round2(numKept + numSent) > totalIncome + 0.001;
  const { netSentQar, bdtDeposited } = calculateRemittanceBdt(numSent, numFee, numRate, feeMode);

  const handleAutoFillSent = () => {
    const rem = Math.max(0, round2(totalIncome - numKept));
    setSentToBdQar(String(rem));
  };

  const handleAutoFillKept = () => {
    const rem = Math.max(0, round2(totalIncome - numSent));
    setKeptInQatarQar(String(rem));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedFlag(false);
    setErrorMsg(null);
    try {
      await saveMonthlyCycle(
        uid,
        monthKey,
        {
          salaryQar: numSalary,
          overtimeBonusQar: numOvertime,
          keptInQatarQar: numKept,
          sentToBdQar: numSent,
          exchangeRate: numRate,
          transferFeeQar: numFee,
          feeMode,
          notes,
        }
      );
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 2500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save monthly plan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{t.incomeSplitTitle}</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{t.incomeSplitDesc}</p>
        </div>
        <div className="text-right shrink-0">
          <div className="text-xs font-medium text-slate-500">{t.totalIncomeQar}</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900">
            {formatCurrency(totalIncome, 'QAR')}
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="mt-5 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="salary-qar" className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.salaryQar}
            </label>
            <input
              id="salary-qar"
              type="number"
              min="0"
              step="0.01"
              value={salaryQar}
              onChange={(e) => setSalaryQar(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
            />
          </div>

          <div>
            <label htmlFor="overtime-qar" className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.overtimeBonusQar}
            </label>
            <input
              id="overtime-qar"
              type="number"
              min="0"
              step="0.01"
              value={overtimeBonusQar}
              onChange={(e) => setOvertimeBonusQar(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="kept-qar" className="block text-xs font-semibold text-slate-700">
                {t.keptInQatarQar}
              </label>
              <button
                type="button"
                onClick={handleAutoFillKept}
                className="text-[11px] font-semibold text-emerald-800 hover:underline cursor-pointer"
              >
                {t.autoFillRemaining}
              </button>
            </div>
            <input
              id="kept-qar"
              type="number"
              min="0"
              step="0.01"
              value={keptInQatarQar}
              onChange={(e) => setKeptInQatarQar(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="sent-qar" className="block text-xs font-semibold text-slate-700">
                {t.sentToBdQar}
              </label>
              <button
                type="button"
                onClick={handleAutoFillSent}
                className="text-[11px] font-semibold text-emerald-800 hover:underline cursor-pointer"
              >
                {t.autoFillRemaining}
              </button>
            </div>
            <input
              id="sent-qar"
              type="number"
              min="0"
              step="0.01"
              value={sentToBdQar}
              onChange={(e) => setSentToBdQar(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
            />
          </div>
        </div>

        {splitExceeds && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
            <span>{t.splitMismatchWarning}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label htmlFor="exchange-rate" className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.exchangeRate}
            </label>
            <input
              id="exchange-rate"
              type="number"
              min="0"
              step="0.01"
              value={exchangeRate}
              onChange={(e) => setExchangeRate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
            />
          </div>

          <div>
            <label htmlFor="transfer-fee" className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.transferFeeQar}
            </label>
            <input
              id="transfer-fee"
              type="number"
              min="0"
              step="0.01"
              value={transferFeeQar}
              onChange={(e) => setTransferFeeQar(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
            />
          </div>

          <div>
            <label htmlFor="fee-mode" className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.feeModeLabel}
            </label>
            <select
              id="fee-mode"
              value={feeMode}
              onChange={(e) => setFeeMode(e.target.value as FeeMode)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
            >
              <option value="from_sent">{t.feeModeFromSent}</option>
              <option value="from_qatar">{t.feeModeFromQatar}</option>
            </select>
          </div>

          <div>
            <label htmlFor="cycle-notes" className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.monthlyNotesLabel}
            </label>
            <input
              id="cycle-notes"
              type="text"
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.monthlyNotesPlaceholder}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <div className="flex items-center gap-2 text-slate-600">
              <ArrowRightLeft className="w-4 h-4 text-emerald-800" />
              <span>{t.netConvertedQar}:</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {formatCurrency(netSentQar, 'QAR')}
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-600">
              <span>{t.exactBdtDeposited}:</span>
              <span className="font-mono tabular-nums text-lg font-bold text-emerald-800">
                {formatCurrency(bdtDeposited, 'BDT')}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {savedFlag && <Check className="w-4 h-4" />}
            <span>{saving ? t.saving : savedFlag ? t.savedSuccess : t.saveMonthlyPlan}</span>
          </button>
        </div>
      </form>
    </section>
  );
};
