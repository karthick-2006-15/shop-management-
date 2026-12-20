import { useCallback, useEffect, useState } from 'react';
import {
  Edit2,
  HandCoins,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CreditPaymentModal } from '../components/CreditPaymentModal';
import { IncomeFormModal } from '../components/IncomeFormModal';
import { useAuth } from '../context/AuthContext';
import { IncomeTransaction } from '../types';
import { formatDateIN, formatINR, getTodayIST } from '../utils/format';

export function IncomePage() {
  const { isOwner } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'credit' ? 'credit' : 'all';

  const [tab, setTab] = useState<'all' | 'credit'>(initialTab);
  const [items, setItems] = useState<IncomeTransaction[]>([]);
  const [outstandingItems, setOutstandingItems] = useState<IncomeTransaction[]>([]);
  const [totalOutstanding, setTotalOutstanding] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [dateFilter, setDateFilter] = useState(getTodayIST());
  const [mineOnly, setMineOnly] = useState(false);

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<IncomeTransaction | null>(null);
  const [creditTarget, setCreditTarget] = useState<IncomeTransaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<IncomeTransaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'credit') {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        const res = await apiRequest<{
          items: IncomeTransaction[];
          totalOutstanding: number;
        }>(`/credit/outstanding?${params.toString()}`);
        setOutstandingItems(res.items);
        setTotalOutstanding(res.totalOutstanding);
      } else {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        if (paymentMethod) params.set('paymentMethod', paymentMethod);
        if (dateFilter) params.set('date', dateFilter);
        if (mineOnly) params.set('mine', 'true');
        params.set('limit', '100');

        const [incomeRes, creditRes] = await Promise.all([
          apiRequest<{ items: IncomeTransaction[] }>(`/income?${params.toString()}`),
          apiRequest<{ totalOutstanding: number }>('/credit/outstanding'),
        ]);
        setItems(incomeRes.items);
        setTotalOutstanding(creditRes.totalOutstanding);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load income entries.');
    } finally {
      setLoading(false);
    }
  }, [tab, search, paymentMethod, dateFilter, mineOnly]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleTabSwitch = (nextTab: 'all' | 'credit') => {
    setTab(nextTab);
    if (nextTab === 'credit') {
      setSearchParams({ tab: 'credit' });
    } else {
      setSearchParams({});
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/income/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete income.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const visibleList = tab === 'credit' ? outstandingItems : items;
  const listTotalSales = visibleList.reduce((acc, i) => acc + i.amount, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Income &amp; Sales</h1>
          <p className="text-xs text-gray-500">
            Every purchase entry counts as 1 customer transaction
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingItem(null);
            setFormOpen(true);
          }}
          className="flex items-center justify-center gap-2 rounded-xl bg-green-800 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-green-900"
        >
          <Plus className="h-5 w-5" />
          Add Income
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-gray-200/70 p-1">
        <button
          type="button"
          onClick={() => handleTabSwitch('all')}
          className={`rounded-lg py-2 text-sm font-semibold transition ${
            tab === 'all'
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Income History
        </button>
        <button
          type="button"
          onClick={() => handleTabSwitch('credit')}
          className={`rounded-lg py-2 text-sm font-semibold transition ${
            tab === 'credit'
              ? 'bg-white text-orange-700 shadow-sm'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Pending Credit ({formatINR(totalOutstanding)})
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
            placeholder="Search by customer name or description..."
            className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-9 pr-3 text-sm focus:border-green-700 focus:bg-white focus:outline-none"
          />
        </div>

        {tab === 'all' && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700"
            >
              <option value="">All Methods</option>
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Credit">Credit</option>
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
        )}
      </div>

      {/* Summary strip */}
      <div className="flex items-center justify-between rounded-xl bg-white px-4 py-2.5 text-xs font-medium text-gray-600 shadow-sm">
        <span>
          Showing <strong>{visibleList.length}</strong>{' '}
          {tab === 'credit' ? 'pending credit entries' : 'customer purchases'}
        </span>
        <span>
          Total:{' '}
          <strong className="text-gray-900">
            {formatINR(tab === 'credit' ? totalOutstanding : listTotalSales)}
          </strong>
        </span>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 p-3.5 text-sm text-red-700">{error}</div>
      )}

      {/* List */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-2xl border border-gray-200 bg-white"
            />
          ))}
        </div>
      ) : visibleList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white py-10 text-center text-sm text-gray-500">
          {tab === 'credit'
            ? 'No pending customer credit balances.'
            : 'No income transactions match your filters.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleList.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-sm font-bold text-gray-900">
                      {item.customerName || 'Walk-in Customer'}
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        item.paymentMethod === 'Credit'
                          ? 'bg-orange-100 text-orange-700'
                          : 'bg-green-100 text-green-800'
                      }`}
                    >
                      {item.paymentMethod}
                    </span>
                    {item.paymentMethod === 'Credit' && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          item.paymentStatus === 'Paid'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-orange-50 text-orange-700'
                        }`}
                      >
                        {item.paymentStatus}
                      </span>
                    )}
                  </div>
                  {item.description && (
                    <p className="mt-0.5 text-xs text-gray-600">{item.description}</p>
                  )}
                  <p className="mt-1 text-[11px] text-gray-400">
                    {formatDateIN(item.transactionDate)} • {item.transactionTime} • by{' '}
                    {item.createdByName}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-base font-bold text-green-700">
                    {formatINR(item.amount)}
                  </p>
                  {item.paymentMethod === 'Credit' && item.outstanding > 0 && (
                    <p className="text-xs font-semibold text-orange-600">
                      Due: {formatINR(item.outstanding)}
                    </p>
                  )}
                </div>
              </div>

              {(item.paymentMethod === 'Credit' || isOwner) && (
                <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-2.5">
                  {item.paymentMethod === 'Credit' && (
                    <button
                      type="button"
                      onClick={() => setCreditTarget(item)}
                      className="flex items-center gap-1.5 rounded-lg bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700 hover:bg-orange-100"
                    >
                      <HandCoins className="h-3.5 w-3.5" />
                      {item.outstanding > 0 ? 'Record Payment' : 'Payment History'}
                    </button>
                  )}
                  {isOwner && (
                    <>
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
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <IncomeFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingItem(null);
        }}
        onSaved={loadData}
        initialData={editingItem}
      />

      <CreditPaymentModal
        open={Boolean(creditTarget)}
        income={creditTarget}
        onClose={() => setCreditTarget(null)}
        onPaid={loadData}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Income Entry"
        message={
          deleteTarget
            ? `Are you sure you want to delete the ₹${deleteTarget.amount} purchase entry${
                deleteTarget.customerName ? ` for ${deleteTarget.customerName}` : ''
              }? This will be recorded in the audit log.`
            : ''
        }
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
