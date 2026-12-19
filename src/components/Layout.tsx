import { NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, Users, Layers, QrCode, BarChart3, LogOut } from 'lucide-react';
import { useAuth } from '../lib/auth';

const tabs = [
  { to: '/', label: 'الرئيسية', icon: LayoutDashboard, end: true },
  { to: '/scan', label: 'مسح', icon: QrCode, end: false },
  { to: '/students', label: 'الطلاب', icon: Users, end: true },
  { to: '/groups', label: 'المجموعات', icon: Layers, end: true },
  { to: '/reports', label: 'التقارير', icon: BarChart3, end: true },
];

export default function Layout() {
  const { profile, signOut } = useAuth();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="no-print sticky top-0 z-40 border-b border-gray-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <h1 className="text-xl font-extrabold text-brand-800">نظام الحضور</h1>
          <button
            onClick={signOut}
            className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-bold text-gray-500 hover:bg-gray-100"
          >
            <LogOut size={18} />
            خروج
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-40 pt-5 sm:pb-28">
        <Outlet />
      </main>

      <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white">
        <div className="mx-auto flex max-w-4xl">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-bold ${
                  isActive ? 'text-brand-700' : 'text-gray-400'
                }`
              }
            >
              <t.icon size={24} />
              {t.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
