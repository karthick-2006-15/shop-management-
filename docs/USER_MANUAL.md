# Owner & Staff User Manual — Thangadurai Shop Manager

Welcome to **Thangadurai Shop Manager**, the daily financial tracking app for **Thangadurai Bakery**.

---

## 1. Key Financial Concepts (Important)

- **Total Sales**: Total value of all customer purchases recorded (Cash + UPI + Credit).
- **Money Received**: Actual Cash and UPI collected during the period, **including payments received against older credit**. New Credit sales are **not** counted as Money Received until the customer pays.
- **Total Expenses**: Money actually paid out for shop expenses and **Paid** monthly bills. Pending monthly bills are **not** counted until marked Paid.
- **Net Cash Movement**: `Money Received - Total Expenses`. This tracks cash flow, not accounting net profit.
- **Customer Count**: Total number of individual purchase entries (if Ravi buys twice in a day, it counts as 2 customer purchases).

---

## 2. Daily Operations (Owner & Staff)

### Recording a Customer Purchase (Income)
1. Tap **+ Add Income** on the **Dashboard** or go to **Income → Add Income**.
2. Enter the **Amount (₹)** (large keypad input).
3. Tap **Cash**, **UPI**, or **Credit**.
4. Optionally enter **Customer Name** (leave blank for walk-in customers) and **Description**.
5. Tap **Save Income**. The Dashboard updates immediately.

### Collecting Customer Credit Later
1. Go to **Income → Pending Credit** (or tap the **Outstanding Credit** card on the Dashboard).
2. Find the customer's pending credit entry and tap **Record Payment**.
3. Enter either the **full balance** or a **partial payment** amount, choose **Cash** or **UPI**, and tap **Record Credit Payment**.
4. This reduces Outstanding Credit and increases Money Received for the payment date without creating a duplicate sale.

### Recording a Daily Expense
1. Tap **+ Add Expense** on the **Dashboard** or go to **Expenses → Add Expense**.
2. Enter the **Amount (₹)**, choose an **Expense Category** (e.g., Raw Materials, Milk and Dairy, Sugar and Flour), and pick **Cash**, **UPI**, or **Bank Transfer**.
3. Add a brief **Description** and tap **Save Expense**.

---

## 3. Owner-Only Features

### Managing Monthly Bills
1. Open **Monthly Bills** in the navigation menu.
2. Tap **+ Add Monthly Bill** to enter Rent, EB Bill, EMI, Internet, Staff Salary, or Water Bill for the month (default status: **Pending**).
3. Pending bills remind you what is due without affecting your daily/monthly expenses.
4. When you pay a bill, tap **Mark as Paid**, enter the **Payment Date** and **Payment Method**, and confirm. The app marks the bill Paid and records the expense once on that payment date.

### Viewing & Exporting Reports
1. Open **Reports**.
2. Choose **Daily**, **Weekly**, **Monthly**, or **Custom** range.
3. Inspect the breakdown cards, charts, and expense category totals.
4. Tap **Excel** or **PDF** to download a copy for your records or accountant.

### Daily Closing Report & Cash Reconciliation
1. Tap **Daily Closing** on the **Dashboard** (or inside **Reports**).
2. Review the day's live **Cash**, **UPI**, **Credit**, and **Bank Transfer** figures (each channel is kept separate).
3. Enter the **Opening Cash Balance** (automatically pre-filled from the previous closing's Actual Closing Cash, editable if needed) and **Actual Cash Counted** in the drawer.
4. Check **Expected Closing Cash** and **Cash Difference** (shows **Balanced**, **Excess**, or **Shortage**).
5. Add optional **Closing Notes** and tap **Finalize Daily Closing**. Once finalized, duplicate closings for the same date are blocked.
6. Switch to the **Previous Closings** tab anytime to inspect historical closing reports.

### Editing, Deleting, Staff Accounts & Audit Logs
- **Edit / Delete Transactions**: Only the Owner can edit or delete Income and Expense records. Every edit or deletion is recorded in the **Audit Log**.
- **Staff Accounts**: Go to **Profile & Settings → Add Staff** to create staff logins, or tap **Disable** to immediately revoke a staff member's access without losing historical records.
- **Audit Log**: View all logins, edits, deletions, bill payments, and credit collections under **Profile & Settings → Recent Audit Log**.
