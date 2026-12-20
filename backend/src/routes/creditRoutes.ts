import { Router } from 'express';
import { FilterQuery, Types } from 'mongoose';
import { z } from 'zod';
import { CREDIT_REPAYMENT_METHODS } from '../constants/domain';
import { authenticate } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { CreditPayment } from '../models/CreditPayment';
import { IIncomeTransaction, IncomeTransaction } from '../models/IncomeTransaction';
import { recordAuditLog } from '../services/auditService';
import { AppError, asyncHandler } from '../utils/errors';
import { paiseToRupees, rupeesToPaise } from '../utils/money';
import {
  escapeRegex,
  serializeCreditPayment,
  serializeIncome,
} from '../utils/serialize';
import {
  getCurrentISTDateString,
  getCurrentISTTimeString,
  isValidDateString,
  isValidTimeString,
  istDateTimeToUtcDate,
} from '../utils/timezone';

const router = Router();
router.use(authenticate);

const recordPaymentSchema = z.object({
  amount: z.coerce
    .number()
    .finite()
    .positive('Payment amount must be greater than zero')
    .max(100000000),
  paymentMethod: z.enum(CREDIT_REPAYMENT_METHODS),
  paymentDate: z
    .string()
    .refine(isValidDateString, 'Invalid paymentDate (expected YYYY-MM-DD)')
    .optional(),
  paymentTime: z
    .string()
    .refine(isValidTimeString, 'Invalid paymentTime (expected HH:mm)')
    .optional(),
  note: z.string().trim().max(300).optional().default(''),
  idempotencyKey: z.string().trim().max(100).optional(),
});

router.post(
  '/:incomeId/payment',
  validateBody(recordPaymentSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof recordPaymentSchema>;
    const { incomeId } = req.params;
    const paymentPaise = rupeesToPaise(body.amount);

    if (paymentPaise <= 0) {
      throw new AppError('Payment amount must be at least ₹0.01.', 400, 'INVALID_AMOUNT');
    }

    if (body.idempotencyKey) {
      const existingPayment = await CreditPayment.findOne({
        idempotencyKey: body.idempotencyKey,
      });
      if (existingPayment) {
        const income = await IncomeTransaction.findById(
          existingPayment.incomeTransactionId
        );
        res.status(200).json({
          success: true,
          data: {
            payment: serializeCreditPayment(existingPayment),
            income: income ? serializeIncome(income) : null,
            deduplicated: true,
          },
        });
        return;
      }
    }

    // Atomic conditional update ensures concurrent requests cannot overpay
    const updatedIncome = await IncomeTransaction.findOneAndUpdate(
      {
        _id: incomeId,
        isDeleted: false,
        paymentMethod: 'Credit',
        outstandingPaise: { $gte: paymentPaise },
      },
      {
        $inc: {
          paidAmountPaise: paymentPaise,
          outstandingPaise: -paymentPaise,
        },
      },
      { new: true }
    );

    if (!updatedIncome) {
      const existing = await IncomeTransaction.findOne({
        _id: incomeId,
        isDeleted: false,
      });
      if (!existing) {
        throw new AppError('Credit transaction not found.', 404, 'NOT_FOUND');
      }
      if (existing.paymentMethod !== 'Credit') {
        throw new AppError(
          'Payments can only be recorded against Credit sales.',
          400,
          'NOT_CREDIT_SALE'
        );
      }
      if (existing.outstandingPaise === 0) {
        throw new AppError(
          'This credit sale is already fully paid.',
          400,
          'ALREADY_PAID'
        );
      }
      throw new AppError(
        `Payment amount (₹${paiseToRupees(paymentPaise)}) exceeds remaining outstanding balance (₹${paiseToRupees(existing.outstandingPaise)}).`,
        400,
        'EXCEEDS_OUTSTANDING'
      );
    }

    updatedIncome.paymentStatus =
      updatedIncome.outstandingPaise === 0 ? 'Paid' : 'Partial';
    await updatedIncome.save();

    const paymentDate = body.paymentDate || getCurrentISTDateString();
    const paymentTime = body.paymentTime || getCurrentISTTimeString();
    const paymentAt = istDateTimeToUtcDate(paymentDate, paymentTime);

    const payment = await CreditPayment.create({
      incomeTransactionId: updatedIncome._id,
      amountPaise: paymentPaise,
      paymentMethod: body.paymentMethod,
      paymentDate,
      paymentTime,
      paymentAt,
      note: body.note,
      idempotencyKey: body.idempotencyKey || null,
      receivedBy: new Types.ObjectId(req.user!.id),
      receivedByName: req.user!.name,
      receivedByRole: req.user!.role,
    });

    await recordAuditLog({
      action: 'CREDIT_PAYMENT',
      entityType: 'CreditPayment',
      entityId: String(payment._id),
      actor: req.user!,
      after: {
        payment: serializeCreditPayment(payment),
        remainingOutstandingPaise: updatedIncome.outstandingPaise,
      },
      details: `Received ${body.paymentMethod} credit payment of ₹${paiseToRupees(paymentPaise)} for ${updatedIncome.customerName || 'Walk-in customer'}`,
    });

    res.status(201).json({
      success: true,
      data: {
        payment: serializeCreditPayment(payment),
        income: serializeIncome(updatedIncome),
      },
    });
  })
);

router.get(
  '/outstanding',
  asyncHandler(async (req, res) => {
    const { search } = req.query as Record<string, string | undefined>;
    const filter: FilterQuery<IIncomeTransaction> = {
      isDeleted: false,
      paymentMethod: 'Credit',
      outstandingPaise: { $gt: 0 },
    };

    if (search && search.trim()) {
      const safe = escapeRegex(search.trim());
      filter.$or = [
        { customerName: { $regex: safe, $options: 'i' } },
        { description: { $regex: safe, $options: 'i' } },
      ];
    }

    const items = await IncomeTransaction.find(filter).sort({
      transactionDate: -1,
      transactionTime: -1,
    });

    const totalOutstandingPaise = items.reduce(
      (sum, item) => sum + item.outstandingPaise,
      0
    );

    res.json({
      success: true,
      data: {
        items: items.map(serializeIncome),
        totalOutstandingPaise,
        totalOutstanding: paiseToRupees(totalOutstandingPaise),
        count: items.length,
      },
    });
  })
);

router.get(
  '/:incomeId/history',
  asyncHandler(async (req, res) => {
    const income = await IncomeTransaction.findOne({
      _id: req.params.incomeId,
      isDeleted: false,
    });
    if (!income) {
      throw new AppError('Income transaction not found.', 404, 'NOT_FOUND');
    }

    const payments = await CreditPayment.find({
      incomeTransactionId: income._id,
    }).sort({ paymentDate: -1, paymentTime: -1, createdAt: -1 });

    res.json({
      success: true,
      data: {
        income: serializeIncome(income),
        payments: payments.map(serializeCreditPayment),
      },
    });
  })
);

export default router;
