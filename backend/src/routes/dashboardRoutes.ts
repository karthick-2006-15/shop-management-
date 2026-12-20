import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { CreditPayment } from '../models/CreditPayment';
import { DailyClosing } from '../models/DailyClosing';
import { Expense } from '../models/Expense';
import { IncomeTransaction } from '../models/IncomeTransaction';
import {
  computeDailySeries,
  computePeriodSummary,
} from '../services/financeService';
import { AppError, asyncHandler } from '../utils/errors';
import { paiseToRupees } from '../utils/money';
import {
  serializeCreditPayment,
  serializeExpense,
  serializeIncome,
} from '../utils/serialize';
import {
  addDaysToDateString,
  getCurrentISTDateString,
  getCurrentISTMonthString,
  getISTMonthRange,
  isValidDateString,
  isValidMonthString,
} from '../utils/timezone';

const router = Router();
router.use(authenticate);

router.get(
  '/daily',
  asyncHandler(async (req, res) => {
    const requestedDate = (req.query.date as string | undefined) || getCurrentISTDateString();
    if (!isValidDateString(requestedDate)) {
      throw new AppError('Invalid date parameter (expected YYYY-MM-DD).', 400, 'INVALID_DATE');
    }

    const monthStr = requestedDate.slice(0, 7);
    const monthRange = getISTMonthRange(monthStr);
    const trendStart = addDaysToDateString(requestedDate, -6);

    const [
      dailySummary,
      monthlySummary,
      trendSeries,
      recentIncomes,
      recentExpenses,
      recentCreditPayments,
      closingDoc,
    ] = await Promise.all([
      computePeriodSummary(requestedDate, requestedDate),
      computePeriodSummary(monthRange.startDate, monthRange.endDate),
      computeDailySeries(trendStart, requestedDate),
      IncomeTransaction.find({
        isDeleted: false,
        transactionDate: requestedDate,
      })
        .sort({ transactionTime: -1, createdAt: -1 })
        .limit(8),
      Expense.find({
        isDeleted: false,
        expenseDate: requestedDate,
      })
        .sort({ expenseTime: -1, createdAt: -1 })
        .limit(8),
      CreditPayment.find({
        paymentDate: requestedDate,
      })
        .sort({ paymentTime: -1, createdAt: -1 })
        .limit(5),
      req.user?.role === 'owner'
        ? DailyClosing.findOne({ closingDate: requestedDate }).select('_id closedAt').lean()
        : Promise.resolve(null),
    ]);

    const recentTransactions = [
      ...recentIncomes.map((i) => ({
        type: 'income' as const,
        id: String(i._id),
        title: i.customerName || 'Walk-in Customer',
        subtitle: i.description || i.paymentMethod,
        paymentMethod: i.paymentMethod,
        paymentStatus: i.paymentStatus,
        amountPaise: i.amountPaise,
        amount: paiseToRupees(i.amountPaise),
        date: i.transactionDate,
        time: i.transactionTime,
        timestamp: i.transactionAt,
      })),
      ...recentExpenses.map((e) => ({
        type: 'expense' as const,
        id: String(e._id),
        title: e.category,
        subtitle: e.description || e.paymentMethod,
        paymentMethod: e.paymentMethod,
        paymentStatus: 'Paid',
        amountPaise: e.amountPaise,
        amount: paiseToRupees(e.amountPaise),
        date: e.expenseDate,
        time: e.expenseTime,
        timestamp: e.expenseAt,
      })),
      ...recentCreditPayments.map((c) => ({
        type: 'credit_payment' as const,
        id: String(c._id),
        title: 'Credit Payment Received',
        subtitle: c.note || c.paymentMethod,
        paymentMethod: c.paymentMethod,
        paymentStatus: 'Collected',
        amountPaise: c.amountPaise,
        amount: paiseToRupees(c.amountPaise),
        date: c.paymentDate,
        time: c.paymentTime,
        timestamp: c.paymentAt,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 10);

    res.json({
      success: true,
      data: {
        date: requestedDate,
        dailyClosingStatus:
          req.user?.role === 'owner'
            ? {
                isClosed: Boolean(closingDoc),
                closingId: closingDoc ? String(closingDoc._id) : null,
                closedAt: closingDoc ? closingDoc.closedAt : null,
              }
            : null,
        summary: dailySummary,
        monthlyOverview: {
          month: monthStr,
          totalSalesPaise: monthlySummary.totalSalesPaise,
          totalSales: monthlySummary.totalSales,
          moneyReceivedPaise: monthlySummary.moneyReceivedPaise,
          moneyReceived: monthlySummary.moneyReceived,
          totalExpensesPaise: monthlySummary.totalExpensesPaise,
          totalExpenses: monthlySummary.totalExpenses,
          netCashMovementPaise: monthlySummary.netCashMovementPaise,
          netCashMovement: monthlySummary.netCashMovement,
          customerCount: monthlySummary.customerCount,
        },
        chartSeries: trendSeries,
        recentTransactions,
        recentIncomes: recentIncomes.map(serializeIncome),
        recentExpenses: recentExpenses.map(serializeExpense),
        recentCreditPayments: recentCreditPayments.map(serializeCreditPayment),
      },
    });
  })
);

router.get(
  '/monthly',
  asyncHandler(async (req, res) => {
    const requestedMonth =
      (req.query.month as string | undefined) || getCurrentISTMonthString();
    if (!isValidMonthString(requestedMonth)) {
      throw new AppError('Invalid month parameter (expected YYYY-MM).', 400, 'INVALID_MONTH');
    }

    const { startDate, endDate } = getISTMonthRange(requestedMonth);
    const [summary, dailySeries] = await Promise.all([
      computePeriodSummary(startDate, endDate),
      computeDailySeries(startDate, endDate),
    ]);

    res.json({
      success: true,
      data: {
        month: requestedMonth,
        summary,
        dailySeries,
      },
    });
  })
);

export default router;
