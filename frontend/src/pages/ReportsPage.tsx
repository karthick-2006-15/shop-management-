import { useCallback, useEffect, useState } from 'react';
import { ClipboardCheck, Download, FileSpreadsheet } from 'lucide-react';
import { Link } from 'react-router-dom';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../api/client';
import { DailyPoint, PeriodSummary } from '../types';
import {
  formatDateIN,
  formatINR,
  formatMonthIN,
  formatShortDateIN,
  getCurrentMonthIST,
  getTodayIST,
} from '../utils/format';

type ReportTab = 'daily' | 'weekly' | 'monthly' | 'custom';

interface ReportResponse {
  reportType: ReportTab;
  date?: string;
  month?: string;
  startDate?: string;
  endDate?: string;
  summary: PeriodSummary;
  averageDailySales?: number;
  bestSalesDay?: DailyPoint | null;
  billsSummary?: {
    paidBills: number;
    paidBillsCount: number;
    pendingBills: number;
    pendingBillsCount: number;
  };
  dailySeries?: DailyPoint[];
}

const PIE_COLORS = ['#15803D', '#0D9488', '#EA580C'];

export function ReportsPage() {
  const today = getTodayIST();
  const [tab, setTab] = useState<ReportTab>('daily');
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(getCurrentMonthIST());
  const [customStart, setCustomStart] = useState(`${getCurrentMonthIST()}-01`);
  const [customEnd, setCustomEnd] = useState(today);

  const [report, setReport] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      let path = `/reports/daily?date=${date}`;
      if (tab === 'weekly') path = `/reports/weekly?date=${date}`;
      else if (tab === 'monthly') path = `/reports/monthly?month=${month}`;
      else if (tab === 'custom')
        path = `/reports/custom?startDate=${customStart}&endDate=${customEnd}`;

      const res = await apiRequest<ReportResponse>(path);
      setReport(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load report.');
    } finally {
      setLoading(false);
    }
  }, [tab, date, month, customStart, customEnd]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const getReportSubtitle = () => {
    if (!report) return '';
    if (report.reportType === 'daily' && report.date) {
      return `Daily Report • ${formatDateIN(report.date)}`;
    }
    if (report.reportType === 'weekly' && report.startDate && report.endDate) {
      return `Weekly Report • ${formatDateIN(report.startDate)} to ${formatDateIN(report.endDate)}`;
    }
    if (report.reportType === 'monthly' && report.month) {
      return `Monthly Report • ${formatMonthIN(report.month)}`;
    }
    if (report.startDate && report.endDate) {
      return `Custom Report • ${formatDateIN(report.startDate)} to ${formatDateIN(report.endDate)}`;
    }
    return '';
  };

  const exportExcel = () => {
    if (!report) return;
    const s = report.summary;
    const wb = XLSX.utils.book_new();

    const summaryRows = [
      ['Thangadurai Bakery - Shop Manager', getReportSubtitle()],
      [],
      ['Metric', 'Amount / Value'],
      ['Total Sales (INR)', s.totalSales],
      ['Cash Sales (INR)', s.cashSales],
      ['UPI Sales (INR)', s.upiSales],
      ['Credit Sales (INR)', s.creditSales],
      ['Credit Payments Collected (INR)', s.creditCollected],
      ['Total Money Received (INR)', s.moneyReceived],
      ['Total Expenses Paid (INR)', s.totalExpenses],
      ['Cash Expenses (INR)', s.cashExpenses],
      ['UPI Expenses (INR)', s.upiExpenses],
      ['Bank Transfer Expenses (INR)', s.bankTransferExpenses],
      ['Net Cash Movement (INR)', s.netCashMovement],
      ['Customer Count', s.customerCount],
      ['Average Sale per Customer (INR)', s.averageSale],
      ['Total Outstanding Credit (INR)', s.outstandingCredit],
    ];

    if (report.billsSummary) {
      summaryRows.push(
        ['Monthly Bills Paid (INR)', report.billsSummary.paidBills],
        ['Monthly Bills Pending (INR)', report.billsSummary.pendingBills]
      );
    }

    const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

    if (report.dailySeries && report.dailySeries.length > 0) {
      const seriesData = report.dailySeries.map((d) => ({
        Date: formatDateIN(d.date),
        'Total Sales (INR)': d.totalSales,
        'Money Received (INR)': d.moneyReceived,
        'Expenses Paid (INR)': d.totalExpenses,
        'Net Cash Movement (INR)': d.netCashMovement,
        'Customer Count': d.customerCount,
      }));
      const wsDaily = XLSX.utils.json_to_sheet(seriesData);
      XLSX.utils.book_append_sheet(wb, wsDaily, 'Daily Breakdown');
    }

    if (s.expenseByCategory.length > 0) {
      const catData = s.expenseByCategory.map((c) => ({
        Category: c.category,
        'Amount (INR)': c.amount,
        Entries: c.count,
      }));
      const wsCat = XLSX.utils.json_to_sheet(catData);
      XLSX.utils.book_append_sheet(wb, wsCat, 'Expense Categories');
    }

    XLSX.writeFile(wb, `thangadurai-bakery-${report.reportType}-report.xlsx`);
  };

  const exportPDF = () => {
    if (!report) return;
    const s = report.summary;
    const doc = new jsPDF();

    doc.setFontSize(16);
    doc.text('Thangadurai Bakery - Shop Manager', 14, 18);
    doc.setFontSize(11);
    doc.setTextColor(80);
    doc.text(getReportSubtitle(), 14, 25);

    const rows: Array<[string, string]> = [
      ['Total Sales', formatINR(s.totalSales)],
      ['Cash Sales', formatINR(s.cashSales)],
      ['UPI Sales', formatINR(s.upiSales)],
      ['Credit Sales', formatINR(s.creditSales)],
      ['Credit Collected', formatINR(s.creditCollected)],
      ['Money Received', formatINR(s.moneyReceived)],
      ['Total Expenses Paid', formatINR(s.totalExpenses)],
      ['Net Cash Movement', formatINR(s.netCashMovement)],
      ['Customer Count', String(s.customerCount)],
      ['Average Sale', formatINR(s.averageSale)],
      ['Outstanding Credit', formatINR(s.outstandingCredit)],
    ];

    if (report.billsSummary) {
      rows.push(
        ['Monthly Bills Paid', formatINR(report.billsSummary.paidBills)],
        ['Monthly Bills Pending', formatINR(report.billsSummary.pendingBills)]
      );
    }

    autoTable(doc, {
      startY: 32,
      head: [['Financial Metric', 'Value']],
      body: rows,
      theme: 'striped',
      headStyles: { fillColor: [20, 83, 45] },
    });

    if (s.expenseByCategory.length > 0) {
      const nextY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY;
      autoTable(doc, {
        startY: (nextY || 120) + 10,
        head: [['Expense Category', 'Entries', 'Amount']],
        body: s.expenseByCategory.map((c) => [
          c.category,
          String(c.count),
          formatINR(c.amount),
        ]),
        theme: 'grid',
        headStyles: { fillColor: [220, 38, 38] },
      });
    }

    doc.save(`thangadurai-bakery-${report.reportType}-report.pdf`);
  };

  const s = report?.summary;
  const seriesData = (report?.dailySeries || []).map((pt) => ({
    ...pt,
    label: formatShortDateIN(pt.date),
  }));

  const pieData = s
    ? s.paymentMethodBreakdown
        .filter((p) => p.salesAmount > 0)
        .map((p) => ({ name: p.method, value: p.salesAmount }))
    : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Reports &amp; Analytics</h1>
          <p className="text-xs text-gray-500">
            Verified sales, actual money received, expenses &amp; cash movement
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/closing"
            className="flex items-center gap-1.5 rounded-xl border border-green-900 bg-green-50 px-3.5 py-2.5 text-xs font-semibold text-green-900 hover:bg-green-100"
          >
            <ClipboardCheck className="h-4 w-4" />
            Daily Closing
          </Link>
          <button
            type="button"
            disabled={!report}
            onClick={exportExcel}
            className="flex items-center gap-1.5 rounded-xl border border-green-800 bg-white px-3.5 py-2.5 text-xs font-semibold text-green-900 hover:bg-green-50 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Excel
          </button>
          <button
            type="button"
            disabled={!report}
            onClick={exportPDF}
            className="flex items-center gap-1.5 rounded-xl bg-green-900 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-green-950 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            PDF
          </button>
        </div>
      </div>

      {/* Period Tabs */}
      <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-gray-200/70 p-1">
        {(['daily', 'weekly', 'monthly', 'custom'] as ReportTab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-lg py-2 text-xs font-semibold capitalize sm:text-sm ${
              tab === t ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Date Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm">
        {(tab === 'daily' || tab === 'weekly') && (
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-gray-600">
              {tab === 'daily' ? 'Select Date:' : 'Week Containing:'}
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value || today)}
              className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
        )}

        {tab === 'monthly' && (
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-gray-600">
              Select Month:
            </label>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value || getCurrentMonthIST())}
              className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
        )}

        {tab === 'custom' && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-semibold text-gray-600">From:</label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
            />
            <label className="text-xs font-semibold text-gray-600">To:</label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
        )}

        {report && (
          <span className="ml-auto text-xs font-medium text-gray-500">
            {getReportSubtitle()}
          </span>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 p-3.5 text-sm text-red-700">{error}</div>
      )}

      {loading && !report ? (
        <div className="h-48 animate-pulse rounded-2xl border border-gray-200 bg-white" />
      ) : s ? (
        <>
          {/* Summary Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-gray-200 bg-white p-3.5">
              <p className="text-[11px] font-bold uppercase text-gray-500">Total Sales</p>
              <p className="mt-1 text-lg font-bold text-gray-900">
                {formatINR(s.totalSales)}
              </p>
              <p className="text-[11px] text-gray-500">
                Cash {formatINR(s.cashSales)} • UPI {formatINR(s.upiSales)}
              </p>
            </div>

            <div className="rounded-2xl border border-green-200 bg-green-50/60 p-3.5">
              <p className="text-[11px] font-bold uppercase text-green-800">
                Money Received
              </p>
              <p className="mt-1 text-lg font-bold text-green-800">
                {formatINR(s.moneyReceived)}
              </p>
              <p className="text-[11px] text-green-700">
                Incl. {formatINR(s.creditCollected)} credit collected
              </p>
            </div>

            <div className="rounded-2xl border border-red-200 bg-red-50/60 p-3.5">
              <p className="text-[11px] font-bold uppercase text-red-700">
                Total Expenses
              </p>
              <p className="mt-1 text-lg font-bold text-red-600">
                {formatINR(s.totalExpenses)}
              </p>
              <p className="text-[11px] text-red-600/80">
                Cash {formatINR(s.cashExpenses)} • UPI {formatINR(s.upiExpenses)}
              </p>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-3.5">
              <p className="text-[11px] font-bold uppercase text-gray-500">
                Net Cash Movement
              </p>
              <p
                className={`mt-1 text-lg font-bold ${
                  s.netCashMovement >= 0 ? 'text-green-700' : 'text-red-600'
                }`}
              >
                {formatINR(s.netCashMovement)}
              </p>
              <p className="text-[11px] text-gray-500">Received − Expenses</p>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-3.5">
              <p className="text-[11px] font-bold uppercase text-gray-500">
                Customer Count
              </p>
              <p className="mt-1 text-lg font-bold text-gray-900">{s.customerCount}</p>
              <p className="text-[11px] text-gray-500">
                Avg sale {formatINR(s.averageSale)}
              </p>
            </div>

            <div className="rounded-2xl border border-orange-200 bg-orange-50/60 p-3.5">
              <p className="text-[11px] font-bold uppercase text-orange-700">
                Credit Sales / Due
              </p>
              <p className="mt-1 text-lg font-bold text-orange-600">
                {formatINR(s.creditSales)}
              </p>
              <p className="text-[11px] text-orange-700">
                Shop Total Due: {formatINR(s.outstandingCredit)}
              </p>
            </div>

            {tab === 'weekly' && (
              <>
                <div className="rounded-2xl border border-gray-200 bg-white p-3.5">
                  <p className="text-[11px] font-bold uppercase text-gray-500">
                    Avg Daily Sales
                  </p>
                  <p className="mt-1 text-lg font-bold text-gray-900">
                    {formatINR(report?.averageDailySales ?? 0)}
                  </p>
                </div>
                <div className="rounded-2xl border border-gray-200 bg-white p-3.5">
                  <p className="text-[11px] font-bold uppercase text-gray-500">
                    Best Sales Day
                  </p>
                  <p className="mt-1 text-lg font-bold text-green-800">
                    {report?.bestSalesDay
                      ? formatINR(report.bestSalesDay.totalSales)
                      : '—'}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {report?.bestSalesDay
                      ? formatDateIN(report.bestSalesDay.date)
                      : 'No sales'}
                  </p>
                </div>
              </>
            )}

            {tab === 'monthly' && report?.billsSummary && (
              <>
                <div className="rounded-2xl border border-green-200 bg-white p-3.5">
                  <p className="text-[11px] font-bold uppercase text-gray-500">
                    Monthly Bills Paid
                  </p>
                  <p className="mt-1 text-lg font-bold text-green-700">
                    {formatINR(report.billsSummary.paidBills)}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {report.billsSummary.paidBillsCount} bills (included in expenses)
                  </p>
                </div>
                <div className="rounded-2xl border border-orange-200 bg-white p-3.5">
                  <p className="text-[11px] font-bold uppercase text-orange-700">
                    Pending Bills
                  </p>
                  <p className="mt-1 text-lg font-bold text-orange-600">
                    {formatINR(report.billsSummary.pendingBills)}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {report.billsSummary.pendingBillsCount} unpaid bills
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Charts */}
          <div className="grid gap-4 lg:grid-cols-2">
            {seriesData.length > 0 && (
              <>
                {/* 1. Daily Sales Chart */}
                <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                  <h2 className="mb-3 text-sm font-bold text-gray-900">
                    Daily Sales Chart
                  </h2>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={seriesData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v: number) => formatINR(v)} />
                        <Bar
                          dataKey="totalSales"
                          name="Total Sales"
                          fill="#15803D"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* 2. Daily Expenses Chart */}
                <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                  <h2 className="mb-3 text-sm font-bold text-gray-900">
                    Daily Expenses Chart
                  </h2>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={seriesData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v: number) => formatINR(v)} />
                        <Bar
                          dataKey="totalExpenses"
                          name="Expenses"
                          fill="#DC2626"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* 3. Income vs Expenses */}
                <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                  <h2 className="mb-3 text-sm font-bold text-gray-900">
                    Money Received vs Expenses
                  </h2>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={seriesData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v: number) => formatINR(v)} />
                        <Legend />
                        <Bar
                          dataKey="moneyReceived"
                          name="Money Received"
                          fill="#15803D"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="totalExpenses"
                          name="Expenses"
                          fill="#DC2626"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </>
            )}

            {/* 4. Payment Method Breakdown */}
            <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
              <h2 className="mb-3 text-sm font-bold text-gray-900">
                Payment Method Breakdown (Sales)
              </h2>
              {pieData.length === 0 ? (
                <p className="py-16 text-center text-sm text-gray-500">
                  No sales recorded in this period.
                </p>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={75}
                        label={(entry) => `${entry.name}: ${formatINR(entry.value)}`}
                      >
                        {pieData.map((_, idx) => (
                          <Cell
                            key={idx}
                            fill={PIE_COLORS[idx % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: number) => formatINR(v)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Expense Category Breakdown Table */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-sm font-bold text-gray-900">
              Where Shop Money Was Spent
            </h2>
            {s.expenseByCategory.length === 0 ? (
              <p className="py-4 text-center text-sm text-gray-500">
                No expenses recorded in this period.
              </p>
            ) : (
              <div className="divide-y divide-gray-100">
                {s.expenseByCategory.map((cat) => (
                  <div
                    key={cat.category}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div>
                      <span className="font-medium text-gray-900">
                        {cat.category}
                      </span>
                      <span className="ml-2 text-xs text-gray-500">
                        ({cat.count} {cat.count === 1 ? 'entry' : 'entries'})
                      </span>
                    </div>
                    <span className="font-bold text-red-600">
                      {formatINR(cat.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
