import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useToast, Modal, PageHeader, compareNim } from '../components/ui';
import { FileBarChart, Grid3x3, Download, Trash2, Plus, Printer, CreditCard, Loader2 } from 'lucide-react';

const STATUS_STYLE = {
  paid:    { cls: 'bg-emerald-100 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30', label: 'Lunas' },
  partial: { cls: 'bg-amber-100 text-amber-700 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30', label: 'Cicilan' },
  unpaid:  { cls: 'bg-rose-100 text-rose-700 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30', label: 'Belum Bayar' },
};

export default function BillsPage() {
  const { toast } = useToast();
  const [tab, setTab] = useState('list');
  const [bills, setBills] = useState([]);
  const [students, setStudents] = useState([]);
  const [period, setPeriod] = useState('');
  const [paying, setPaying] = useState(null);
  const [preview, setPreview] = useState(null);
  const [payBusy, setPayBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activePeriods, setActivePeriods] = useState([]);
  const [matrix, setMatrix] = useState({ periods: [], rows: [] });
  const [matrixLoading, setMatrixLoading] = useState(false);
  const [matrixStatus, setMatrixStatus] = useState('');
  const [editing, setEditing] = useState(null);
  const fmt = (n) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

  useEffect(() => {
    api.studentsList().then(setStudents);
    api.settingsGet().then((s) => {
      try {
        const gp = s.generated_periods ? JSON.parse(s.generated_periods) : [];
        setActivePeriods(Array.isArray(gp) ? gp : []);
      } catch (_) {
        setActivePeriods([]);
      }
    });
  }, []);

  const fetchBills = (p) => {
    setLoading(true);
    api.billsList(p ? { period: p } : {})
      .then((data) => {
        const sorted = [...(data || [])].sort((a, b) => {
          const periodCmp = String(a.period ?? '').localeCompare(String(b.period ?? ''));
          if (periodCmp !== 0) return periodCmp;
          const nimCmp = compareNim(a.student_nim, b.student_nim);
          if (nimCmp !== 0) return nimCmp;
          return String(a.student_name ?? '').localeCompare(String(b.student_name ?? ''));
        });
        setBills(sorted);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchBills(period); }, [period]);

  const fetchMatrix = (p) => {
    setMatrixLoading(true);
    api.billsMatrix(p ? { period: p } : {})
      .then((d) => {
        const rows = [...(d?.rows || [])].sort((a, b) => {
          const nimCmp = compareNim(a.nim, b.nim);
          if (nimCmp !== 0) return nimCmp;
          return String(a.name ?? '').localeCompare(String(b.name ?? ''));
        });
        setMatrix({ ...d, rows });
      })
      .catch(() => {})
      .finally(() => setMatrixLoading(false));
  };

  useEffect(() => {
    if (tab === 'matrix') fetchMatrix(period);
  }, [tab, period]);

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const res = await api.billsGenerate({});
      if (res && Array.isArray(res.periods)) setActivePeriods(res.periods);
      setPeriod('');
      fetchBills('');
      if (tab === 'matrix') fetchMatrix('');
      toast('Tagihan berhasil digenerate');
    } catch (e) { toast(e.message, 'error'); }
    finally { setLoading(false); }
  };

  const handleGenerateActive = async () => {
    setLoading(true);
    try {
      const res = await api.billsGenerateActive({});
      if (res && Array.isArray(res.periods)) setActivePeriods(res.periods);
      setPeriod('');
      fetchBills('');
      if (tab === 'matrix') fetchMatrix('');
      toast(`Periode aktif: +${res.created} baru, ${res.skipped} sudah ada`);
    } catch (e) { toast(e.message, 'error'); }
    finally { setLoading(false); }
  };

  const handleDeleteAll = async () => {
    if (!window.confirm('Yakin hapus SEMUA tagihan iuran? Aksi ini tidak bisa dibatalkan.')) return;
    setLoading(true);
    try {
      let removedCount = null;
      try {
        const res = await api.billsDelete({ all: true });
        removedCount = res.removed;
      } catch (_) {
        const res2 = await api.adminWipeBills();
        removedCount = res2?.removed;
      }
      toast(`Hapus ${removedCount ?? '?'} tagihan lama berhasil`);
      setActivePeriods([]);
      setPeriod('');
      fetchBills('');
      if (tab === 'matrix') fetchMatrix('');
    } catch (e) { toast('Gagal hapus: ' + e.message, 'error'); }
    finally { setLoading(false); }
  };

  const openPay = (bill) => {
    const remaining = Math.max(0, (parseFloat(bill.amount_due) || 0) - (parseFloat(bill.amount_paid) || 0));
    setPaying({
      ...bill,
      amount: bill.amount ?? (remaining > 0 ? String(remaining) : ''),
      date: bill.date || new Date().toISOString().slice(0, 10),
      description: bill.description || '',
    });
    setPreview(null);
  };

  const closePay = () => {
    if (payBusy) return;
    setPaying(null);
    setPreview(null);
  };

  const doPreview = async () => {
    const amt = parseInt(paying?.amount, 10);
    if (!amt || amt <= 0) {
      toast('Masukkan nominal pembayaran yang valid', 'error');
      return;
    }
    setPayBusy(true);
    try {
      const p = await api.billsPreviewPay({
        student_id: paying.student_id,
        amount: amt,
        target_period: paying.period,
      });
      setPreview(p);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setPayBusy(false);
    }
  };

  const doPay = async (e) => {
    if (e) e.preventDefault();
    const amt = parseInt(paying?.amount, 10);
    if (!amt || amt <= 0) {
      toast('Masukkan nominal pembayaran yang valid', 'error');
      return;
    }
    setPayBusy(true);
    try {
      await api.billsPay({
        student_id: paying.student_id,
        amount: amt,
        target_period: paying.period,
        date: paying.date || new Date().toISOString().slice(0, 10),
        description: paying.description,
      });
      toast('Pembayaran berhasil disimpan');
      setPaying(null);
      setPreview(null);
      fetchBills(period);
      if (tab === 'matrix') fetchMatrix(period);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setPayBusy(false);
    }
  };

  const startEdit = (bill) => {
    setEditing({ id: bill.id, period: bill.period, value: bill.amount_due });
  };

  const saveEdit = async (bill) => {
    const val = parseInt(editing.value, 10);
    if (isNaN(val) || val < 0) {
      toast('Nominal tidak valid', 'error');
      return;
    }
    try {
      await api.billsUpdate({ id: bill.id, amount_due: val });
      toast('Tagihan diperbarui');
      setEditing(null);
      fetchBills(period);
      if (tab === 'matrix') fetchMatrix(period);
    } catch (e) { toast(e.message, 'error'); }
  };

  const exportMatrixCsv = () => {
    const headers = ['NIM', 'Nama', ...matrix.periods.map((p) => p + '_status'), ...matrix.periods.map((p) => p + '_due'), ...matrix.periods.map((p) => p + '_paid')];
    const lines = [headers.join(',')];
    matrix.rows.forEach((row) => {
      const cells = matrix.periods.map((p) => row.cells[p]);
      const rowLine = [
        row.nim, row.name,
        ...cells.map((c) => (c ? c.status : 'none')),
        ...cells.map((c) => (c ? c.amount_due : '')),
        ...cells.map((c) => (c ? c.amount_paid : ''))
      ];
      lines.push(rowLine.map((v) => `"${v}"`).join(','));
    });
    const csv = lines.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `matriks-tagihan-${matrix.periods.length ? 'all' : ''}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Matriks diekspor ke CSV');
  };

  const exportListCsv = () => {
    const headers = ['ID', 'Mahasiswa', 'NIM', 'Periode', 'Tagihan', 'Terbayar', 'Sisa', 'Status'];
    const lines = [headers.join(',')];
    bills.forEach((b) => {
      const sisa = Math.max(0, (parseFloat(b.amount_due) || 0) - (parseFloat(b.amount_paid) || 0));
      lines.push(
        [b.id, b.student_name || '', b.student_nim || '', b.period || '', b.amount_due ?? '', b.amount_paid ?? '', sisa, b.status || '']
          .map((v) => `"${v}"`).join(',')
      );
    });
    const csv = lines.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tagihan-${period || 'semua'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Daftar tagihan diekspor ke CSV');
  };

  if (loading) return <p className="text-sm text-slate-500 dark:text-slate-400">Memuat tagihan...</p>;

  // ===== TAB DAFTAR =====
  const ListTable = (
    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-x-auto">
      <table className="w-full min-w-[48rem] text-sm">
        <thead>
          <tr className="border-b border-slate-100 dark:border-slate-800">
            <th className="px-4 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Mahasiswa</th>
            <th className="px-4 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">NIM</th>
            <th className="px-4 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Periode</th>
            <th className="px-4 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Tagihan</th>
            <th className="px-4 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Terbayar</th>
            <th className="px-4 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Sisa</th>
            <th className="px-4 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Status</th>
            <th className="px-4 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50 dark:divide-slate-800/80">
          {bills.map((b) => (
            <tr key={b.id} className="table-row">
              <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-slate-100">{b.student_name || '-'}</td>
              <td className="px-4 py-3.5 font-mono text-xs text-slate-500 dark:text-slate-400">{b.student_nim || '-'}</td>
              <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">{b.period}</td>
              <td className="px-4 py-3.5 text-right">
                {editing && editing.id === b.id ? (
                  <div className="flex items-center justify-end gap-1.5">
                    <input
                      type="number" min="0" value={editing.value}
                      onChange={(e) => setEditing({ ...editing, value: e.target.value })}
                      className="w-28 border border-indigo-300 dark:border-indigo-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg px-2.5 py-1.5 text-right text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      autoFocus
                    />
                    <button onClick={() => saveEdit(b)} className="text-xs font-semibold px-3 py-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors">Simpan</button>
                    <button onClick={() => setEditing(null)} className="text-xs font-semibold px-3 py-1.5 border border-slate-200 dark:border-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">Batal</button>
                  </div>
                ) : (
                  <span className="flex items-center justify-end gap-2">
                    <span className="font-medium text-slate-900 dark:text-slate-100">{fmt(b.amount_due)}</span>
                    <button onClick={() => startEdit(b)} className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300">Edit</button>
                  </span>
                )}
              </td>
              <td className="px-4 py-3.5 text-right text-emerald-600 dark:text-emerald-400 font-medium">{fmt(b.amount_paid)}</td>
              <td className="px-4 py-3.5 text-right text-slate-600 dark:text-slate-300 font-medium">{fmt(Math.max(0, b.amount_due - b.amount_paid))}</td>
              <td className="px-4 py-3.5">
                <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ring-1 ring-inset ${STATUS_STYLE[b.status]?.cls || STATUS_STYLE.unpaid.cls}`}>
                  {STATUS_STYLE[b.status]?.label || b.status}
                </span>
              </td>
              <td className="px-4 py-3.5 text-right">
                {b.status !== 'paid' && (
                  <button onClick={() => openPay(b)}
                    className="text-xs font-semibold px-3 py-1.5 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 rounded-lg transition-colors">
                    Cicil
                  </button>
                )}
              </td>
            </tr>
          ))}
          {bills.length === 0 && (
            <tr>
              <td colSpan={8} className="px-4 py-12 text-center text-slate-400 text-sm">
                <CreditCard size={32} className="mx-auto mb-2 opacity-30" />
                Belum ada tagihan. Klik "Generate Tagihan" atau "+ Periode Aktif".
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  // ===== TAB MATRIKS =====
  const visibleRows = matrixStatus
    ? matrix.rows.filter((row) =>
        matrix.periods.some((p) => {
          const c = row.cells[p];
          return c && c.status === matrixStatus;
        })
      )
    : matrix.rows;

  const MatrixTable = (
    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-x-auto">
      <div className="p-4 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between flex-wrap gap-3 no-print">
        <span className="text-slate-500 dark:text-slate-400">Klik sel yang sudah punya tagihan untuk membuka cicilan. Sel kosong = belum dibuat.</span>
        <div className="flex items-center gap-2">
          <select
            value={matrixStatus}
            onChange={(e) => setMatrixStatus(e.target.value)}
            className="border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">Semua Status</option>
            <option value="unpaid">Belum Bayar</option>
            <option value="partial">Cicilan</option>
            <option value="paid">Lunas</option>
          </select>
          <button
            onClick={exportMatrixCsv}
            disabled={!matrix.rows.length}
            className="px-4 py-2 text-xs font-semibold bg-slate-800 dark:bg-slate-700 text-white rounded-lg hover:bg-slate-700 dark:hover:bg-slate-600 disabled:opacity-40 transition-colors"
          >
            <Download size={13} className="inline mr-1.5" />Export CSV
          </button>
        </div>
      </div>
      {matrixLoading ? (
        <p className="px-4 py-6 text-sm text-slate-400 text-center">Memuat matriks...</p>
      ) : (
        <table className="w-full min-w-[40rem] text-sm">
          <thead>
            <tr className="border-b border-slate-100 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10">
              <th className="px-4 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 min-w-[10rem]">Mahasiswa</th>
              <th className="px-4 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">NIM</th>
              {matrix.periods.map((p) => (
                <th key={p} className="px-4 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 min-w-[7rem]">
                  {p}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50 dark:divide-slate-800/80">
            {visibleRows.map((row) => (
              <tr key={row.student_id} className="table-row">
                <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-slate-100">{row.name || '-'}</td>
                <td className="px-4 py-3.5 font-mono text-xs text-slate-500 dark:text-slate-400">{row.nim || '-'}</td>
                {matrix.periods.map((p) => {
                  const cell = row.cells[p];
                  if (!cell) {
                    return <td key={p} className="px-4 py-3.5 text-right text-slate-300 dark:text-slate-600">—</td>;
                  }
                  const remaining = Math.max(0, cell.amount_due - cell.amount_paid);
                  return (
                    <td key={p} className="px-4 py-3.5 text-right">
                      {cell.status !== 'paid' ? (
                        <button
                          onClick={() => openPay({ ...cell, period: p, student_id: row.student_id, student_name: row.name, student_nim: row.nim, amount: remaining })}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold ring-1 ring-inset hover:ring-2 transition-all ${STATUS_STYLE[cell.status]?.cls || STATUS_STYLE.unpaid.cls}`}
                          title={`Sisa ${fmt(remaining)} — klik untuk cicil`}
                        >
                          {fmt(cell.amount_paid)} / {fmt(cell.amount_due)}
                        </button>
                      ) : (
                        <span className={`inline-flex items-center px-2.5 py-1.5 rounded-lg text-xs font-semibold ring-1 ring-inset ${STATUS_STYLE.paid.cls}`}>Lunas</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
            {visibleRows.length === 0 && (
              <tr>
                <td colSpan={2 + matrix.periods.length} className="px-4 py-10 text-center text-slate-400 text-sm">
                  {matrixStatus ? 'Tidak ada mahasiswa dengan status ini.' : 'Belum ada mahasiswa aktif / tagihan.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </div>
  );

  const btnBase = "flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all disabled:opacity-50 w-full sm:w-auto";

  return (
    <div className="space-y-5 animate-card-in">
      <PageHeader title="Tagihan Iuran" subtitle={`${bills.length} tagihan tercatat`}>
        <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl p-1">
          <button
            onClick={() => setTab('list')}
            className={`flex items-center gap-2 px-4 py-1.5 text-sm rounded-lg transition-all ${tab === 'list' ? 'bg-white dark:bg-slate-900 shadow-md text-slate-900 dark:text-white font-semibold' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
          >
            <FileBarChart size={15} /> Daftar
          </button>
          <button
            onClick={() => setTab('matrix')}
            className={`flex items-center gap-2 px-4 py-1.5 text-sm rounded-lg transition-all ${tab === 'matrix' ? 'bg-white dark:bg-slate-900 shadow-md text-slate-900 dark:text-white font-semibold' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
          >
            <Grid3x3 size={15} /> Matriks
          </button>
        </div>
      </PageHeader>

      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 no-print">
        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all w-full sm:w-auto"
        >
          <option value="">Semua Periode</option>
          {activePeriods.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <button onClick={handleGenerate} disabled={loading}
          className={`${btnBase} bg-gradient-to-r from-indigo-500 to-blue-600 text-white shadow-md shadow-indigo-500/20 hover:shadow-lg`}>
          <Plus size={15} /> Generate Tagihan
        </button>
        <button onClick={handleGenerateActive} disabled={loading}
          className={`${btnBase} bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/20 hover:shadow-lg`}
          title="Buat tagihan hanya untuk periode aktif (start–end di Pengaturan)">
          <Plus size={15} /> Periode Aktif
        </button>
        {activePeriods.length === 0 && (
          <span className="text-xs text-amber-600 font-medium">
            Belum ada periode aktif. Atur Periode di menu Pengaturan lalu klik Generate.
          </span>
        )}
        {tab === 'list' && (
          <button onClick={exportListCsv} disabled={!bills.length}
            className={`${btnBase} bg-slate-700 text-white hover:bg-slate-800 shadow-md`}>
            <Download size={15} /> Export CSV
          </button>
        )}
        <button onClick={handleDeleteAll} disabled={loading}
          className={`${btnBase} bg-gradient-to-r from-rose-500 to-red-600 text-white shadow-md shadow-rose-500/20 hover:shadow-lg`}
          title="Hapus semua tagihan iuran dan alokasinya">
          <Trash2 size={15} /> Hapus Semua
        </button>
        {tab === 'matrix' && (
          <button onClick={() => window.print()}
            className={`${btnBase} bg-slate-700 text-white hover:bg-slate-800 shadow-md`}>
            <Printer size={15} /> Cetak / PDF
          </button>
        )}
      </div>

      {tab === 'list' ? ListTable : MatrixTable}

      {/* Pay modal */}
      <Modal
        open={!!paying}
        onClose={closePay}
        title={
          <span className="flex items-center gap-2">
            <CreditCard size={18} className="text-indigo-500 shrink-0" />
            <span>Bayar / Cicil — {paying?.student_name || paying?.student_nim}</span>
          </span>
        }
        width={520}
        footer={
          <>
            <button
              type="button"
              onClick={closePay}
              disabled={payBusy}
              className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-all"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={doPreview}
              disabled={payBusy}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-700 text-white rounded-xl text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 shadow-sm transition-all"
            >
              <FileBarChart size={15} /> Pratinjau
            </button>
            <button
              type="submit"
              form="bill-pay-form"
              disabled={payBusy || (preview && !preview.can_pay)}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl text-sm font-semibold hover:shadow-lg hover:shadow-emerald-500/25 disabled:opacity-50 transition-all"
            >
              {payBusy ? <Loader2 size={15} className="animate-spin" /> : null}
              {payBusy ? 'Menyimpan...' : 'Simpan'}
            </button>
          </>
        }
      >
        {paying && (() => {
          const due = parseFloat(paying.amount_due) || 0;
          const paid = parseFloat(paying.amount_paid) || 0;
          const remaining = Math.max(0, due - paid);
          return (
            <form id="bill-pay-form" onSubmit={doPay} className="space-y-4">
              <div className="bg-slate-50 dark:bg-slate-800/80 rounded-xl p-3.5 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <p className="text-slate-400 font-medium">Periode</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100 mt-0.5">{paying.period}</p>
                </div>
                <div>
                  <p className="text-slate-400 font-medium">Sudah Bayar</p>
                  <p className="font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">{fmt(paid)}</p>
                </div>
                <div>
                  <p className="text-slate-400 font-medium">Sisa Tagihan</p>
                  <p className="font-bold text-rose-600 dark:text-rose-400 mt-0.5">{fmt(remaining)}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Nominal cicilan</span>
                    {remaining > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPaying({ ...paying, amount: String(remaining) });
                          setPreview(null);
                        }}
                        className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300"
                      >
                        Lunasi ({fmt(remaining)})
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    autoFocus
                    required
                    min="1"
                    value={paying.amount || ''}
                    onChange={(e) => {
                      setPaying({ ...paying, amount: e.target.value });
                      setPreview(null);
                    }}
                    className="mt-1.5 w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Tanggal</span>
                  <input
                    type="date"
                    required
                    value={paying.date || ''}
                    onChange={(e) => setPaying({ ...paying, date: e.target.value })}
                    className="mt-1.5 w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Keterangan (opsional)</span>
                <input
                  type="text"
                  placeholder="Contoh: Transfer BCA / Tunai"
                  value={paying.description || ''}
                  onChange={(e) => setPaying({ ...paying, description: e.target.value })}
                  className="mt-1.5 w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
                />
              </label>

              {preview && (
                <div className="bg-slate-50 dark:bg-slate-800/80 rounded-xl p-3.5 text-sm space-y-1.5 border border-slate-200/70 dark:border-slate-700">
                  <p className="font-bold text-slate-700 dark:text-slate-200 text-xs uppercase tracking-wider">Pratinjau alokasi</p>
                  {preview.allocations.map((a, i) => (
                    <p key={i} className="text-slate-600 dark:text-slate-300 text-xs">• {a.period}: <span className="font-semibold text-slate-900 dark:text-white">{fmt(a.amount)}</span></p>
                  ))}
                  {preview.remaining_unallocated > 0 && (
                    <p className="text-rose-600 dark:text-rose-400 font-semibold text-xs">Sisa {fmt(preview.remaining_unallocated)} tidak dapat dialokasikan</p>
                  )}
                </div>
              )}
            </form>
          );
        })()}
      </Modal>
    </div>
  );
}
