export type Language = 'en' | 'bn';

export type WalletType = 'qatar' | 'bangladesh';
export type CurrencyType = 'QAR' | 'BDT';
export type FeeMode = 'from_sent' | 'from_qatar';

export type BranchType = 'qatar_local' | 'parents' | 'wife' | 'personal_bd';

export type QatarCategory =
  | 'personal_expenses'
  | 'mobile_hisab'
  | 'qatar_official_visa'
  | 'qatar_savings';

export type ParentsCategory = 'family_expenses' | 'medical' | 'others';

export type WifeCategory =
  | 'rent_utility'
  | 'grocery'
  | 'education'
  | 'medical'
  | 'others'
  | 'savings';

export type PersonalBdCategory =
  | 'loan'
  | 'loan_repayment'
  | 'charity'
  | 'others'
  | 'savings'
  | 'future_plan';

export type CategoryType =
  | QatarCategory
  | ParentsCategory
  | WifeCategory
  | PersonalBdCategory;

export const BRANCH_CATEGORIES: Record<BranchType, readonly CategoryType[]> = {
  qatar_local: [
    'personal_expenses',
    'mobile_hisab',
    'qatar_official_visa',
    'qatar_savings',
  ],
  parents: ['family_expenses', 'medical', 'others'],
  wife: ['rent_utility', 'grocery', 'education', 'medical', 'others', 'savings'],
  personal_bd: [
    'loan',
    'loan_repayment',
    'charity',
    'others',
    'savings',
    'future_plan',
  ],
} as const;

export const BD_BRANCHES: readonly BranchType[] = [
  'parents',
  'wife',
  'personal_bd',
] as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  preferredLanguage: Language;
  loanTargetBdt: number;
  futurePlanTargetBdt: number;
  initialLoanRepaidBdt: number;
  initialFutureSavedBdt: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MonthlyCycle {
  id: string;
  userId: string;
  monthKey: string; // YYYY-MM
  salaryQar: number;
  overtimeBonusQar: number;
  keptInQatarQar: number;
  sentToBdQar: number;
  exchangeRate: number;
  transferFeeQar: number;
  feeMode: FeeMode;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TransactionRecord {
  id: string;
  userId: string;
  monthKey: string; // YYYY-MM
  date: string; // YYYY-MM-DD
  wallet: WalletType;
  currency: CurrencyType;
  branch: BranchType;
  category: CategoryType;
  amount: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ComputedMonthSummary {
  monthKey: string;
  cycle: MonthlyCycle | null;
  totalIncomeQar: number;
  keptInQatarQar: number;
  sentToBdQar: number;
  exchangeRate: number;
  transferFeeQar: number;
  feeMode: FeeMode;
  netSentQar: number;
  bdtDeposited: number;
  qatarOpeningQar: number;
  qatarAvailableQar: number;
  qatarSpentQar: number;
  qatarClosingQar: number;
  qatarByCategory: Record<QatarCategory, number>;
  bdOpeningBdt: number;
  bdAvailableBdt: number;
  bdSpentBdt: number;
  bdClosingBdt: number;
  bdByBranch: Record<'parents' | 'wife' | 'personal_bd', number>;
  bdByBranchCategory: Record<string, number>;
  transactionCount: number;
}

export interface LifetimeTrackers {
  totalLoanRepaidBdt: number;
  totalLoanEntriesBdt: number;
  loanProgressPct: number;
  totalFutureSavedBdt: number;
  futureProgressPct: number;
  totalQatarSavingsQar: number;
  totalWifeSavingsBdt: number;
  totalPersonalBdSavingsBdt: number;
}
