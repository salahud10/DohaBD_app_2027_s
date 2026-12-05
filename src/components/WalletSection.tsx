import { Pencil, Plus, Trash2 } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { getTranslations } from '../i18n/translations';
import { formatCurrency } from '../lib/financeEngine';
import { removeTransaction, saveTransaction } from '../lib/firestoreService';
import {
  BD_BRANCHES,
  BRANCH_CATEGORIES,
  type BranchType,
  type CategoryType,
  type ComputedMonthSummary,
  type Language,
  type QatarCategory,
  type TransactionRecord,
  type WalletType,
} from '../types/finance';

interface WalletSectionProps {
  uid: string;
  wallet: WalletType;
  monthKey: string;
  summary: ComputedMonthSummary;
  transactions: TransactionRecord[];
  lang: Language;
}

export const WalletSection: React.FC<WalletSectionProps> = ({
  uid,
  wallet,
  monthKey,
  summary,
  transactions,
  lang,
}) => {
  const t = getTranslations(lang);
  const currency = wallet === 'qatar' ? 'QAR' : 'BDT';

  const defaultBranch: BranchType = wallet === 'qatar' ? 'qatar_local' : 'parents';
  const [activeBdBranchFilter, setActiveBdBranchFilter] = useState<'all' | BranchType>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [branch, setBranch] = useState<BranchType>(defaultBranch);
  const [category, setCategory] = useState<CategoryType>(BRANCH_CATEGORIES[defaultBranch][0]);
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>(() => {
    const today = new Date().toISOString().slice(0, 10);
    return today.startsWith(monthKey) ? today : `${monthKey}-01`;
  });
  const [notes, setNotes] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    setEditingId(null);
    const nextBranch: BranchType = wallet === 'qatar' ? 'qatar_local' : 'parents';
    setBranch(nextBranch);
    setCategory(BRANCH_CATEGORIES[nextBranch][0]);
    setAmount('');
    setNotes('');
    setFormError(null);
    const today = new Date().toISOString().slice(0, 10);
    setDate(today.startsWith(monthKey) ? today : `${monthKey}-01`);
  }, [wallet, monthKey]);

  const handleBranchChange = (newBranch: BranchType) => {
    setBranch(newBranch);
    const allowed = BRANCH_CATEGORIES[newBranch];
    if (!allowed.includes(category)) {
      setCategory(allowed[0]);
    }
  };

  const monthTransactions = useMemo(() => {
    return transactions
      .filter((tx) => tx.wallet === wallet && tx.monthKey === monthKey)
      .filter((tx) =>
        wallet === 'bangladesh' && activeBdBranchFilter !== 'all'
          ? tx.branch === activeBdBranchFilter
          : true
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, wallet, monthKey, activeBdBranchFilter]);

  const startEdit = (tx: TransactionRecord) => {
    setEditingId(tx.id);
    setBranch(tx.branch);
    setCategory(tx.category);
    setAmount(String(tx.amount));
    setDate(tx.date);
    setNotes(tx.notes);
    setFormError(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setAmount('');
    setNotes('');
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError(t.validationPositiveAmount);
      return;
    }
    if (!date.startsWith(monthKey)) {
      setFormError(t.validationDateMatchesMonth);
      return;
    }

    setSaving(true);
    try {
      await saveTransaction(uid, {
        id: editingId ?? undefined,
        date,
        wallet,
        branch: wallet === 'qatar' ? 'qatar_local' : branch,
        category,
        amount: parsedAmount,
        notes,
      });
      setEditingId(null);
      setAmount('');
      setNotes('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await removeTransaction(uid, id);
      if (editingId === id) cancelEdit();
    } finally {
      setDeletingId(null);
    }
  };

  const opening = wallet === 'qatar' ? summary.qatarOpeningQar : summary.bdOpeningBdt;
  const inflow =
    wallet === 'qatar'
      ? Math.max(
          0,
          summary.keptInQatarQar - (summary.feeMode === 'from_qatar' ? summary.transferFeeQar : 0)
        )
      : summary.bdtDeposited;
  const available = wallet === 'qatar' ? summary.qatarAvailableQar : summary.bdAvailableBdt;
  const spent = wallet === 'qatar' ? summary.qatarSpentQar : summary.bdSpentBdt;
  const closing = wallet === 'qatar' ? summary.qatarClosingQar : summary.bdClosingBdt;

  return (
    <div className="space-y-6">
      {/* Auto Carry-Forward Banner */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {wallet === 'qatar' ? t.qatarWalletTitle : t.bdAccountTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {wallet === 'qatar' ? t.qatarWalletDesc : t.bdAccountDesc}
            </p>
          </div>
          <span className="text-xs font-medium text-emerald-800 whitespace-nowrap">
            {t.autoCarryForward}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-xl bg-slate-50">
            <div className="text-xs text-slate-500">{t.carriedFromPrev}</div>
            <div className="mt-1 text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900">
              {formatCurrency(opening, currency)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50">
            <div className="text-xs text-slate-500">{t.newInflow}</div>
            <div className="mt-1 text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-700">
              +{formatCurrency(inflow, currency)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50">
            <div className="text-xs text-slate-500">{t.spentTotal}</div>
            <div className="mt-1 text-base sm:text-lg font-bold font-mono tabular-nums text-rose-700">
              -{formatCurrency(spent, currency)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-950 text-white">
            <div className="text-xs text-emerald-200">{t.carriesToNext}</div>
            <div className="mt-1 text-base sm:text-lg font-bold font-mono tabular-nums">
              {formatCurrency(closing, currency)}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Add / Edit Form */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <h3 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-100">
            {editingId ? t.editExpenseTitle : t.addExpenseTitle}
          </h3>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {wallet === 'bangladesh' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.selectBranch}
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
                  {BD_BRANCHES.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => handleBranchChange(b)}
                      className={`min-h-[40px] px-2 py-1.5 text-xs font-semibold rounded-lg transition-colors truncate cursor-pointer ${
                        branch === b
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t.branches[b].split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor={`cat-${wallet}`}
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                {t.selectCategory}
              </label>
              <select
                id={`cat-${wallet}`}
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryType)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
              >
                {BRANCH_CATEGORIES[wallet === 'qatar' ? 'qatar_local' : branch].map((cat) => (
                  <option key={cat} value={cat}>
                    {t.categories[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor={`amt-${wallet}`}
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  {t.amountLabel} ({currency})
                </label>
                <input
                  id={`amt-${wallet}`}
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>

              <div>
                <label
                  htmlFor={`date-${wallet}`}
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  {t.dateLabel}
                </label>
                <input
                  id={`date-${wallet}`}
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 font-mono text-sm text-slate-900 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor={`notes-${wallet}`}
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                {t.notesLabel}
              </label>
              <textarea
                id={`notes-${wallet}`}
                rows={3}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t.notesPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>

            {formError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                {formError}
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{saving ? t.saving : editingId ? t.updateEntryBtn : t.addEntryBtn}</span>
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  {t.cancelBtn}
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Right: Category Breakdown & Monthly Ledger */}
        <section className="lg:col-span-7 space-y-6">
          {/* Breakdown Panel */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {wallet === 'qatar' ? t.categoryBreakdown : t.branchBreakdown}
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {t.totalSpentInMonth}: {formatCurrency(spent, currency)} / {formatCurrency(available, currency)}
              </span>
            </div>

            {wallet === 'qatar' ? (
              <div className="mt-4 space-y-3">
                {(BRANCH_CATEGORIES.qatar_local as readonly QatarCategory[]).map((cat) => {
                  const val = summary.qatarByCategory[cat] ?? 0;
                  const pct = spent > 0 ? Math.min(100, Math.round((val / spent) * 100)) : 0;
                  return (
                    <div key={cat} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-medium text-slate-700">{t.categories[cat]}</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatCurrency(val, 'QAR')}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-emerald-700 rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {BD_BRANCHES.map((b) => {
                    const branchTotal =
                      summary.bdByBranch[b as 'parents' | 'wife' | 'personal_bd'] ?? 0;
                    const active = activeBdBranchFilter === b;
                    return (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setActiveBdBranchFilter(active ? 'all' : b)}
                        className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'border-emerald-700 bg-emerald-50/60'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-600">{t.branches[b]}</div>
                        <div className="mt-1 text-base font-bold font-mono tabular-nums text-slate-900">
                          {formatCurrency(branchTotal, 'BDT')}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Monthly Entries List */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900">
                {monthKey} — {wallet === 'qatar' ? t.navQatar : t.navBangladesh}
              </h3>
              {wallet === 'bangladesh' && activeBdBranchFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setActiveBdBranchFilter('all')}
                  className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
                >
                  {t.filterAllWallets}
                </button>
              )}
            </div>

            {monthTransactions.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-semibold text-slate-700">{t.noEntriesYet}</p>
                <p className="text-xs text-slate-500 mt-1">{t.noEntriesSub}</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {monthTransactions.map((tx) => (
                  <li
                    key={tx.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold text-slate-900">
                        <span>{t.categories[tx.category]}</span>
                        {wallet === 'bangladesh' && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="text-xs font-medium text-slate-600">
                              {t.branches[tx.branch]}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span className="font-mono tabular-nums">{tx.date}</span>
                        {tx.notes && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="break-words">{tx.notes}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="font-mono tabular-nums font-bold text-sm text-slate-900">
                        {formatCurrency(tx.amount, tx.currency)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={t.editBtn}
                          onClick={() => startEdit(tx)}
                          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-emerald-800 hover:bg-emerald-50 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={t.deleteBtn}
                          disabled={deletingId === tx.id}
                          onClick={() => void handleDelete(tx.id)}
                          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
