import { Router } from 'express';
import { FilterQuery, Types } from 'mongoose';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { DailyClosing, IDailyClosing } from '../models/DailyClosing';
import { recordAuditLog } from '../services/auditService';
import { computeDailyReconciliation } from '../services/financeService';
import { withDatabaseTransaction } from '../utils/dbTransaction';
import { AppError, asyncHandler } from '../utils/errors';
import { paiseToRupees, rupeesToPaise } from '../utils/money';
import { serializeDailyClosing } from '../utils/serialize';
import { getCurrentISTDateString, isValidDateString } from '../utils/timezone';

const router = Router();
router.use(authenticate, requireRole('owner'));

const createClosingSchema = z.object({
  closingDate: z
    .string()
    .refine(isValidDateString, 'Invalid closingDate (expected YYYY-MM-DD)')
    .optional(),
  openingCash: z.coerce
    .number()
    .finite()
    .min(0, 'Opening cash balance cannot be negative')
    .max(100000000),
  actualClosingCash: z.coerce
    .number()
    .finite()
    .min(0, 'Actual closing cash balance cannot be negative')
    .max(100000000),
  notes: z.string().trim().max(500).optional().default(''),
});

router.get(
  '/preview',
  asyncHandler(async (req, res) => {
    const date = (req.query.date as string | undefined) || getCurrentISTDateString();
    if (!isValidDateString(date)) {
      throw new AppError(
        'Invalid date parameter (expected YYYY-MM-DD).',
        400,
        'INVALID_DATE'
      );
    }

    const [existing, previousClosing] = await Promise.all([
      DailyClosing.findOne({ closingDate: date }),
      DailyClosing.findOne({ closingDate: { $lt: date } }).sort({ closingDate: -1 }),
    ]);

    const openingCashQuery = req.query.openingCash as string | undefined;
    const actualCashQuery = req.query.actualClosingCash as string | undefined;

    const suggestedOpeningCashPaise = previousClosing
      ? previousClosing.actualClosingCashPaise
      : 0;

    let openingCashPaise = suggestedOpeningCashPaise;
    if (openingCashQuery !== undefined && openingCashQuery !== '') {
      const parsed = Number(openingCashQuery);
      if (!Number.isFinite(parsed) || parsed < 0) {
        throw new AppError('openingCash must be >= 0.', 400, 'INVALID_AMOUNT');
      }
      openingCashPaise = rupeesToPaise(parsed);
    }

    let actualClosingCashPaise = 0;
    if (actualCashQuery !== undefined && actualCashQuery !== '') {
      const parsed = Number(actualCashQuery);
      if (!Number.isFinite(parsed) || parsed < 0) {
        throw new AppError('actualClosingCash must be >= 0.', 400, 'INVALID_AMOUNT');
      }
      actualClosingCashPaise = rupeesToPaise(parsed);
    }

    const preview = await computeDailyReconciliation(
      date,
      openingCashPaise,
      actualClosingCashPaise
    );

    res.json({
      success: true,
      data: {
        date,
        isClosed: Boolean(existing),
        existingClosing: existing ? serializeDailyClosing(existing) : null,
        suggestedOpeningCashPaise,
        suggestedOpeningCash: paiseToRupees(suggestedOpeningCashPaise),
        preview,
      },
    });
  })
);

router.post(
  '/',
  validateBody(createClosingSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createClosingSchema>;
    const closingDate = body.closingDate || getCurrentISTDateString();

    const openingCashPaise = rupeesToPaise(body.openingCash);
    const actualClosingCashPaise = rupeesToPaise(body.actualClosingCash);

    const existing = await DailyClosing.findOne({ closingDate });
    if (existing) {
      throw new AppError(
        `Daily closing report for ${closingDate} has already been finalized.`,
        409,
        'DUPLICATE_CLOSING'
      );
    }

    const snapshot = await computeDailyReconciliation(
      closingDate,
      openingCashPaise,
      actualClosingCashPaise
    );

    const created = await withDatabaseTransaction(async (session) => {
      const docPayload = {
        closingDate,
        customerCount: snapshot.customerCount,
        totalSalesPaise: snapshot.totalSalesPaise,
        cashSalesPaise: snapshot.cashSalesPaise,
        upiSalesPaise: snapshot.upiSalesPaise,
        creditSalesPaise: snapshot.creditSalesPaise,
        previousCreditCollectedPaise: snapshot.previousCreditCollectedPaise,
        creditCollectedCashPaise: snapshot.creditCollectedCashPaise,
        creditCollectedUpiPaise: snapshot.creditCollectedUpiPaise,
        totalCashReceivedPaise: snapshot.totalCashReceivedPaise,
        totalUpiReceivedPaise: snapshot.totalUpiReceivedPaise,
        bankReceivedPaise: snapshot.bankReceivedPaise,
        totalExpensesPaise: snapshot.totalExpensesPaise,
        directCashExpensesPaise: snapshot.directCashExpensesPaise,
        cashBillPaymentsPaise: snapshot.cashBillPaymentsPaise,
        cashExpensesPaise: snapshot.cashExpensesPaise,
        directUpiExpensesPaise: snapshot.directUpiExpensesPaise,
        upiBillPaymentsPaise: snapshot.upiBillPaymentsPaise,
        upiExpensesPaise: snapshot.upiExpensesPaise,
        directBankExpensesPaise: snapshot.directBankExpensesPaise,
        bankBillPaymentsPaise: snapshot.bankBillPaymentsPaise,
        bankTransferExpensesPaise: snapshot.bankTransferExpensesPaise,
        openingCashPaise: snapshot.openingCashPaise,
        expectedClosingCashPaise: snapshot.expectedClosingCashPaise,
        actualClosingCashPaise: snapshot.actualClosingCashPaise,
        cashDifferencePaise: snapshot.cashDifferencePaise,
        reconciliationStatus: snapshot.reconciliationStatus,
        notes: body.notes,
        closedBy: new Types.ObjectId(req.user!.id),
        closedByName: req.user!.name,
        closedByRole: req.user!.role,
        closedAt: new Date(),
      };

      const [closing] = session
        ? await DailyClosing.create([docPayload], { session })
        : [await DailyClosing.create(docPayload)];

      await recordAuditLog({
        action: 'DAILY_CLOSING',
        entityType: 'DailyClosing',
        entityId: String(closing._id),
        actor: req.user!,
        after: serializeDailyClosing(closing),
        details: `Finalized daily closing for ${closingDate} (Expected: ₹${snapshot.expectedClosingCash}, Actual: ₹${snapshot.actualClosingCash}, Diff: ₹${snapshot.cashDifference})`,
        session,
      });

      return closing;
    });

    res.status(201).json({
      success: true,
      data: {
        closing: serializeDailyClosing(created),
      },
    });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { startDate, endDate, page = '1', limit = '30' } = req.query as Record<
      string,
      string | undefined
    >;

    const filter: FilterQuery<IDailyClosing> = {};
    if (startDate || endDate) {
      const range: Record<string, string> = {};
      if (startDate && isValidDateString(startDate)) range.$gte = startDate;
      if (endDate && isValidDateString(endDate)) range.$lte = endDate;
      if (Object.keys(range).length > 0) {
        filter.closingDate = range;
      }
    }

    const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 30));
    const skip = (pageNum - 1) * limitNum;

    const [items, total] = await Promise.all([
      DailyClosing.find(filter).sort({ closingDate: -1 }).skip(skip).limit(limitNum),
      DailyClosing.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        items: items.map(serializeDailyClosing),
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
  '/:date',
  asyncHandler(async (req, res) => {
    const date = String(req.params.date);
    if (!isValidDateString(date)) {
      throw new AppError(
        'Invalid date parameter (expected YYYY-MM-DD).',
        400,
        'INVALID_DATE'
      );
    }

    const closing = await DailyClosing.findOne({ closingDate: date });
    if (!closing) {
      throw new AppError(
        `No daily closing report found for ${date}.`,
        404,
        'NOT_FOUND'
      );
    }

    const liveComparison = await computeDailyReconciliation(
      date,
      closing.openingCashPaise,
      closing.actualClosingCashPaise
    );

    res.json({
      success: true,
      data: {
        closing: serializeDailyClosing(closing),
        liveComparison,
      },
    });
  })
);

export default router;
