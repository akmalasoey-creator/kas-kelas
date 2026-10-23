import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, Receipt, TrendingUp, TrendingDown, FileBarChart,
  Settings, LogOut, Menu, X, IndianRupee
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ConfirmDialog } from './ui';

const nav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/mahasiswa', label: 'Mahasiswa', icon: Users },
  { to: '/tagihan', label: 'Tagihan Iuran', icon: IndianRupee },
  { to: '/pemasukan', label: 'Pemasukan', icon: TrendingUp },
  { to: '/pengeluaran', label: 'Pengeluaran', icon: TrendingDown },
  { to: '/laporan-bulanan', label: 'Laporan Bulanan', icon: FileBarChart },
  { to: '/pengaturan', label: 'Pengaturan', icon: Settings },
];

export default function Layout() {
  const [open, setOpen] = useState(true);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const SideContent = (
    <>
      <div className="flex items-center gap-3 px-5 h-16 border-b border-slate-200">
        <img src="/logo.png" alt="CASA" className="w-10 h-10 rounded-xl object-cover shadow-md ring-2 ring-white" />
        <div>
          <p className="font-extrabold text-slate-900 leading-tight tracking-wide">CASA</p>
          <p className="text-[11px] text-slate-500 leading-tight">{user?.role === 'super_admin' ? 'Super Admin' : 'Bendahara'}</p>
        </div>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              `group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-all duration-200 ${
                isActive
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-semibold shadow-lg shadow-emerald-500/25'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 hover:translate-x-0.5'
              }`
            }
          >
            <item.icon size={18} className="shrink-0" />
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="px-3 py-4 border-t border-slate-200">
        <button
          onClick={() => setConfirmLogout(true)}
          className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm text-slate-600 hover:bg-rose-50 hover:text-rose-600 w-full transition-all duration-200"
        >
          <LogOut size={18} />
          Keluar
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop sidebar */}
      <aside className={`hidden md:flex flex-col bg-white transition-all duration-200 border-r border-slate-200 ${open ? 'w-64' : 'w-20'}`}>
        {open ? SideContent : (
          <div className="flex flex-col items-center gap-2 py-4">
            <img src="/logo.png" alt="CASA" className="w-10 h-10 rounded-xl object-cover mb-4 shadow-md ring-2 ring-white" />
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={item.label}
                className={({ isActive }) =>
                  `w-12 h-12 flex items-center justify-center rounded-xl transition-all duration-200 ${
                    isActive
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-500/25'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <item.icon size={20} />
              </NavLink>
            ))}
            <button onClick={() => setConfirmLogout(true)} title="Keluar" className="w-12 h-12 flex items-center justify-center rounded-xl text-slate-500 hover:bg-rose-50 hover:text-rose-500 mt-4 transition-colors">
              <LogOut size={20} />
            </button>
          </div>
        )}
      </aside>

      {/* Main */}
      <div className="flex-1 min-w-0">
        <header className="bg-white/80 backdrop-blur-xl border-b border-slate-200/80 flex items-center justify-between px-3 sm:px-4 h-14 sticky top-0 z-40 shadow-sm">
          <div className="flex items-center gap-3">
            <button onClick={() => setOpen(!open)} className="md:hidden text-slate-500 hover:text-slate-900 p-1 rounded-lg transition-colors">
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
            <button onClick={() => setOpen(!open)} className="hidden md:block text-slate-500 hover:text-slate-900 p-1 rounded-lg transition-colors">
              <Menu size={20} />
            </button>
            <span className="text-sm text-slate-500 hidden sm:block">Halo, <span className="font-bold text-slate-900">{user?.name}</span></span>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <span className="hidden sm:block text-xs font-medium bg-slate-100 px-3 py-1.5 rounded-full">{new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          </div>
        </header>
        <main className="p-3 sm:p-4 md:p-6">
          <Outlet />
        </main>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="md:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 bg-white flex flex-col z-50 shadow-2xl">
            <div className="flex items-center justify-between pr-3">
              {SideContent}
            </div>
          </aside>
        </div>
      )}

      {/* Logout confirmation */}
      <ConfirmDialog
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={async () => {
          setConfirmLogout(false);
          await handleLogout();
        }}
        title="Keluar dari CASA?"
        message="Anda akan keluar dari sesi. Pastikan semua data sudah tersimpan."
        confirmLabel="Ya, Keluar"
      />
    </div>
  );
}
