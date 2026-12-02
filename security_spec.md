# Security Specification — Dampingcare System (SISDAM)

## 1. Data Invariants
1. Only authenticated users with verified emails (`request.auth.token.email_verified == true`) who are either the primary founder (`sistemdampingcare@gmail.com`) or an active registered user in `/users/{uid}` (`is_active == true`) can read or write internal operational collections.
2. Non-founder users cannot self-promote their `role` to `founder` or activate themselves in `/users/{uid}`.
3. Document IDs must conform to `^[a-zA-Z0-9_\-]+$` and stay within `<= 128` characters to block ID poisoning.
4. Every string and array field enforces explicit size bounds; client-submitted payloads cannot inject unexpected shadow keys (`hasOnly`).
5. `activity_logs` are append-only by authorized staff and cannot be forged or silently modified by non-founders.

## 2. Dirty Dozen Attack Vectors (Verified Denied)
1. Unauthenticated read on `/bookings/{id}` -> DENIED (`request.auth == null`)
2. Unverified email login attempting write on `/clients/{id}` -> DENIED (`email_verified == false`)
3. External Gmail user not in `/users` attempting list on `/transactions` -> DENIED
4. Non-founder staff attempting to set `role: "founder"` in `/users/{uid}` -> DENIED
5. Shadow field injection (`{ isAdmin: true, ... }`) in `/regions/{id}` -> DENIED (`hasOnly`)
6. Oversized string (>250KB) injected into `notes` or `bookings` -> DENIED (`.size()`)
7. Invalid document ID containing path traversal or >128 chars -> DENIED (`isValidId`)
8. Invalid enum value in `bookings.status` -> DENIED (`in [...]`)
9. Negative amount in `transactions.amount` -> DENIED (`amount >= 0`)
10. Non-founder attempting to delete `activity_logs` -> DENIED
11. Unrelated user attempting to update another user's `/users/{otherUid}` profile -> DENIED
12. Creating `/bookings` with missing required fields (`booking_code`, `client_id`, `service_id`) -> DENIED (`hasAll`)
