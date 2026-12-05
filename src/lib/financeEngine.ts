import { getTranslations } from '../i18n/translations';
import type {
  ComputedMonthSummary,
  Language,
  LifetimeTrackers,
  MonthlyCycle,
  QatarCategory,
  TransactionRecord,
  UserProfile,
} from '../types/finance';

export function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1 + deltaMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthDisplay(monthKey: string, lang: Language): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1, 1);
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-US', {
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function formatCurrency(amount: number, currency: 'QAR' | 'BDT'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
  return currency === 'QAR' ? `QAR ${formatted}` : `৳ ${formatted}`;
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function calculateRemittanceBdt(
  sentToBdQar: number,
  transferFeeQar: number,
  exchangeRate: number,
  feeMode: 'from_sent' | 'from_qatar'
): { netSentQar: number; bdtDeposited: number } {
  const netSentQar =
    feeMode === 'from_sent' ? Math.max(0, round2(sentToBdQar - transferFeeQar)) : Math.max(0, round2(sentToBdQar));
  const bdtDeposited = round2(netSentQar * Math.max(0, exchangeRate));
  return { netSentQar, bdtDeposited };
}

/**
 * Computes chronological auto carry-forward balances across all known months
 * plus the currently selected monthKey (so navigating to any month always
 * preserves unbroken opening/closing balances).
 */
export function computeAllMonthSummaries(
  cycles: MonthlyCycle[],
  transactions: TransactionRecord[],
  activeMonthKey: string
): Map<string, ComputedMonthSummary> {
  const cycleByMonth = new Map<string, MonthlyCycle>();
  for (const c of cycles) {
    cycleByMonth.set(c.monthKey, c);
  }

  const txByMonth = new Map<string, TransactionRecord[]>();
  for (const tx of transactions) {
    const arr = txByMonth.get(tx.monthKey) ?? [];
    arr.push(tx);
    txByMonth.set(tx.monthKey, arr);
  }

  // Collect all month keys and fill continuous range from earliest to latest (including activeMonthKey)
  const keys = new Set<string>([activeMonthKey]);
  for (const k of cycleByMonth.keys()) keys.add(k);
  for (const k of txByMonth.keys()) keys.add(k);

  const sortedKeys = Array.from(keys).sort();
  const minKey = sortedKeys[0];
  const maxKey = sortedKeys[sortedKeys.length - 1];

  const continuousMonths: string[] = [];
  let cursor = minKey;
  let guard = 0;
  while (cursor <= maxKey && guard < 240) {
    continuousMonths.push(cursor);
    cursor = shiftMonthKey(cursor, 1);
    guard += 1;
  }

  const summaries = new Map<string, ComputedMonthSummary>();
  let prevQatarClosing = 0;
  let prevBdClosing = 0;

  for (const monthKey of continuousMonths) {
    const cycle = cycleByMonth.get(monthKey) ?? null;
    const monthTxs = txByMonth.get(monthKey) ?? [];

    const salaryQar = cycle?.salaryQar ?? 0;
    const overtimeBonusQar = cycle?.overtimeBonusQar ?? 0;
    const totalIncomeQar = round2(salaryQar + overtimeBonusQar);
    const keptInQatarQar = cycle?.keptInQatarQar ?? 0;
    const sentToBdQar = cycle?.sentToBdQar ?? 0;
    const exchangeRate = cycle?.exchangeRate ?? 0;
    const transferFeeQar = cycle?.transferFeeQar ?? 0;
    const feeMode = cycle?.feeMode ?? 'from_sent';

    const { netSentQar, bdtDeposited } = calculateRemittanceBdt(
      sentToBdQar,
      transferFeeQar,
      exchangeRate,
      feeMode
    );

    const feeDeductedFromQatar = feeMode === 'from_qatar' ? transferFeeQar : 0;

    const qatarOpeningQar = round2(prevQatarClosing);
    const qatarAvailableQar = round2(qatarOpeningQar + keptInQatarQar - feeDeductedFromQatar);

    const qatarByCategory: Record<QatarCategory, number> = {
      personal_expenses: 0,
      mobile_hisab: 0,
      qatar_official_visa: 0,
      qatar_savings: 0,
    };

    const bdByBranch: Record<'parents' | 'wife' | 'personal_bd', number> = {
      parents: 0,
      wife: 0,
      personal_bd: 0,
    };
    const bdByBranchCategory: Record<string, number> = {};

    let qatarSpentQar = 0;
    let bdSpentBdt = 0;

    for (const tx of monthTxs) {
      if (tx.wallet === 'qatar') {
        qatarSpentQar = round2(qatarSpentQar + tx.amount);
        if (tx.category in qatarByCategory) {
          const cat = tx.category as QatarCategory;
          qatarByCategory[cat] = round2(qatarByCategory[cat] + tx.amount);
        }
      } else {
        bdSpentBdt = round2(bdSpentBdt + tx.amount);
        if (tx.branch === 'parents' || tx.branch === 'wife' || tx.branch === 'personal_bd') {
          bdByBranch[tx.branch] = round2(bdByBranch[tx.branch] + tx.amount);
        }
        const key = `${tx.branch}:${tx.category}`;
        bdByBranchCategory[key] = round2((bdByBranchCategory[key] ?? 0) + tx.amount);
      }
    }

    const qatarClosingQar = round2(qatarAvailableQar - qatarSpentQar);

    const bdOpeningBdt = round2(prevBdClosing);
    const bdAvailableBdt = round2(bdOpeningBdt + bdtDeposited);
    const bdClosingBdt = round2(bdAvailableBdt - bdSpentBdt);

    summaries.set(monthKey, {
      monthKey,
      cycle,
      totalIncomeQar,
      keptInQatarQar,
      sentToBdQar,
      exchangeRate,
      transferFeeQar,
      feeMode,
      netSentQar,
      bdtDeposited,
      qatarOpeningQar,
      qatarAvailableQar,
      qatarSpentQar,
      qatarClosingQar,
      qatarByCategory,
      bdOpeningBdt,
      bdAvailableBdt,
      bdSpentBdt,
      bdClosingBdt,
      bdByBranch,
      bdByBranchCategory,
      transactionCount: monthTxs.length,
    });

    prevQatarClosing = qatarClosingQar;
    prevBdClosing = bdClosingBdt;
  }

  return summaries;
}

export function computeLifetimeTrackers(
  transactions: TransactionRecord[],
  profile: UserProfile | null
): LifetimeTrackers {
  let loanRepaidTx = 0;
  let totalLoanEntriesBdt = 0;
  let futureSavedTx = 0;
  let totalQatarSavingsQar = 0;
  let totalWifeSavingsBdt = 0;
  let totalPersonalBdSavingsBdt = 0;

  for (const tx of transactions) {
    if (tx.wallet === 'qatar' && tx.category === 'qatar_savings') {
      totalQatarSavingsQar = round2(totalQatarSavingsQar + tx.amount);
    } else if (tx.wallet === 'bangladesh') {
      if (tx.branch === 'personal_bd' && tx.category === 'loan_repayment') {
        loanRepaidTx = round2(loanRepaidTx + tx.amount);
      } else if (tx.branch === 'personal_bd' && tx.category === 'loan') {
        totalLoanEntriesBdt = round2(totalLoanEntriesBdt + tx.amount);
      } else if (tx.branch === 'personal_bd' && tx.category === 'future_plan') {
        futureSavedTx = round2(futureSavedTx + tx.amount);
      } else if (tx.branch === 'wife' && tx.category === 'savings') {
        totalWifeSavingsBdt = round2(totalWifeSavingsBdt + tx.amount);
      } else if (tx.branch === 'personal_bd' && tx.category === 'savings') {
        totalPersonalBdSavingsBdt = round2(totalPersonalBdSavingsBdt + tx.amount);
      }
    }
  }

  const totalLoanRepaidBdt = round2((profile?.initialLoanRepaidBdt ?? 0) + loanRepaidTx);
  const loanTarget = profile?.loanTargetBdt ?? 0;
  const loanProgressPct =
    loanTarget > 0 ? Math.min(100, Math.round((totalLoanRepaidBdt / loanTarget) * 1000) / 10) : 0;

  const totalFutureSavedBdt = round2((profile?.initialFutureSavedBdt ?? 0) + futureSavedTx);
  const futureTarget = profile?.futurePlanTargetBdt ?? 0;
  const futureProgressPct =
    futureTarget > 0 ? Math.min(100, Math.round((totalFutureSavedBdt / futureTarget) * 1000) / 10) : 0;

  return {
    totalLoanRepaidBdt,
    totalLoanEntriesBdt,
    loanProgressPct,
    totalFutureSavedBdt,
    futureProgressPct,
    totalQatarSavingsQar,
    totalWifeSavingsBdt,
    totalPersonalBdSavingsBdt,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportFinanceCsv(
  summaries: Map<string, ComputedMonthSummary>,
  transactions: TransactionRecord[],
  lang: Language,
  userName: string
): void {
  const t = getTranslations(lang);
  const lines: string[] = [];

  lines.push([escapeCsvCell('DohaBD Finance — Financial & Remittance Report'), escapeCsvCell(userName), escapeCsvCell(t.createdBy)].join(','));
  lines.push('');

  // Section 1: Monthly Carry-Forward Summary
  lines.push('MONTHLY SUMMARY & AUTO CARRY-FORWARD');
  lines.push(
    [
      'Month',
      'Salary (QAR)',
      'Overtime/Bonus (QAR)',
      'Total Income (QAR)',
      'Kept in Qatar (QAR)',
      'Sent to BD (QAR)',
      'Transfer Fee (QAR)',
      'Exchange Rate',
      'BDT Deposited',
      'Qatar Opening (QAR)',
      'Qatar Spent (QAR)',
      'Qatar Closing (QAR)',
      'BD Opening (BDT)',
      'BD Spent (BDT)',
      'BD Closing (BDT)',
    ].join(',')
  );

  const sortedSummaries = Array.from(summaries.values()).sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey)
  );
  for (const s of sortedSummaries) {
    lines.push(
      [
        s.monthKey,
        s.cycle?.salaryQar ?? 0,
        s.cycle?.overtimeBonusQar ?? 0,
        s.totalIncomeQar,
        s.keptInQatarQar,
        s.sentToBdQar,
        s.transferFeeQar,
        s.exchangeRate,
        s.bdtDeposited,
        s.qatarOpeningQar,
        s.qatarSpentQar,
        s.qatarClosingQar,
        s.bdOpeningBdt,
        s.bdSpentBdt,
        s.bdClosingBdt,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  lines.push('');
  lines.push('ITEMIZED TRANSACTIONS');
  lines.push(['Date', 'Month', 'Wallet', 'Branch', 'Category', 'Currency', 'Amount', 'Notes'].join(','));

  const sortedTx = [...transactions].sort((a, b) => b.date.localeCompare(a.date));
  for (const tx of sortedTx) {
    const branchLabel = t.branches[tx.branch];
    const catLabel = t.categories[tx.category];
    lines.push(
      [
        tx.date,
        tx.monthKey,
        tx.wallet === 'qatar' ? 'Qatar' : 'Bangladesh',
        branchLabel,
        catLabel,
        tx.currency,
        tx.amount,
        tx.notes,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  // UTF-8 BOM for clean Excel rendering of Bengali & currency symbols
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `DohaBD_Finance_${today}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
