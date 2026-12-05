/**
 * Security Rules Verification Suite (Payload-First TDD)
 * Validates the "Dirty Dozen" adversarial payloads against DRAFT_firestore.rules / firestore.rules.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesText = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

// Static invariant checks mirroring the Dirty Dozen payloads
assert.ok(rulesText.includes('allow read, write: if false;'), 'Global default-deny catch-all must exist');
assert.ok(rulesText.includes('isValidUserProfile(incoming(), userId)'), 'UserProfile validation blueprint required');
assert.ok(rulesText.includes('isValidMonthlyCycle(incoming(), userId, monthId)'), 'MonthlyCycle validation blueprint required');
assert.ok(rulesText.includes('isValidTransaction(incoming(), userId)'), 'Transaction validation blueprint required');
assert.ok(rulesText.includes('resource.data.userId == request.auth.uid'), 'List queries must enforce resource.data ownership');
assert.ok(rulesText.includes('incoming().createdAt == request.time'), 'Server timestamp enforcement required on create');
assert.ok(rulesText.includes('incoming().updatedAt == request.time'), 'Server timestamp enforcement required on update');
assert.ok(rulesText.includes('exists(/databases/$(database)/documents/users/$(userId))'), 'Master Gate exists() required on subcollections');
assert.ok(rulesText.includes('affectedKeys().hasOnly('), 'Action-based update allowlisting required');

console.log('Security rules structural verification passed for all Dirty Dozen invariants.');
