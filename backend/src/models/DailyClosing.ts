import mongoose, { Document, Schema, Types } from 'mongoose';
import { USER_ROLES, UserRole } from '../constants/domain';

export type CashReconciliationStatus = 'Balanced' | 'Excess' | 'Shortage';

export interface IDailyClosing extends Document {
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
  reconciliationStatus: CashReconciliationStatus;
  notes: string;
  closedBy: Types.ObjectId;
  closedByName: string;
  closedByRole: UserRole;
  closedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const intField = (min?: number) => ({
  type: Number,
  required: true,
  ...(min !== undefined ? { min } : {}),
  validate: {
    validator: Number.isInteger,
    message: 'Monetary value must be integer paise',
  },
});

const dailyClosingSchema = new Schema<IDailyClosing>(
  {
    closingDate: {
      type: String,
      required: true,
      unique: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    customerCount: intField(0),
    totalSalesPaise: intField(0),
    cashSalesPaise: intField(0),
    upiSalesPaise: intField(0),
    creditSalesPaise: intField(0),
    previousCreditCollectedPaise: intField(0),
    creditCollectedCashPaise: intField(0),
    creditCollectedUpiPaise: intField(0),
    totalCashReceivedPaise: intField(0),
    totalUpiReceivedPaise: intField(0),
    bankReceivedPaise: intField(0),
    totalExpensesPaise: intField(0),
    directCashExpensesPaise: intField(0),
    cashBillPaymentsPaise: intField(0),
    cashExpensesPaise: intField(0),
    directUpiExpensesPaise: intField(0),
    upiBillPaymentsPaise: intField(0),
    upiExpensesPaise: intField(0),
    directBankExpensesPaise: intField(0),
    bankBillPaymentsPaise: intField(0),
    bankTransferExpensesPaise: intField(0),
    openingCashPaise: intField(0),
    expectedClosingCashPaise: intField(),
    actualClosingCashPaise: intField(0),
    cashDifferencePaise: intField(),
    reconciliationStatus: {
      type: String,
      enum: ['Balanced', 'Excess', 'Shortage'],
      required: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    closedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    closedByName: {
      type: String,
      required: true,
      trim: true,
    },
    closedByRole: {
      type: String,
      enum: USER_ROLES,
      required: true,
    },
    closedAt: {
      type: Date,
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

dailyClosingSchema.index({ closingDate: -1 });

export const DailyClosing = mongoose.model<IDailyClosing>(
  'DailyClosing',
  dailyClosingSchema,
  'DailyClosings'
);
