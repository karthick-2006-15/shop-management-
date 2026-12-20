# Testing Report — Thangadurai Shop Manager

## Test Environment

- **Backend Test Runner**: Vitest v2.1.9 + Supertest + `mongodb-memory-server` (real MongoDB engine in-memory)
- **Frontend Test Runner**: Vitest v2.1.9
- **Timezone**: `Asia/Kolkata`

## Verified Test Cases

### Backend Integration & Financial Rules (`backend/tests/api.test.ts`)

1. **Unauthorized Access & Secret Protection**: Verifies `401` on unauthenticated `/api/dashboard/daily` and confirms `passwordHash` is omitted from `/api/auth/me`.
2. **Cash, UPI, Credit Sales & Customer Transaction Counting**: Verifies Cash/UPI/Credit creation, integer paise precision (`10050` for `₹100.50`), anonymous walk-in entries, counting repeat customer visits as separate transactions, and excluding Credit sales from `moneyReceived`.
3. **Partial & Full Credit Repayments + Idempotency**: Verifies partial repayment (`₹300` of `₹500`), idempotency key deduplication, overpayment rejection (`400`), full settlement (`₹200`), and verifying that repayment increases `moneyReceived` on the repayment date without inflating `totalSales` or `customerCount`.
4. **Daily Expenses, Daily & Monthly Totals, Net Cash Movement**: Verifies expense recording, `Net Cash Movement = Money Received - Total Expenses`, `customerCount`, and `averageSale` across daily and monthly reports.
5. **Monthly Bills Lifecycle & Duplicate Expense Prevention**: Verifies pending bills are excluded from paid expenses, paying a bill records exactly one linked `Expense` (`sourceBillId`) on the bill's `paymentDate`, and duplicate pay attempts return `409 Conflict` with only 1 expense in MongoDB.
6. **Role-Based Access Control (Staff vs Owner)**: Verifies Staff receives `403 Forbidden` on income/expense edits & deletions, monthly bills, owner reports, user management, and audit logs; verifies Owner can create and disable staff accounts and that disabled staff tokens are immediately rejected (`403`).
7. **Owner Edits, Deletions & Audit Logging**: Verifies Owner edits and soft-deletions update totals accurately and record `UPDATE` / `DELETE` entries in `AuditLogs`.
8. **Asia/Kolkata Timezone Handling**: Verifies UTC-to-IST date conversion across midnight boundaries (`2026-12-20T19:00:00.000Z` -> `2026-12-21`) and Monday-Sunday week calculation.
9. **Weekly & Custom Reports, Expense Edits & Tamper Prevention**: Verifies weekly `averageDailySales` and `bestSalesDay`, custom date-range series, direct deletion blocking on bill-linked expenses (`400`), and safe regex escaping on search queries.

### Daily Closing & Cash Reconciliation (`backend/tests/closing.test.ts`)

1. **Full Daily Reconciliation Formula**: Verifies Opening Cash Balance + Cash Sales + Cash Credit Repayments − Direct Cash Expenses − Cash Bill Payments = Expected Closing Cash while keeping UPI, Credit, and Bank Transfer channels separated.
2. **Shortage & Excess Detection + Carry-Forward**: Verifies `Shortage` (`Actual < Expected`), `Excess` (`Actual > Expected`), and automatic `suggestedOpeningCash` carry-forward from the prior day's actual closing cash.
3. **Duplicate Prevention, RBAC & Historical Closings**: Verifies `409 Conflict` on duplicate closing for the same date, `403 Forbidden` for Staff on `/api/closing/*`, historical listing/retrieval, and Dashboard `dailyClosingStatus` visibility for Owner only.
4. **Asia/Kolkata UTC Midnight Boundaries**: Verifies `18:29:59Z` vs `18:30:00Z` IST date transitions.

### Frontend Formatting Tests (`frontend/tests/format.test.ts`)

1. **INR Indian Number Formatting**: Verifies `₹1,25,000`, `₹250`, `₹1,500.50`, and `₹0`.
2. **Indian Date & Month Formatting**: Verifies `20/12/2026` and `December 2026`.

## Build & Test Results

- `backend`: `npm run build` (`tsc`) — passed with 0 errors.
- `backend`: `npm test` (`vitest run`) — 2 test files (`tests/api.test.ts`, `tests/closing.test.ts`), 13 tests passed.
- `frontend`: `npm run build` (`tsc -b && vite build`) — passed with PWA service worker (`dist/sw.js`) and `dist/manifest.webmanifest` generated.
- `frontend`: `npm test` (`vitest run`) — 1 test file (`tests/format.test.ts`), 2 tests passed.
