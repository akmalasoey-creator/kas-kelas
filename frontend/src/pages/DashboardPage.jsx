import React, { useEffect, useState, useMemo } from 'react';
import { api } from '../api/client';
import { StatCard, Badge, useToast, formatRupiah, formatDate, Skeleton, PageHeader } from '../components/ui';
import { Receipt, TrendingUp, TrendingDown, Wallet, Clock } from 'lucide-react';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    Promise.all([
      api.dashboard(),
      api.transactionsList({ limit: 5 }),
    ])
      .then(([d, t]) => {
        setData(d);
        setRecent(Array.isArray(t) ? t : []);
      })
      .catch((e) => toast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-card-in">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
        <Skeleton className="h-40 rounded-2xl" />
      </div>
    );
  }

  if (!data) return <p className="text-slate-500 dark:text-slate-400">Gagal memuat data.</p>;

  return (
    <div className="space-y-6 animate-card-in">
      <PageHeader title="Dashboard" subtitle="Ringkasan kas kelas">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-4 py-2 rounded-full inline-flex items-center gap-1.5">
          <Clock size={14} /> {new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </span>
      </PageHeader>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Saldo Kas" value={formatRupiah(data.balance)} sub="Saldo terkini" icon={<Wallet size={22} />} color="green" />
        <StatCard label="Pemasukan Bulan Ini" value={formatRupiah(data.month_income)} icon={<TrendingUp size={22} />} color="blue" />
        <StatCard label="Pengeluaran Bulan Ini" value={formatRupiah(data.month_expense)} icon={<TrendingDown size={22} />} color="red" />
        <StatCard label="Tagihan Belum Lunas" value={data.unpaid_bills} sub="buku tagihan" icon={<Clock size={22} />} color="yellow" />
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 p-6">
        <h2 className="font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
          <Receipt size={18} className="text-indigo-500 dark:text-indigo-400" />
          5 Transaksi Terakhir
        </h2>
        {recent.length === 0 ? (
          <p className="text-sm text-slate-400">Belum ada transaksi.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recent.map((t) => (
              <div key={t.id} className="py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`p-2.5 rounded-xl shrink-0 ${t.type === 'income' ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400' : 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'}`}>
                    <Receipt size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{t.description || t.category}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{formatDate(t.date)} · {t.category}{t.student_name ? ` · ${t.student_name}` : ''}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-sm font-bold ${t.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {t.type === 'income' ? '+' : '-'} {formatRupiah(t.amount)}
                  </p>
                  <Badge status={t.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
