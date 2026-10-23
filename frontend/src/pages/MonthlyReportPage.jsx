import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { StatCard, Badge, useToast, formatRupiah, Skeleton, Modal, formatDate, PageHeader } from '../components/ui';
import { Wallet, TrendingUp, TrendingDown, Clock, Receipt, FileText, CheckCircle, XCircle, AlertCircle } from 'lucide-react';

export default function MonthlyReportPage() {
  const [period, setPeriod] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [transOpen, setTransOpen] = useState(false);
  const [billOpen, setBillOpen] = useState(false);
  const { toast } = useToast();

  const periods = [];
  const now = new Date();
  for (let i = 0; i < 24; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const p = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    if (!periods.includes(p)) periods.push(p);
  }

  const fetch = () => {
    if (!period) return;
    setLoading(true);
    api.reportMonthly({ period })
      .then(setData)
      .catch((e) => toast(e.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { if (period) fetch(); }, [period]);

  if (loading) {
    return (
      <div className="space-y-4 animate-card-in">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  const bs = data?.bill_summary;

  return (
    <div className="space-y-6 animate-card-in">
      <PageHeader title="Laporan Bulanan" subtitle="Rekap keuangan per bulan">
        <select value={period} onChange={(e) => setPeriod(e.target.value)}
          className="border border-slate-200 rounded-xl px-4 py-2.5 bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all">
          <option value="">Pilih bulan…</option>
          {periods.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </PageHeader>

      {period && !data && <p className="text-sm text-slate-400">Pilih bulan untuk melihat rekap.</p>}

      {data && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Saldo Awal" value={formatRupiah(data.opening_balance)} icon={<Wallet size={22} />} color="blue" />
            <StatCard label="Total Masuk" value={formatRupiah(data.income)} icon={<TrendingUp size={22} />} color="green" />
            <StatCard label="Total Keluar" value={formatRupiah(data.expense)} icon={<TrendingDown size={22} />} color="red" />
            <StatCard label="Saldo Akhir" value={formatRupiah(data.closing_balance)} icon={<Wallet size={22} />} color="purple" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Tagihan Lunas" value={bs?.paid ?? 0} sub={'dari ' + (bs?.total ?? 0) + ' tagihan'} icon={<CheckCircle size={22} />} color="green" />
            <StatCard label="Cicilan Berjalan" value={bs?.partial ?? 0} icon={<Clock size={22} />} color="yellow" />
            <StatCard label="Belum Bayar" value={bs?.unpaid ?? 0} icon={<XCircle size={22} />} color="red" />
            <StatCard label="Terbayar Iuran" value={formatRupiah(bs?.total_paid)} sub={'dari ' + formatRupiah(bs?.total_due)} icon={<AlertCircle size={22} />} color="blue" />
          </div>

          <div className="flex gap-3 flex-wrap">
            <button onClick={() => setTransOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 border border-slate-200 rounded-xl text-sm font-semibold hover:bg-slate-50 hover:shadow-md transition-all text-slate-700">
              <Receipt size={16} /> Daftar Transaksi ({data.transactions?.length ?? 0})
            </button>
            <button onClick={() => setBillOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 border border-slate-200 rounded-xl text-sm font-semibold hover:bg-slate-50 hover:shadow-md transition-all text-slate-700">
              <FileText size={16} /> Rekap Tagihan
            </button>
          </div>

          <Modal open={transOpen} onClose={() => setTransOpen(false)} title={'Transaksi ' + period} width={640}>
            {data.transactions?.length === 0 ? <p className="text-sm text-slate-400">Tidak ada transaksi bulan ini.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[28rem] text-sm">
                  <thead>
                    <tr className="border-b border-slate-100">
                      <th className="px-3 py-2.5 text-left text-xs font-bold uppercase text-slate-500">Tgl</th>
                      <th className="px-3 py-2.5 text-left text-xs font-bold uppercase text-slate-500">Tipe</th>
                      <th className="px-3 py-2.5 text-left text-xs font-bold uppercase text-slate-500">Kategori</th>
                      <th className="px-3 py-2.5 text-right text-xs font-bold uppercase text-slate-500">Nominal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {data.transactions.map((t) => (
                      <tr key={t.id} className="table-row">
                        <td className="px-3 py-2.5 text-slate-600">{formatDate(t.date)}</td>
                        <td className="px-3 py-2.5"><Badge status={t.type} /></td>
                        <td className="px-3 py-2.5 text-slate-900 font-medium">{t.category}</td>
                        <td className={`px-3 py-2.5 text-right font-bold ${t.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {(t.type === 'income' ? '+' : '-') + ' ' + formatRupiah(t.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Modal>

          <Modal open={billOpen} onClose={() => setBillOpen(false)} title={'Rekap Tagihan ' + period} width={480}>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
                <div className="bg-emerald-50 rounded-xl p-4"><p className="text-2xl font-extrabold text-emerald-700">{bs?.paid}</p><p className="text-xs font-semibold text-slate-500 mt-1">Lunas</p></div>
                <div className="bg-amber-50 rounded-xl p-4"><p className="text-2xl font-extrabold text-amber-700">{bs?.partial}</p><p className="text-xs font-semibold text-slate-500 mt-1">Cicilan</p></div>
                <div className="bg-rose-50 rounded-xl p-4"><p className="text-2xl font-extrabold text-rose-700">{bs?.unpaid}</p><p className="text-xs font-semibold text-slate-500 mt-1">Belum</p></div>
              </div>
              <div className="space-y-2.5">
                <div className="flex justify-between text-sm px-4 py-3 bg-slate-50 rounded-xl"><span className="text-slate-600 font-medium">Total Tunggakan:</span><span className="font-bold text-slate-900">{formatRupiah(bs?.total_due)}</span></div>
                <div className="flex justify-between text-sm px-4 py-3 bg-emerald-50 rounded-xl"><span className="text-emerald-700 font-medium">Total Terbayar:</span><span className="font-bold text-emerald-700">{formatRupiah(bs?.total_paid)}</span></div>
              </div>
            </div>
          </Modal>
        </>
      )}
    </div>
  );
}
