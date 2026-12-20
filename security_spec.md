# Security Specification — Nihab's Portal

## Data Invariants
1. **Single-Owner Hard Lock**: Every read, list, create, update, and delete on `/users/{userId}` and every subcollection requires:
   - `request.auth != null`
   - `request.auth.token.email_verified == true`
   - `request.auth.token.email.lower() == 'nihabalmahjabin@gmail.com'`
   - `request.auth.uid == userId`
2. **Default Deny**: Catch-all rule at the root denies all other reads and writes.
3. **Owner Integrity**: Every document created or updated inside `/users/{userId}/{collection}/{docId}` must set `ownerId == request.auth.uid` and never change `ownerId`.
4. **Strict Keys & Types**: Each entity has a standalone `isValid*()` helper checking allowed keys, types, enums, and `.size()` caps to prevent shadow fields and denial-of-wallet payloads.
5. **Path Hardening**: All single-document target operations validate path IDs with `isValidId()` (`^[a-zA-Z0-9_\\-]+$`, max 128 chars).

## Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated read** of `/users/{uid}/transactions`.
2. **Different verified Google account** (`other@gmail.com`, `email_verified: true`) reading `/users/{uid}`.
3. **Spoofed unverified email** (`nihabalmahjabin@gmail.com`, `email_verified: false`) reading or writing `/users/{uid}`.
4. **Wrong UID path traversal** (authenticated owner reading/writing `/users/some_other_uid/transactions/tx1`).
5. **Shadow / ghost field injection** (`{ ...validTx, isAdmin: true }`) on transaction create.
6. **Owner spoofing** (`{ ...validTx, ownerId: "attacker_uid" }`) on create.
7. **Owner reassignment** on update (`ownerId` mutated from owner to attacker).
8. **Invalid transaction enum** (`type: "steal"`).
9. **Oversized string poisoning** (`notes` > 2000 chars or `businessName` > 120 chars).
10. **Invalid path ID poisoning** (doc ID containing spaces, slashes, or length > 128).
11. **Unbounded tags array** (`tags` list with > 20 elements or non-string first element).
12. **Unsupported currency code** on profile (`primaryCurrency: "ZZZ"`).
