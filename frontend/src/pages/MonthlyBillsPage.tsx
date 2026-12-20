import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Edit2, Loader2, Plus } from 'lucide-react';
import { apiRequest } from '../api/client';
import { Modal } from '../components/Modal';
import {
  BILL_CATEGORIES,
  EXPENSE_PAYMENT_METHODS,
  ExpensePaymentMethod,
  MonthlyBill,
} from '../types';
import {
  formatDateIN,
  formatINR,
  formatMonthIN,
  getCurrentMonthIST,
  getTodayIST,
} from '../utils/format';

interface BillsResponse {
  bills: MonthlyBill[];
  summary: {
    totalPaid: number;
    totalPending: number;
    paidCount: number;
    pendingCount: number;
  };
}

export function MonthlyBillsPage() {
  const [billingMonth, setBillingMonth] = useState(getCurrentMonthIST());
  const [statusFilter, setStatusFilter] = useState<'all' | 'Pending' | 'Paid'>('all');
  const [bills, setBills] = useState<MonthlyBill[]>([]);
  const [summary, setSummary] = useState({
    totalPaid: 0,
    totalPending: 0,
    paidCount: 0,
    pendingCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create / Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<MonthlyBill | null>(null);
  const [billName, setBillName] = useState('');
  const [category, setCategory] = useState<string>(BILL_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [formMonth, setFormMonth] = useState(getCurrentMonthIST());
  const [dueDate, setDueDate] = useState(getTodayIST());
  const [paymentStatus, setPaymentStatus] = useState<'Pending' | 'Paid'>('Pending');
  const [paymentDate, setPaymentDate] = useState(getTodayIST());
  const [paymentMethod, setPaymentMethod] = useState<ExpensePaymentMethod>('Bank Transfer');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Mark as paid modal state
  const [payTarget, setPayTarget] = useState<MonthlyBill | null>(null);
  const [payDate, setPayDate] = useState(getTodayIST());
  const [payMethod, setPayMethod] = useState<ExpensePaymentMethod>('UPI');
  const [payNote, setPayNote] = useState('');
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');

  const loadBills = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (billingMonth) params.set('billingMonth', billingMonth);
      const res = await apiRequest<BillsResponse>(`/bills?${params.toString()}`);
      setBills(res.bills);
      setSummary(res.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load monthly bills.');
    } finally {
      setLoading(false);
    }
  }, [billingMonth]);

  useEffect(() => {
    loadBills();
  }, [loadBills]);

  const openCreateModal = () => {
    setEditingBill(null);
    setBillName('');
    setCategory(BILL_CATEGORIES[0]);
    setAmount('');
    setFormMonth(billingMonth || getCurrentMonthIST());
    setDueDate(getTodayIST());
    setPaymentStatus('Pending');
    setPaymentDate(getTodayIST());
    setPaymentMethod('Bank Transfer');
    setDescription('');
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (bill: MonthlyBill) => {
    setEditingBill(bill);
    setBillName(bill.billName);
    setCategory(bill.category);
    setAmount(String(bill.amount));
    setFormMonth(bill.billingMonth);
    setDueDate(bill.dueDate);
    setPaymentStatus(bill.paymentStatus);
    setPaymentDate(bill.paymentDate || getTodayIST());
    setPaymentMethod(bill.paymentMethod || 'Bank Transfer');
    setDescription(bill.description || '');
    setFormError('');
    setFormOpen(true);
  };

  const handleSaveBill = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setFormError('Enter a valid bill amount greater than ₹0.');
      return;
    }

    setSaving(true);
    try {
      if (editingBill) {
        await apiRequest(`/bills/${editingBill.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            billName: billName.trim(),
            ...(editingBill.paymentStatus === 'Pending'
              ? {
                  category,
                  amount: numAmount,
                }
              : {}),
            billingMonth: formMonth,
            dueDate,
            description: description.trim(),
          }),
        });
      } else {
        await apiRequest('/bills', {
          method: 'POST',
          body: JSON.stringify({
            billName: billName.trim(),
            category,
            amount: numAmount,
            billingMonth: formMonth,
            dueDate,
            paymentStatus,
            ...(paymentStatus === 'Paid' ? { paymentDate, paymentMethod } : {}),
            description: description.trim(),
          }),
        });
      }
      setFormOpen(false);
      loadBills();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save bill.');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkPaid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setPayError('');
    setPaying(true);
    try {
      await apiRequest(`/bills/${payTarget.id}/pay`, {
        method: 'POST',
        body: JSON.stringify({
          paymentDate: payDate,
          paymentMethod: payMethod,
          description: payNote.trim(),
        }),
      });
      setPayTarget(null);
      loadBills();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Failed to mark bill as paid.');
    } finally {
      setPaying(false);
    }
  };

  const visibleBills =
    statusFilter === 'all'
      ? bills
      : bills.filter((b) => b.paymentStatus === statusFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Monthly Bills</h1>
          <p className="text-xs text-gray-500">
            Manually track rent, EB, EMI, salary &amp; utilities. Paid bills record automatically as expenses.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="flex items-center justify-center gap-2 rounded-xl bg-green-800 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-green-900"
        >
          <Plus className="h-5 w-5" />
          Add Monthly Bill
        </button>
      </div>

      {/* Month Picker & Summary Cards */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Billing Month
          </span>
          <p className="text-sm font-bold text-gray-900">
            {billingMonth ? formatMonthIN(billingMonth) : 'All Months'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={billingMonth}
            onChange={(e) => setBillingMonth(e.target.value)}
            className="rounded-xl border border-gray-300 px-3 py-2 text-sm font-medium"
          />
          {billingMonth && (
            <button
              type="button"
              onClick={() => setBillingMonth('')}
              className="rounded-xl border border-gray-200 px-2.5 py-2 text-xs text-gray-600 hover:bg-gray-50"
            >
              All
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-green-200 bg-green-50/70 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-green-800">
              Total Paid ({summary.paidCount})
            </span>
            <CheckCircle2 className="h-4 w-4 text-green-700" />
          </div>
          <p className="mt-2 text-xl font-bold text-green-800">
            {formatINR(summary.totalPaid)}
          </p>
          <p className="mt-1 text-[11px] text-green-700">
            Counted in actual expenses
          </p>
        </div>

        <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-orange-700">
              Total Pending ({summary.pendingCount})
            </span>
            <Clock className="h-4 w-4 text-orange-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-orange-600">
            {formatINR(summary.totalPending)}
          </p>
          <p className="mt-1 text-[11px] text-orange-700">
            Not counted as expense until paid
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-2 rounded-xl bg-gray-200/70 p-1">
        {(['all', 'Pending', 'Paid'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-lg py-2 text-xs font-semibold sm:text-sm ${
              statusFilter === st
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600'
            }`}
          >
            {st === 'all' ? 'All Bills' : `${st} Bills`}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 p-3.5 text-sm text-red-700">{error}</div>
      )}

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl border border-gray-200 bg-white"
            />
          ))}
        </div>
      ) : visibleBills.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white py-10 text-center text-sm text-gray-500">
          No monthly bills found for this selection.
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleBills.map((bill) => {
            const isPaid = bill.paymentStatus === 'Paid';
            return (
              <div
                key={bill.id}
                className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-gray-900">
                        {bill.billName}
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          isPaid
                            ? 'bg-green-100 text-green-800'
                            : 'bg-orange-100 text-orange-700'
                        }`}
                      >
                        {bill.paymentStatus}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-gray-600">
                      {bill.category} • Due {formatDateIN(bill.dueDate)}
                    </p>
                    {isPaid && bill.paymentDate && (
                      <p className="mt-0.5 text-xs text-green-700">
                        Paid on {formatDateIN(bill.paymentDate)} via {bill.paymentMethod}
                      </p>
                    )}
                    {bill.description && (
                      <p className="mt-1 text-xs text-gray-500">{bill.description}</p>
                    )}
                  </div>

                  <p className="text-base font-bold text-gray-900">
                    {formatINR(bill.amount)}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-gray-100 pt-2.5">
                  <button
                    type="button"
                    onClick={() => openEditModal(bill)}
                    className="flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  {!isPaid && (
                    <button
                      type="button"
                      onClick={() => {
                        setPayTarget(bill);
                        setPayDate(getTodayIST());
                        setPayMethod('UPI');
                        setPayNote('');
                        setPayError('');
                      }}
                      className="flex items-center gap-1 rounded-lg bg-green-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-900"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark as Paid
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Bill Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingBill ? 'Edit Monthly Bill' : 'Add Monthly Bill'}
      >
        <form onSubmit={handleSaveBill} className="space-y-4">
          {formError && (
            <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
              Bill Name *
            </label>
            <input
              type="text"
              required
              value={billName}
              onChange={(e) => setBillName(e.target.value)}
              placeholder="e.g. Shop Rent, EB Bill, Staff Salary"
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
                Category *
              </label>
              <select
                value={category}
                disabled={editingBill?.paymentStatus === 'Paid'}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm disabled:bg-gray-100"
              >
                {BILL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
                Amount (₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                disabled={editingBill?.paymentStatus === 'Paid'}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm font-bold disabled:bg-gray-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
                Billing Month *
              </label>
              <input
                type="month"
                required
                value={formMonth}
                onChange={(e) => setFormMonth(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
                Due Date *
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          {!editingBill && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
                  Payment Status
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Pending', 'Paid'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setPaymentStatus(st)}
                      className={`rounded-xl border-2 py-2.5 text-sm font-semibold ${
                        paymentStatus === st
                          ? st === 'Paid'
                            ? 'border-green-800 bg-green-50 text-green-900'
                            : 'border-orange-600 bg-orange-50 text-orange-700'
                          : 'border-gray-200 text-gray-700'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {paymentStatus === 'Paid' && (
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-green-50 p-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-green-900">
                      Payment Date
                    </label>
                    <input
                      type="date"
                      required
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                      className="w-full rounded-lg border border-green-200 bg-white px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-green-900">
                      Payment Method
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) =>
                        setPaymentMethod(e.target.value as ExpensePaymentMethod)
                      }
                      className="w-full rounded-lg border border-green-200 bg-white px-2.5 py-2 text-xs"
                    >
                      {EXPENSE_PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
              Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional bill notes"
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-800 px-4 py-3 text-sm font-semibold text-white hover:bg-green-900 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? 'Saving...' : editingBill ? 'Update Bill' : 'Save Monthly Bill'}
          </button>
        </form>
      </Modal>

      {/* Mark as Paid Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title="Mark Bill as Paid"
        subtitle={
          payTarget
            ? `${payTarget.billName} • ${formatINR(payTarget.amount)}`
            : undefined
        }
      >
        <form onSubmit={handleMarkPaid} className="space-y-4">
          {payError && (
            <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {payError}
            </div>
          )}

          <p className="rounded-xl bg-green-50 p-3 text-xs text-green-900">
            Marking this bill as paid will automatically record{' '}
            <strong>{payTarget ? formatINR(payTarget.amount) : ''}</strong> as an expense on the selected payment date.
          </p>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
              Payment Date *
            </label>
            <input
              type="date"
              required
              value={payDate}
              onChange={(e) => setPayDate(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
              Payment Method *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {EXPENSE_PAYMENT_METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPayMethod(m)}
                  className={`rounded-xl border-2 py-2.5 text-xs font-semibold ${
                    payMethod === m
                      ? 'border-green-800 bg-green-50 text-green-900'
                      : 'border-gray-200 text-gray-700'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
              Note (Optional)
            </label>
            <input
              type="text"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              placeholder="Receipt number or note"
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={paying}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-800 px-4 py-3 text-sm font-semibold text-white hover:bg-green-900 disabled:opacity-60"
          >
            {paying && <Loader2 className="h-4 w-4 animate-spin" />}
            {paying ? 'Recording Payment...' : 'Confirm & Record Expense'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
