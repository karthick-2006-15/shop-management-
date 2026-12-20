export type UserRole = 'owner' | 'staff';

export type IncomePaymentMethod = 'Cash' | 'UPI' | 'Credit';
export type CreditRepaymentMethod = 'Cash' | 'UPI';
export const EXPENSE_PAYMENT_METHODS = ['Cash', 'UPI', 'Bank Transfer'] as const;
export type ExpensePaymentMethod = (typeof EXPENSE_PAYMENT_METHODS)[number];

export const EXPENSE_CATEGORIES = [
  'Raw Materials',
  'Bakery Ingredients',
  'Milk and Dairy',
  'Sugar and Flour',
  'Packaging Materials',
  'Transportation',
  'Staff Expenses',
  'Maintenance and Repairs',
  'Electricity',
  'Water',
  'Miscellaneous',
] as const;

export const BILL_CATEGORIES = [
  'Shop Rent',
  'Electricity Bill (EB)',
  'EMI',
  'Internet Bill',
  'Staff Salary',
  'Water Bill',
  'Other Monthly Expenses',
] as const;

export interface User {
  id: string;
  _id?: string;
  name: string;
  username: string;
  phone?: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
}

export interface IncomeTransaction {
  id: string;
  customerName: string;
  amountPaise: number;
  amount: number;
  paymentMethod: IncomePaymentMethod;
  paidAmountPaise: number;
  paidAmount: number;
  outstandingPaise: number;
  outstanding: number;
  paymentStatus: 'Paid' | 'Partial' | 'Pending';
  description: string;
  transactionDate: string;
  transactionTime: string;
  transactionAt: string;
  createdBy: string;
  createdByName: string;
  createdByRole: UserRole;
  createdAt: string;
}

export interface CreditPayment {
  id: string;
  incomeTransactionId: string;
  amountPaise: number;
  amount: number;
  paymentMethod: CreditRepaymentMethod;
  paymentDate: string;
  paymentTime: string;
  paymentAt: string;
  note: string;
  receivedBy: string;
  receivedByName: string;
  receivedByRole: UserRole;
  createdAt: string;
}

export interface ExpenseRecord {
  id: string;
  category: string;
  amountPaise: number;
  amount: number;
  description: string;
  paymentMethod: ExpensePaymentMethod;
  expenseDate: string;
  expenseTime: string;
  expenseAt: string;
  enteredBy: string;
  createdBy: string;
  createdByRole: UserRole;
  sourceBillId: string | null;
  createdAt: string;
}

export interface MonthlyBill {
  id: string;
  billName: string;
  category: string;
  amountPaise: number;
  amount: number;
  billingMonth: string;
  dueDate: string;
  paymentStatus: 'Pending' | 'Paid';
  paymentDate: string | null;
  paymentMethod: ExpensePaymentMethod | null;
  description: string;
  expenseId: string | null;
  createdBy: string;
  paidBy: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface PeriodSummary {
  startDate: string;
  endDate: string;
  totalSalesPaise: number;
  totalSales: number;
  cashSalesPaise: number;
  cashSales: number;
  upiSalesPaise: number;
  upiSales: number;
  creditSalesPaise: number;
  creditSales: number;
  creditCollectedPaise: number;
  creditCollected: number;
  cashCollectionPaise: number;
  cashCollection: number;
  upiCollectionPaise: number;
  upiCollection: number;
  moneyReceivedPaise: number;
  moneyReceived: number;
  totalExpensesPaise: number;
  totalExpenses: number;
  cashExpensesPaise: number;
  cashExpenses: number;
  upiExpensesPaise: number;
  upiExpenses: number;
  bankTransferExpensesPaise: number;
  bankTransferExpenses: number;
  netCashMovementPaise: number;
  netCashMovement: number;
  customerCount: number;
  averageSalePaise: number;
  averageSale: number;
  outstandingCreditPaise: number;
  outstandingCredit: number;
  expenseByCategory: Array<{
    category: string;
    amountPaise: number;
    amount: number;
    count: number;
  }>;
  paymentMethodBreakdown: Array<{
    method: string;
    salesAmountPaise: number;
    salesAmount: number;
    collectedAmountPaise: number;
    collectedAmount: number;
  }>;
}

export interface DailyPoint {
  date: string;
  totalSalesPaise: number;
  totalSales: number;
  moneyReceivedPaise: number;
  moneyReceived: number;
  totalExpensesPaise: number;
  totalExpenses: number;
  netCashMovementPaise: number;
  netCashMovement: number;
  customerCount: number;
}

export interface DashboardDailyResponse {
  date: string;
  dailyClosingStatus?: {
    isClosed: boolean;
    closingId: string | null;
    closedAt: string | null;
  } | null;
  summary: PeriodSummary;
  monthlyOverview: {
    month: string;
    totalSalesPaise: number;
    totalSales: number;
    moneyReceivedPaise: number;
    moneyReceived: number;
    totalExpensesPaise: number;
    totalExpenses: number;
    netCashMovementPaise: number;
    netCashMovement: number;
    customerCount: number;
  };
  chartSeries: DailyPoint[];
  recentTransactions: Array<{
    type: 'income' | 'expense' | 'credit_payment';
    id: string;
    title: string;
    subtitle: string;
    paymentMethod: string;
    paymentStatus: string;
    amountPaise: number;
    amount: number;
    date: string;
    time: string;
    timestamp: string;
  }>;
}

export interface AuditLogItem {
  _id: string;
  action: string;
  entityType: string;
  entityId: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  details: string;
  createdAt: string;
}

export interface DailyReconciliationSnapshot {
  closingDate: string;
  customerCount: number;
  totalSales: number;
  cashSales: number;
  upiSales: number;
  creditSales: number;
  previousCreditCollected: number;
  creditCollectedCash: number;
  creditCollectedUpi: number;
  totalCashReceived: number;
  totalUpiReceived: number;
  bankReceived: number;
  totalExpenses: number;
  directCashExpenses: number;
  cashBillPayments: number;
  cashExpenses: number;
  directUpiExpenses: number;
  upiBillPayments: number;
  upiExpenses: number;
  directBankExpenses: number;
  bankBillPayments: number;
  bankTransferExpenses: number;
  openingCash: number;
  expectedClosingCash: number;
  actualClosingCash: number;
  cashDifference: number;
  reconciliationStatus: 'Balanced' | 'Excess' | 'Shortage';
  netUpiMovement?: number;
  netBankMovement?: number;
}

export interface DailyClosingRecord extends DailyReconciliationSnapshot {
  id: string;
  notes: string;
  closedBy: string;
  closedByName: string;
  closedByRole: UserRole;
  closedAt: string;
}

export interface DailyClosingPreviewResponse {
  date: string;
  isClosed: boolean;
  existingClosing: DailyClosingRecord | null;
  suggestedOpeningCash: number;
  preview: DailyReconciliationSnapshot;
}
