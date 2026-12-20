import { Router } from 'express';
import { FilterQuery, Types } from 'mongoose';
import { INCOME_PAYMENT_METHODS } from '../constants/domain';
import { authenticate, requireRole } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { CreditPayment } from '../models/CreditPayment';
import { IIncomeTransaction, IncomeTransaction } from '../models/IncomeTransaction';
import { recordAuditLog } from '../services/auditService';
import { AppError, asyncHandler } from '../utils/errors';
import { rupeesToPaise } from '../utils/money';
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
import { z } from 'zod';

const router = Router();
router.use(authenticate);

const createIncomeSchema = z.object({
  customerName: z.string().trim().max(120).optional().default(''),
  amount: z.coerce
    .number()
    .finite()
    .positive('Amount must be greater than zero')
    .max(100000000, 'Amount is too large'),
  paymentMethod: z.enum(INCOME_PAYMENT_METHODS),
  description: z.string().trim().max(300).optional().default(''),
  transactionDate: z
    .string()
    .refine(isValidDateString, 'Invalid transactionDate (expected YYYY-MM-DD)')
    .optional(),
  transactionTime: z
    .string()
    .refine(isValidTimeString, 'Invalid transactionTime (expected HH:mm)')
    .optional(),
});

const updateIncomeSchema = z.object({
  customerName: z.string().trim().max(120).optional(),
  amount: z.coerce
    .number()
    .finite()
    .positive('Amount must be greater than zero')
    .max(100000000)
    .optional(),
  paymentMethod: z.enum(INCOME_PAYMENT_METHODS).optional(),
  description: z.string().trim().max(300).optional(),
  transactionDate: z
    .string()
    .refine(isValidDateString, 'Invalid transactionDate (expected YYYY-MM-DD)')
    .optional(),
  transactionTime: z
    .string()
    .refine(isValidTimeString, 'Invalid transactionTime (expected HH:mm)')
    .optional(),
});

router.post(
  '/',
  validateBody(createIncomeSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createIncomeSchema>;
    const amountPaise = rupeesToPaise(body.amount);
    if (amountPaise <= 0) {
      throw new AppError('Amount must be at least ₹0.01.', 400, 'INVALID_AMOUNT');
    }

    const transactionDate = body.transactionDate || getCurrentISTDateString();
    const transactionTime = body.transactionTime || getCurrentISTTimeString();
    const transactionAt = istDateTimeToUtcDate(transactionDate, transactionTime);

    const isCredit = body.paymentMethod === 'Credit';
    const paidAmountPaise = isCredit ? 0 : amountPaise;
    const outstandingPaise = isCredit ? amountPaise : 0;
    const paymentStatus = isCredit ? 'Pending' : 'Paid';

    const income = await IncomeTransaction.create({
      customerName: body.customerName,
      amountPaise,
      paymentMethod: body.paymentMethod,
      paidAmountPaise,
      outstandingPaise,
      paymentStatus,
      description: body.description,
      transactionDate,
      transactionTime,
      transactionAt,
      createdBy: new Types.ObjectId(req.user!.id),
      createdByName: req.user!.name,
      createdByRole: req.user!.role,
    });

    await recordAuditLog({
      action: 'CREATE',
      entityType: 'Income',
      entityId: String(income._id),
      actor: req.user!,
      after: serializeIncome(income),
      details: `Added ${income.paymentMethod} income of ₹${(amountPaise / 100).toFixed(2)}`,
    });

    res.status(201).json({
      success: true,
      data: {
        income: serializeIncome(income),
      },
    });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const {
      search,
      paymentMethod,
      paymentStatus,
      date,
      startDate,
      endDate,
      mine,
      page = '1',
      limit = '50',
    } = req.query as Record<string, string | undefined>;

    const filter: FilterQuery<IIncomeTransaction> = { isDeleted: false };

    if (search && search.trim()) {
      const safe = escapeRegex(search.trim());
      filter.$or = [
        { customerName: { $regex: safe, $options: 'i' } },
        { description: { $regex: safe, $options: 'i' } },
      ];
    }

    if (
      paymentMethod &&
      INCOME_PAYMENT_METHODS.includes(
        paymentMethod as (typeof INCOME_PAYMENT_METHODS)[number]
      )
    ) {
      filter.paymentMethod = paymentMethod;
    }

    if (paymentStatus && ['Paid', 'Partial', 'Pending'].includes(paymentStatus)) {
      filter.paymentStatus = paymentStatus;
    }

    if (date && isValidDateString(date)) {
      filter.transactionDate = date;
    } else if (startDate || endDate) {
      const range: Record<string, string> = {};
      if (startDate && isValidDateString(startDate)) range.$gte = startDate;
      if (endDate && isValidDateString(endDate)) range.$lte = endDate;
      if (Object.keys(range).length > 0) {
        filter.transactionDate = range;
      }
    }

    if (mine === 'true') {
      filter.createdBy = new Types.ObjectId(req.user!.id);
    }

    const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, Number.parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const [items, total] = await Promise.all([
      IncomeTransaction.find(filter)
        .sort({ transactionDate: -1, transactionTime: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      IncomeTransaction.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        items: items.map(serializeIncome),
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum),
        },
      },
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const income = await IncomeTransaction.findOne({
      _id: req.params.id,
      isDeleted: false,
    });
    if (!income) {
      throw new AppError('Income transaction not found.', 404, 'NOT_FOUND');
    }

    const creditPayments = await CreditPayment.find({
      incomeTransactionId: income._id,
    }).sort({ paymentDate: -1, paymentTime: -1, createdAt: -1 });

    res.json({
      success: true,
      data: {
        income: serializeIncome(income),
        creditPayments: creditPayments.map(serializeCreditPayment),
      },
    });
  })
);

router.put(
  '/:id',
  requireRole('owner'),
  validateBody(updateIncomeSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof updateIncomeSchema>;
    const income = await IncomeTransaction.findOne({
      _id: req.params.id,
      isDeleted: false,
    });
    if (!income) {
      throw new AppError('Income transaction not found.', 404, 'NOT_FOUND');
    }

    const before = serializeIncome(income);

    const existingPaymentsCount = await CreditPayment.countDocuments({
      incomeTransactionId: income._id,
    });

    const nextMethod = body.paymentMethod ?? income.paymentMethod;
    if (
      existingPaymentsCount > 0 &&
      income.paymentMethod === 'Credit' &&
      nextMethod !== 'Credit'
    ) {
      throw new AppError(
        'Cannot change payment method after credit payments have been recorded.',
        400,
        'CREDIT_PAYMENTS_EXIST'
      );
    }

    const nextAmountPaise =
      body.amount !== undefined ? rupeesToPaise(body.amount) : income.amountPaise;
    if (nextAmountPaise <= 0) {
      throw new AppError('Amount must be greater than zero.', 400, 'INVALID_AMOUNT');
    }

    if (nextMethod === 'Credit') {
      if (nextAmountPaise < income.paidAmountPaise) {
        throw new AppError(
          'Updated sale amount cannot be less than already collected credit payments.',
          400,
          'AMOUNT_BELOW_PAID'
        );
      }
      income.paymentMethod = 'Credit';
      income.amountPaise = nextAmountPaise;
      income.outstandingPaise = nextAmountPaise - income.paidAmountPaise;
      income.paymentStatus =
        income.outstandingPaise === 0
          ? 'Paid'
          : income.paidAmountPaise > 0
            ? 'Partial'
            : 'Pending';
    } else {
      income.paymentMethod = nextMethod;
      income.amountPaise = nextAmountPaise;
      income.paidAmountPaise = nextAmountPaise;
      income.outstandingPaise = 0;
      income.paymentStatus = 'Paid';
    }

    if (body.customerName !== undefined) income.customerName = body.customerName;
    if (body.description !== undefined) income.description = body.description;
    if (body.transactionDate !== undefined) {
      income.transactionDate = body.transactionDate;
    }
    if (body.transactionTime !== undefined) {
      income.transactionTime = body.transactionTime;
    }
    income.transactionAt = istDateTimeToUtcDate(
      income.transactionDate,
      income.transactionTime
    );

    await income.save();
    const after = serializeIncome(income);

    await recordAuditLog({
      action: 'UPDATE',
      entityType: 'Income',
      entityId: String(income._id),
      actor: req.user!,
      before,
      after,
      details: `Updated income transaction ${String(income._id)}`,
    });

    res.json({
      success: true,
      data: { income: after },
    });
  })
);

router.delete(
  '/:id',
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const income = await IncomeTransaction.findOne({
      _id: req.params.id,
      isDeleted: false,
    });
    if (!income) {
      throw new AppError('Income transaction not found.', 404, 'NOT_FOUND');
    }

    if (income.paymentMethod === 'Credit' && income.paidAmountPaise > 0) {
      throw new AppError(
        'Cannot delete a credit transaction that already has recorded repayments.',
        400,
        'CREDIT_PAYMENTS_EXIST'
      );
    }

    const before = serializeIncome(income);
    income.isDeleted = true;
    income.deletedAt = new Date();
    income.deletedBy = new Types.ObjectId(req.user!.id);
    await income.save();

    await recordAuditLog({
      action: 'DELETE',
      entityType: 'Income',
      entityId: String(income._id),
      actor: req.user!,
      before,
      details: `Deleted income transaction of ₹${(income.amountPaise / 100).toFixed(2)}`,
    });

    res.json({
      success: true,
      data: { message: 'Income transaction deleted.' },
    });
  })
);

export default router;
