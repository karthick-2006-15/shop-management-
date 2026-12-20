import mongoose, { Document, Schema, Types } from 'mongoose';
import {
  ALL_EXPENSE_CATEGORIES,
  EXPENSE_PAYMENT_METHODS,
  ExpenseCategory,
  ExpensePaymentMethod,
  USER_ROLES,
  UserRole,
} from '../constants/domain';

export interface IExpense extends Document {
  category: ExpenseCategory;
  amountPaise: number;
  description: string;
  paymentMethod: ExpensePaymentMethod;
  expenseDate: string;
  expenseTime: string;
  expenseAt: Date;
  enteredBy: string;
  createdBy: Types.ObjectId;
  createdByRole: UserRole;
  sourceBillId?: Types.ObjectId | null;
  isDeleted: boolean;
  deletedAt?: Date | null;
  deletedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const expenseSchema = new Schema<IExpense>(
  {
    category: {
      type: String,
      enum: ALL_EXPENSE_CATEGORIES,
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
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    paymentMethod: {
      type: String,
      enum: EXPENSE_PAYMENT_METHODS,
      required: true,
    },
    expenseDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    expenseTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):([0-5]\d)$/,
    },
    expenseAt: {
      type: Date,
      required: true,
    },
    enteredBy: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdByRole: {
      type: String,
      enum: USER_ROLES,
      required: true,
    },
    sourceBillId: {
      type: Schema.Types.ObjectId,
      ref: 'MonthlyBill',
      default: null,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

expenseSchema.index({ isDeleted: 1, expenseDate: -1, expenseAt: -1 });
expenseSchema.index({ isDeleted: 1, category: 1, expenseDate: -1 });
expenseSchema.index({ isDeleted: 1, createdBy: 1, expenseDate: -1 });
expenseSchema.index(
  { sourceBillId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      sourceBillId: { $type: 'objectId' },
      isDeleted: false,
    },
  }
);

export const Expense = mongoose.model<IExpense>('Expense', expenseSchema, 'Expenses');
