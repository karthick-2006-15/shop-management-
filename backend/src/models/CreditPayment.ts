import mongoose, { Document, Schema, Types } from 'mongoose';
import {
  CREDIT_REPAYMENT_METHODS,
  CreditRepaymentMethod,
  USER_ROLES,
  UserRole,
} from '../constants/domain';

export interface ICreditPayment extends Document {
  incomeTransactionId: Types.ObjectId;
  amountPaise: number;
  paymentMethod: CreditRepaymentMethod;
  paymentDate: string;
  paymentTime: string;
  paymentAt: Date;
  note: string;
  idempotencyKey?: string | null;
  receivedBy: Types.ObjectId;
  receivedByName: string;
  receivedByRole: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

const creditPaymentSchema = new Schema<ICreditPayment>(
  {
    incomeTransactionId: {
      type: Schema.Types.ObjectId,
      ref: 'IncomeTransaction',
      required: true,
      index: true,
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
      enum: CREDIT_REPAYMENT_METHODS,
      required: true,
    },
    paymentDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    paymentTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):([0-5]\d)$/,
    },
    paymentAt: {
      type: Date,
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    idempotencyKey: {
      type: String,
      default: null,
    },
    receivedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    receivedByName: {
      type: String,
      required: true,
      trim: true,
    },
    receivedByRole: {
      type: String,
      enum: USER_ROLES,
      required: true,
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

creditPaymentSchema.index({ incomeTransactionId: 1, paymentAt: -1 });
creditPaymentSchema.index({ paymentDate: -1, paymentMethod: 1 });
creditPaymentSchema.index(
  { idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      idempotencyKey: { $type: 'string' },
    },
  }
);

export const CreditPayment = mongoose.model<ICreditPayment>(
  'CreditPayment',
  creditPaymentSchema,
  'CreditPayments'
);
