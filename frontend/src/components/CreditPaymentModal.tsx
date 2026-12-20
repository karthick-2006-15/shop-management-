import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import {
  CreditPayment,
  CreditRepaymentMethod,
  IncomeTransaction,
} from '../types';
import {
  formatDateIN,
  formatINR,
  getCurrentTimeIST,
  getTodayIST,
} from '../utils/format';
import { Modal } from './Modal';

interface CreditPaymentModalProps {
  open: boolean;
  income: IncomeTransaction | null;
  onClose: () => void;
  onPaid: () => void;
}

export function CreditPaymentModal({
  open,
  income,
  onClose,
  onPaid,
}: CreditPaymentModalProps) {
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<CreditRepaymentMethod>('Cash');
  const [paymentDate, setPaymentDate] = useState(getTodayIST());
  const [paymentTime, setPaymentTime] = useState(getCurrentTimeIST());
  const [note, setNote] = useState('');
  const [history, setHistory] = useState<CreditPayment[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [liveIncome, setLiveIncome] = useState<IncomeTransaction | null>(income);

  useEffect(() => {
    if (!open || !income) return;
    setLiveIncome(income);
    setAmount(income.outstanding > 0 ? String(income.outstanding) : '');
    setPaymentMethod('Cash');
    setPaymentDate(getTodayIST());
    setPaymentTime(getCurrentTimeIST());
    setNote('');
    setError('');

    setLoadingHistory(true);
    apiRequest<{ income: IncomeTransaction; payments: CreditPayment[] }>(
      `/credit/${income.id}/history`
    )
      .then((res) => {
        setLiveIncome(res.income);
        setHistory(res.payments);
        setAmount(res.income.outstanding > 0 ? String(res.income.outstanding) : '');
      })
      .catch(() => {
        setHistory([]);
      })
      .finally(() => setLoadingHistory(false));
  }, [open, income]);

  if (!liveIncome) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Enter a valid payment amount.');
      return;
    }
    if (numAmount > liveIncome.outstanding) {
      setError(
        `Amount cannot exceed outstanding balance (${formatINR(liveIncome.outstanding)}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      const idempotencyKey = `credit-${liveIncome.id}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      await apiRequest(`/credit/${liveIncome.id}/payment`, {
        method: 'POST',
        body: JSON.stringify({
          amount: numAmount,
          paymentMethod,
          paymentDate,
          paymentTime,
          note: note.trim(),
          idempotencyKey,
        }),
      });
      onPaid();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Credit Payment"
      subtitle={`${liveIncome.customerName || 'Walk-in Customer'} • Sale on ${formatDateIN(liveIncome.transactionDate)}`}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-gray-50 p-3 text-center">
          <div>
            <p className="text-[11px] font-medium uppercase text-gray-500">Original</p>
            <p className="text-sm font-bold text-gray-900">
              {formatINR(liveIncome.amount)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase text-gray-500">Received</p>
            <p className="text-sm font-bold text-green-700">
              {formatINR(liveIncome.paidAmount)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase text-gray-500">
              Outstanding
            </p>
            <p className="text-sm font-bold text-orange-600">
              {formatINR(liveIncome.outstanding)}
            </p>
          </div>
        </div>

        {liveIncome.outstanding > 0 && (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {error && (
              <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wide text-gray-600">
                  Payment Received (₹) *
                </label>
                <button
                  type="button"
                  onClick={() => setAmount(String(liveIncome.outstanding))}
                  className="text-xs font-semibold text-green-800 hover:underline"
                >
                  Pay Full ({formatINR(liveIncome.outstanding)})
                </button>
              </div>
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-gray-500">
                  ₹
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={liveIncome.outstanding}
                  inputMode="decimal"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-xl border-2 border-gray-200 bg-gray-50 py-3 pl-10 pr-4 text-2xl font-bold text-gray-900 focus:border-green-700 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                Payment Method
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['Cash', 'UPI'] as CreditRepaymentMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`rounded-xl border-2 py-2.5 text-sm font-semibold ${
                      paymentMethod === method
                        ? 'border-green-800 bg-green-50 text-green-900'
                        : 'border-gray-200 bg-white text-gray-700'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                  Payment Date
                </label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                  Time
                </label>
                <input
                  type="time"
                  required
                  value={paymentTime}
                  onChange={(e) => setPaymentTime(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-600">
                Note (Optional)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Partial payment or settlement note"
                className="w-full rounded-xl border border-gray-300 px-3.5 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-800 px-4 py-3 text-sm font-semibold text-white hover:bg-green-900 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Recording Payment...' : 'Record Credit Payment'}
            </button>
          </form>
        )}

        <div className="border-t border-gray-100 pt-3">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
            Payment History
          </h3>
          {loadingHistory ? (
            <p className="text-xs text-gray-500">Loading payment history...</p>
          ) : history.length === 0 ? (
            <p className="text-xs text-gray-500">No repayments recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {history.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-gray-800">
                      {formatINR(p.amount)} via {p.paymentMethod}
                    </p>
                    <p className="text-gray-500">
                      {formatDateIN(p.paymentDate)} {p.paymentTime} • by{' '}
                      {p.receivedByName}
                    </p>
                    {p.note && <p className="text-gray-600">{p.note}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
