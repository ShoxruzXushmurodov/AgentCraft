# Security Specification — AgentCraft testi

## 1. Data Invariants
1. A candidate result document in `/results/{resultId}` MUST use the candidate's lowercase Telegram username (without `@`, matching `^[a-z0-9_]{5,32}$`) as `resultId`.
2. On `create`, `status` MUST be `"jarayonda"`, `startedAt` MUST equal `request.time`, `finishedAt` MUST be `null`, `answers` MUST be 20 dashes (`"--------------------"`), and `warnings` MUST be empty (`[]`).
3. On `update`, the existing document MUST have `status == "jarayonda"`. Only `["status", "answers", "finishedAt", "warnings"]` may be modified; identity fields (`name`, `age`, `telegram`, `region`, `district`, `startedAt`) are immutable.
4. Once `status` becomes `"topshirildi"`, `"vaqt tugadi"`, or `"chiqib ketgan"`, the document is terminally locked against all further updates.
5. `read` (`get`, `list`) and `delete` on `/results` are strictly restricted to `request.auth.token.email == "pirnazarovshoxruz567@gmail.com"` AND `request.auth.token.email_verified == true`.
6. `/server_clocks/{clockId}` contains zero PII, forbids `list`, `update`, and `delete`, and strictly enforces `ts == request.time`.

## 2. "Dirty Dozen" Attack Payloads (All Must Yield PERMISSION_DENIED)
1. **Duplicate / Overwrite Attempt**: `create` or `setDoc` on existing `/results/ali_vali` -> blocked because `create` rejects existing docs and `update` rejects modifying `startedAt`/`name`.
2. **Pre-Completed Create**: `create` with `status: "topshirildi"` -> blocked by `incoming().status == 'jarayonda'`.
3. **Spoofed Start Timestamp**: `create` with `startedAt: Timestamp(2020-01-01)` -> blocked by `incoming().startedAt == request.time`.
4. **Shadow / Ghost Field Injection**: `create` or `update` with extra field `isAdmin: true` -> blocked by `hasOnly(...)` and `affectedKeys().hasOnly(...)`.
5. **Post-Terminal Mutation**: `update` when `existing().status == "chiqib ketgan"` -> blocked by `existing().status == 'jarayonda'`.
6. **Immutable Identity Tampering**: `update` changing `age` or `telegram` -> blocked by `affectedKeys().hasOnly(['status', 'answers', 'finishedAt', 'warnings'])`.
7. **Age Out of Bounds**: `create` with `age: 14` or `age: 26` -> blocked by `data.age >= 15 && data.age <= 25`.
8. **Malformed Answers String**: `update` with `answers: "ABC"` or `answers: "ZZZZ..."` -> blocked by `data.answers.size() == 20 && data.answers.matches('^[ABCD\\-]{20}$')`.
9. **Resource Exhaustion / ID Poisoning**: `create` at `/results/aaaa...2000chars` -> blocked by `isValidResultId(resultId)`.
10. **Unverified Admin Email Spoof**: `get` or `list` on `/results` with `email: "pirnazarovshoxruz567@gmail.com"` and `email_verified: false` -> blocked by `request.auth.token.email_verified == true`.
11. **Non-Admin Read / Scrape**: `list` on `/results` by any other authenticated Google user -> blocked by email check.
12. **Unbounded Warnings Array**: `update` with `warnings` containing 51+ elements or non-string items -> blocked by `data.warnings.size() <= 50`.
