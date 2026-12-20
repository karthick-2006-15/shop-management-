import mongoose, { Document, Schema, Types } from 'mongoose';
import { USER_ROLES, UserRole } from '../constants/domain';

export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'PAY_BILL'
  | 'CREDIT_PAYMENT'
  | 'DAILY_CLOSING'
  | 'USER_CREATE'
  | 'USER_UPDATE'
  | 'USER_DISABLE'
  | 'LOGIN';

export type AuditEntityType =
  | 'Income'
  | 'Expense'
  | 'CreditPayment'
  | 'MonthlyBill'
  | 'DailyClosing'
  | 'User'
  | 'Auth';

export interface IAuditLog extends Document {
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string;
  actorId: Types.ObjectId;
  actorName: string;
  actorRole: UserRole;
  before?: unknown;
  after?: unknown;
  details: string;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    action: {
      type: String,
      enum: [
        'CREATE',
        'UPDATE',
        'DELETE',
        'PAY_BILL',
        'CREDIT_PAYMENT',
        'DAILY_CLOSING',
        'USER_CREATE',
        'USER_UPDATE',
        'USER_DISABLE',
        'LOGIN',
      ],
      required: true,
    },
    entityType: {
      type: String,
      enum: [
        'Income',
        'Expense',
        'CreditPayment',
        'MonthlyBill',
        'DailyClosing',
        'User',
        'Auth',
      ],
      required: true,
    },
    entityId: {
      type: String,
      required: true,
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    actorName: {
      type: String,
      required: true,
    },
    actorRole: {
      type: String,
      enum: USER_ROLES,
      required: true,
    },
    before: {
      type: Schema.Types.Mixed,
      default: null,
    },
    after: {
      type: Schema.Types.Mixed,
      default: null,
    },
    details: {
      type: String,
      default: '',
      maxlength: 500,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1 });

export const AuditLog = mongoose.model<IAuditLog>(
  'AuditLog',
  auditLogSchema,
  'AuditLogs'
);
