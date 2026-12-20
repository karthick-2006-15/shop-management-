import { CreditPayment } from '../models/CreditPayment';
import { Expense } from '../models/Expense';
import { IncomeTransaction } from '../models/IncomeTransaction';
import { MonthlyBill } from '../models/MonthlyBill';
import { paiseToRupees } from '../utils/money';
import { enumerateDates } from '../utils/timezone';

export interface PeriodSummary {
  startDate: string;
  endDate: string;
  totalSalesPaise: number;
  totalSales: number;
  cashSalesPaise: number;
  cashSales: number;
  upiSalesPaise: number;
  upiSales: number;
  creditSalesPaise: number;
  creditSales: number;
  creditCollectedPaise: number;
  creditCollected: number;
  creditCollectedCashPaise: number;
  creditCollectedUpiPaise: number;
  cashCollectionPaise: number;
  cashCollection: number;
  upiCollectionPaise: number;
  upiCollection: number;
  moneyReceivedPaise: number;
  moneyReceived: number;
  totalExpensesPaise: number;
  totalExpenses: number;
  cashExpensesPaise: number;
  cashExpenses: number;
  upiExpensesPaise: number;
  upiExpenses: number;
  bankTransferExpensesPaise: number;
  bankTransferExpenses: number;
  netCashMovementPaise: number;
  netCashMovement: number;
  customerCount: number;
  averageSalePaise: number;
  averageSale: number;
  outstandingCreditPaise: number;
  outstandingCredit: number;
  expenseByCategory: Array<{
    category: string;
    amountPaise: number;
    amount: number;
    count: number;
  }>;
  paymentMethodBreakdown: Array<{
    method: string;
    salesAmountPaise: number;
    salesAmount: number;
    collectedAmountPaise: number;
    collectedAmount: number;
  }>;
}

export interface DailyPoint {
  date: string;
  totalSalesPaise: number;
  totalSales: number;
  moneyReceivedPaise: number;
  moneyReceived: number;
  totalExpensesPaise: number;
  totalExpenses: number;
  netCashMovementPaise: number;
  netCashMovement: number;
  customerCount: number;
}

export async function getTotalOutstandingCreditPaise(): Promise<number> {
  const result = await IncomeTransaction.aggregate<{ total: number }>([
    {
      $match: {
        isDeleted: false,
        paymentMethod: 'Credit',
        outstandingPaise: { $gt: 0 },
      },
    },
    {
      $group: {
        _id: null,
        total: { $sum: '$outstandingPaise' },
      },
    },
  ]);
  return result[0]?.total ?? 0;
}

export async function computePeriodSummary(
  startDate: string,
  endDate: string
): Promise<PeriodSummary> {
  const [incomeAgg, creditAgg, expenseAgg, expenseByCatAgg, outstandingCreditPaise] =
    await Promise.all([
      IncomeTransaction.aggregate<{
        _id: string;
        totalPaise: number;
        count: number;
      }>([
        {
          $match: {
            isDeleted: false,
            transactionDate: { $gte: startDate, $lte: endDate },
          },
        },
        {
          $group: {
            _id: '$paymentMethod',
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
      ]),
      CreditPayment.aggregate<{
        _id: string;
        totalPaise: number;
      }>([
        {
          $match: {
            paymentDate: { $gte: startDate, $lte: endDate },
          },
        },
        {
          $group: {
            _id: '$paymentMethod',
            totalPaise: { $sum: '$amountPaise' },
          },
        },
      ]),
      Expense.aggregate<{
        _id: string;
        totalPaise: number;
      }>([
        {
          $match: {
            isDeleted: false,
            expenseDate: { $gte: startDate, $lte: endDate },
          },
        },
        {
          $group: {
            _id: '$paymentMethod',
            totalPaise: { $sum: '$amountPaise' },
          },
        },
      ]),
      Expense.aggregate<{
        _id: string;
        amountPaise: number;
        count: number;
      }>([
        {
          $match: {
            isDeleted: false,
            expenseDate: { $gte: startDate, $lte: endDate },
          },
        },
        {
          $group: {
            _id: '$category',
            amountPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
        { $sort: { amountPaise: -1 } },
      ]),
      getTotalOutstandingCreditPaise(),
    ]);

  let cashSalesPaise = 0;
  let upiSalesPaise = 0;
  let creditSalesPaise = 0;
  let customerCount = 0;

  for (const row of incomeAgg) {
    customerCount += row.count;
    if (row._id === 'Cash') cashSalesPaise = row.totalPaise;
    else if (row._id === 'UPI') upiSalesPaise = row.totalPaise;
    else if (row._id === 'Credit') creditSalesPaise = row.totalPaise;
  }

  const totalSalesPaise = cashSalesPaise + upiSalesPaise + creditSalesPaise;

  let creditCollectedCashPaise = 0;
  let creditCollectedUpiPaise = 0;
  for (const row of creditAgg) {
    if (row._id === 'Cash') creditCollectedCashPaise = row.totalPaise;
    else if (row._id === 'UPI') creditCollectedUpiPaise = row.totalPaise;
  }
  const creditCollectedPaise = creditCollectedCashPaise + creditCollectedUpiPaise;

  const cashCollectionPaise = cashSalesPaise + creditCollectedCashPaise;
  const upiCollectionPaise = upiSalesPaise + creditCollectedUpiPaise;
  const moneyReceivedPaise = cashCollectionPaise + upiCollectionPaise;

  let cashExpensesPaise = 0;
  let upiExpensesPaise = 0;
  let bankTransferExpensesPaise = 0;
  for (const row of expenseAgg) {
    if (row._id === 'Cash') cashExpensesPaise = row.totalPaise;
    else if (row._id === 'UPI') upiExpensesPaise = row.totalPaise;
    else if (row._id === 'Bank Transfer') bankTransferExpensesPaise = row.totalPaise;
  }
  const totalExpensesPaise =
    cashExpensesPaise + upiExpensesPaise + bankTransferExpensesPaise;

  const netCashMovementPaise = moneyReceivedPaise - totalExpensesPaise;
  const averageSalePaise =
    customerCount > 0 ? Math.round(totalSalesPaise / customerCount) : 0;

  return {
    startDate,
    endDate,
    totalSalesPaise,
    totalSales: paiseToRupees(totalSalesPaise),
    cashSalesPaise,
    cashSales: paiseToRupees(cashSalesPaise),
    upiSalesPaise,
    upiSales: paiseToRupees(upiSalesPaise),
    creditSalesPaise,
    creditSales: paiseToRupees(creditSalesPaise),
    creditCollectedPaise,
    creditCollected: paiseToRupees(creditCollectedPaise),
    creditCollectedCashPaise,
    creditCollectedUpiPaise,
    cashCollectionPaise,
    cashCollection: paiseToRupees(cashCollectionPaise),
    upiCollectionPaise,
    upiCollection: paiseToRupees(upiCollectionPaise),
    moneyReceivedPaise,
    moneyReceived: paiseToRupees(moneyReceivedPaise),
    totalExpensesPaise,
    totalExpenses: paiseToRupees(totalExpensesPaise),
    cashExpensesPaise,
    cashExpenses: paiseToRupees(cashExpensesPaise),
    upiExpensesPaise,
    upiExpenses: paiseToRupees(upiExpensesPaise),
    bankTransferExpensesPaise,
    bankTransferExpenses: paiseToRupees(bankTransferExpensesPaise),
    netCashMovementPaise,
    netCashMovement: paiseToRupees(netCashMovementPaise),
    customerCount,
    averageSalePaise,
    averageSale: paiseToRupees(averageSalePaise),
    outstandingCreditPaise,
    outstandingCredit: paiseToRupees(outstandingCreditPaise),
    expenseByCategory: expenseByCatAgg.map((c) => ({
      category: c._id,
      amountPaise: c.amountPaise,
      amount: paiseToRupees(c.amountPaise),
      count: c.count,
    })),
    paymentMethodBreakdown: [
      {
        method: 'Cash',
        salesAmountPaise: cashSalesPaise,
        salesAmount: paiseToRupees(cashSalesPaise),
        collectedAmountPaise: cashCollectionPaise,
        collectedAmount: paiseToRupees(cashCollectionPaise),
      },
      {
        method: 'UPI',
        salesAmountPaise: upiSalesPaise,
        salesAmount: paiseToRupees(upiSalesPaise),
        collectedAmountPaise: upiCollectionPaise,
        collectedAmount: paiseToRupees(upiCollectionPaise),
      },
      {
        method: 'Credit',
        salesAmountPaise: creditSalesPaise,
        salesAmount: paiseToRupees(creditSalesPaise),
        collectedAmountPaise: 0,
        collectedAmount: 0,
      },
    ],
  };
}

export async function computeDailySeries(
  startDate: string,
  endDate: string
): Promise<DailyPoint[]> {
  const dates = enumerateDates(startDate, endDate);
  if (dates.length === 0) return [];

  const [incomeByDay, creditByDay, expenseByDay] = await Promise.all([
    IncomeTransaction.aggregate<{
      _id: string;
      totalSalesPaise: number;
      directReceivedPaise: number;
      customerCount: number;
    }>([
      {
        $match: {
          isDeleted: false,
          transactionDate: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: '$transactionDate',
          totalSalesPaise: { $sum: '$amountPaise' },
          directReceivedPaise: {
            $sum: {
              $cond: [
                { $in: ['$paymentMethod', ['Cash', 'UPI']] },
                '$amountPaise',
                0,
              ],
            },
          },
          customerCount: { $sum: 1 },
        },
      },
    ]),
    CreditPayment.aggregate<{
      _id: string;
      collectedPaise: number;
    }>([
      {
        $match: {
          paymentDate: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: '$paymentDate',
          collectedPaise: { $sum: '$amountPaise' },
        },
      },
    ]),
    Expense.aggregate<{
      _id: string;
      totalExpensesPaise: number;
    }>([
      {
        $match: {
          isDeleted: false,
          expenseDate: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: '$expenseDate',
          totalExpensesPaise: { $sum: '$amountPaise' },
        },
      },
    ]),
  ]);

  const incomeMap = new Map(incomeByDay.map((r) => [r._id, r]));
  const creditMap = new Map(creditByDay.map((r) => [r._id, r.collectedPaise]));
  const expenseMap = new Map(expenseByDay.map((r) => [r._id, r.totalExpensesPaise]));

  return dates.map((date) => {
    const inc = incomeMap.get(date);
    const totalSalesPaise = inc?.totalSalesPaise ?? 0;
    const directReceivedPaise = inc?.directReceivedPaise ?? 0;
    const creditCollectedPaise = creditMap.get(date) ?? 0;
    const moneyReceivedPaise = directReceivedPaise + creditCollectedPaise;
    const totalExpensesPaise = expenseMap.get(date) ?? 0;
    const netCashMovementPaise = moneyReceivedPaise - totalExpensesPaise;

    return {
      date,
      totalSalesPaise,
      totalSales: paiseToRupees(totalSalesPaise),
      moneyReceivedPaise,
      moneyReceived: paiseToRupees(moneyReceivedPaise),
      totalExpensesPaise,
      totalExpenses: paiseToRupees(totalExpensesPaise),
      netCashMovementPaise,
      netCashMovement: paiseToRupees(netCashMovementPaise),
      customerCount: inc?.customerCount ?? 0,
    };
  });
}

export async function getMonthlyBillsSummary(billingMonth: string): Promise<{
  billingMonth: string;
  paidBillsPaise: number;
  paidBills: number;
  paidBillsCount: number;
  pendingBillsPaise: number;
  pendingBills: number;
  pendingBillsCount: number;
}> {
  const bills = await MonthlyBill.find({ billingMonth }).lean();
  let paidBillsPaise = 0;
  let paidBillsCount = 0;
  let pendingBillsPaise = 0;
  let pendingBillsCount = 0;

  for (const bill of bills) {
    if (bill.paymentStatus === 'Paid') {
      paidBillsPaise += bill.amountPaise;
      paidBillsCount += 1;
    } else {
      pendingBillsPaise += bill.amountPaise;
      pendingBillsCount += 1;
    }
  }

  return {
    billingMonth,
    paidBillsPaise,
    paidBills: paiseToRupees(paidBillsPaise),
    paidBillsCount,
    pendingBillsPaise,
    pendingBills: paiseToRupees(pendingBillsPaise),
    pendingBillsCount,
  };
}

export interface DailyReconciliationSnapshot {
  closingDate: string;
  customerCount: number;
  totalSalesPaise: number;
  totalSales: number;
  cashSalesPaise: number;
  cashSales: number;
  upiSalesPaise: number;
  upiSales: number;
  creditSalesPaise: number;
  creditSales: number;
  previousCreditCollectedPaise: number;
  previousCreditCollected: number;
  creditCollectedCashPaise: number;
  creditCollectedCash: number;
  creditCollectedUpiPaise: number;
  creditCollectedUpi: number;
  totalCashReceivedPaise: number;
  totalCashReceived: number;
  totalUpiReceivedPaise: number;
  totalUpiReceived: number;
  bankReceivedPaise: number;
  bankReceived: number;
  totalExpensesPaise: number;
  totalExpenses: number;
  directCashExpensesPaise: number;
  directCashExpenses: number;
  cashBillPaymentsPaise: number;
  cashBillPayments: number;
  cashExpensesPaise: number;
  cashExpenses: number;
  directUpiExpensesPaise: number;
  directUpiExpenses: number;
  upiBillPaymentsPaise: number;
  upiBillPayments: number;
  upiExpensesPaise: number;
  upiExpenses: number;
  directBankExpensesPaise: number;
  directBankExpenses: number;
  bankBillPaymentsPaise: number;
  bankBillPayments: number;
  bankTransferExpensesPaise: number;
  bankTransferExpenses: number;
  openingCashPaise: number;
  openingCash: number;
  expectedClosingCashPaise: number;
  expectedClosingCash: number;
  actualClosingCashPaise: number;
  actualClosingCash: number;
  cashDifferencePaise: number;
  cashDifference: number;
  reconciliationStatus: 'Balanced' | 'Excess' | 'Shortage';
  netUpiMovementPaise: number;
  netUpiMovement: number;
  netBankMovementPaise: number;
  netBankMovement: number;
}

export async function computeDailyReconciliation(
  date: string,
  openingCashPaise = 0,
  actualClosingCashPaise = 0
): Promise<DailyReconciliationSnapshot> {
  const [summary, expenseSplitAgg] = await Promise.all([
    computePeriodSummary(date, date),
    Expense.aggregate<{
      _id: { paymentMethod: string; isBill: boolean };
      totalPaise: number;
    }>([
      {
        $match: {
          isDeleted: false,
          expenseDate: date,
        },
      },
      {
        $group: {
          _id: {
            paymentMethod: '$paymentMethod',
            isBill: {
              $and: [
                { $ne: ['$sourceBillId', null] },
                { $ifNull: ['$sourceBillId', false] },
              ],
            },
          },
          totalPaise: { $sum: '$amountPaise' },
        },
      },
    ]),
  ]);

  let directCashExpensesPaise = 0;
  let cashBillPaymentsPaise = 0;
  let directUpiExpensesPaise = 0;
  let upiBillPaymentsPaise = 0;
  let directBankExpensesPaise = 0;
  let bankBillPaymentsPaise = 0;

  for (const row of expenseSplitAgg) {
    const method = row._id.paymentMethod;
    const isBill = row._id.isBill;
    if (method === 'Cash') {
      if (isBill) cashBillPaymentsPaise += row.totalPaise;
      else directCashExpensesPaise += row.totalPaise;
    } else if (method === 'UPI') {
      if (isBill) upiBillPaymentsPaise += row.totalPaise;
      else directUpiExpensesPaise += row.totalPaise;
    } else if (method === 'Bank Transfer') {
      if (isBill) bankBillPaymentsPaise += row.totalPaise;
      else directBankExpensesPaise += row.totalPaise;
    }
  }

  const cashExpensesPaise = directCashExpensesPaise + cashBillPaymentsPaise;
  const upiExpensesPaise = directUpiExpensesPaise + upiBillPaymentsPaise;
  const bankTransferExpensesPaise = directBankExpensesPaise + bankBillPaymentsPaise;
  const bankReceivedPaise = 0;

  // Expected Closing Cash = Opening Cash + Cash Sales + Cash Credit Repayments - Cash Expenses - Cash Bill Payments
  const expectedClosingCashPaise =
    openingCashPaise +
    summary.cashSalesPaise +
    summary.creditCollectedCashPaise -
    directCashExpensesPaise -
    cashBillPaymentsPaise;

  const cashDifferencePaise = actualClosingCashPaise - expectedClosingCashPaise;
  const reconciliationStatus: 'Balanced' | 'Excess' | 'Shortage' =
    cashDifferencePaise === 0
      ? 'Balanced'
      : cashDifferencePaise > 0
        ? 'Excess'
        : 'Shortage';

  const netUpiMovementPaise = summary.upiCollectionPaise - upiExpensesPaise;
  const netBankMovementPaise = bankReceivedPaise - bankTransferExpensesPaise;

  return {
    closingDate: date,
    customerCount: summary.customerCount,
    totalSalesPaise: summary.totalSalesPaise,
    totalSales: paiseToRupees(summary.totalSalesPaise),
    cashSalesPaise: summary.cashSalesPaise,
    cashSales: paiseToRupees(summary.cashSalesPaise),
    upiSalesPaise: summary.upiSalesPaise,
    upiSales: paiseToRupees(summary.upiSalesPaise),
    creditSalesPaise: summary.creditSalesPaise,
    creditSales: paiseToRupees(summary.creditSalesPaise),
    previousCreditCollectedPaise: summary.creditCollectedPaise,
    previousCreditCollected: paiseToRupees(summary.creditCollectedPaise),
    creditCollectedCashPaise: summary.creditCollectedCashPaise,
    creditCollectedCash: paiseToRupees(summary.creditCollectedCashPaise),
    creditCollectedUpiPaise: summary.creditCollectedUpiPaise,
    creditCollectedUpi: paiseToRupees(summary.creditCollectedUpiPaise),
    totalCashReceivedPaise: summary.cashCollectionPaise,
    totalCashReceived: paiseToRupees(summary.cashCollectionPaise),
    totalUpiReceivedPaise: summary.upiCollectionPaise,
    totalUpiReceived: paiseToRupees(summary.upiCollectionPaise),
    bankReceivedPaise,
    bankReceived: 0,
    totalExpensesPaise: summary.totalExpensesPaise,
    totalExpenses: paiseToRupees(summary.totalExpensesPaise),
    directCashExpensesPaise,
    directCashExpenses: paiseToRupees(directCashExpensesPaise),
    cashBillPaymentsPaise,
    cashBillPayments: paiseToRupees(cashBillPaymentsPaise),
    cashExpensesPaise,
    cashExpenses: paiseToRupees(cashExpensesPaise),
    directUpiExpensesPaise,
    directUpiExpenses: paiseToRupees(directUpiExpensesPaise),
    upiBillPaymentsPaise,
    upiBillPayments: paiseToRupees(upiBillPaymentsPaise),
    upiExpensesPaise,
    upiExpenses: paiseToRupees(upiExpensesPaise),
    directBankExpensesPaise,
    directBankExpenses: paiseToRupees(directBankExpensesPaise),
    bankBillPaymentsPaise,
    bankBillPayments: paiseToRupees(bankBillPaymentsPaise),
    bankTransferExpensesPaise,
    bankTransferExpenses: paiseToRupees(bankTransferExpensesPaise),
    openingCashPaise,
    openingCash: paiseToRupees(openingCashPaise),
    expectedClosingCashPaise,
    expectedClosingCash: paiseToRupees(expectedClosingCashPaise),
    actualClosingCashPaise,
    actualClosingCash: paiseToRupees(actualClosingCashPaise),
    cashDifferencePaise,
    cashDifference: paiseToRupees(cashDifferencePaise),
    reconciliationStatus,
    netUpiMovementPaise,
    netUpiMovement: paiseToRupees(netUpiMovementPaise),
    netBankMovementPaise,
    netBankMovement: paiseToRupees(netBankMovementPaise),
  };
}
