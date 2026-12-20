import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Users,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../api/client';
import { ExpenseFormModal } from '../components/ExpenseFormModal';
import { IncomeFormModal } from '../components/IncomeFormModal';
import { useAuth } from '../context/AuthContext';
import { DashboardDailyResponse } from '../types';
import {
  formatDateIN,
  formatINR,
  formatMonthIN,
  formatShortDateIN,
  getTodayIST,
} from '../utils/format';

export function DashboardPage() {
  const { isOwner } = useAuth();
  const [selectedDate, setSelectedDate] = useState(getTodayIST());
  const [data, setData] = useState<DashboardDailyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<DashboardDailyResponse>(
        `/dashboard/daily?date=${selectedDate}`
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const todayIST = getTodayIST();
  const isToday = selectedDate === todayIST;
  const s = data?.summary;
  const m = data?.monthlyOverview;

  return (
    <div className="space-y-5">
      {/* Header + Date Selector + Quick Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">
            {isToday ? "Today's Overview" : `Overview — ${formatDateIN(selectedDate)}`}
          </h1>
          <p className="text-xs text-gray-500">
            Thangadurai Bakery • IST (Asia/Kolkata)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-2">
            <Calendar className="h-4 w-4 text-gray-500" />
            <input
              type="date"
              value={selectedDate}
              max={todayIST}
              onChange={(e) => setSelectedDate(e.target.value || todayIST)}
              className="bg-transparent text-sm font-medium text-gray-800 focus:outline-none"
              aria-label="Select dashboard date"
            />
          </div>
          {!isToday && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayIST)}
              className="rounded-xl border border-green-800 bg-green-50 px-3 py-2 text-xs font-semibold text-green-900 hover:bg-green-100"
            >
              Today
            </button>
          )}
        </div>
      </div>

      {/* Quick Action Buttons */}
      <div
        className={`grid gap-3 ${
          isOwner ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'
        }`}
      >
        <button
          type="button"
          onClick={() => setIncomeModalOpen(true)}
          className="flex items-center justify-center gap-2 rounded-xl bg-green-800 px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-green-900 active:scale-[0.99]"
        >
          <Plus className="h-5 w-5" />
          Add Income
        </button>
        <button
          type="button"
          onClick={() => setExpenseModalOpen(true)}
          className="flex items-center justify-center gap-2 rounded-xl border-2 border-red-600 bg-white px-4 py-3.5 text-sm font-semibold text-red-700 shadow-sm transition hover:bg-red-50 active:scale-[0.99]"
        >
          <Plus className="h-5 w-5" />
          Add Expense
        </button>
        {isOwner && (
          <Link
            to={`/closing?date=${selectedDate}`}
            className={`col-span-2 flex items-center justify-center gap-2 rounded-xl border-2 px-4 py-3.5 text-sm font-semibold shadow-sm transition sm:col-span-1 ${
              data?.dailyClosingStatus?.isClosed
                ? 'border-green-700 bg-green-50 text-green-900 hover:bg-green-100'
                : 'border-green-900 bg-green-900 text-white hover:bg-green-950'
            }`}
          >
            {data?.dailyClosingStatus?.isClosed ? (
              <>
                <CheckCircle2 className="h-5 w-5 text-green-700" />
                Daily Closing (Closed)
              </>
            ) : (
              <>
                <ClipboardCheck className="h-5 w-5" />
                Daily Closing
              </>
            )}
          </Link>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-2xl border border-gray-200 bg-white p-4"
            />
          ))}
        </div>
      ) : s ? (
        <>
          {/* 6 Main Financial Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {/* A. TOTAL SALES */}
            <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  Total Sales
                </span>
                <ArrowUpRight className="h-4 w-4 text-green-700" />
              </div>
              <p className="mt-2 text-xl font-bold text-gray-900 sm:text-2xl">
                {formatINR(s.totalSales)}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Customer purchases recorded
              </p>
            </div>

            {/* B. MONEY RECEIVED */}
            <div className="rounded-2xl border border-green-200 bg-green-50/60 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-green-800">
                  Money Received
                </span>
                <Wallet className="h-4 w-4 text-green-700" />
              </div>
              <p className="mt-2 text-xl font-bold text-green-800 sm:text-2xl">
                {formatINR(s.moneyReceived)}
              </p>
              <p className="mt-1 text-xs text-green-700">
                Cash {formatINR(s.cashCollection)} • UPI {formatINR(s.upiCollection)}
              </p>
            </div>

            {/* C. TOTAL EXPENSES */}
            <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-red-700">
                  Total Expenses
                </span>
                <ArrowDownLeft className="h-4 w-4 text-red-600" />
              </div>
              <p className="mt-2 text-xl font-bold text-red-600 sm:text-2xl">
                {formatINR(s.totalExpenses)}
              </p>
              <p className="mt-1 text-xs text-red-600/80">
                Expenses paid on this date
              </p>
            </div>

            {/* D. CUSTOMER COUNT */}
            <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  Customer Count
                </span>
                <Users className="h-4 w-4 text-green-800" />
              </div>
              <p className="mt-2 text-xl font-bold text-gray-900 sm:text-2xl">
                {s.customerCount}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Avg sale {formatINR(s.averageSale)}
              </p>
            </div>

            {/* E. NET CASH MOVEMENT */}
            <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  Net Cash Movement
                </span>
              </div>
              <p
                className={`mt-2 text-xl font-bold sm:text-2xl ${
                  s.netCashMovement >= 0 ? 'text-green-700' : 'text-red-600'
                }`}
              >
                {formatINR(s.netCashMovement)}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Received − Expenses Paid
              </p>
            </div>

            {/* F. OUTSTANDING CREDIT */}
            <Link
              to="/income?tab=credit"
              className="rounded-2xl border border-orange-200 bg-orange-50/60 p-4 shadow-sm transition hover:border-orange-300"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-orange-700">
                  Outstanding Credit
                </span>
                <AlertCircle className="h-4 w-4 text-orange-600" />
              </div>
              <p className="mt-2 text-xl font-bold text-orange-600 sm:text-2xl">
                {formatINR(s.outstandingCredit)}
              </p>
              <p className="mt-1 text-xs text-orange-700">
                Total unpaid credit → Collect
              </p>
            </Link>
          </div>

          {/* Today's Income & Expense Summaries */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
              <h2 className="text-sm font-bold text-gray-900">
                Income Breakdown ({formatDateIN(selectedDate)})
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-gray-50 p-3">
                  <p className="text-xs text-gray-500">Cash Sales</p>
                  <p className="font-bold text-gray-900">{formatINR(s.cashSales)}</p>
                </div>
                <div className="rounded-xl bg-gray-50 p-3">
                  <p className="text-xs text-gray-500">UPI Sales</p>
                  <p className="font-bold text-gray-900">{formatINR(s.upiSales)}</p>
                </div>
                <div className="rounded-xl bg-orange-50 p-3">
                  <p className="text-xs text-orange-700">Credit Sales</p>
                  <p className="font-bold text-orange-700">
                    {formatINR(s.creditSales)}
                  </p>
                </div>
                <div className="rounded-xl bg-green-50 p-3">
                  <p className="text-xs text-green-800">Credit Collected</p>
                  <p className="font-bold text-green-800">
                    {formatINR(s.creditCollected)}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2.5 text-xs text-gray-600">
                <span>Cash Collection: {formatINR(s.cashCollection)}</span>
                <span>UPI Collection: {formatINR(s.upiCollection)}</span>
              </div>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
              <h2 className="text-sm font-bold text-gray-900">
                Expense Summary ({formatDateIN(selectedDate)})
              </h2>
              <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
                <div className="rounded-xl bg-gray-50 p-3">
                  <p className="text-xs text-gray-500">Cash</p>
                  <p className="font-bold text-gray-900">{formatINR(s.cashExpenses)}</p>
                </div>
                <div className="rounded-xl bg-gray-50 p-3">
                  <p className="text-xs text-gray-500">UPI</p>
                  <p className="font-bold text-gray-900">{formatINR(s.upiExpenses)}</p>
                </div>
                <div className="rounded-xl bg-gray-50 p-3">
                  <p className="text-xs text-gray-500">Bank</p>
                  <p className="font-bold text-gray-900">
                    {formatINR(s.bankTransferExpenses)}
                  </p>
                </div>
              </div>
              {m && (
                <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">
                    Current Month ({formatMonthIN(m.month)})
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-white p-2.5">
                      <p className="text-[11px] text-gray-500">Month&apos;s Sales</p>
                      <p className="text-sm font-bold text-green-800">
                        {formatINR(m.totalSales)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white p-2.5">
                      <p className="text-[11px] text-gray-500">Month&apos;s Expenses</p>
                      <p className="text-sm font-bold text-red-600">
                        {formatINR(m.totalExpenses)}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] text-gray-600">
                    Month Collections: <strong>{formatINR(m.moneyReceived)}</strong> •{' '}
                    Customers: <strong>{m.customerCount}</strong>
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* 7-Day Income vs Expense Chart */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-gray-900">
                  7-Day Money Received vs Expenses
                </h2>
                <p className="text-xs text-gray-500">
                  Ending {formatDateIN(selectedDate)}
                </p>
              </div>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.chartSeries.map((pt) => ({
                    ...pt,
                    label: formatShortDateIN(pt.date),
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value: number) => formatINR(value)}
                    labelFormatter={(label) => `Date: ${label}`}
                  />
                  <Bar
                    dataKey="moneyReceived"
                    name="Money Received"
                    fill="#15803D"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="totalExpenses"
                    name="Expenses Paid"
                    fill="#DC2626"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Recent Transactions */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-gray-900">
                Recent Transactions ({formatDateIN(selectedDate)})
              </h2>
              <Link
                to="/income"
                className="text-xs font-semibold text-green-800 hover:underline"
              >
                View All →
              </Link>
            </div>

            {data.recentTransactions.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-500">
                No transactions recorded on {formatDateIN(selectedDate)}.
              </p>
            ) : (
              <div className="divide-y divide-gray-100">
                {data.recentTransactions.map((tx) => {
                  const isExpense = tx.type === 'expense';
                  const isCreditSale =
                    tx.type === 'income' && tx.paymentMethod === 'Credit';
                  return (
                    <div
                      key={`${tx.type}-${tx.id}`}
                      className="flex items-center justify-between py-3"
                    >
                      <div className="min-w-0 pr-3">
                        <p className="truncate text-sm font-semibold text-gray-900">
                          {tx.title}
                        </p>
                        <p className="truncate text-xs text-gray-500">
                          {tx.time} • {tx.paymentMethod}
                          {tx.subtitle && tx.subtitle !== tx.paymentMethod
                            ? ` • ${tx.subtitle}`
                            : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        <p
                          className={`text-sm font-bold ${
                            isExpense
                              ? 'text-red-600'
                              : isCreditSale
                                ? 'text-orange-600'
                                : 'text-green-700'
                          }`}
                        >
                          {isExpense ? '−' : '+'}
                          {formatINR(tx.amount)}
                        </p>
                        <span className="text-[11px] text-gray-500">
                          {tx.type === 'credit_payment'
                            ? 'Credit Payment'
                            : tx.paymentStatus}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : null}

      <IncomeFormModal
        open={incomeModalOpen}
        onClose={() => setIncomeModalOpen(false)}
        onSaved={loadDashboard}
      />
      <ExpenseFormModal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        onSaved={loadDashboard}
      />
    </div>
  );
}
