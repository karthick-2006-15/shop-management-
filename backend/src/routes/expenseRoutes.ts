import { Router } from 'express';
import { FilterQuery, Types } from 'mongoose';
import { z } from 'zod';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_PAYMENT_METHODS,
} from '../constants/domain';
import { authenticate, requireRole } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { Expense, IExpense } from '../models/Expense';
import { recordAuditLog } from '../services/auditService';
import { AppError, asyncHandler } from '../utils/errors';
import { rupeesToPaise } from '../utils/money';
import { escapeRegex, serializeExpense } from '../utils/serialize';
import {
  getCurrentISTDateString,
  getCurrentISTTimeString,
  isValidDateString,
  isValidTimeString,
  istDateTimeToUtcDate,
} from '../utils/timezone';

const router = Router();
router.use(authenticate);

const createExpenseSchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES),
  amount: z.coerce
    .number()
    .finite()
    .positive('Amount must be greater than zero')
    .max(100000000),
  description: z.string().trim().max(300).optional().default(''),
  paymentMethod: z.enum(EXPENSE_PAYMENT_METHODS),
  expenseDate: z
    .string()
    .refine(isValidDateString, 'Invalid expenseDate (expected YYYY-MM-DD)')
    .optional(),
  expenseTime: z
    .string()
    .refine(isValidTimeString, 'Invalid expenseTime (expected HH:mm)')
    .optional(),
  enteredBy: z.string().trim().max(100).optional(),
});

const updateExpenseSchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES).optional(),
  amount: z.coerce
    .number()
    .finite()
    .positive('Amount must be greater than zero')
    .max(100000000)
    .optional(),
  description: z.string().trim().max(300).optional(),
  paymentMethod: z.enum(EXPENSE_PAYMENT_METHODS).optional(),
  expenseDate: z
    .string()
    .refine(isValidDateString, 'Invalid expenseDate (expected YYYY-MM-DD)')
    .optional(),
  expenseTime: z
    .string()
    .refine(isValidTimeString, 'Invalid expenseTime (expected HH:mm)')
    .optional(),
  enteredBy: z.string().trim().max(100).optional(),
});

router.post(
  '/',
  validateBody(createExpenseSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createExpenseSchema>;
    const amountPaise = rupeesToPaise(body.amount);
    if (amountPaise <= 0) {
      throw new AppError('Amount must be at least ₹0.01.', 400, 'INVALID_AMOUNT');
    }

    const expenseDate = body.expenseDate || getCurrentISTDateString();
    const expenseTime = body.expenseTime || getCurrentISTTimeString();
    const expenseAt = istDateTimeToUtcDate(expenseDate, expenseTime);
    const enteredBy = body.enteredBy && body.enteredBy.trim() ? body.enteredBy.trim() : req.user!.name;

    const expense = await Expense.create({
      category: body.category,
      amountPaise,
      description: body.description,
      paymentMethod: body.paymentMethod,
      expenseDate,
      expenseTime,
      expenseAt,
      enteredBy,
      createdBy: new Types.ObjectId(req.user!.id),
      createdByRole: req.user!.role,
    });

    await recordAuditLog({
      action: 'CREATE',
      entityType: 'Expense',
      entityId: String(expense._id),
      actor: req.user!,
      after: serializeExpense(expense),
      details: `Added ${expense.category} expense of ₹${(amountPaise / 100).toFixed(2)}`,
    });

    res.status(201).json({
      success: true,
      data: { expense: serializeExpense(expense) },
    });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const {
      category,
      paymentMethod,
      date,
      startDate,
      endDate,
      search,
      mine,
      page = '1',
      limit = '50',
    } = req.query as Record<string, string | undefined>;

    const filter: FilterQuery<IExpense> = { isDeleted: false };

    if (category && category.trim()) {
      filter.category = category.trim();
    }

    if (
      paymentMethod &&
      EXPENSE_PAYMENT_METHODS.includes(
        paymentMethod as (typeof EXPENSE_PAYMENT_METHODS)[number]
      )
    ) {
      filter.paymentMethod = paymentMethod;
    }

    if (date && isValidDateString(date)) {
      filter.expenseDate = date;
    } else if (startDate || endDate) {
      const range: Record<string, string> = {};
      if (startDate && isValidDateString(startDate)) range.$gte = startDate;
      if (endDate && isValidDateString(endDate)) range.$lte = endDate;
      if (Object.keys(range).length > 0) {
        filter.expenseDate = range;
      }
    }

    if (search && search.trim()) {
      const safe = escapeRegex(search.trim());
      filter.$or = [
        { description: { $regex: safe, $options: 'i' } },
        { category: { $regex: safe, $options: 'i' } },
        { enteredBy: { $regex: safe, $options: 'i' } },
      ];
    }

    if (mine === 'true') {
      filter.createdBy = new Types.ObjectId(req.user!.id);
    }

    const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, Number.parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const [items, total] = await Promise.all([
      Expense.find(filter)
        .sort({ expenseDate: -1, expenseTime: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Expense.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        items: items.map(serializeExpense),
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
    const expense = await Expense.findOne({
      _id: req.params.id,
      isDeleted: false,
    });
    if (!expense) {
      throw new AppError('Expense record not found.', 404, 'NOT_FOUND');
    }

    res.json({
      success: true,
      data: { expense: serializeExpense(expense) },
    });
  })
);

router.put(
  '/:id',
  requireRole('owner'),
  validateBody(updateExpenseSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof updateExpenseSchema>;
    const expense = await Expense.findOne({
      _id: req.params.id,
      isDeleted: false,
    });
    if (!expense) {
      throw new AppError('Expense record not found.', 404, 'NOT_FOUND');
    }

    if (expense.sourceBillId) {
      throw new AppError(
        'Expenses recorded from Monthly Bills cannot be edited directly.',
        400,
        'BILL_LINKED_EXPENSE'
      );
    }

    const before = serializeExpense(expense);

    if (body.category !== undefined) expense.category = body.category;
    if (body.amount !== undefined) {
      const amountPaise = rupeesToPaise(body.amount);
      if (amountPaise <= 0) {
        throw new AppError('Amount must be greater than zero.', 400, 'INVALID_AMOUNT');
      }
      expense.amountPaise = amountPaise;
    }
    if (body.description !== undefined) expense.description = body.description;
    if (body.paymentMethod !== undefined) expense.paymentMethod = body.paymentMethod;
    if (body.expenseDate !== undefined) expense.expenseDate = body.expenseDate;
    if (body.expenseTime !== undefined) expense.expenseTime = body.expenseTime;
    if (body.enteredBy !== undefined && body.enteredBy.trim()) {
      expense.enteredBy = body.enteredBy.trim();
    }
    expense.expenseAt = istDateTimeToUtcDate(
      expense.expenseDate,
      expense.expenseTime
    );

    await expense.save();
    const after = serializeExpense(expense);

    await recordAuditLog({
      action: 'UPDATE',
      entityType: 'Expense',
      entityId: String(expense._id),
      actor: req.user!,
      before,
      after,
      details: `Updated expense ${String(expense._id)}`,
    });

    res.json({
      success: true,
      data: { expense: after },
    });
  })
);

router.delete(
  '/:id',
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const expense = await Expense.findOne({
      _id: req.params.id,
      isDeleted: false,
    });
    if (!expense) {
      throw new AppError('Expense record not found.', 404, 'NOT_FOUND');
    }

    if (expense.sourceBillId) {
      throw new AppError(
        'Expenses recorded from Monthly Bills cannot be deleted directly.',
        400,
        'BILL_LINKED_EXPENSE'
      );
    }

    const before = serializeExpense(expense);
    expense.isDeleted = true;
    expense.deletedAt = new Date();
    expense.deletedBy = new Types.ObjectId(req.user!.id);
    await expense.save();

    await recordAuditLog({
      action: 'DELETE',
      entityType: 'Expense',
      entityId: String(expense._id),
      actor: req.user!,
      before,
      details: `Deleted ${expense.category} expense of ₹${(expense.amountPaise / 100).toFixed(2)}`,
    });

    res.json({
      success: true,
      data: { message: 'Expense deleted.' },
    });
  })
);

export default router;
