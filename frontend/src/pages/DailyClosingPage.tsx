import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  History,
  Loader2,
  Lock,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { Modal } from '../components/Modal';
import {
  DailyClosingPreviewResponse,
  DailyClosingRecord,
  DailyReconciliationSnapshot,
} from '../types';
import { formatDateIN, formatINR, getTodayIST } from '../utils/format';

export function DailyClosingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialDate = searchParams.get('date') || getTodayIST();

  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [tab, setTab] = useState<'close' | 'history'>('close');

  const [previewData, setPreviewData] = useState<DailyClosingPreviewResponse | null>(
    null
  );
  const [historyItems, setHistoryItems] = useState<DailyClosingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Form inputs
  const [openingCash, setOpeningCash] = useState('0');
  const [actualClosingCash, setActualClosingCash] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const loadPreview = useCallback(async (targetDate: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<DailyClosingPreviewResponse>(
        `/closing/preview?date=${targetDate}`
      );
      setPreviewData(res);
      if (res.isClosed && res.existingClosing) {
        setOpeningCash(String(res.existingClosing.openingCash));
        setActualClosingCash(String(res.existingClosing.actualClosingCash));
        setNotes(res.existingClosing.notes || '');
      } else {
        setOpeningCash(String(res.suggestedOpeningCash));
        setActualClosingCash('');
        setNotes('');
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load daily closing preview.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      const res = await apiRequest<{ items: DailyClosingRecord[] }>('/closing?limit=50');
      setHistoryItems(res.items);
    } catch {
      // Ignore secondary history fetch error
    }
  }, []);

  useEffect(() => {
    loadPreview(selectedDate);
  }, [selectedDate, loadPreview]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleDateChange = (nextDate: string) => {
    const safe = nextDate || getTodayIST();
    setSelectedDate(safe);
    setSearchParams({ date: safe });
    setTab('close');
  };

  const handleFinalize = async () => {
    setSubmitError('');
    const numOpening = Number(openingCash);
    const numActual = Number(actualClosingCash);
    if (!Number.isFinite(numOpening) || numOpening < 0) {
      setSubmitError('Opening cash balance must be ₹0 or greater.');
      return;
    }
    if (!Number.isFinite(numActual) || numActual < 0) {
      setSubmitError('Please enter actual closing cash balance (₹0 or greater).');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/closing', {
        method: 'POST',
        body: JSON.stringify({
          closingDate: selectedDate,
          openingCash: numOpening,
          actualClosingCash: numActual,
          notes: notes.trim(),
        }),
      });
      setConfirmOpen(false);
      await Promise.all([loadPreview(selectedDate), loadHistory()]);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Failed to finalize daily closing.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isClosed = Boolean(previewData?.isClosed && previewData?.existingClosing);
  const closedRecord = previewData?.existingClosing;
  const baseSnap: DailyReconciliationSnapshot | undefined = isClosed
    ? closedRecord!
    : previewData?.preview;

  // Live calculation for unclosed preview when owner types opening / actual cash
  const numOpening = Math.max(0, Number(openingCash) || 0);
  const hasActual = actualClosingCash.trim() !== '';
  const numActual = hasActual ? Math.max(0, Number(actualClosingCash) || 0) : 0;

  const computedExpectedCash = baseSnap
    ? isClosed
      ? baseSnap.expectedClosingCash
      : Number(
          (
            numOpening +
            baseSnap.cashSales +
            baseSnap.creditCollectedCash -
            baseSnap.directCashExpenses -
            baseSnap.cashBillPayments
          ).toFixed(2)
        )
    : 0;

  const computedDiff = baseSnap
    ? isClosed
      ? baseSnap.cashDifference
      : hasActual
        ? Number((numActual - computedExpectedCash).toFixed(2))
        : 0
    : 0;

  const diffStatus: 'Balanced' | 'Excess' | 'Shortage' = isClosed
    ? closedRecord!.reconciliationStatus
    : computedDiff === 0
      ? 'Balanced'
      : computedDiff > 0
        ? 'Excess'
        : 'Shortage';

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to="/"
            className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-green-800 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Link>
          <h1 className="text-xl font-bold text-gray-900">
            Daily Closing &amp; Cash Reconciliation
          </h1>
          <p className="text-xs text-gray-500">
            Reconcile physical cash drawer separately from UPI &amp; Bank channels
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-2">
            <Calendar className="h-4 w-4 text-gray-500" />
            <input
              type="date"
              value={selectedDate}
              max={getTodayIST()}
              onChange={(e) => handleDateChange(e.target.value)}
              className="bg-transparent text-sm font-medium text-gray-800 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-gray-200/70 p-1">
        <button
          type="button"
          onClick={() => setTab('close')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold ${
            tab === 'close' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
          }`}
        >
          <ClipboardCheck className="h-4 w-4" />
          Closing ({formatDateIN(selectedDate)})
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold ${
            tab === 'history' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
          }`}
        >
          <History className="h-4 w-4" />
          Previous Closings ({historyItems.length})
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 p-3.5 text-sm text-red-700">{error}</div>
      )}

      {tab === 'history' ? (
        historyItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white py-10 text-center text-sm text-gray-500">
            No daily closing reports finalized yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {historyItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleDateChange(item.closingDate)}
                className="w-full rounded-2xl border border-gray-200 bg-white p-4 text-left shadow-sm transition hover:border-green-300"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-gray-900">
                        {formatDateIN(item.closingDate)}
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          item.reconciliationStatus === 'Balanced'
                            ? 'bg-green-100 text-green-800'
                            : item.reconciliationStatus === 'Excess'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {item.reconciliationStatus}
                        {item.cashDifference !== 0
                          ? ` (${item.cashDifference > 0 ? '+' : ''}${formatINR(item.cashDifference)})`
                          : ''}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-gray-500">
                      Sales {formatINR(item.totalSales)} • {item.customerCount} customers •
                      Closed by {item.closedByName}
                    </p>
                  </div>

                  <div className="text-right text-xs">
                    <p className="text-gray-500">
                      Expected: <strong>{formatINR(item.expectedClosingCash)}</strong>
                    </p>
                    <p className="font-bold text-gray-900">
                      Actual: {formatINR(item.actualClosingCash)}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )
      ) : loading && !baseSnap ? (
        <div className="h-48 animate-pulse rounded-2xl border border-gray-200 bg-white" />
      ) : baseSnap ? (
        <div className="space-y-4">
          {isClosed && closedRecord && (
            <div className="flex items-center justify-between rounded-2xl border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-900">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-green-800" />
                <span>
                  <strong>Finalized</strong> by {closedRecord.closedByName} on{' '}
                  {new Date(closedRecord.closedAt).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                  })}
                </span>
              </div>
              <CheckCircle2 className="h-5 w-5 text-green-700" />
            </div>
          )}

          {/* Sales & Customer Summary */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <div className="rounded-2xl border border-gray-200 bg-white p-3.5">
              <p className="text-[11px] font-bold uppercase text-gray-500">
                Customer Txns
              </p>
              <p className="mt-1 text-lg font-bold text-gray-900">
                {baseSnap.customerCount}
              </p>
            </div>
            <div className="rounded-2xl border border-gray-200 bg-white p-3.5">
              <p className="text-[11px] font-bold uppercase text-gray-500">Total Sales</p>
              <p className="mt-1 text-lg font-bold text-gray-900">
                {formatINR(baseSnap.totalSales)}
              </p>
            </div>
            <div className="rounded-2xl border border-green-200 bg-green-50/50 p-3.5">
              <p className="text-[11px] font-bold uppercase text-green-800">
                Cash Sales
              </p>
              <p className="mt-1 text-lg font-bold text-green-800">
                {formatINR(baseSnap.cashSales)}
              </p>
            </div>
            <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-3.5">
              <p className="text-[11px] font-bold uppercase text-teal-800">UPI Sales</p>
              <p className="mt-1 text-lg font-bold text-teal-800">
                {formatINR(baseSnap.upiSales)}
              </p>
            </div>
            <div className="rounded-2xl border border-orange-200 bg-orange-50/50 p-3.5">
              <p className="text-[11px] font-bold uppercase text-orange-700">
                Credit Sales
              </p>
              <p className="mt-1 text-lg font-bold text-orange-700">
                {formatINR(baseSnap.creditSales)}
              </p>
            </div>
          </div>

          {/* Channel Separation: Collections vs Outflows */}
          <div className="grid gap-4 md:grid-cols-2">
            {/* Cash Drawer Reconciliation */}
            <div className="rounded-2xl border-2 border-green-800/20 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-gray-900">
                  Cash Drawer Reconciliation (Cash Only)
                </h2>
                <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-[11px] font-semibold text-green-900">
                  Physical Cash
                </span>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Opening Cash Balance</span>
                  <span className="font-semibold text-gray-900">
                    {formatINR(isClosed ? baseSnap.openingCash : numOpening)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">+ Cash Sales</span>
                  <span className="font-semibold text-green-700">
                    +{formatINR(baseSnap.cashSales)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">+ Cash Credit Repayments</span>
                  <span className="font-semibold text-green-700">
                    +{formatINR(baseSnap.creditCollectedCash)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-dashed border-gray-200 pt-1.5 text-xs text-gray-500">
                  <span>Total Cash Received Today</span>
                  <span className="font-semibold text-gray-800">
                    {formatINR(baseSnap.totalCashReceived)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">− Cash Expenses</span>
                  <span className="font-semibold text-red-600">
                    −{formatINR(baseSnap.directCashExpenses)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">− Cash Bill Payments</span>
                  <span className="font-semibold text-red-600">
                    −{formatINR(baseSnap.cashBillPayments)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold">
                  <span className="text-gray-900">Expected Closing Cash</span>
                  <span className="text-green-900">
                    {formatINR(computedExpectedCash)}
                  </span>
                </div>

                {(isClosed || hasActual) && (
                  <>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Actual Closing Cash</span>
                      <span className="font-bold text-gray-900">
                        {formatINR(isClosed ? baseSnap.actualClosingCash : numActual)}
                      </span>
                    </div>
                    <div
                      className={`mt-2 flex items-center justify-between rounded-xl p-3 text-sm font-bold ${
                        diffStatus === 'Balanced'
                          ? 'bg-green-50 text-green-800'
                          : diffStatus === 'Excess'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-red-50 text-red-700'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        {diffStatus !== 'Balanced' && (
                          <AlertTriangle className="h-4 w-4" />
                        )}
                        Cash Difference ({diffStatus})
                      </span>
                      <span>
                        {computedDiff > 0 ? '+' : ''}
                        {formatINR(computedDiff)}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* UPI, Bank & Credit Collections (Kept Separate from Cash) */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                <h2 className="mb-3 text-sm font-bold text-gray-900">
                  UPI &amp; Bank Channels (Separate from Cash)
                </h2>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Previous Credit Collected (Total)</span>
                    <span className="font-semibold text-gray-900">
                      {formatINR(baseSnap.previousCreditCollected)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs text-gray-500">
                    <span className="pl-3">Cash Credit Collections</span>
                    <span>{formatINR(baseSnap.creditCollectedCash)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-gray-500">
                    <span className="pl-3">UPI Credit Collections</span>
                    <span>{formatINR(baseSnap.creditCollectedUpi)}</span>
                  </div>

                  <div className="mt-2 border-t border-gray-100 pt-2">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Total UPI Received</span>
                      <span className="font-semibold text-teal-700">
                        {formatINR(baseSnap.totalUpiReceived)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">UPI Expenses (incl. Bills)</span>
                      <span className="font-semibold text-red-600">
                        −{formatINR(baseSnap.upiExpenses)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 border-t border-gray-100 pt-2">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Bank Collections</span>
                      <span className="font-semibold text-gray-900">
                        {formatINR(baseSnap.bankReceived)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Bank Transfer Expenses (incl. Bills)</span>
                      <span className="font-semibold text-red-600">
                        −{formatINR(baseSnap.bankTransferExpenses)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 flex justify-between border-t border-gray-200 pt-2 font-bold">
                    <span className="text-gray-900">Total Expenses (All Channels)</span>
                    <span className="text-red-600">
                      {formatINR(baseSnap.totalExpenses)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Owner Entry Form (or Readonly Notes if Closed) */}
              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                <h2 className="mb-3 text-sm font-bold text-gray-900">
                  {isClosed ? 'Closing Notes' : 'Enter Cash Counts & Finalize'}
                </h2>

                {isClosed ? (
                  <p className="text-sm text-gray-700">
                    {closedRecord?.notes || 'No closing notes recorded.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {submitError && (
                      <div className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
                        {submitError}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
                          Opening Cash (₹) *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          inputMode="decimal"
                          value={openingCash}
                          onChange={(e) => setOpeningCash(e.target.value)}
                          className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-base font-bold text-gray-900 focus:border-green-800 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
                          Actual Cash Counted (₹) *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          inputMode="decimal"
                          placeholder="Enter drawer cash"
                          value={actualClosingCash}
                          onChange={(e) => setActualClosingCash(e.target.value)}
                          className="w-full rounded-xl border-2 border-green-800/40 bg-green-50/30 px-3 py-2.5 text-base font-bold text-gray-900 focus:border-green-800 focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
                        Closing Notes (Optional)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Note any cash shortage/excess reason or handover notes..."
                        className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-green-800 focus:outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={submitting || !hasActual}
                      onClick={() => {
                        setSubmitError('');
                        setConfirmOpen(true);
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-900 px-4 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-green-950 disabled:opacity-50"
                    >
                      <ClipboardCheck className="h-4 w-4" />
                      Finalize Daily Closing
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm Daily Closing"
        subtitle={`Date: ${formatDateIN(selectedDate)}`}
      >
        <div className="space-y-4">
          {submitError && (
            <div className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
              {submitError}
            </div>
          )}
          <p className="text-sm text-gray-700">
            Finalizing creates an immutable closing report for{' '}
            <strong>{formatDateIN(selectedDate)}</strong>. Duplicate closing reports
            for the same date are blocked.
          </p>
          <div className="space-y-1.5 rounded-xl bg-gray-50 p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Opening Cash:</span>
              <strong>{formatINR(numOpening)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Expected Closing Cash:</span>
              <strong>{formatINR(computedExpectedCash)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Actual Closing Cash:</span>
              <strong>{formatINR(numActual)}</strong>
            </div>
            <div className="flex justify-between border-t border-gray-200 pt-1.5">
              <span className="text-gray-600">Difference ({diffStatus}):</span>
              <strong>
                {computedDiff > 0 ? '+' : ''}
                {formatINR(computedDiff)}
              </strong>
            </div>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setConfirmOpen(false)}
              className="flex-1 rounded-xl border border-gray-300 py-2.5 text-sm font-semibold text-gray-700"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleFinalize}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-green-900 py-2.5 text-sm font-semibold text-white hover:bg-green-950 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Finalizing...' : 'Confirm & Close Day'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
