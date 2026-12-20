import React, { useCallback, useEffect, useState } from 'react';
import {
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { AuditLogItem, ExpenseRecord, IncomeTransaction, User } from '../types';
import { formatDateIN, formatINR } from '../utils/format';

export function SettingsPage() {
  const { user, isOwner, logout } = useAuth();

  // Change password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  // Staff recent activity (own entries)
  const [myIncomes, setMyIncomes] = useState<IncomeTransaction[]>([]);
  const [myExpenses, setMyExpenses] = useState<ExpenseRecord[]>([]);

  // Owner: staff management & audit logs
  const [users, setUsers] = useState<User[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newRole, setNewRole] = useState<'staff' | 'owner'>('staff');
  const [userSaving, setUserSaving] = useState(false);
  const [userError, setUserError] = useState('');

  const loadSettingsData = useCallback(async () => {
    try {
      const [incRes, expRes] = await Promise.all([
        apiRequest<{ items: IncomeTransaction[] }>('/income?mine=true&limit=5'),
        apiRequest<{ items: ExpenseRecord[] }>('/expenses?mine=true&limit=5'),
      ]);
      setMyIncomes(incRes.items);
      setMyExpenses(expRes.items);

      if (isOwner) {
        const [usersRes, auditRes] = await Promise.all([
          apiRequest<{ users: User[] }>('/users'),
          apiRequest<{ items: AuditLogItem[] }>('/audit?limit=25'),
        ]);
        setUsers(usersRes.users);
        setAuditLogs(auditRes.items);
      }
    } catch {
      // Errors handled silently for secondary panels
    }
  }, [isOwner]);

  useEffect(() => {
    loadSettingsData();
  }, [loadSettingsData]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg('');
    setPwError('');
    setPwSaving(true);
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setPwMsg('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setPwSaving(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserError('');
    setUserSaving(true);
    try {
      await apiRequest('/users', {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          username: newUsername.trim().toLowerCase(),
          phone: newPhone.trim(),
          password: newUserPassword,
          role: newRole,
        }),
      });
      setAddUserOpen(false);
      setNewName('');
      setNewUsername('');
      setNewPhone('');
      setNewUserPassword('');
      setNewRole('staff');
      loadSettingsData();
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Failed to create user.');
    } finally {
      setUserSaving(false);
    }
  };

  const toggleUserActive = async (target: User) => {
    const id = target._id || target.id;
    try {
      await apiRequest(`/users/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !target.isActive }),
      });
      loadSettingsData();
    } catch {
      // Ignore
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Profile &amp; Settings</h1>
        <p className="text-xs text-gray-500">
          Account management, activity &amp; shop administration
        </p>
      </div>

      {/* Account Card */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-gray-900">{user?.name}</h2>
            <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-green-900">
              {user?.role}
            </span>
          </div>
          <p className="text-xs text-gray-500">Username: {user?.username}</p>
        </div>

        <button
          type="button"
          onClick={logout}
          className="flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>

      {/* Change Password */}
      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-green-800" />
          <h2 className="text-sm font-bold text-gray-900">Change Password</h2>
        </div>

        {pwMsg && (
          <div className="mb-3 rounded-xl bg-green-50 px-3 py-2 text-xs text-green-800">
            {pwMsg}
          </div>
        )}
        {pwError && (
          <div className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
            {pwError}
          </div>
        )}

        <form onSubmit={handlePasswordChange} className="grid gap-3 sm:grid-cols-3">
          <input
            type="password"
            required
            placeholder="Current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="rounded-xl border border-gray-300 px-3 py-2.5 text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="New password (min 6 chars)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="rounded-xl border border-gray-300 px-3 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={pwSaving}
            className="rounded-xl bg-green-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-950 disabled:opacity-60"
          >
            {pwSaving ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>

      {/* My Recent Activity (for both Staff & Owner) */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <h2 className="mb-2 text-sm font-bold text-gray-900">
            My Recent Income Entries
          </h2>
          {myIncomes.length === 0 ? (
            <p className="text-xs text-gray-500">No income entries recorded yet.</p>
          ) : (
            <div className="divide-y divide-gray-100 text-xs">
              {myIncomes.map((i) => (
                <div key={i.id} className="flex justify-between py-2">
                  <span>
                    {i.customerName || 'Walk-in'} ({formatDateIN(i.transactionDate)})
                  </span>
                  <strong className="text-green-700">{formatINR(i.amount)}</strong>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <h2 className="mb-2 text-sm font-bold text-gray-900">
            My Recent Expense Entries
          </h2>
          {myExpenses.length === 0 ? (
            <p className="text-xs text-gray-500">No expense entries recorded yet.</p>
          ) : (
            <div className="divide-y divide-gray-100 text-xs">
              {myExpenses.map((e) => (
                <div key={e.id} className="flex justify-between py-2">
                  <span>
                    {e.category} ({formatDateIN(e.expenseDate)})
                  </span>
                  <strong className="text-red-600">{formatINR(e.amount)}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Owner-only Staff Management */}
      {isOwner && (
        <>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-green-800" />
                <h2 className="text-sm font-bold text-gray-900">
                  Staff &amp; User Accounts
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUserError('');
                  setAddUserOpen(true);
                }}
                className="flex items-center gap-1.5 rounded-xl bg-green-800 px-3 py-2 text-xs font-semibold text-white hover:bg-green-900"
              >
                <UserPlus className="h-4 w-4" />
                Add Staff
              </button>
            </div>

            <div className="divide-y divide-gray-100">
              {users.map((u) => {
                const uid = u._id || u.id;
                const isSelf = uid === user?.id;
                return (
                  <div
                    key={uid}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900">{u.name}</span>
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium capitalize text-gray-700">
                          {u.role}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            u.isActive
                              ? 'bg-green-100 text-green-800'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500">
                        @{u.username}
                        {u.phone ? ` • ${u.phone}` : ''}
                      </p>
                    </div>

                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => toggleUserActive(u)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                          u.isActive
                            ? 'border-red-200 text-red-600 hover:bg-red-50'
                            : 'border-green-200 text-green-800 hover:bg-green-50'
                        }`}
                      >
                        {u.isActive ? 'Disable' : 'Enable'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Owner Audit Logs */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-green-800" />
              <h2 className="text-sm font-bold text-gray-900">Recent Audit Log</h2>
            </div>

            {auditLogs.length === 0 ? (
              <p className="text-xs text-gray-500">No audit entries yet.</p>
            ) : (
              <div className="max-h-80 divide-y divide-gray-100 overflow-y-auto text-xs">
                {auditLogs.map((log) => (
                  <div key={log._id} className="py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-gray-900">
                        [{log.action}] {log.entityType}
                      </span>
                      <span className="text-gray-400">
                        {new Date(log.createdAt).toLocaleString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                        })}
                      </span>
                    </div>
                    <p className="mt-0.5 text-gray-700">{log.details}</p>
                    <p className="text-[11px] text-gray-400">
                      By {log.actorName} ({log.actorRole})
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Add User Modal */}
      <Modal
        open={addUserOpen}
        onClose={() => setAddUserOpen(false)}
        title="Create Shop User Account"
      >
        <form onSubmit={handleCreateUser} className="space-y-3.5">
          {userError && (
            <div className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
              {userError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Kumar"
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
              Username *
            </label>
            <input
              type="text"
              required
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="e.g. staff1"
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
              Phone (Optional)
            </label>
            <input
              type="text"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="10-digit mobile number"
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
              Password *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newUserPassword}
              onChange={(e) => setNewUserPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-gray-600">
              Role
            </label>
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as 'staff' | 'owner')}
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm"
            >
              <option value="staff">Staff</option>
              <option value="owner">Owner</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={userSaving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-800 px-4 py-3 text-sm font-semibold text-white hover:bg-green-900 disabled:opacity-60"
          >
            {userSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            {userSaving ? 'Creating...' : 'Create Account'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
