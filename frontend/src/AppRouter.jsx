import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { ToastContainer } from './components/ui';
import { PwaManager } from './components/PwaManager';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import StudentsPage from './pages/StudentsPage';
import BillsPage from './pages/BillsPage';
import TransactionsPage from './pages/TransactionsPage';
import MonthlyReportPage from './pages/MonthlyReportPage';
import SettingsPage from './pages/SettingsPage';

export default function AppRouter() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950">
        <div className="text-sm text-slate-500 dark:text-slate-400">Memuat...</div>
      </div>
    );
  }

  return (
    <>
      <ToastContainer />
      <PwaManager />
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" /> : <LoginPage />} />
        <Route element={user ? <Layout /> : <Navigate to="/login" />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/mahasiswa" element={<StudentsPage />} />
          <Route path="/tagihan" element={<BillsPage />} />
          <Route path="/pemasukan" element={<TransactionsPage type="income" />} />
          <Route path="/pengeluaran" element={<TransactionsPage type="expense" />} />
          <Route path="/laporan-bulanan" element={<MonthlyReportPage />} />
          <Route path="/pengaturan" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </>
  );
}
