import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DailyClosingPage } from './pages/DailyClosingPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { IncomePage } from './pages/IncomePage';
import { LoginPage } from './pages/LoginPage';
import { MonthlyBillsPage } from './pages/MonthlyBillsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-100 text-sm font-medium text-gray-600">
        Loading Thangadurai Shop Manager...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function OwnerOnlyRoute({ children }: { children: React.ReactNode }) {
  const { isOwner } = useAuth();
  if (!isOwner) {
    return (
      <div className="rounded-2xl border border-orange-200 bg-orange-50 p-6 text-center">
        <h2 className="text-base font-bold text-orange-800">Owner Access Required</h2>
        <p className="mt-1 text-sm text-orange-700">
          This section is restricted to the shop owner.
        </p>
      </div>
    );
  }
  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="income" element={<IncomePage />} />
            <Route path="expenses" element={<ExpensesPage />} />
            <Route
              path="bills"
              element={
                <OwnerOnlyRoute>
                  <MonthlyBillsPage />
                </OwnerOnlyRoute>
              }
            />
            <Route
              path="reports"
              element={
                <OwnerOnlyRoute>
                  <ReportsPage />
                </OwnerOnlyRoute>
              }
            />
            <Route
              path="closing"
              element={
                <OwnerOnlyRoute>
                  <DailyClosingPage />
                </OwnerOnlyRoute>
              }
            />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
