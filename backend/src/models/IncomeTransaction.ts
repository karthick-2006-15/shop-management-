import mongoose, { Document, Schema, Types } from 'mongoose';
import {
  INCOME_PAYMENT_METHODS,
  IncomePaymentMethod,
  USER_ROLES,
  UserRole,
} from '../constants/domain';

export type IncomePaymentStatus = 'Paid' | 'Partial' | 'Pending';

export interface IIncomeTransaction extends Document {
  customerName: string;
  amountPaise: number;
  paymentMethod: IncomePaymentMethod;
  paidAmountPaise: number;
  outstandingPaise: number;
  paymentStatus: IncomePaymentStatus;
  description: string;
  transactionDate: string;
  transactionTime: string;
  transactionAt: Date;
  createdBy: Types.ObjectId;
  createdByName: string;
  createdByRole: UserRole;
  isDeleted: boolean;
  deletedAt?: Date | null;
  deletedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const incomeTransactionSchema = new Schema<IIncomeTransaction>(
  {
    customerName: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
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
    paymentMethod: {
      type: String,
      enum: INCOME_PAYMENT_METHODS,
      required: true,
    },
    paidAmountPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'paidAmountPaise must be an integer',
      },
    },
    outstandingPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'outstandingPaise must be an integer',
      },
    },
    paymentStatus: {
      type: String,
      enum: ['Paid', 'Partial', 'Pending'],
      required: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    transactionDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    transactionTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):([0-5]\d)$/,
    },
    transactionAt: {
      type: Date,
      required: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdByName: {
      type: String,
      required: true,
      trim: true,
    },
    createdByRole: {
      type: String,
      enum: USER_ROLES,
      required: true,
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

incomeTransactionSchema.index({ isDeleted: 1, transactionDate: -1, transactionAt: -1 });
incomeTransactionSchema.index({ isDeleted: 1, paymentMethod: 1, transactionDate: -1 });
incomeTransactionSchema.index({ isDeleted: 1, outstandingPaise: 1 });
incomeTransactionSchema.index({ isDeleted: 1, createdBy: 1, transactionDate: -1 });

export const IncomeTransaction = mongoose.model<IIncomeTransaction>(
  'IncomeTransaction',
  incomeTransactionSchema,
  'IncomeTransactions'
);
