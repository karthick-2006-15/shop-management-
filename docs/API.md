# API Documentation — Thangadurai Shop Manager

Base URL: `/api`  
Authentication: Bearer JWT (`Authorization: Bearer <token>`) on all routes except `GET /api/health` and `POST /api/auth/login`.  
Timezone: `Asia/Kolkata` (`YYYY-MM-DD` dates, `HH:mm` 24-hour times).  
Money: Server stores integer paise (`amountPaise`) and returns both `amountPaise` and `amount` (INR).

---

## Health

- `GET /api/health` — Public health check.

## Authentication

- `POST /api/auth/login` — Body: `{ username, password }`. Rate-limited. Returns `{ token, user }`.
- `POST /api/auth/logout` — Authenticated. Acknowledges session sign-out.
- `GET /api/auth/me` — Authenticated. Returns current user profile (never includes `passwordHash`).
- `POST /api/auth/change-password` — Authenticated. Body: `{ currentPassword, newPassword }`.

## Income Management

- `POST /api/income` — Owner & Staff. Body: `{ customerName?, amount, paymentMethod: 'Cash'|'UPI'|'Credit', description?, transactionDate?, transactionTime? }`.
  - `Cash`/`UPI`: `paidAmountPaise = amountPaise`, `outstandingPaise = 0`, `paymentStatus = 'Paid'`.
  - `Credit`: `paidAmountPaise = 0`, `outstandingPaise = amountPaise`, `paymentStatus = 'Pending'`.
- `GET /api/income` — Owner & Staff. Query: `search`, `paymentMethod`, `paymentStatus`, `date`, `startDate`, `endDate`, `mine=true`, `page`, `limit`.
- `GET /api/income/:id` — Owner & Staff. Returns `{ income, creditPayments }`.
- `PUT /api/income/:id` — **Owner only**. Updates transaction & records `AuditLog`.
- `DELETE /api/income/:id` — **Owner only**. Soft-deletes transaction (blocked if credit repayments exist) & records `AuditLog`.

## Credit Management

- `POST /api/credit/:incomeId/payment` — Owner & Staff. Body: `{ amount, paymentMethod: 'Cash'|'UPI', paymentDate?, paymentTime?, note?, idempotencyKey? }`.
  - Atomically reduces `outstandingPaise` and increments `paidAmountPaise` without creating a duplicate sale.
- `GET /api/credit/outstanding` — Owner & Staff. Query: `search`. Returns unpaid/partially paid credit transactions and `totalOutstanding`.
- `GET /api/credit/:incomeId/history` — Owner & Staff. Returns original sale and chronological repayments.

## Expense Management

- `POST /api/expenses` — Owner & Staff. Body: `{ category, amount, paymentMethod: 'Cash'|'UPI'|'Bank Transfer', description?, expenseDate?, expenseTime?, enteredBy? }`.
- `GET /api/expenses` — Owner & Staff. Query: `category`, `paymentMethod`, `date`, `startDate`, `endDate`, `search`, `mine=true`, `page`, `limit`.
- `GET /api/expenses/:id` — Owner & Staff.
- `PUT /api/expenses/:id` — **Owner only**. Blocked for bill-generated expenses; records `AuditLog`.
- `DELETE /api/expenses/:id` — **Owner only**. Blocked for bill-generated expenses; records `AuditLog`.

## Monthly Bills (Owner Only)

- `POST /api/bills` — Body: `{ billName, category, amount, billingMonth?, dueDate, paymentStatus?: 'Pending'|'Paid', paymentDate?, paymentMethod?, description? }`.
- `GET /api/bills` — Query: `billingMonth`, `paymentStatus`, `category`. Returns `{ bills, summary }`.
- `PUT /api/bills/:id` — Updates bill details (amount/category locked once Paid).
- `POST /api/bills/:id/pay` — Body: `{ paymentDate?, paymentMethod, description? }`. Atomically marks bill `Paid` and creates one linked `Expense` (`sourceBillId`) on `paymentDate`. Returns `409 Conflict` if already paid.

## Dashboard

- `GET /api/dashboard/daily?date=YYYY-MM-DD` — Owner & Staff. Returns daily summary cards, monthly overview, 7-day chart series, and recent transactions.
- `GET /api/dashboard/monthly?month=YYYY-MM` — Owner & Staff. Returns monthly summary and daily chart series.

## Reports (Owner Only)

- `GET /api/reports/daily?date=YYYY-MM-DD`
- `GET /api/reports/weekly?date=YYYY-MM-DD`
- `GET /api/reports/monthly?month=YYYY-MM`
- `GET /api/reports/custom?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD`

## Daily Closing & Cash Reconciliation (Owner Only)

- `GET /api/closing/preview?date=YYYY-MM-DD&openingCash=&actualClosingCash=` — Returns live reconciliation preview for `date`, `isClosed`, `existingClosing`, and `suggestedOpeningCash` (from previous closing).
- `POST /api/closing` — Body: `{ closingDate?, openingCash, actualClosingCash, notes? }`. Server recalculates all figures from MongoDB, computes `expectedClosingCash` and `cashDifference`, prevents duplicate closing (`409 Conflict`), and records `AuditLog` (`DAILY_CLOSING`).
- `GET /api/closing` — Query: `startDate`, `endDate`, `page`, `limit`. Lists historical closing reports.
- `GET /api/closing/:date` — Returns finalized closing report for `YYYY-MM-DD` along with `liveComparison`.

## User Management & Audit Logs (Owner Only)

- `POST /api/users` — Body: `{ name, username, phone?, password, role?: 'staff'|'owner' }`.
- `GET /api/users` — Lists all user accounts.
- `PUT /api/users/:id` — Updates user details, role, active status, or password.
- `DELETE /api/users/:id` — Disables a user account (`isActive: false`).
- `GET /api/audit` — Query: `entityType`, `action`, `page`, `limit`.
