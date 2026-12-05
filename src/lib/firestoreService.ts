import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BRANCH_CATEGORIES,
  type BranchType,
  type CategoryType,
  type FeeMode,
  type Language,
  type MonthlyCycle,
  type TransactionRecord,
  type UserProfile,
  type WalletType,
} from '../types/finance';
import { db, handleFirestoreError, OperationType } from './firebase';

const MAX_MONETARY = 1_000_000_000;
const inFlightProfiles = new Map<string, Promise<void>>();
const pendingDisplayNames = new Map<string, string>();

export function setPendingDisplayName(uid: string, name: string): void {
  const clean = sanitizeText(name, 80);
  if (clean) {
    pendingDisplayNames.set(uid, clean);
  }
}

function clampMoney(val: number): number {
  if (!Number.isFinite(val) || val < 0) return 0;
  return Math.min(MAX_MONETARY, Math.round((val + Number.EPSILON) * 100) / 100);
}

function sanitizeText(val: string, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function isTransientOfflineError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  const code = (error as { code?: string })?.code ?? '';
  return code === 'unavailable' || msg.includes('offline') || msg.includes('unavailable');
}

export async function ensureUserProfile(
  user: User,
  preferredLanguage: Language,
  fallbackName?: string
): Promise<void> {
  const existingPromise = inFlightProfiles.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async () => {
    const userPath = `users/${user.uid}`;
    const userRef = doc(db, 'users', user.uid);
    try {
      let snap;
      try {
        snap = await getDoc(userRef);
      } catch (firstErr) {
        if (isTransientOfflineError(firstErr)) {
          await new Promise((r) => setTimeout(r, 1200));
          snap = await getDoc(userRef);
        } else {
          throw firstErr;
        }
      }

      if (!snap.exists()) {
        const pendingName = pendingDisplayNames.get(user.uid);
        pendingDisplayNames.delete(user.uid);
        const displayName = sanitizeText(
          fallbackName ||
            pendingName ||
            user.displayName ||
            user.email?.split('@')[0] ||
            'Expatriate User',
          80
        );
        const email = sanitizeText(user.email || 'user@dohabdhisab.app', 160);
        await setDoc(userRef, {
          uid: user.uid,
          displayName: displayName || 'Expatriate User',
          email: email.length >= 3 ? email : 'user@dohabdhisab.app',
          preferredLanguage,
          loanTargetBdt: 500000,
          futurePlanTargetBdt: 1000000,
          initialLoanRepaidBdt: 0,
          initialFutureSavedBdt: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    } finally {
      inFlightProfiles.delete(user.uid);
    }
  })();

  inFlightProfiles.set(user.uid, task);
  return task;
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void
): () => void {
  const userPath = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snapshot) => {
      if (snapshot.exists()) {
        onData(snapshot.data() as UserProfile);
      } else {
        onData(null);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, userPath);
    }
  );
}

export function subscribeMonthlyCycles(
  uid: string,
  onData: (cycles: MonthlyCycle[]) => void
): () => void {
  const path = `users/${uid}/months`;
  const q = query(collection(db, 'users', uid, 'months'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: MonthlyCycle[] = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<MonthlyCycle, 'id'>),
        id: d.id,
      }));
      items.sort((a, b) => a.monthKey.localeCompare(b.monthKey));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeTransactions(
  uid: string,
  onData: (transactions: TransactionRecord[]) => void
): () => void {
  const path = `users/${uid}/transactions`;
  const q = query(
    collection(db, 'users', uid, 'transactions'),
    where('userId', '==', uid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: TransactionRecord[] = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<TransactionRecord, 'id'>),
        id: d.id,
      }));
      items.sort((a, b) => b.date.localeCompare(a.date));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function updateUserLanguage(uid: string, preferredLanguage: Language): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      preferredLanguage,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateFinancialTargets(
  uid: string,
  targets: {
    loanTargetBdt: number;
    futurePlanTargetBdt: number;
    initialLoanRepaidBdt: number;
    initialFutureSavedBdt: number;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      loanTargetBdt: clampMoney(targets.loanTargetBdt),
      futurePlanTargetBdt: clampMoney(targets.futurePlanTargetBdt),
      initialLoanRepaidBdt: clampMoney(targets.initialLoanRepaidBdt),
      initialFutureSavedBdt: clampMoney(targets.initialFutureSavedBdt),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveMonthlyCycle(
  uid: string,
  monthKey: string,
  payload: {
    salaryQar: number;
    overtimeBonusQar: number;
    keptInQatarQar: number;
    sentToBdQar: number;
    exchangeRate: number;
    transferFeeQar: number;
    feeMode: FeeMode;
    notes: string;
  }
): Promise<void> {
  if (!/^[0-9]{4}-[0-9]{2}$/.test(monthKey)) {
    throw new Error('Invalid month format.');
  }
  const path = `users/${uid}/months/${monthKey}`;
  const docRef = doc(db, 'users', uid, 'months', monthKey);

  const sanitized = {
    salaryQar: clampMoney(payload.salaryQar),
    overtimeBonusQar: clampMoney(payload.overtimeBonusQar),
    keptInQatarQar: clampMoney(payload.keptInQatarQar),
    sentToBdQar: clampMoney(payload.sentToBdQar),
    exchangeRate: clampMoney(payload.exchangeRate),
    transferFeeQar: clampMoney(payload.transferFeeQar),
    feeMode: payload.feeMode === 'from_qatar' ? 'from_qatar' : 'from_sent',
    notes: sanitizeText(payload.notes, 500),
    updatedAt: serverTimestamp(),
  };

  let existsAlready = false;
  try {
    const existingSnap = await getDoc(docRef);
    existsAlready = existingSnap.exists();
    if (existsAlready) {
      await updateDoc(docRef, sanitized);
    } else {
      await setDoc(docRef, {
        userId: uid,
        monthKey,
        ...sanitized,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existsAlready ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveTransaction(
  uid: string,
  input: {
    id?: string;
    date: string;
    wallet: WalletType;
    branch: BranchType;
    category: CategoryType;
    amount: number;
    notes: string;
  }
): Promise<void> {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(input.date)) {
    throw new Error('Invalid transaction date format.');
  }
  const monthKey = input.date.slice(0, 7);
  const currency = input.wallet === 'qatar' ? 'QAR' : 'BDT';
  const branch: BranchType = input.wallet === 'qatar' ? 'qatar_local' : input.branch;
  const validCategories = BRANCH_CATEGORIES[branch];
  const category = validCategories.includes(input.category)
    ? input.category
    : validCategories[0];
  const amount = clampMoney(input.amount);
  if (amount <= 0) {
    throw new Error('Transaction amount must be greater than 0.');
  }
  const notes = sanitizeText(input.notes, 500);

  if (input.id) {
    const path = `users/${uid}/transactions/${input.id}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'transactions', input.id), {
        monthKey,
        date: input.date,
        wallet: input.wallet,
        currency,
        branch,
        category,
        amount,
        notes,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return;
  }

  const newId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `users/${uid}/transactions/${newId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'transactions', newId), {
      userId: uid,
      monthKey,
      date: input.date,
      wallet: input.wallet,
      currency,
      branch,
      category,
      amount,
      notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeTransaction(uid: string, transactionId: string): Promise<void> {
  const path = `users/${uid}/transactions/${transactionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', transactionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
