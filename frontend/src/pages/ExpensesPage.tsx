import { useCallback, useEffect, useState } from 'react';
import { Edit2, Plus, Search, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ExpenseFormModal } from '../components/ExpenseFormModal';
import { useAuth } from '../context/AuthContext';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_PAYMENT_METHODS,
  ExpenseRecord,
} from '../types';
import { formatDateIN, formatINR, getTodayIST } from '../utils/format';

export function ExpensesPage() {
  const { isOwner } = useAuth();
  const [items, setItems] = useState<ExpenseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [dateFilter, setDateFilter] = useState(getTodayIST());
  const [mineOnly, setMineOnly] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ExpenseRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExpenseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (categoryFilter) params.set('category', categoryFilter);
      if (paymentMethod) params.set('paymentMethod', paymentMethod);
      if (dateFilter) params.set('date', dateFilter);
      if (mineOnly) params.set('mine', 'true');
      params.set('limit', '100');

      const res = await apiRequest<{ items: ExpenseRecord[] }>(
        `/expenses?${params.toString()}`
      );
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load expenses.');
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, paymentMethod, dateFilter, mineOnly]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/expenses/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      loadExpenses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete expense.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const totalAmount = items.reduce((acc, item) => acc + item.amount, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Expenses</h1>
          <p className="text-xs text-gray-500">
            Track daily shop purchases and outflows
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingItem(null);
            setFormOpen(true);
          }}
          className="flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-red-700"
        >
          <Plus className="h-5 w-5" />
          Add Expense
        </button>
      </div>

      {/* Filters */}
      <div className="space-y-2.5 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search description, category, or entered by..."
            className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-9 pr-3 text-sm focus:border-green-700 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700"
          >
            <option value="">All Categories</option>
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700"
          >
            <option value="">All Methods</option>
            {EXPENSE_PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="rounded-xl border border-gray-200 px-2.5 py-2 text-xs text-gray-600 hover:bg-gray-50"
            >
              All Dates
            </button>
          )}

          <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-xs font-medium text-gray-700">
            <input
              type="checkbox"
              checked={mineOnly}
              onChange={(e) => setMineOnly(e.target.checked)}
              className="rounded border-gray-300 text-green-800"
            />
            My entries only
          </label>
        </div>
      </div>

      {/* Summary strip */}
      <div className="flex items-center justify-between rounded-xl bg-white px-4 py-2.5 text-xs font-medium text-gray-600 shadow-sm">
        <span>
          Showing <strong>{items.length}</strong> expense entries
        </span>
        <span>
          Total: <strong className="text-red-600">{formatINR(totalAmount)}</strong>
        </span>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 p-3.5 text-sm text-red-700">{error}</div>
      )}

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-2xl border border-gray-200 bg-white"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white py-10 text-center text-sm text-gray-500">
          No expense entries match your filters.
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-gray-900">
                      {item.category}
                    </h3>
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-700">
                      {item.paymentMethod}
                    </span>
                    {item.sourceBillId && (
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                        From Monthly Bill
                      </span>
                    )}
                  </div>
                  {item.description && (
                    <p className="mt-0.5 text-xs text-gray-600">{item.description}</p>
                  )}
                  <p className="mt-1 text-[11px] text-gray-400">
                    {formatDateIN(item.expenseDate)} • {item.expenseTime} • Entered by{' '}
                    {item.enteredBy}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-base font-bold text-red-600">
                    {formatINR(item.amount)}
                  </p>
                </div>
              </div>

              {isOwner && !item.sourceBillId && (
                <div className="mt-3 flex justify-end gap-2 border-t border-gray-100 pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingItem(item);
                      setFormOpen(true);
                    }}
                    className="flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ExpenseFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingItem(null);
        }}
        onSaved={loadExpenses}
        initialData={editingItem}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Expense"
        message={
          deleteTarget
            ? `Are you sure you want to delete the ₹${deleteTarget.amount} expense (${deleteTarget.category})? This action is recorded in the audit log.`
            : ''
        }
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
