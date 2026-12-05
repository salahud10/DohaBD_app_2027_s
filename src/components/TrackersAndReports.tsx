import { Download, Search, SlidersHorizontal, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { getTranslations } from '../i18n/translations';
import { exportFinanceCsv, formatCurrency } from '../lib/financeEngine';
import { removeTransaction, updateFinancialTargets } from '../lib/firestoreService';
import type {
  BranchType,
  ComputedMonthSummary,
  Language,
  LifetimeTrackers,
  TransactionRecord,
  UserProfile,
} from '../types/finance';

interface TrackersAndReportsProps {
  uid: string;
  profile: UserProfile | null;
  trackers: LifetimeTrackers;
  summaries: Map<string, ComputedMonthSummary>;
  transactions: TransactionRecord[];
  activeMonthKey: string;
  lang: Language;
}

export const TrackersAndReports: React.FC<TrackersAndReportsProps> = ({
  uid,
  profile,
  trackers,
  summaries,
  transactions,
  activeMonthKey,
  lang,
}) => {
  const t = getTranslations(lang);

  // Target editor state
  const [editingTargets, setEditingTargets] = useState(false);
  const [loanTarget, setLoanTarget] = useState(String(profile?.loanTargetBdt ?? 500000));
  const [initialLoanRepaid, setInitialLoanRepaid] = useState(
    String(profile?.initialLoanRepaidBdt ?? 0)
  );
  const [futureTarget, setFutureTarget] = useState(String(profile?.futurePlanTargetBdt ?? 1000000));
  const [initialFutureSaved, setInitialFutureSaved] = useState(
    String(profile?.initialFutureSavedBdt ?? 0)
  );
  const [savingTargets, setSavingTargets] = useState(false);

  // Search & filters
  const [searchQuery, setSearchQuery] = useState('');
  const [walletFilter, setWalletFilter] = useState<'all' | 'qatar' | 'bangladesh'>('all');
  const [branchFilter, setBranchFilter] = useState<'all' | BranchType>('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'month'>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const openTargetEditor = () => {
    setLoanTarget(String(profile?.loanTargetBdt ?? 500000));
    setInitialLoanRepaid(String(profile?.initialLoanRepaidBdt ?? 0));
    setFutureTarget(String(profile?.futurePlanTargetBdt ?? 1000000));
    setInitialFutureSaved(String(profile?.initialFutureSavedBdt ?? 0));
    setEditingTargets(true);
  };

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTargets(true);
    try {
      await updateFinancialTargets(uid, {
        loanTargetBdt: Math.max(0, Number(loanTarget) || 0),
        futurePlanTargetBdt: Math.max(0, Number(futureTarget) || 0),
        initialLoanRepaidBdt: Math.max(0, Number(initialLoanRepaid) || 0),
        initialFutureSavedBdt: Math.max(0, Number(initialFutureSaved) || 0),
      });
      setEditingTargets(false);
    } finally {
      setSavingTargets(false);
    }
  };

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions
      .filter((tx) => (scopeFilter === 'month' ? tx.monthKey === activeMonthKey : true))
      .filter((tx) => (walletFilter === 'all' ? true : tx.wallet === walletFilter))
      .filter((tx) => (branchFilter === 'all' ? true : tx.branch === branchFilter))
      .filter((tx) => {
        if (!q) return true;
        const catEn = getTranslations('en').categories[tx.category].toLowerCase();
        const catBn = getTranslations('bn').categories[tx.category].toLowerCase();
        const brEn = getTranslations('en').branches[tx.branch].toLowerCase();
        const brBn = getTranslations('bn').branches[tx.branch].toLowerCase();
        return (
          tx.notes.toLowerCase().includes(q) ||
          tx.date.includes(q) ||
          catEn.includes(q) ||
          catBn.includes(q) ||
          brEn.includes(q) ||
          brBn.includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, searchQuery, walletFilter, branchFilter, scopeFilter, activeMonthKey]);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await removeTransaction(uid, id);
    } finally {
      setDeletingId(null);
    }
  };

  const loanTargetVal = profile?.loanTargetBdt ?? 0;
  const futureTargetVal = profile?.futurePlanTargetBdt ?? 0;
  const loanRemaining = Math.max(0, loanTargetVal - trackers.totalLoanRepaidBdt);
  const futureRemaining = Math.max(0, futureTargetVal - trackers.totalFutureSavedBdt);

  return (
    <div className="space-y-6">
      {/* Progress Trackers */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <h2 className="text-lg font-bold text-slate-900">{t.trackersTitle}</h2>
          <button
            type="button"
            onClick={() => (editingTargets ? setEditingTargets(false) : openTargetEditor())}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors self-start sm:self-auto cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{editingTargets ? t.cancelBtn : t.editTargetsBtn}</span>
          </button>
        </div>

        {editingTargets && (
          <form
            onSubmit={handleSaveTargets}
            className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.loanTargetLabel}
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={loanTarget}
                onChange={(e) => setLoanTarget(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 bg-white font-mono tabular-nums text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.initialLoanRepaidLabel}
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={initialLoanRepaid}
                onChange={(e) => setInitialLoanRepaid(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 bg-white font-mono tabular-nums text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.futureTargetLabel}
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={futureTarget}
                onChange={(e) => setFutureTarget(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 bg-white font-mono tabular-nums text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.initialFutureSavedLabel}
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={initialFutureSaved}
                onChange={(e) => setInitialFutureSaved(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 bg-white font-mono tabular-nums text-sm"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end pt-1">
              <button
                type="submit"
                disabled={savingTargets}
                className="min-h-[42px] px-5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold cursor-pointer"
              >
                {savingTargets ? t.saving : t.saveTargetsBtn}
              </button>
            </div>
          </form>
        )}

        <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Loan Repayment Tracker */}
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">{t.loanTrackerTitle}</h3>
              <span className="font-mono tabular-nums text-sm font-bold text-amber-700">
                {trackers.loanProgressPct}%
              </span>
            </div>
            <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-amber-600 rounded-full transition-all duration-300"
                style={{ width: `${trackers.loanProgressPct}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                {t.repaidSoFar}:{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {formatCurrency(trackers.totalLoanRepaidBdt, 'BDT')}
                </strong>
              </span>
              <span>
                {t.targetAmount}:{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {formatCurrency(loanTargetVal, 'BDT')}
                </strong>
              </span>
              <span>
                {t.remainingGoal}:{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {formatCurrency(loanRemaining, 'BDT')}
                </strong>
              </span>
            </div>
          </div>

          {/* Future Plan Savings Tracker */}
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">{t.futurePlanTrackerTitle}</h3>
              <span className="font-mono tabular-nums text-sm font-bold text-emerald-800">
                {trackers.futureProgressPct}%
              </span>
            </div>
            <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-emerald-700 rounded-full transition-all duration-300"
                style={{ width: `${trackers.futureProgressPct}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                {t.savedSoFar}:{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {formatCurrency(trackers.totalFutureSavedBdt, 'BDT')}
                </strong>
              </span>
              <span>
                {t.targetAmount}:{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {formatCurrency(futureTargetVal, 'BDT')}
                </strong>
              </span>
              <span>
                {t.remainingGoal}:{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {formatCurrency(futureRemaining, 'BDT')}
                </strong>
              </span>
            </div>
          </div>
        </div>

        {/* Cumulative Savings Pools */}
        <div className="mt-6 pt-5 border-t border-slate-100">
          <div className="text-xs font-semibold text-slate-500 mb-3">{t.savingsPoolsTitle}</div>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="p-3 rounded-xl bg-slate-50">
              <div className="text-xs text-slate-500">{t.qatarSavingsPool}</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-slate-900">
                {formatCurrency(trackers.totalQatarSavingsQar, 'QAR')}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50">
              <div className="text-xs text-slate-500">{t.wifeSavingsPool}</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-slate-900">
                {formatCurrency(trackers.totalWifeSavingsBdt, 'BDT')}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50">
              <div className="text-xs text-slate-500">{t.personalSavingsPool}</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-slate-900">
                {formatCurrency(trackers.totalPersonalBdSavingsBdt, 'BDT')}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50">
              <div className="text-xs text-slate-500">{t.futurePlanPool}</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-emerald-800">
                {formatCurrency(trackers.totalFutureSavedBdt, 'BDT')}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 col-span-2 lg:col-span-1">
              <div className="text-xs text-slate-500">{t.loanTakenSum}</div>
              <div className="mt-1 text-sm font-bold font-mono tabular-nums text-slate-900">
                {formatCurrency(trackers.totalLoanEntriesBdt, 'BDT')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Searchable Transaction History & 1-Click CSV Export */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">{t.historyTitle}</h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {filteredTransactions.length} {t.showingResults}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                exportFinanceCsv(
                  summaries,
                  transactions,
                  lang,
                  profile?.displayName || 'User'
                )
              }
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{t.exportCsvBtn}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative sm:col-span-2 lg:col-span-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full min-h-[42px] pl-10 pr-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-700"
              />
            </div>

            <select
              value={walletFilter}
              onChange={(e) => {
                setWalletFilter(e.target.value as 'all' | 'qatar' | 'bangladesh');
                setBranchFilter('all');
              }}
              className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-800"
            >
              <option value="all">{t.filterAllWallets}</option>
              <option value="qatar">{t.navQatar} (QAR)</option>
              <option value="bangladesh">{t.navBangladesh} (BDT)</option>
            </select>

            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value as 'all' | BranchType)}
              className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-800"
            >
              <option value="all">{t.selectBranch}: {t.filterAllWallets}</option>
              <option value="qatar_local">{t.branches.qatar_local}</option>
              <option value="parents">{t.branches.parents}</option>
              <option value="wife">{t.branches.wife}</option>
              <option value="personal_bd">{t.branches.personal_bd}</option>
            </select>

            <select
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value as 'all' | 'month')}
              className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-800"
            >
              <option value="all">{t.filterAllMonths}</option>
              <option value="month">{t.filterCurrentMonth} ({activeMonthKey})</option>
            </select>
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">{t.noEntriesYet}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">{t.dateLabel}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{t.selectBranch}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{t.selectCategory}</th>
                  <th className="py-3 px-4">{t.notesLabel}</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">{t.amountLabel}</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      {tx.date}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {t.branches[tx.branch]}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {t.categories[tx.category]}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-xs break-words">
                      {tx.notes || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                      {formatCurrency(tx.amount, tx.currency)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        aria-label={t.deleteBtn}
                        disabled={deletingId === tx.id}
                        onClick={() => void handleDelete(tx.id)}
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
