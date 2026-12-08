import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Wallet, Loader2, User, Lock, Sparkles, ChevronRight, Sun, Moon } from 'lucide-react';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 80);
    return () => clearTimeout(t);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username, password);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Login gagal');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-scene min-h-screen w-full relative overflow-hidden flex items-center justify-center p-4 bg-gradient-to-br from-sky-50 via-indigo-50 to-teal-50 dark:from-slate-950 dark:via-slate-900 dark:to-teal-950 transition-colors duration-300">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
        title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
        className="fixed top-4 right-4 z-20 p-2.5 rounded-xl bg-white/80 dark:bg-slate-800/80 backdrop-blur-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-amber-300 hover:bg-white dark:hover:bg-slate-800 shadow-sm transition-colors"
      >
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </button>
      {/* ===== Ambient background layers ===== */}
      {/* Aurora blobs — pastel lembut untuk bg terang */}
      <div className="absolute -top-32 -left-20 w-[32rem] h-[32rem] rounded-full blur-3xl opacity-50 pointer-events-none animate-aurora-a"
        style={{ background: 'radial-gradient(circle, rgba(129,140,248,0.35) 0%, transparent 70%)' }} />
      <div className="absolute -bottom-48 -right-24 w-[36rem] h-[36rem] rounded-full blur-3xl opacity-50 pointer-events-none animate-aurora-b"
        style={{ background: 'radial-gradient(circle, rgba(94,234,212,0.35) 0%, transparent 70%)' }} />
      <div className="absolute top-1/4 right-4 w-80 h-80 rounded-full blur-3xl opacity-50 pointer-events-none animate-aurora-c"
        style={{ background: 'radial-gradient(circle, rgba(251,146,60,0.25) 0%, transparent 70%)' }} />
      <div className="absolute bottom-1/4 -left-10 w-72 h-72 rounded-full blur-3xl opacity-40 pointer-events-none animate-aurora-a"
        style={{ background: 'radial-gradient(circle, rgba(56,189,248,0.30) 0%, transparent 70%)', animationDelay: '2s' }} />

      {/* Small sparkle dots — pastel untuk bg terang */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        <span className="star star-light" style={{ top: '12%', left: '18%' }} />
        <span className="star star-light" style={{ top: '24%', right: '14%', animationDelay: '0.7s' }} />
        <span className="star star-light" style={{ top: '68%', left: '8%', animationDelay: '1.4s' }} />
        <span className="star star-light" style={{ bottom: '10%', right: '22%', animationDelay: '0.3s' }} />
        <span className="star star-light" style={{ top: '48%', right: '8%', animationDelay: '1.9s' }} />
      </div>

      {/* ===== Glass card ===== */}
      <div
        className={`relative w-full max-w-3xl transition-all duration-700 ease-out ${
          mounted ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-4 scale-[0.98]'
        }`}
      >
        {/* Glow behind card */}
        <div className="absolute inset-0 rounded-none blur-2xl opacity-40 pointer-events-none"
          style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.25) 0%, rgba(45,212,191,0.25) 100%)' }} />

        <div className="relative bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-white/60 dark:border-slate-800 rounded-none shadow-2xl overflow-hidden">
          {/* Top accent line */}
          <div className="h-px w-full bg-gradient-to-r from-transparent via-indigo-400/80 to-transparent" />

          {/* Card light sweep berjalan */}
          <div className="card-sweep" />

          <div className="p-8 sm:p-10">
            {/* Logo + title */}
            <div className="flex flex-col items-center mb-8">
              <div className="relative">
                <div className="absolute -inset-2 rounded-3xl bg-gradient-to-br from-indigo-500/40 to-teal-400/40 blur-xl" />
                <img
                  src="/logo-casa.svg"
                  alt="CASA"
                  className="relative w-16 h-16 rounded-2xl object-cover shadow-xl ring-1 ring-white/20"
                />
              </div>
              <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900">
                <span className="bg-gradient-to-r from-indigo-600 via-sky-500 to-teal-500 bg-clip-text text-transparent">
                  CASA
                </span>
              </h1>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">Sistem Kas Kelas Digital</p>
            </div>

            {/* Error */}
            {error && (
              <div className="mb-5 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 rounded-lg px-3 py-2.5 animate-shake">
                <span className="mt-0.5 w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Username */}
              <label className="block group">
                <span className="text-[11px] uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Username</span>
                <div className="relative mt-2">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 group-focus-within:text-indigo-500 dark:group-focus-within:text-indigo-400 transition-colors pointer-events-none">
                    <User size={16} />
                  </div>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    autoComplete="username"
                    placeholder="super_admin"
                    className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500
                      focus:outline-none focus:border-indigo-400 focus:bg-white dark:focus:bg-slate-800
                      focus:ring-4 focus:ring-indigo-500/10 transition-all duration-200"
                  />
                </div>
              </label>

              {/* Password */}
              <label className="block group">
                <span className="text-[11px] uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Password</span>
                <div className="relative mt-2">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 group-focus-within:text-indigo-500 dark:group-focus-within:text-indigo-400 transition-colors pointer-events-none">
                    <Lock size={16} />
                  </div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500
                      focus:outline-none focus:border-indigo-400 focus:bg-white dark:focus:bg-slate-800
                      focus:ring-4 focus:ring-indigo-500/10 transition-all duration-200"
                  />
                </div>
              </label>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="group/btn relative w-full h-12 rounded-xl font-semibold text-sm text-white
                  bg-gradient-to-r from-indigo-500 via-sky-500 to-teal-400
                  hover:shadow-[0_10px_40px_-8px_rgba(99,102,241,0.7)] hover:brightness-110
                  active:scale-[0.99] transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed
                  flex items-center justify-center gap-2 overflow-hidden"
              >
                {/* Shimmer */}
                <span
                  className="absolute inset-0 -translate-x-full group-hover/btn:translate-x-full transition-transform duration-700 ease-out pointer-events-none"
                  style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.25), transparent)' }}
                />
                {loading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <>
                    <Sparkles size={14} />
                    <span>Masuk</span>
                    <ChevronRight size={14} className="opacity-70" />
                  </>
                )}
              </button>
            </form>

            {/* Footer */}
            <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Wallet size={12} className="text-teal-500" />
                Internal use only
              </span>
              <span className="text-slate-400">v1.0</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
