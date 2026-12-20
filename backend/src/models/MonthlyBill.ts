import mongoose, { Document, Schema, Types } from 'mongoose';
import {
  BILL_CATEGORIES,
  BillCategory,
  EXPENSE_PAYMENT_METHODS,
  ExpensePaymentMethod,
} from '../constants/domain';

export type BillPaymentStatus = 'Pending' | 'Paid';

export interface IMonthlyBill extends Document {
  billName: string;
  category: BillCategory;
  amountPaise: number;
  billingMonth: string;
  dueDate: string;
  paymentStatus: BillPaymentStatus;
  paymentDate?: string | null;
  paymentMethod?: ExpensePaymentMethod | null;
  description: string;
  expenseId?: Types.ObjectId | null;
  createdBy: Types.ObjectId;
  paidBy?: Types.ObjectId | null;
  paidAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const monthlyBillSchema = new Schema<IMonthlyBill>(
  {
    billName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    category: {
      type: String,
      enum: BILL_CATEGORIES,
      required: true,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'amountPaise must be an integer',
      },
    },
    billingMonth: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}$/,
    },
    dueDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Paid'],
      default: 'Pending',
      required: true,
    },
    paymentDate: {
      type: String,
      default: null,
      validate: {
        validator: (val: string | null) => val === null || /^\d{4}-\d{2}-\d{2}$/.test(val),
        message: 'paymentDate must be YYYY-MM-DD',
      },
    },
    paymentMethod: {
      type: String,
      enum: [...EXPENSE_PAYMENT_METHODS, null],
      default: null,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    expenseId: {
      type: Schema.Types.ObjectId,
      ref: 'Expense',
      default: null,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    paidBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    paidAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

monthlyBillSchema.index({ billingMonth: -1, paymentStatus: 1 });
monthlyBillSchema.index({ dueDate: 1 });

export const MonthlyBill = mongoose.model<IMonthlyBill>(
  'MonthlyBill',
  monthlyBillSchema,
  'MonthlyBills'
);
