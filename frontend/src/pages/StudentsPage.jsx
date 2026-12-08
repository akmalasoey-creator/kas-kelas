import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ConfirmDialog, PageHeader, useToast, compareNim } from '../components/ui';
import { Users, Search, Plus, X, Trash2 } from 'lucide-react';

export default function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState('');
  const [newNim, setNewNim] = useState('');
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [wipeAll, setWipeAll] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { user } = useAuth();
  const isSuper = user?.role === 'super_admin';
  const { toast } = useToast();

  const fetchStudents = () => {
    api.studentsList({ search }).then((data) => {
      const sorted = [...(data || [])].sort((a, b) => {
        const nimCmp = compareNim(a.nim, b.nim);
        if (nimCmp !== 0) return nimCmp;
        return String(a.name ?? '').localeCompare(String(b.name ?? ''));
      });
      setStudents(sorted);
      setLoading(false);
    });
  };

  useEffect(() => { fetchStudents(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newNim || !newName) return;
    try {
      await api.studentsCreate({ nim: newNim, name: newName });
      toast('Mahasiswa ditambahkan');
      setNewNim('');
      setNewName('');
      fetchStudents();
    } catch (err) { toast(err.message, 'error'); }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      await api.studentsUpdate(editing);
      toast('Data diperbarui');
      setEditing(null);
      fetchStudents();
    } catch (err) { toast(err.message, 'error'); }
  };

  const handleSetStatus = async (id, status) => {
    try {
      await api.studentsSetStatus({ id, status });
      fetchStudents();
    } catch (err) { toast(err.message, 'error'); }
  };

  const handleDeleteOne = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.studentsDelete({ id: deleteTarget.id });
      toast('Mahasiswa dihapus');
      setDeleteTarget(null);
      fetchStudents();
    } catch (err) {
      toast(err.message, 'error');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleWipeAll = async () => {
    setDeleting(true);
    try {
      await api.adminWipeStudents();
      toast('Semua mahasiswa dihapus');
      setWipeAll(false);
      setStudents([]);
      fetchStudents();
    } catch (err) {
      toast(err.message, 'error');
      setWipeAll(false);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <p className="text-sm text-slate-500 dark:text-slate-400">Memuat data mahasiswa...</p>;

  return (
    <div className="space-y-6 animate-card-in">
      <PageHeader title="Daftar Mahasiswa" subtitle={`${students.length} mahasiswa terdaftar`}>
        {isSuper && (
          <button
            onClick={() => setWipeAll(true)}
            disabled={deleting || students.length === 0}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-rose-500 to-red-600 text-white rounded-xl text-sm font-semibold hover:shadow-lg hover:shadow-rose-500/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <Trash2 size={15} /> Hapus Semua
          </button>
        )}
      </PageHeader>

      {/* Search + Tambah */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 p-5 space-y-4">
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Cari NIM atau Nama..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
          />
        </div>
        <button
          onClick={fetchStudents}
          className="px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors shadow-md shadow-indigo-500/20"
        >
          Cari
        </button>
      </div>

      <form onSubmit={handleCreate} className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:items-center">
        <input
          value={newNim}
          onChange={(e) => setNewNim(e.target.value)}
          placeholder="NIM"
          className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-xl px-4 py-2.5 w-full sm:w-40 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
          required
        />
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Nama"
          className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-xl px-4 py-2.5 w-full sm:w-auto sm:flex-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
          required
        />
        <button className="flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl text-sm font-semibold hover:shadow-lg hover:shadow-emerald-500/25 transition-all w-full sm:w-auto">
          <Plus size={15} /> Tambah
        </button>
      </form>

      {/* Tabel */}
      <div className="overflow-x-auto bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800">
        <table className="w-full min-w-[36rem] text-sm">
          <thead>
            <tr className="border-b border-slate-100 dark:border-slate-800">
              <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">NIM</th>
              <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Nama</th>
              <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Status</th>
              <th className="px-5 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50 dark:divide-slate-800/80">
            {students.map((s) => (
              <tr key={s.id} className="table-row">
                <td className="px-5 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-400">{s.nim}</td>
                <td className="px-5 py-3.5">
                  {editing?.id === s.id ? (
                    <input
                      value={editing.name}
                      onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                      onBlur={handleUpdate}
                      className="border border-indigo-300 dark:border-indigo-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg px-3 py-1.5 w-full text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  ) : (
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{s.name}</span>
                  )}
                </td>
                <td className="px-5 py-3.5">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ring-1 ring-inset ${
                      s.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30'
                        : 'bg-slate-50 text-slate-500 ring-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700'
                    }`}
                  >
                    {s.status === 'active' ? 'Aktif' : 'Nonaktif'}
                  </span>
                </td>
                <td className="px-5 py-3.5 text-right whitespace-nowrap">
                  <button
                    onClick={() => setEditing({ id: s.id, nim: s.nim, name: s.name })}
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg px-2.5 py-1.5 transition-colors mr-1"
                  >
                    Ubah
                  </button>
                  <button
                    onClick={() => handleSetStatus(s.id, s.status === 'active' ? 'inactive' : 'active')}
                    className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded-lg px-2.5 py-1.5 transition-colors mr-1"
                  >
                    {s.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                  <button
                    onClick={() => setDeleteTarget(s)}
                    className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg px-2.5 py-1.5 transition-colors"
                  >
                    Hapus
                  </button>
                </td>
              </tr>
            ))}
            {students.length === 0 && (
              <tr>
                <td colSpan={4} className="px-5 py-10 text-center text-slate-400 text-sm">
                  <Users size={32} className="mx-auto mb-2 opacity-30" />
                  Belum ada mahasiswa. Tambahkan di atas.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteOne}
        title="Hapus mahasiswa?"
        message={
          deleteTarget
            ? `Yakin hapus "${deleteTarget.name}" (${deleteTarget.nim})? Tagihan dan riwayat pembayaran terkait ikut terhapus.`
            : ''
        }
        confirmLabel="Ya, Hapus"
      />

      <ConfirmDialog
        open={wipeAll}
        onClose={() => setWipeAll(false)}
        onConfirm={handleWipeAll}
        title="Hapus SEMUA mahasiswa?"
        message="Semua data mahasiswa, tagihan, dan riwayat pembayaran akan dihapus permanen. Aksi ini tidak bisa dibatalkan."
        confirmLabel="Ya, Hapus Semua"
      />
    </div>
  );
}
