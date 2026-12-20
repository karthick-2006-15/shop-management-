import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import {
  computeDailySeries,
  computePeriodSummary,
  getMonthlyBillsSummary,
} from '../services/financeService';
import { AppError, asyncHandler } from '../utils/errors';
import { paiseToRupees } from '../utils/money';
import {
  enumerateDates,
  getCurrentISTDateString,
  getCurrentISTMonthString,
  getISTMonthRange,
  getISTWeekRange,
  isValidDateString,
  isValidMonthString,
} from '../utils/timezone';

const router = Router();
router.use(authenticate, requireRole('owner'));

router.get(
  '/daily',
  asyncHandler(async (req, res) => {
    const date = (req.query.date as string | undefined) || getCurrentISTDateString();
    if (!isValidDateString(date)) {
      throw new AppError('Invalid date parameter (expected YYYY-MM-DD).', 400, 'INVALID_DATE');
    }

    const summary = await computePeriodSummary(date, date);
    res.json({
      success: true,
      data: {
        reportType: 'daily',
        date,
        summary,
      },
    });
  })
);

router.get(
  '/weekly',
  asyncHandler(async (req, res) => {
    const anchorDate =
      (req.query.date as string | undefined) || getCurrentISTDateString();
    if (!isValidDateString(anchorDate)) {
      throw new AppError('Invalid date parameter (expected YYYY-MM-DD).', 400, 'INVALID_DATE');
    }

    const { startDate, endDate } = getISTWeekRange(anchorDate);
    const [summary, dailySeries] = await Promise.all([
      computePeriodSummary(startDate, endDate),
      computeDailySeries(startDate, endDate),
    ]);

    const daysCount = dailySeries.length || 7;
    const averageDailySalesPaise = Math.round(summary.totalSalesPaise / daysCount);

    let bestSalesDay = dailySeries[0] || null;
    for (const day of dailySeries) {
      if (!bestSalesDay || day.totalSalesPaise > bestSalesDay.totalSalesPaise) {
        bestSalesDay = day;
      }
    }

    res.json({
      success: true,
      data: {
        reportType: 'weekly',
        startDate,
        endDate,
        summary,
        averageDailySalesPaise,
        averageDailySales: paiseToRupees(averageDailySalesPaise),
        bestSalesDay:
          bestSalesDay && bestSalesDay.totalSalesPaise > 0 ? bestSalesDay : null,
        dailySeries,
      },
    });
  })
);

router.get(
  '/monthly',
  asyncHandler(async (req, res) => {
    const month =
      (req.query.month as string | undefined) || getCurrentISTMonthString();
    if (!isValidMonthString(month)) {
      throw new AppError('Invalid month parameter (expected YYYY-MM).', 400, 'INVALID_MONTH');
    }

    const { startDate, endDate } = getISTMonthRange(month);
    const [summary, dailySeries, billsSummary] = await Promise.all([
      computePeriodSummary(startDate, endDate),
      computeDailySeries(startDate, endDate),
      getMonthlyBillsSummary(month),
    ]);

    res.json({
      success: true,
      data: {
        reportType: 'monthly',
        month,
        startDate,
        endDate,
        summary,
        billsSummary,
        dailySeries,
      },
    });
  })
);

router.get(
  '/custom',
  asyncHandler(async (req, res) => {
    const today = getCurrentISTDateString();
    const startDate = (req.query.startDate as string | undefined) || today;
    const endDate = (req.query.endDate as string | undefined) || today;

    if (!isValidDateString(startDate) || !isValidDateString(endDate)) {
      throw new AppError(
        'Invalid startDate or endDate (expected YYYY-MM-DD).',
        400,
        'INVALID_DATE'
      );
    }

    if (startDate > endDate) {
      throw new AppError(
        'startDate must be on or before endDate.',
        400,
        'INVALID_DATE_RANGE'
      );
    }

    const days = enumerateDates(startDate, endDate);
    if (days.length > 366) {
      throw new AppError(
        'Custom report range cannot exceed 366 days.',
        400,
        'RANGE_TOO_LARGE'
      );
    }

    const [summary, dailySeries] = await Promise.all([
      computePeriodSummary(startDate, endDate),
      computeDailySeries(startDate, endDate),
    ]);

    res.json({
      success: true,
      data: {
        reportType: 'custom',
        startDate,
        endDate,
        summary,
        dailySeries,
      },
    });
  })
);

export default router;
