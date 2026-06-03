# ONLY NIHAB'S — Security Specification & Threat Model

This document specifies the core security invariants and threat model for ONLY NIHAB'S Wealth Operating System.

## Data Invariants

1. **Strict Single-User Access**: Only the user authenticated as `nihabalmahjabin@gmail.com` with a verified email is permitted to view, write, or modify any collections/documents under `/users/{uid}`.
2. **Path Integrity**: Path document IDs must match proper alphanumeric formats and run under a size of 128 characters.
3. **Budget and Metric Sanitization**: Budgets and financial metrics must be numbers (type enforcement).

## The "Dirty Dozen" Spoofing & Poisoning Payloads

Here are 12 specific JSON payloads designed to test rules against identity spoofing, value poisoning, and state shortcuts:

1. **Payload 1: Unverified Email Login**
   - Attempting to read with `email_verified: false` but email as `nihabalmahjabin@gmail.com`.
   - *Expected Action*: `PERMISSION_DENIED`.

2. **Payload 2: Alternate User Hijack**
   - Logged in as `attacker@gmail.com` trying to write to `/users/nihab_uid`.
   - *Expected Action*: `PERMISSION_DENIED`.

3. **Payload 3: Out of Boundary ID Poisoning**
   - Creating a transaction with an ID of 1,000 characters.
   - *Expected Action*: `PERMISSION_DENIED` during path matching validation.

4. **Payload 4: Negative Financial Values**
   - Sending an transaction amount of `-9999.00` in standard format.
   - *Expected Action*: `PERMISSION_DENIED` via `>= 0` condition.

5. **Payload 5: Injecting Shadow Fields**
   - Sending `{ ...validData, isVerifiedAdminUser: true }` inside profile.
   - *Expected Action*: `PERMISSION_DENIED` via schema constraints.

6. **Payload 6: Spoofing Owner Claims**
   - Trying to change `email` field inside UserProfile to anything other than `nihabalmahjabin@gmail.com`.
   - *Expected Action*: `PERMISSION_DENIED`.

7. **Payload 7: Invalid Types**
   - Writing string value `"many"` for `cash` numeric field.
   - *Expected Action*: `PERMISSION_DENIED`.

8. **Payload 8: Non-alphanumeric IDs**
   - Path variable `{entryId}` containing special injection characters like `/..//$$`.
   - *Expected Action*: `PERMISSION_DENIED` via `isValidId()`.

9. **Payload 9: Unsigned Access**
   - Reading databases without any active authentication token.
   - *Expected Action*: `PERMISSION_DENIED`.

10. **Payload 10: Null Net Worth Injection**
    - Submitting an asset entry without `netWorth` or marking it as null.
    - *Expected Action*: `PERMISSION_DENIED`.

11. **Payload 11: Text Expansion/Flooding**
    - Attempting to populate `category` with a 10,000 character string.
    - *Expected Action*: `PERMISSION_DENIED` via `.size() <= 64`.

12. **Payload 12: Sub-collection Path Spoofing**
    - Writing logs referencing non-existent users.
    - *Expected Action*: `PERMISSION_DENIED`.
