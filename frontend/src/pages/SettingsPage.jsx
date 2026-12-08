import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast, PageHeader } from '../components/ui';
import { Settings, Key, Save, Loader2, AlertTriangle, Sun, Moon } from 'lucide-react';

export default function SettingsPage() {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const [settings, setSettings] = useState({});
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [pw, setPw] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });
  const [changingPw, setChangingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState({ text: '', type: '' });

  const fetchSettings = () => {
    api.settingsGet().then(setSettings).catch((e) => toast(e.message, 'error'));
  };

  useEffect(() => { fetchSettings(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const before = { ...settings };
      const res = await api.settingsUpdate(settings);
      const msg = (res && res.message) ? res.message : 'Pengaturan berhasil disimpan';
      toast(msg);
      setSavedMsg(msg);
      setTimeout(() => setSavedMsg(''), 8000);
      const affected = ['start_period', 'end_period', 'default_dues_amount'].some(k => String(before[k] ?? '') !== String(settings[k] ?? ''));
      if (affected) {
        fetchSettings();
      }
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePw = async (e) => {
    e.preventDefault();
    setPwMsg({ text: '', type: '' });
    if (pw.newPassword !== pw.confirmPassword) {
      toast('Konfirmasi password tidak sama', 'error');
      setPwMsg({ text: 'Konfirmasi password tidak sama', type: 'error' });
      return;
    }
    if (pw.newPassword.length < 6) {
      toast('Password baru minimal 6 karakter', 'error');
      setPwMsg({ text: 'Password baru minimal 6 karakter', type: 'error' });
      return;
    }
    setChangingPw(true);
    try {
      await api.changePassword(pw.oldPassword, pw.newPassword);
      toast('Password berhasil diubah');
      setPwMsg({ text: 'Password berhasil diubah', type: 'success' });
      setPw({ oldPassword: '', newPassword: '', confirmPassword: '' });
      setTimeout(() => setPwMsg({ text: '', type: '' }), 6000);
    } catch (err) {
      toast(err.message, 'error');
      setPwMsg({ text: err.message, type: 'error' });
    } finally {
      setChangingPw(false);
    }
  };

  const isSuper = user?.role === 'super_admin';

  const inputCls = "w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-xl px-4 py-2.5 text-sm mt-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all disabled:bg-slate-50 dark:disabled:bg-slate-800/50 disabled:text-slate-400 dark:disabled:text-slate-500";
  const labelCls = "text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider";

  return (
    <div className="space-y-6 max-w-2xl animate-card-in">
      <PageHeader title="Pengaturan" subtitle="Konfigurasi aplikasi kas kelas" />

      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 p-6 space-y-4">
        <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
          {theme === 'dark' ? <Moon size={18} className="text-amber-400" /> : <Sun size={18} className="text-amber-500" />}
          Tampilan Aplikasi
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold border transition-all ${
              theme === 'light'
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Sun size={16} /> Mode Terang (Light)
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold border transition-all ${
              theme === 'dark'
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Moon size={16} /> Mode Gelap (Dark)
          </button>
        </div>
      </div>

      <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 p-6 space-y-5">
        <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Settings size={18} className="text-indigo-500 dark:text-indigo-400" />
          Pengaturan Kelas
          {!isSuper && <span className="text-xs font-normal text-slate-400">(hanya Super Admin)</span>}
        </h2>

        {!isSuper && (
          <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-sm px-4 py-3.5 rounded-xl flex items-center gap-2.5">
            <AlertTriangle size={16} className="shrink-0" />
            Hanya Super Admin yang dapat mengubah pengaturan.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Nama Kelas</label>
            <input type="text" value={settings.class_name || ''} onChange={(e) => setSettings({ ...settings, class_name: e.target.value })} className={inputCls} disabled={!isSuper} />
          </div>
          <div>
            <label className={labelCls}>Tahun Akademik</label>
            <input type="text" value={settings.academic_year || ''} onChange={(e) => setSettings({ ...settings, academic_year: e.target.value })} className={inputCls} disabled={!isSuper} />
          </div>
          <div>
            <label className={labelCls}>Nominal Iuran Default (Rp)</label>
            <input type="number" min="0" value={settings.default_dues_amount ?? ''} onChange={(e) => setSettings({ ...settings, default_dues_amount: e.target.value })} className={inputCls} disabled={!isSuper} />
          </div>
          <div>
            <label className={labelCls}>Saldo Awal (Rp)</label>
            <input type="number" value={settings.opening_balance ?? ''} onChange={(e) => setSettings({ ...settings, opening_balance: e.target.value })} className={inputCls} disabled={!isSuper} />
          </div>
          <div>
            <label className={labelCls}>Periode Mulai (YYYY-MM)</label>
            <input type="text" placeholder="2026-09" value={settings.start_period || ''} onChange={(e) => setSettings({ ...settings, start_period: e.target.value })} className={inputCls} disabled={!isSuper} />
          </div>
          <div>
            <label className={labelCls}>Periode Akhir (YYYY-MM)</label>
            <input type="text" placeholder="2027-06" value={settings.end_period || ''} onChange={(e) => setSettings({ ...settings, end_period: e.target.value })} className={inputCls} disabled={!isSuper} />
          </div>
        </div>

        {isSuper && (
          <>
            <button type="submit" disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-500 to-violet-500 text-white rounded-xl text-sm font-semibold hover:shadow-lg hover:shadow-indigo-500/25 disabled:opacity-50 transition-all">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Simpan
            </button>
            {savedMsg && (
              <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 rounded-lg inline-block">{savedMsg}</p>
            )}
          </>
        )}
      </form>

      <form onSubmit={handleChangePw} className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 p-6 space-y-5">
        <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Key size={18} className="text-slate-500 dark:text-slate-400" /> Ganti Password
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Password Lama</label>
            <input type="password" required value={pw.oldPassword} onChange={(e) => setPw({ ...pw, oldPassword: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Password Baru</label>
            <input type="password" required value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Konfirmasi</label>
            <input type="password" required value={pw.confirmPassword} onChange={(e) => setPw({ ...pw, confirmPassword: e.target.value })} className={inputCls} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={changingPw}
            className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 dark:bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-slate-800 dark:hover:bg-indigo-700 hover:shadow-lg disabled:opacity-50 transition-all"
          >
            {changingPw ? <Loader2 size={16} className="animate-spin" /> : null}
            {changingPw ? 'Menyimpan...' : 'Ubah Password'}
          </button>
          {pwMsg.text && (
            <p className={`text-xs px-4 py-2.5 rounded-lg inline-block ${pwMsg.type === 'error' ? 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50' : 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50'}`}>
              {pwMsg.text}
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
