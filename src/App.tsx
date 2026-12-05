import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Globe,
  Landmark,
  LayoutDashboard,
  LogOut,
  Wallet,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AuthView } from './components/AuthView';
import { BrandLogo } from './components/BrandLogo';
import { MonthlyIncomeSplitCard } from './components/MonthlyIncomeSplitCard';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TrackersAndReports } from './components/TrackersAndReports';
import { WalletSection } from './components/WalletSection';
import { getTranslations } from './i18n/translations';
import { auth } from './lib/firebase';
import {
  computeAllMonthSummaries,
  computeLifetimeTrackers,
  formatCurrency,
  formatMonthDisplay,
  getCurrentMonthKey,
  shiftMonthKey,
} from './lib/financeEngine';
import {
  ensureUserProfile,
  subscribeMonthlyCycles,
  subscribeTransactions,
  subscribeUserProfile,
  updateUserLanguage,
} from './lib/firestoreService';
import type {
  Language,
  MonthlyCycle,
  TransactionRecord,
  UserProfile,
} from './types/finance';

type ActiveTab = 'overview' | 'qatar' | 'bangladesh' | 'reports';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('dohabd_lang');
    return saved === 'bn' ? 'bn' : 'en';
  });

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [cycles, setCycles] = useState<MonthlyCycle[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [activeMonthKey, setActiveMonthKey] = useState<string>(() => getCurrentMonthKey());
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      setSyncError(null);
      if (firebaseUser) {
        setProfileReady(false);
        const saved = localStorage.getItem('dohabd_lang') === 'bn' ? 'bn' : 'en';
        try {
          await ensureUserProfile(firebaseUser, saved);
          setProfileReady(true);
        } catch (err) {
          setSyncError(err instanceof Error ? err.message : 'Unable to initialize profile.');
        }
      } else {
        setProfileReady(false);
        setProfile(null);
        setCycles([]);
        setTransactions([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user || !profileReady) return;

    const unsubProfile = subscribeUserProfile(user.uid, (p) => {
      setProfile(p);
      if (p?.preferredLanguage) {
        setLang(p.preferredLanguage);
        localStorage.setItem('dohabd_lang', p.preferredLanguage);
      }
    });
    const unsubCycles = subscribeMonthlyCycles(user.uid, setCycles);
    const unsubTx = subscribeTransactions(user.uid, setTransactions);

    return () => {
      unsubProfile();
      unsubCycles();
      unsubTx();
    };
  }, [authReady, user, profileReady]);

  const handleToggleLang = () => {
    const next: Language = lang === 'en' ? 'bn' : 'en';
    setLang(next);
    localStorage.setItem('dohabd_lang', next);
    if (user && profile) {
      void updateUserLanguage(user.uid, next);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const summaries = useMemo(
    () => computeAllMonthSummaries(cycles, transactions, activeMonthKey),
    [cycles, transactions, activeMonthKey]
  );

  const activeSummary = summaries.get(activeMonthKey)!;

  const trackers = useMemo(
    () => computeLifetimeTrackers(transactions, profile),
    [transactions, profile]
  );

  const t = getTranslations(lang);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <BrandLogo lang={lang} />
          <p className="text-sm text-slate-500">{t.loadingAccount}</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthView lang={lang} onToggleLang={handleToggleLang} />
        <OfflineIndicator lang={lang} />
      </>
    );
  }

  const navItems: { id: ActiveTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: t.navOverview, icon: LayoutDashboard },
    { id: 'qatar', label: t.navQatar, icon: Wallet },
    { id: 'bangladesh', label: t.navBangladesh, icon: Landmark },
    { id: 'reports', label: t.navReports, icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 pb-20 md:pb-0">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-4 md:gap-8">
          <BrandLogo lang={lang} compact />

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-2 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-emerald-800 text-emerald-900'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Actions: 1-Tap Bilingual Toggle, PWA Install, Log Out */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleLang}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-800" />
              <span>{t.switchLang}</span>
            </button>

            <div className="hidden sm:block">
              <PWAInstallButton lang={lang} />
            </div>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-800 hover:border-rose-200 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.signOut}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6">
        {syncError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-800 break-words"
          >
            {syncError}
          </div>
        )}
        {/* Month Selector & Account Greeting Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl px-4 sm:px-5 py-3.5">
          <div className="min-w-0">
            <div className="text-xs text-slate-500">
              {profile?.displayName || user.displayName || user.email}
              <span aria-hidden="true" className="mx-1.5">
                ·
              </span>
              <span>{t.autoCarryForward}</span>
            </div>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
              {formatMonthDisplay(activeMonthKey, lang)}
            </h1>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            <div className="sm:hidden">
              <PWAInstallButton lang={lang} />
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label={t.prevMonth}
                onClick={() => setActiveMonthKey((m) => shiftMonthKey(m, -1))}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <input
                type="month"
                aria-label={t.activeMonth}
                value={activeMonthKey}
                onChange={(e) => {
                  if (/^[0-9]{4}-[0-9]{2}$/.test(e.target.value)) {
                    setActiveMonthKey(e.target.value);
                  }
                }}
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white font-mono text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:border-emerald-700"
              />

              <button
                type="button"
                aria-label={t.nextMonth}
                onClick={() => setActiveMonthKey((m) => shiftMonthKey(m, 1))}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* 4-Column KPI Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <div className="text-xs font-medium text-slate-500">{t.qatarBalanceLabel}</div>
                <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                  {formatCurrency(activeSummary.qatarClosingQar, 'QAR')}
                </div>
                <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                  <span>
                    {t.openingBalance}: {activeSummary.qatarOpeningQar.toFixed(0)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.spentTotal}: {activeSummary.qatarSpentQar.toFixed(0)}
                  </span>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <div className="text-xs font-medium text-slate-500">{t.bdBalanceLabel}</div>
                <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-800">
                  {formatCurrency(activeSummary.bdClosingBdt, 'BDT')}
                </div>
                <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                  <span>
                    {t.openingBalance}: {activeSummary.bdOpeningBdt.toFixed(0)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.spentTotal}: {activeSummary.bdSpentBdt.toFixed(0)}
                  </span>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <div className="text-xs font-medium text-slate-500">{t.monthlyIncomeLabel}</div>
                <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                  {formatCurrency(activeSummary.totalIncomeQar, 'QAR')}
                </div>
                <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                  <span>
                    {t.keptInQatarQar.split(' ')[0]}: {activeSummary.keptInQatarQar.toFixed(0)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.sentToBdQar.split(' ')[0]}: {activeSummary.sentToBdQar.toFixed(0)}
                  </span>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <div className="text-xs font-medium text-slate-500">{t.remittanceDepositedLabel}</div>
                <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                  {formatCurrency(activeSummary.bdtDeposited, 'BDT')}
                </div>
                <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                  <span>1 QAR = {activeSummary.exchangeRate.toFixed(2)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Fee: {activeSummary.transferFeeQar.toFixed(0)}</span>
                </div>
              </div>
            </div>

            {/* Monthly Income & QAR -> BDT Split Editor */}
            <MonthlyIncomeSplitCard
              uid={user.uid}
              monthKey={activeMonthKey}
              cycle={activeSummary.cycle}
              lang={lang}
            />

            {/* Goal Trackers Quick Snapshot */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <h2 className="text-base font-bold text-slate-900">{t.trackersTitle}</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('reports')}
                  className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
                >
                  {t.navReports} →
                </button>
              </div>
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-semibold text-slate-800">{t.loanTrackerTitle}</span>
                    <span className="font-mono tabular-nums font-bold text-amber-700">
                      {trackers.loanProgressPct}%
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-amber-600 rounded-full transition-all duration-300"
                      style={{ width: `${trackers.loanProgressPct}%` }}
                    />
                  </div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums">
                    {formatCurrency(trackers.totalLoanRepaidBdt, 'BDT')} /{' '}
                    {formatCurrency(profile?.loanTargetBdt ?? 0, 'BDT')}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-semibold text-slate-800">{t.futurePlanTrackerTitle}</span>
                    <span className="font-mono tabular-nums font-bold text-emerald-800">
                      {trackers.futureProgressPct}%
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-emerald-700 rounded-full transition-all duration-300"
                      style={{ width: `${trackers.futureProgressPct}%` }}
                    />
                  </div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums">
                    {formatCurrency(trackers.totalFutureSavedBdt, 'BDT')} /{' '}
                    {formatCurrency(profile?.futurePlanTargetBdt ?? 0, 'BDT')}
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* Qatar Wallet Tab */}
        {activeTab === 'qatar' && (
          <WalletSection
            uid={user.uid}
            wallet="qatar"
            monthKey={activeMonthKey}
            summary={activeSummary}
            transactions={transactions}
            lang={lang}
          />
        )}

        {/* Bangladesh Account Tab */}
        {activeTab === 'bangladesh' && (
          <WalletSection
            uid={user.uid}
            wallet="bangladesh"
            monthKey={activeMonthKey}
            summary={activeSummary}
            transactions={transactions}
            lang={lang}
          />
        )}

        {/* Trackers & Reports Tab */}
        {activeTab === 'reports' && (
          <TrackersAndReports
            uid={user.uid}
            profile={profile}
            trackers={trackers}
            summaries={summaries}
            transactions={transactions}
            activeMonthKey={activeMonthKey}
            lang={lang}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-5 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <BrandLogo lang={lang} compact />
          <div className="text-xs text-slate-500 text-center sm:text-right">
            <span>{t.createdBy}</span>
            <span aria-hidden="true" className="mx-2">
              ·
            </span>
            <span>{t.tagline}</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-1 transition-colors cursor-pointer ${
                isActive ? 'text-emerald-800' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold tracking-tight truncate max-w-full">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      <OfflineIndicator lang={lang} />
    </div>
  );
}
