import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, TrendingUp, TrendingDown, FileBarChart,
  Settings, LogOut, Menu, X, IndianRupee, Sun, Moon
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ConfirmDialog } from './ui';
import { InstallAppButton } from './PwaManager';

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
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 768) {
        setMobileOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderSideContent = (isMobile = false) => (
    <>
      <div className="flex items-center justify-between gap-3 px-5 h-16 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <img src="/logo.png" alt="CASA" className="w-10 h-10 rounded-xl object-cover shadow-md ring-2 ring-white dark:ring-slate-800 shrink-0" />
          <div className="min-w-0">
            <p className="font-extrabold text-slate-900 dark:text-white leading-tight tracking-wide">CASA</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight truncate">{user?.role === 'super_admin' ? 'Super Admin' : 'Bendahara'}</p>
          </div>
        </div>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu"
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
          >
            <X size={20} />
          </button>
        )}
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => { if (isMobile) setMobileOpen(false); }}
            className={({ isActive }) =>
              `group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-all duration-200 ${
                isActive
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-semibold shadow-lg shadow-emerald-500/25'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white hover:translate-x-0.5'
              }`
            }
          >
            <item.icon size={18} className="shrink-0" />
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="px-3 py-4 border-t border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            if (isMobile) setMobileOpen(false);
            setConfirmLogout(true);
          }}
          className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400 w-full transition-all duration-200"
        >
          <LogOut size={18} className="shrink-0" />
          Keluar
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop sidebar */}
      <aside className={`hidden md:flex flex-col sticky top-0 h-screen shrink-0 bg-white dark:bg-slate-900 transition-all duration-200 border-r border-slate-200 dark:border-slate-800 ${desktopOpen ? 'w-64' : 'w-20'}`}>
        {desktopOpen ? renderSideContent(false) : (
          <div className="flex flex-col items-center h-full py-3">
            <img src="/logo.png" alt="CASA" className="w-10 h-10 rounded-xl object-cover mb-4 shadow-md ring-2 ring-white dark:ring-slate-800 shrink-0" />
            <nav className="flex-1 flex flex-col items-center gap-2 overflow-y-auto w-full px-2">
              {nav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  title={item.label}
                  className={({ isActive }) =>
                    `w-12 h-12 shrink-0 flex items-center justify-center rounded-xl transition-all duration-200 ${
                      isActive
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-500/25'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                    }`
                  }
                >
                  <item.icon size={20} />
                </NavLink>
              ))}
            </nav>
            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              title="Keluar"
              className="w-12 h-12 shrink-0 flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-500 dark:hover:text-rose-400 mt-2 transition-colors"
            >
              <LogOut size={20} />
            </button>
          </div>
        )}
      </aside>

      {/* Main */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between px-3 sm:px-4 h-14 sticky top-0 z-40 shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
              className="md:hidden text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 p-1.5 rounded-lg transition-colors"
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
            <button
              type="button"
              onClick={() => setDesktopOpen((v) => !v)}
              aria-label={desktopOpen ? 'Ciutkan sidebar' : 'Lebarkan sidebar'}
              className="hidden md:inline-flex text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 p-1.5 rounded-lg transition-colors"
            >
              <Menu size={20} />
            </button>
            <span className="md:hidden font-extrabold text-slate-900 dark:text-white tracking-wide text-sm">CASA</span>
            <span className="text-sm text-slate-500 dark:text-slate-400 hidden sm:block truncate">Halo, <span className="font-bold text-slate-900 dark:text-white">{user?.name}</span></span>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 shrink-0">
            <InstallAppButton />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              className="p-2 rounded-xl text-slate-600 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <span className="hidden sm:block text-xs font-medium bg-slate-100 dark:bg-slate-800 dark:text-slate-300 px-3 py-1.5 rounded-full">{new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          </div>
        </header>
        <main className="p-3 sm:p-4 md:p-6 flex-1">
          <Outlet />
        </main>
      </div>

      {/* Mobile drawer */}
      <div
        className={`md:hidden fixed inset-0 z-50 transition-opacity duration-200 ${mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
        aria-hidden={!mobileOpen}
      >
        <div
          className="absolute inset-0 bg-slate-900/40 dark:bg-black/60 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
        <aside
          className={`absolute left-0 top-0 bottom-0 w-72 max-w-[85vw] bg-white dark:bg-slate-900 flex flex-col shadow-2xl transition-transform duration-200 ease-out ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
        >
          {renderSideContent(true)}
        </aside>
      </div>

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
