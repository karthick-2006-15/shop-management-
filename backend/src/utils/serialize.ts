import { paiseToRupees } from './money';

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function serializeIncome(doc: {
  _id: unknown;
  customerName: string;
  amountPaise: number;
  paymentMethod: string;
  paidAmountPaise: number;
  outstandingPaise: number;
  paymentStatus: string;
  description: string;
  transactionDate: string;
  transactionTime: string;
  transactionAt: Date;
  createdBy: unknown;
  createdByName: string;
  createdByRole: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: String(doc._id),
    customerName: doc.customerName,
    amountPaise: doc.amountPaise,
    amount: paiseToRupees(doc.amountPaise),
    paymentMethod: doc.paymentMethod,
    paidAmountPaise: doc.paidAmountPaise,
    paidAmount: paiseToRupees(doc.paidAmountPaise),
    outstandingPaise: doc.outstandingPaise,
    outstanding: paiseToRupees(doc.outstandingPaise),
    paymentStatus: doc.paymentStatus,
    description: doc.description,
    transactionDate: doc.transactionDate,
    transactionTime: doc.transactionTime,
    transactionAt: doc.transactionAt,
    createdBy: String(doc.createdBy),
    createdByName: doc.createdByName,
    createdByRole: doc.createdByRole,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function serializeExpense(doc: {
  _id: unknown;
  category: string;
  amountPaise: number;
  description: string;
  paymentMethod: string;
  expenseDate: string;
  expenseTime: string;
  expenseAt: Date;
  enteredBy: string;
  createdBy: unknown;
  createdByRole: string;
  sourceBillId?: unknown;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: String(doc._id),
    category: doc.category,
    amountPaise: doc.amountPaise,
    amount: paiseToRupees(doc.amountPaise),
    description: doc.description,
    paymentMethod: doc.paymentMethod,
    expenseDate: doc.expenseDate,
    expenseTime: doc.expenseTime,
    expenseAt: doc.expenseAt,
    enteredBy: doc.enteredBy,
    createdBy: String(doc.createdBy),
    createdByRole: doc.createdByRole,
    sourceBillId: doc.sourceBillId ? String(doc.sourceBillId) : null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function serializeCreditPayment(doc: {
  _id: unknown;
  incomeTransactionId: unknown;
  amountPaise: number;
  paymentMethod: string;
  paymentDate: string;
  paymentTime: string;
  paymentAt: Date;
  note: string;
  receivedBy: unknown;
  receivedByName: string;
  receivedByRole: string;
  createdAt: Date;
}) {
  return {
    id: String(doc._id),
    incomeTransactionId: String(doc.incomeTransactionId),
    amountPaise: doc.amountPaise,
    amount: paiseToRupees(doc.amountPaise),
    paymentMethod: doc.paymentMethod,
    paymentDate: doc.paymentDate,
    paymentTime: doc.paymentTime,
    paymentAt: doc.paymentAt,
    note: doc.note,
    receivedBy: String(doc.receivedBy),
    receivedByName: doc.receivedByName,
    receivedByRole: doc.receivedByRole,
    createdAt: doc.createdAt,
  };
}

export function serializeMonthlyBill(doc: {
  _id: unknown;
  billName: string;
  category: string;
  amountPaise: number;
  billingMonth: string;
  dueDate: string;
  paymentStatus: string;
  paymentDate?: string | null;
  paymentMethod?: string | null;
  description: string;
  expenseId?: unknown;
  createdBy: unknown;
  paidBy?: unknown;
  paidAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: String(doc._id),
    billName: doc.billName,
    category: doc.category,
    amountPaise: doc.amountPaise,
    amount: paiseToRupees(doc.amountPaise),
    billingMonth: doc.billingMonth,
    dueDate: doc.dueDate,
    paymentStatus: doc.paymentStatus,
    paymentDate: doc.paymentDate || null,
    paymentMethod: doc.paymentMethod || null,
    description: doc.description,
    expenseId: doc.expenseId ? String(doc.expenseId) : null,
    createdBy: String(doc.createdBy),
    paidBy: doc.paidBy ? String(doc.paidBy) : null,
    paidAt: doc.paidAt || null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function serializeDailyClosing(doc: {
  _id: unknown;
  closingDate: string;
  customerCount: number;
  totalSalesPaise: number;
  cashSalesPaise: number;
  upiSalesPaise: number;
  creditSalesPaise: number;
  previousCreditCollectedPaise: number;
  creditCollectedCashPaise: number;
  creditCollectedUpiPaise: number;
  totalCashReceivedPaise: number;
  totalUpiReceivedPaise: number;
  bankReceivedPaise: number;
  totalExpensesPaise: number;
  directCashExpensesPaise: number;
  cashBillPaymentsPaise: number;
  cashExpensesPaise: number;
  directUpiExpensesPaise: number;
  upiBillPaymentsPaise: number;
  upiExpensesPaise: number;
  directBankExpensesPaise: number;
  bankBillPaymentsPaise: number;
  bankTransferExpensesPaise: number;
  openingCashPaise: number;
  expectedClosingCashPaise: number;
  actualClosingCashPaise: number;
  cashDifferencePaise: number;
  reconciliationStatus: string;
  notes: string;
  closedBy: unknown;
  closedByName: string;
  closedByRole: string;
  closedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: String(doc._id),
    closingDate: doc.closingDate,
    customerCount: doc.customerCount,
    totalSalesPaise: doc.totalSalesPaise,
    totalSales: paiseToRupees(doc.totalSalesPaise),
    cashSalesPaise: doc.cashSalesPaise,
    cashSales: paiseToRupees(doc.cashSalesPaise),
    upiSalesPaise: doc.upiSalesPaise,
    upiSales: paiseToRupees(doc.upiSalesPaise),
    creditSalesPaise: doc.creditSalesPaise,
    creditSales: paiseToRupees(doc.creditSalesPaise),
    previousCreditCollectedPaise: doc.previousCreditCollectedPaise,
    previousCreditCollected: paiseToRupees(doc.previousCreditCollectedPaise),
    creditCollectedCashPaise: doc.creditCollectedCashPaise,
    creditCollectedCash: paiseToRupees(doc.creditCollectedCashPaise),
    creditCollectedUpiPaise: doc.creditCollectedUpiPaise,
    creditCollectedUpi: paiseToRupees(doc.creditCollectedUpiPaise),
    totalCashReceivedPaise: doc.totalCashReceivedPaise,
    totalCashReceived: paiseToRupees(doc.totalCashReceivedPaise),
    totalUpiReceivedPaise: doc.totalUpiReceivedPaise,
    totalUpiReceived: paiseToRupees(doc.totalUpiReceivedPaise),
    bankReceivedPaise: doc.bankReceivedPaise,
    bankReceived: paiseToRupees(doc.bankReceivedPaise),
    totalExpensesPaise: doc.totalExpensesPaise,
    totalExpenses: paiseToRupees(doc.totalExpensesPaise),
    directCashExpensesPaise: doc.directCashExpensesPaise,
    directCashExpenses: paiseToRupees(doc.directCashExpensesPaise),
    cashBillPaymentsPaise: doc.cashBillPaymentsPaise,
    cashBillPayments: paiseToRupees(doc.cashBillPaymentsPaise),
    cashExpensesPaise: doc.cashExpensesPaise,
    cashExpenses: paiseToRupees(doc.cashExpensesPaise),
    directUpiExpensesPaise: doc.directUpiExpensesPaise,
    directUpiExpenses: paiseToRupees(doc.directUpiExpensesPaise),
    upiBillPaymentsPaise: doc.upiBillPaymentsPaise,
    upiBillPayments: paiseToRupees(doc.upiBillPaymentsPaise),
    upiExpensesPaise: doc.upiExpensesPaise,
    upiExpenses: paiseToRupees(doc.upiExpensesPaise),
    directBankExpensesPaise: doc.directBankExpensesPaise,
    directBankExpenses: paiseToRupees(doc.directBankExpensesPaise),
    bankBillPaymentsPaise: doc.bankBillPaymentsPaise,
    bankBillPayments: paiseToRupees(doc.bankBillPaymentsPaise),
    bankTransferExpensesPaise: doc.bankTransferExpensesPaise,
    bankTransferExpenses: paiseToRupees(doc.bankTransferExpensesPaise),
    openingCashPaise: doc.openingCashPaise,
    openingCash: paiseToRupees(doc.openingCashPaise),
    expectedClosingCashPaise: doc.expectedClosingCashPaise,
    expectedClosingCash: paiseToRupees(doc.expectedClosingCashPaise),
    actualClosingCashPaise: doc.actualClosingCashPaise,
    actualClosingCash: paiseToRupees(doc.actualClosingCashPaise),
    cashDifferencePaise: doc.cashDifferencePaise,
    cashDifference: paiseToRupees(doc.cashDifferencePaise),
    reconciliationStatus: doc.reconciliationStatus,
    notes: doc.notes,
    closedBy: String(doc.closedBy),
    closedByName: doc.closedByName,
    closedByRole: doc.closedByRole,
    closedAt: doc.closedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}
