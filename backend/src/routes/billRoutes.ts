import { Router } from 'express';
import { FilterQuery, Types } from 'mongoose';
import { z } from 'zod';
import {
  BILL_CATEGORIES,
  BILL_TO_EXPENSE_CATEGORY,
  EXPENSE_PAYMENT_METHODS,
} from '../constants/domain';
import { authenticate, requireRole } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { Expense } from '../models/Expense';
import { IMonthlyBill, MonthlyBill } from '../models/MonthlyBill';
import { recordAuditLog } from '../services/auditService';
import { withDatabaseTransaction } from '../utils/dbTransaction';
import { AppError, asyncHandler } from '../utils/errors';
import { paiseToRupees, rupeesToPaise } from '../utils/money';
import { serializeMonthlyBill } from '../utils/serialize';
import {
  getCurrentISTDateString,
  getCurrentISTMonthString,
  getCurrentISTTimeString,
  isValidDateString,
  isValidMonthString,
  istDateTimeToUtcDate,
} from '../utils/timezone';

const router = Router();
router.use(authenticate, requireRole('owner'));

const createBillSchema = z.object({
  billName: z.string().trim().min(2, 'Bill name is required').max(120),
  category: z.enum(BILL_CATEGORIES),
  amount: z.coerce
    .number()
    .finite()
    .positive('Amount must be greater than zero')
    .max(100000000),
  billingMonth: z
    .string()
    .refine(isValidMonthString, 'Invalid billingMonth (expected YYYY-MM)')
    .optional(),
  dueDate: z
    .string()
    .refine(isValidDateString, 'Invalid dueDate (expected YYYY-MM-DD)'),
  paymentStatus: z.enum(['Pending', 'Paid']).optional().default('Pending'),
  paymentDate: z
    .string()
    .refine(isValidDateString, 'Invalid paymentDate (expected YYYY-MM-DD)')
    .optional(),
  paymentMethod: z.enum(EXPENSE_PAYMENT_METHODS).optional(),
  description: z.string().trim().max(300).optional().default(''),
});

const updateBillSchema = z.object({
  billName: z.string().trim().min(2).max(120).optional(),
  category: z.enum(BILL_CATEGORIES).optional(),
  amount: z.coerce
    .number()
    .finite()
    .positive('Amount must be greater than zero')
    .max(100000000)
    .optional(),
  billingMonth: z
    .string()
    .refine(isValidMonthString, 'Invalid billingMonth (expected YYYY-MM)')
    .optional(),
  dueDate: z
    .string()
    .refine(isValidDateString, 'Invalid dueDate (expected YYYY-MM-DD)')
    .optional(),
  description: z.string().trim().max(300).optional(),
});

const payBillSchema = z.object({
  paymentDate: z
    .string()
    .refine(isValidDateString, 'Invalid paymentDate (expected YYYY-MM-DD)')
    .optional(),
  paymentMethod: z.enum(EXPENSE_PAYMENT_METHODS),
  description: z.string().trim().max(300).optional().default(''),
});

router.post(
  '/',
  validateBody(createBillSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createBillSchema>;
    const amountPaise = rupeesToPaise(body.amount);
    if (amountPaise <= 0) {
      throw new AppError('Amount must be greater than zero.', 400, 'INVALID_AMOUNT');
    }

    const billingMonth = body.billingMonth || getCurrentISTMonthString();
    const isPaid = body.paymentStatus === 'Paid';

    if (isPaid && !body.paymentMethod) {
      throw new AppError(
        'Payment method is required when creating a paid bill.',
        400,
        'PAYMENT_METHOD_REQUIRED'
      );
    }

    const paymentDate = isPaid
      ? body.paymentDate || getCurrentISTDateString()
      : null;
    const paymentMethod = isPaid ? body.paymentMethod! : null;

    const bill = await withDatabaseTransaction(async (session) => {
      const billPayload = {
        billName: body.billName,
        category: body.category,
        amountPaise,
        billingMonth,
        dueDate: body.dueDate,
        paymentStatus: (isPaid ? 'Paid' : 'Pending') as 'Paid' | 'Pending',
        paymentDate,
        paymentMethod,
        description: body.description,
        createdBy: new Types.ObjectId(req.user!.id),
        paidBy: isPaid ? new Types.ObjectId(req.user!.id) : null,
        paidAt: isPaid ? new Date() : null,
      };

      const [createdBill] = session
        ? await MonthlyBill.create([billPayload], { session })
        : [await MonthlyBill.create(billPayload)];

      if (isPaid && paymentDate && paymentMethod) {
        const timeNow = getCurrentISTTimeString();
        const expensePayload = {
          category: BILL_TO_EXPENSE_CATEGORY[createdBill.category],
          amountPaise: createdBill.amountPaise,
          description: createdBill.description
            ? `${createdBill.billName} (${createdBill.billingMonth}) - ${createdBill.description}`
            : `${createdBill.billName} (${createdBill.billingMonth})`,
          paymentMethod,
          expenseDate: paymentDate,
          expenseTime: timeNow,
          expenseAt: istDateTimeToUtcDate(paymentDate, timeNow),
          enteredBy: req.user!.name,
          createdBy: new Types.ObjectId(req.user!.id),
          createdByRole: req.user!.role,
          sourceBillId: createdBill._id,
        };

        const [expense] = session
          ? await Expense.create([expensePayload], { session })
          : [await Expense.create(expensePayload)];

        createdBill.expenseId = expense._id as Types.ObjectId;
        await createdBill.save({ session: session ?? undefined });
      }

      await recordAuditLog({
        action: isPaid ? 'PAY_BILL' : 'CREATE',
        entityType: 'MonthlyBill',
        entityId: String(createdBill._id),
        actor: req.user!,
        after: serializeMonthlyBill(createdBill),
        details: `Created monthly bill ${createdBill.billName} (${createdBill.paymentStatus})`,
        session,
      });

      return createdBill;
    });

    res.status(201).json({
      success: true,
      data: { bill: serializeMonthlyBill(bill) },
    });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { billingMonth, paymentStatus, category } = req.query as Record<
      string,
      string | undefined
    >;

    const filter: FilterQuery<IMonthlyBill> = {};
    if (billingMonth && isValidMonthString(billingMonth)) {
      filter.billingMonth = billingMonth;
    }
    if (paymentStatus && ['Pending', 'Paid'].includes(paymentStatus)) {
      filter.paymentStatus = paymentStatus;
    }
    if (category && category.trim()) {
      filter.category = category.trim();
    }

    const bills = await MonthlyBill.find(filter).sort({
      billingMonth: -1,
      paymentStatus: 1,
      dueDate: 1,
    });

    let totalPaidPaise = 0;
    let totalPendingPaise = 0;
    let paidCount = 0;
    let pendingCount = 0;

    for (const bill of bills) {
      if (bill.paymentStatus === 'Paid') {
        totalPaidPaise += bill.amountPaise;
        paidCount += 1;
      } else {
        totalPendingPaise += bill.amountPaise;
        pendingCount += 1;
      }
    }

    res.json({
      success: true,
      data: {
        bills: bills.map(serializeMonthlyBill),
        summary: {
          totalPaidPaise,
          totalPaid: paiseToRupees(totalPaidPaise),
          totalPendingPaise,
          totalPending: paiseToRupees(totalPendingPaise),
          paidCount,
          pendingCount,
        },
      },
    });
  })
);

router.put(
  '/:id',
  validateBody(updateBillSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof updateBillSchema>;
    const bill = await MonthlyBill.findById(req.params.id);
    if (!bill) {
      throw new AppError('Monthly bill not found.', 404, 'NOT_FOUND');
    }

    if (bill.paymentStatus === 'Paid') {
      if (body.amount !== undefined || body.category !== undefined) {
        throw new AppError(
          'Cannot modify amount or category of an already paid bill.',
          400,
          'BILL_ALREADY_PAID'
        );
      }
    }

    const before = serializeMonthlyBill(bill);
    if (body.billName !== undefined) bill.billName = body.billName;
    if (body.category !== undefined) bill.category = body.category;
    if (body.amount !== undefined) {
      const amountPaise = rupeesToPaise(body.amount);
      if (amountPaise <= 0) {
        throw new AppError('Amount must be greater than zero.', 400, 'INVALID_AMOUNT');
      }
      bill.amountPaise = amountPaise;
    }
    if (body.billingMonth !== undefined) bill.billingMonth = body.billingMonth;
    if (body.dueDate !== undefined) bill.dueDate = body.dueDate;
    if (body.description !== undefined) bill.description = body.description;

    await bill.save();
    const after = serializeMonthlyBill(bill);

    await recordAuditLog({
      action: 'UPDATE',
      entityType: 'MonthlyBill',
      entityId: String(bill._id),
      actor: req.user!,
      before,
      after,
      details: `Updated monthly bill ${bill.billName}`,
    });

    res.json({
      success: true,
      data: { bill: after },
    });
  })
);

router.post(
  '/:id/pay',
  validateBody(payBillSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof payBillSchema>;
    const paymentDate = body.paymentDate || getCurrentISTDateString();

    const { updatedBill, expense } = await withDatabaseTransaction(async (session) => {
      // Atomic state transition prevents duplicate payment/expense recording under concurrency
      const billDoc = await MonthlyBill.findOneAndUpdate(
        { _id: req.params.id, paymentStatus: 'Pending' },
        {
          $set: {
            paymentStatus: 'Paid',
            paymentDate,
            paymentMethod: body.paymentMethod,
            paidBy: new Types.ObjectId(req.user!.id),
            paidAt: new Date(),
          },
        },
        { new: true, session: session ?? undefined }
      );

      if (!billDoc) {
        const existing = await MonthlyBill.findById(req.params.id, null, {
          session: session ?? undefined,
        });
        if (!existing) {
          throw new AppError('Monthly bill not found.', 404, 'NOT_FOUND');
        }
        throw new AppError(
          'This monthly bill is already marked as paid. Duplicate expense prevented.',
          409,
          'BILL_ALREADY_PAID'
        );
      }

      const existingExpense = await Expense.findOne(
        {
          sourceBillId: billDoc._id,
          isDeleted: false,
        },
        null,
        { session: session ?? undefined }
      );

      let expenseDoc = existingExpense;
      if (!expenseDoc) {
        const paymentTime = getCurrentISTTimeString();
        const extraDesc = body.description || billDoc.description;
        const expensePayload = {
          category: BILL_TO_EXPENSE_CATEGORY[billDoc.category],
          amountPaise: billDoc.amountPaise,
          description: extraDesc
            ? `${billDoc.billName} (${billDoc.billingMonth}) - ${extraDesc}`
            : `${billDoc.billName} (${billDoc.billingMonth})`,
          paymentMethod: body.paymentMethod,
          expenseDate: paymentDate,
          expenseTime: paymentTime,
          expenseAt: istDateTimeToUtcDate(paymentDate, paymentTime),
          enteredBy: req.user!.name,
          createdBy: new Types.ObjectId(req.user!.id),
          createdByRole: req.user!.role,
          sourceBillId: billDoc._id,
        };

        const [createdExp] = session
          ? await Expense.create([expensePayload], { session })
          : [await Expense.create(expensePayload)];
        expenseDoc = createdExp;
      }

      billDoc.expenseId = expenseDoc._id as Types.ObjectId;
      await billDoc.save({ session: session ?? undefined });

      await recordAuditLog({
        action: 'PAY_BILL',
        entityType: 'MonthlyBill',
        entityId: String(billDoc._id),
        actor: req.user!,
        after: {
          bill: serializeMonthlyBill(billDoc),
          expenseId: String(expenseDoc._id),
        },
        details: `Marked monthly bill ${billDoc.billName} as paid (₹${paiseToRupees(billDoc.amountPaise)}) via ${body.paymentMethod}`,
        session,
      });

      return { updatedBill: billDoc, expense: expenseDoc };
    });

    res.json({
      success: true,
      data: {
        bill: serializeMonthlyBill(updatedBill),
        expenseId: String(expense._id),
      },
    });
  })
);

export default router;
