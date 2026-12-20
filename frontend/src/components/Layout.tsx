import React from 'react';
import {
  BarChart3,
  Croissant,
  FileText,
  IndianRupee,
  LayoutDashboard,
  Receipt,
  Settings,
  UserCircle,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  ownerOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { to: '/income', label: 'Income', shortLabel: 'Income', icon: IndianRupee },
  { to: '/expenses', label: 'Expenses', shortLabel: 'Expenses', icon: Receipt },
  {
    to: '/bills',
    label: 'Monthly Bills',
    shortLabel: 'Bills',
    icon: FileText,
    ownerOnly: true,
  },
  {
    to: '/reports',
    label: 'Reports',
    shortLabel: 'Reports',
    icon: BarChart3,
    ownerOnly: true,
  },
];

export function Layout() {
  const { user, isOwner } = useAuth();
  const visibleItems = NAV_ITEMS.filter((item) => !item.ownerOnly || isOwner);

  return (
    <div className="min-h-screen bg-gray-100 md:flex">
      {/* Desktop compact left sidebar */}
      <aside className="hidden md:flex md:w-60 md:shrink-0 md:flex-col md:border-r md:border-gray-200 md:bg-white">
        <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-900 text-amber-200">
            <Croissant className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-gray-900">
              Thangadurai Bakery
            </p>
            <p className="truncate text-xs text-gray-500">Shop Manager</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-green-900 text-white shadow-sm'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`
                }
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-gray-100 p-3">
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                isActive
                  ? 'bg-green-50 font-semibold text-green-900'
                  : 'text-gray-700 hover:bg-gray-100'
              }`
            }
          >
            <UserCircle className="h-5 w-5 shrink-0 text-green-800" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user?.name}</p>
              <p className="truncate text-xs capitalize text-gray-500">
                {user?.role} • Settings
              </p>
            </div>
            <Settings className="h-4 w-4 text-gray-400" />
          </NavLink>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-gray-200 bg-green-900 px-4 py-3 text-white md:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-amber-200">
              <Croissant className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold leading-tight">Thangadurai Bakery</h1>
              <p className="text-[11px] text-green-100">Shop Manager</p>
            </div>
          </div>
          <NavLink
            to="/settings"
            className="flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/20"
          >
            <UserCircle className="h-4 w-4" />
            <span className="max-w-[90px] truncate">{user?.name}</span>
          </NavLink>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-4 md:px-6 md:pb-8 md:pt-6">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="safe-bottom fixed bottom-0 left-0 right-0 z-30 border-t border-gray-200 bg-white md:hidden"
        aria-label="Primary navigation"
      >
        <div
          className={`grid ${
            visibleItems.length === 5 ? 'grid-cols-5' : 'grid-cols-3'
          }`}
        >
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium ${
                    isActive ? 'text-green-900' : 'text-gray-500'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div
                      className={`rounded-full px-3 py-1 ${
                        isActive ? 'bg-green-100 text-green-900' : ''
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span>{item.shortLabel}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
