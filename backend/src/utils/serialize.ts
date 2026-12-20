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
