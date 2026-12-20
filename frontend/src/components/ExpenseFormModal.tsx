import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_PAYMENT_METHODS,
  ExpensePaymentMethod,
  ExpenseRecord,
} from '../types';
import { getCurrentTimeIST, getTodayIST } from '../utils/format';
import { Modal } from './Modal';

interface ExpenseFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  initialData?: ExpenseRecord | null;
}

export function ExpenseFormModal({
  open,
  onClose,
  onSaved,
  initialData,
}: ExpenseFormModalProps) {
  const { user } = useAuth();
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [paymentMethod, setPaymentMethod] = useState<ExpensePaymentMethod>('Cash');
  const [description, setDescription] = useState('');
  const [expenseDate, setExpenseDate] = useState(getTodayIST());
  const [expenseTime, setExpenseTime] = useState(getCurrentTimeIST());
  const [enteredBy, setEnteredBy] = useState(user?.name || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialData) {
      setAmount(String(initialData.amount));
      setCategory(initialData.category);
      setPaymentMethod(initialData.paymentMethod);
      setDescription(initialData.description || '');
      setExpenseDate(initialData.expenseDate);
      setExpenseTime(initialData.expenseTime);
      setEnteredBy(initialData.enteredBy || user?.name || '');
    } else {
      setAmount('');
      setCategory(EXPENSE_CATEGORIES[0]);
      setPaymentMethod('Cash');
      setDescription('');
      setExpenseDate(getTodayIST());
      setExpenseTime(getCurrentTimeIST());
      setEnteredBy(user?.name || '');
    }
  }, [open, initialData, user?.name]);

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
        category,
        paymentMethod,
        description: description.trim(),
        expenseDate,
        expenseTime,
        enteredBy: enteredBy.trim() || user?.name,
      };

      if (initialData) {
        await apiRequest(`/expenses/${initialData.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/expenses', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save expense.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialData ? 'Edit Expense' : 'Add Daily Expense'}
      subtitle="Track money spent for the bakery"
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
              className="w-full rounded-xl border-2 border-gray-200 bg-gray-50 py-3.5 pl-10 pr-4 text-3xl font-bold text-gray-900 focus:border-red-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
            Expense Category *
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-3 text-sm font-medium text-gray-900 focus:border-green-700 focus:outline-none"
          >
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
            Payment Method *
          </label>
          <div className="grid grid-cols-3 gap-2">
            {EXPENSE_PAYMENT_METHODS.map((method) => {
              const selected = paymentMethod === method;
              return (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`rounded-xl border-2 px-2 py-3 text-xs font-semibold transition sm:text-sm ${
                    selected
                      ? 'border-red-600 bg-red-50 text-red-700'
                      : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {method}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
            Description
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Sugar and flour purchase"
            maxLength={300}
            className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-green-700 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
              Expense Date
            </label>
            <input
              type="date"
              required
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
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
              value={expenseTime}
              onChange={(e) => setExpenseTime(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm text-gray-900 focus:border-green-700 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-600">
            Entered By
          </label>
          <input
            type="text"
            value={enteredBy}
            onChange={(e) => setEnteredBy(e.target.value)}
            maxLength={100}
            className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-green-700 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3.5 text-base font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-5 w-5 animate-spin" />}
          {submitting ? 'Saving...' : initialData ? 'Update Expense' : 'Save Expense'}
        </button>
      </form>
    </Modal>
  );
}
