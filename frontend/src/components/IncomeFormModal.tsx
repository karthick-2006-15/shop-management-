import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import { IncomePaymentMethod, IncomeTransaction } from '../types';
import { getCurrentTimeIST, getTodayIST } from '../utils/format';
import { Modal } from './Modal';

interface IncomeFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  initialData?: IncomeTransaction | null;
}

const METHODS: IncomePaymentMethod[] = ['Cash', 'UPI', 'Credit'];

export function IncomeFormModal({
  open,
  onClose,
  onSaved,
  initialData,
}: IncomeFormModalProps) {
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<IncomePaymentMethod>('Cash');
  const [customerName, setCustomerName] = useState('');
  const [description, setDescription] = useState('');
  const [transactionDate, setTransactionDate] = useState(getTodayIST());
  const [transactionTime, setTransactionTime] = useState(getCurrentTimeIST());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialData) {
      setAmount(String(initialData.amount));
      setPaymentMethod(initialData.paymentMethod);
      setCustomerName(initialData.customerName || '');
      setDescription(initialData.description || '');
      setTransactionDate(initialData.transactionDate);
      setTransactionTime(initialData.transactionTime);
    } else {
      setAmount('');
      setPaymentMethod('Cash');
      setCustomerName('');
      setDescription('');
      setTransactionDate(getTodayIST());
      setTransactionTime(getCurrentTimeIST());
    }
  }, [open, initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Please enter a valid amount greater than ₹0.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        amount: numAmount,
        paymentMethod,
        customerName: customerName.trim(),
        description: description.trim(),
        transactionDate,
        transactionTime,
      };

      if (initialData) {
        await apiRequest(`/income/${initialData.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/income', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save income.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialData ? 'Edit Income Entry' : 'Add Customer Purchase'}
      subtitle="Each purchase counts as one customer transaction"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
            Amount (₹) *
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-gray-500">
              ₹
            </span>
            <input
              type="number"
              step="0.01"
              min="0.01"
              inputMode="decimal"
              required
              autoFocus
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border-2 border-gray-200 bg-gray-50 py-3.5 pl-10 pr-4 text-3xl font-bold text-gray-900 focus:border-green-700 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
            Payment Method *
          </label>
          <div className="grid grid-cols-3 gap-2">
            {METHODS.map((method) => {
              const selected = paymentMethod === method;
              return (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`rounded-xl border-2 px-3 py-3 text-sm font-semibold transition ${
                    selected
                      ? method === 'Credit'
                        ? 'border-orange-600 bg-orange-50 text-orange-700'
                        : 'border-green-800 bg-green-50 text-green-900'
                      : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {method}
                </button>
              );
            })}
          </div>
          {paymentMethod === 'Credit' && (
            <p className="mt-1.5 text-xs text-orange-700">
              Recorded as a Credit sale (₹0 received now, added to Outstanding Credit).
            </p>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
            Customer Name (Optional)
          </label>
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Walk-in customer or name (e.g. Ravi)"
            maxLength={120}
            className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-green-700 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
            Description (Optional)
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Bakery products, cake, snacks..."
            maxLength={300}
            className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-green-700 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
              Date
            </label>
            <input
              type="date"
              required
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm text-gray-900 focus:border-green-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
              Time
            </label>
            <input
              type="time"
              required
              value={transactionTime}
              onChange={(e) => setTransactionTime(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm text-gray-900 focus:border-green-700 focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-800 px-4 py-3.5 text-base font-semibold text-white shadow-sm hover:bg-green-900 disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-5 w-5 animate-spin" />}
          {submitting ? 'Saving...' : initialData ? 'Update Income' : 'Save Income'}
        </button>
      </form>
    </Modal>
  );
}
