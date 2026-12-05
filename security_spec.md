# Security Specification & Threat Model — DohaBD Hisab

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{userId}`, `/users/{userId}/months/{monthId}`, and `/users/{userId}/transactions/{transactionId}` belongs exclusively to `request.auth.uid == userId`. No user can read, list, create, update, or delete another user's profile, monthly cycle, or transactions.
2. **Master Gate Sync**: Subcollections `/months/{monthId}` and `/transactions/{transactionId}` validate that the parent `/users/{userId}` document exists (`exists(...)`) and that `incoming().userId == request.auth.uid == userId`.
3. **Currency & Branch Integrity**:
   - `wallet == 'qatar'` MUST pair with `currency == 'QAR'` and `branch == 'qatar_local'`.
   - `wallet == 'bangladesh'` MUST pair with `currency == 'BDT'` and `branch in ['parents', 'wife', 'personal_bd']`.
   - Each branch only permits its exact enumerated categories.
4. **Temporal & Immutable Field Integrity**:
   - `createdAt` must equal `request.time` on creation and remain immutable on update.
   - `updatedAt` must equal `request.time` on both creation and update.
   - `uid` / `userId` and `monthKey` remain immutable after creation.
5. **Size & Numeric Bounds**:
   - Every string field has strict `.size()` bounds; IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars).
   - Monetary amounts are strictly non-negative numbers (`amount > 0` for transactions, `>= 0` for cycle inputs and targets) and bounded below `1000000000` to prevent numeric overflow abuse.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read**: Anonymous client attempts `get /users/userA/transactions/tx1`.
2. **Cross-User Read**: Authenticated `userB` attempts `get /users/userA`.
3. **Cross-User List**: Authenticated `userB` attempts `list /users/userA/transactions`.
4. **Identity Spoofing on Create**: `userB` attempts to create `/users/userB/transactions/tx1` with `userId: "userA"`.
5. **Shadow / Ghost Field Injection**: `userA` attempts to create `/users/userA` with extra field `isAdmin: true`.
6. **Path Variable ID Poisoning**: `userA` attempts to create `/users/userA/transactions/bad$id..` with invalid ID characters or >128 chars.
7. **Orphan Subcollection Write**: `userA` attempts to create `/users/userA/months/2026-12` before parent `/users/userA` exists.
8. **Currency/Wallet Mismatch**: `userA` attempts to write `wallet: "qatar"` with `currency: "BDT"`.
9. **Invalid Category for Branch**: `userA` attempts to write `branch: "parents"` with `category: "loan_repayment"`.
10. **Immutable Field Mutation**: `userA` attempts to update `createdAt` or `userId` on an existing transaction.
11. **Client-Forged Timestamp**: `userA` attempts to create a transaction with a hardcoded past `createdAt` instead of `request.time`.
12. **Resource Exhaustion (1MB Notes)**: `userA` attempts to write a `notes` string exceeding 500 characters.
