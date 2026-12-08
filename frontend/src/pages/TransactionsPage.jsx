import React, { useEffect, useState, useCallback } from 'react';
import { api } from '../api/client';
import { Badge, Modal, ConfirmDialog, useToast, formatRupiah, formatDate, Skeleton, PageHeader } from '../components/ui';
import { Plus, Download, TrendingUp, TrendingDown } from 'lucide-react';

function useReport(type) {
  const [data, setData] = useState(null);
  const [filters, setFilters] = useState({ start_date: '', end_date: '', category: '' });
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ date: '', type, category: type === 'income' ? 'Donasi' : 'ATK', amount: '', description: '' });
  const [confirm, setConfirm] = useState(null);
  const { toast } = useToast();

  const fetchReport = useCallback(() => {
    setLoading(true);
    const payload = {};
    if (filters.start_date) payload.start_date = filters.start_date;
    if (filters.end_date) payload.end_date = filters.end_date;
    if (filters.category) payload.category = filters.category;
    const fn = type === 'income' ? api.reportIncome : api.reportExpense;
    fn(payload).then(setData).catch((e) => toast(e.message, 'error')).finally(() => setLoading(false));
  }, [filters, type]);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.date || !form.amount || parseFloat(form.amount) <= 0) return;
    try {
      await api.transactionsCreate({ date: form.date, type, category: form.category, amount: parseFloat(form.amount), description: form.description });
      toast('Transaksi berhasil dicatat');
      setShowForm(false);
      setForm({ date: '', type, category: type === 'income' ? 'Donasi' : 'ATK', amount: '', description: '' });
      fetchReport();
    } catch (err) { toast(err.message, 'error'); }
  };

  const handleVoid = async () => {
    try {
      await api.transactionsVoid({ id: confirm.id, reason: confirm.reason });
      toast('Transaksi dibatalkan');
      setConfirm(null);
      fetchReport();
    } catch (err) { toast(err.message, 'error'); setConfirm(null); }
  };

  const exportCSV = () => {
    if (!data?.transactions?.length) return;
    const rows = [['Tanggal', 'Kategori', 'Keterangan', 'Nominal', 'Status']];
    data.transactions.forEach((t) => rows.push([t.date, t.category, t.description, t.amount, t.status]));
    const csv = rows.map((r) => r.map((c) => '"' + String(c ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'laporan-' + type + '.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return { data, filters, setFilters, loading, showForm, setShowForm, form, setForm, handleCreate, confirm, setConfirm, handleVoid, exportCSV };
}

export default function TransactionsPage({ type }) {
  const { data, filters, setFilters, loading, showForm, setShowForm, form, setForm, handleCreate, confirm, setConfirm, handleVoid, exportCSV } = useReport(type);
  const isIncome = type === 'income';
  const title = isIncome ? 'Laporan Pemasukan' : 'Laporan Pengeluaran';
  const cats = isIncome ? ['Iuran', 'Donasi', 'Lain-lain'] : ['ATK', 'Konsumsi', 'Kegiatan', 'Transport', 'Lain-lain'];
  const total = data?.total || 0;
  const accent = isIncome ? 'text-emerald-600 bg-emerald-50' : 'text-rose-600 bg-rose-50';
  const accentBtn = isIncome ? 'from-emerald-500 to-teal-500' : 'from-rose-500 to-orange-500';

  return (
    <div className="space-y-5 animate-card-in">
      <PageHeader title={title} subtitle={`Total: ${formatRupiah(total)}`}>
        <button onClick={exportCSV} className="flex items-center gap-2 px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:shadow-md transition-all">
          <Download size={15} /> Export
        </button>
        {!isIncome && (
          <button onClick={() => setShowForm(true)} className={`flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r ${accentBtn} text-white rounded-xl text-sm font-semibold hover:shadow-lg transition-all`}>
            <Plus size={15} /> Tambah
          </button>
        )}
      </PageHeader>

      {/* Filter */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 p-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div>
          <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Dari Tanggal</label>
          <input type="date" value={filters.start_date} onChange={(e) => setFilters({ ...filters, start_date: e.target.value })}
            className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl px-3.5 py-2.5 text-sm mt-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all" />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Sampai Tanggal</label>
          <input type="date" value={filters.end_date} onChange={(e) => setFilters({ ...filters, end_date: e.target.value })}
            className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl px-3.5 py-2.5 text-sm mt-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all" />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Kategori</label>
          <select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}
            className="w-full border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm mt-1.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all">
            <option value="">Semua</option>
            {cats.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="flex items-end">
          <button onClick={exportCSV} className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 hover:shadow-md transition-all text-slate-700 dark:text-slate-200">
            <Download size={15} /> Unduh CSV
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-x-auto">
        {loading ? (
          <div className="p-4 space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
        ) : data?.transactions?.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-slate-400 text-sm">Belum ada transaksi {isIncome ? 'pemasukan' : 'pengeluaran'}.</p>
          </div>
        ) : (
          <table className="w-full min-w-[40rem] text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800">
                <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Tanggal</th>
                <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Kategori</th>
                <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Keterangan</th>
                <th className="px-5 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Nominal</th>
                <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Status</th>
                <th className="px-5 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800/80">
              {data?.transactions?.map((t) => (
                <tr key={t.id} className="table-row">
                  <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">{formatDate(t.date)}</td>
                  <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-slate-100">{t.category}</td>
                  <td className="px-5 py-3.5 max-w-[200px] truncate text-slate-600 dark:text-slate-300" title={t.description}>{t.description || '-'}</td>
                  <td className={`px-5 py-3.5 text-right font-bold ${isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {isIncome ? '+' : '-'} {formatRupiah(t.amount)}
                  </td>
                  <td className="px-5 py-3.5"><Badge status={t.status} /></td>
                  <td className="px-5 py-3.5 text-right">
                    {t.status === 'valid' && (
                      <button onClick={() => setConfirm({ id: t.id, reason: '' })}
                        className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg px-2.5 py-1.5 transition-colors">
                        Batalkan
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal open={showForm} onClose={() => setShowForm(false)} title="Tambah Pengeluaran" footer={
        <>
          <button onClick={() => setShowForm(false)} className="px-4 py-2.5 text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">Batal</button>
          <button onClick={handleCreate} className="px-4 py-2.5 text-sm font-semibold bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors">Simpan</button>
        </>
      }>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Tanggal</label>
            <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl px-3.5 py-2.5 text-sm mt-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400" />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Kategori</label>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm mt-1.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400">
              {cats.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Nominal (Rp)</label>
            <input type="number" min="1" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })}
              className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 text-sm mt-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400" placeholder="50000" />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Keterangan</label>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows="2"
              className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 text-sm mt-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400" placeholder="Keterangan opsional" />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={handleVoid}
        title="Batalkan Transaksi"
        message={
          <div className="space-y-2.5">
            <p className="text-slate-600 dark:text-slate-300 text-sm">Masukkan alasan pembatalan:</p>
            <input type="text" value={confirm?.reason || ''} onChange={(e) => setConfirm({ ...confirm, reason: e.target.value })}
              className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400" placeholder="Alasan..." />
          </div>
        }
        confirmLabel="Batalkan"
      />
    </div>
  );
}
