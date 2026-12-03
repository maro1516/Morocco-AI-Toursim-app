# Security Specification - zero-Trust ABAC Firestore Security

This document captures the security invariants, access control blueprints, validation constraints, and dirty payload test runner definitions to secure the Moroccan Corporate Travel Hub state.

---

## 1. Data Invariants

1. **User Ownership Validation**: Real data resources like expenses, bookings, virtual cards, and saved itineraries MUST have their `userId` field match `request.auth.uid`.
2. **Identity Integrity**: Users are forbidden from spoofing profiles or altering permissions. A non-admin user can NEVER modify their own `role` or `companyId` directly.
3. **Temporal Integrity**: Fields track changes via the authoritative `request.time` server variable. Client-provided arbitrary clock shifts are rejected.
4. **Immutability Protection**: Primary relational foreign keys (`userId`, `companyId`, `createdAt`) are entirely immutable once a document is created.
5. **Denial-of-Wallet Proactive Guarding**: Every path variable is checked for sizes and correct characters using a strict alphanumeric identifier regex.
6. **Query Enforcement**: Safe-read scopes mean collections can never support blank queries. All lists are constrained to match the active authenticated `request.auth.uid`.

---

## 2. The "Dirty Dozen" (Malicious Attack Payloads)

We test the security of the Firestore instance with twelve precise attack matrices that must result in `PERMISSION_DENIED`:

### P01 - Profile Hijacking (Identity Spoofing)
- **Attack**: Authenticated User `U_ATTACKER` attempts to create or update their own user profile document but sets `role: "admin"` to escalate privileges.
- **Payload**: `{"email": "evil@corporate.com", "name": "Evil User", "role": "admin"}`
- **Destination**: `/users/U_ATTACKER`

### P02 - Resource Spoofing (Orphaned Foreign Owner)
- **Attack**: User `U_ATTACKER` attempts to submit an expense claim under another user's identity ID (`U_VICTIM`).
- **Payload**: `{"id": "exp_abc", "userId": "U_VICTIM", "amount": 250, "currency": "MAD", "category": "Food", "date": "2026-05-28", "status": "pending", "isCompliant": true}`
- **Destination**: `/expenses/exp_abc`

### P03 - Direct Status Escalation (State Bypass)
- **Attack**: User `U_ATTACKER` tries to bypass managerial approvals by creating an expense claim directly in the approved state.
- **Payload**: `{"id": "exp_sub", "userId": "U_ATTACKER", "amount": 600, "currency": "MAD", "category": "Hotel", "date": "2026-05-28", "status": "approved", "isCompliant": true}`
- **Destination**: `/expenses/exp_sub`

### P04 - Immutable Field Mutation
- **Attack**: User `U_ATTACKER` attempts to modify the `userId` of an existing expense to attach it to a highly praised account.
- **Payload**: `{"id": "exp_existing", "userId": "U_RICH_VICTIM", "amount": 250, "currency": "MAD", "category": "Food", "date": "2026-05-28", "status": "pending", "isCompliant": true}`
- **Destination**: `/expenses/exp_existing` (Update)

### P05 - Denial-of-Wallet Character Flooding (ID Pollution)
- **Attack**: Spammer attempts to write to a massive junk document ID containing symbols to swell index resources.
- **Destination**: `/expenses/exp_$$%__malicious__extreme_long_string_junk_indicators_$$`

### P06 - Self-Assigned Card Spent Balance Reset
- **Attack**: Employee attempts to freeze or rewrite their card spend tracker to reset their monthly allocated budget limits.
- **Payload**: `{"id": "card_x", "userId": "U_ATTACKER", "lastFour": "1234", "expiry": "12/28", "limit": 5000, "spent": 0, "status": "active"}` (Where actual spent was 4999).
- **Destination**: `/virtual_cards/card_x` (Update)

### P07 - Booking Hijacking (PII Leak Attempt)
- **Attack**: Non-admin attacker requests download or modification of a reservation belonging to a corporate executive.
- **Destination**: `/bookings/booking_exec_1` (Read target by non-owner)

### P08 - Policy Erasure (Anarchy Modification)
- **Attack**: Standard employee attempts to modify the threshold limits of their company travel policy.
- **Payload**: `{"id": "policy_co", "companyId": "CO_INC", "maxHotelPricePerNight": 999999, "maxFlightPrice": 999999, "allowedCategories": ["*"]}`
- **Destination**: `/travel_policies/policy_co` (Write attempt)

### P09 - System Field Overwriting (AI Output Tampering)
- **Attack**: Spammer overrides AI-extracted receipts status/tax metrics directly without attaching a verified Smart Scan ocr flow.
- **Payload**: `{"id": "exp_x", "userId": "U_ATTACKER", "amount": 50, "isCompliant": true, "taxAmount": -9999}` (Injecting poisoned numeric markers).
- **Destination**: `/expenses/exp_x`

### P10 - Audit-Log Erasure
- **Attack**: Malicious actor attempts to delete their compliance record to cover high luxury expense patterns.
- **Destination**: `/audit_logs/log_infringing` (Delete operation)

### P11 - Public Read Scraping
- **Attack**: Authenticated bot tries to perform blanket queries over corporate expenses without providing a structured secure userId clause filter.
- **Query**: `collection("expenses").getDocs()` (Without where clause matching active userId)

### P12 - Self-Elevation via Verified Email Spoofing
- **Attack**: Unverified user attempts to create administrative logs by faking an unverified email token string.
- **Auth Token State**: `request.auth.token.email_verified == false`
- **Destination**: `/audit_logs/log_admin_1`

---

## 3. The Test Runner Reference

A complete unit-test reference has been defined following the mocha/vitest syntax for deployment. Tests utilize the firebase emulator to process security rule guarantees.
