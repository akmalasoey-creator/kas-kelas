import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, CheckCircle, AlertCircle, Info } from 'lucide-react';

// ---------- Modal ----------
export function Modal({ open, onClose, title, children, footer, width = 480 }) {
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div
        className="relative bg-white rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto animate-card-in"
        style={{ width: `min(${width}px, 95vw)` }}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-lg font-bold text-slate-900">{title}</h3>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors">
            <X size={20} />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-3 bg-slate-50/50 rounded-b-2xl">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

// ---------- Toast ----------
let toastListeners = [];
export const showToast = (text, type = 'success') => {
  toastListeners.forEach((fn) => fn(text, type));
};

export function Toast({ show, message, type = 'success' }) {
  if (!show) return null;
  const styles = {
    success: { bg: 'bg-emerald-600', icon: <CheckCircle size={16} />, ring: 'ring-emerald-200' },
    error:   { bg: 'bg-rose-600',     icon: <AlertCircle size={16} />, ring: 'ring-rose-200' },
    info:    { bg: 'bg-sky-600',      icon: <Info size={16} />,        ring: 'ring-sky-200' },
  };
  const s = styles[type] || styles.success;
  return createPortal(
    <div className="fixed top-4 right-4 z-[60] animate-card-in">
      <div className={`${s.bg} text-white px-5 py-3.5 rounded-xl shadow-lg ring-4 ${s.ring} text-sm font-medium flex items-center gap-2.5`}>
        {s.icon}
        {message}
      </div>
    </div>,
    document.body,
  );
}

export function ToastContainer() {
  const [msg, setMsg] = useState({ show: false, text: '', type: 'success' });
  const timer = useRef(null);

  React.useEffect(() => {
    const handler = (text, type = 'success') => {
      clearTimeout(timer.current);
      setMsg({ show: true, text, type });
      timer.current = setTimeout(() => setMsg((m) => ({ ...m, show: false })), 3500);
    };
    toastListeners.push(handler);
    return () => {
      toastListeners = toastListeners.filter((fn) => fn !== handler);
    };
  }, []);

  return <Toast show={msg.show} message={msg.text} type={msg.type} />;
}

export function useToast() {
  const toast = (text, type = 'success') => showToast(text, type);
  return {
    toast,
    el: null,
  };
}

// ---------- StatCard ----------
export function StatCard({ label, value, sub, icon, color = 'blue' }) {
  const styles = {
    blue:   { bg: 'from-sky-50 to-blue-50',    accent: 'from-sky-500 to-blue-500',    text: 'text-sky-700',     icon: 'bg-sky-500/10 text-sky-600' },
    green:  { bg: 'from-emerald-50 to-green-50', accent: 'from-emerald-500 to-teal-400', text: 'text-emerald-700', icon: 'bg-emerald-500/10 text-emerald-600' },
    red:    { bg: 'from-rose-50 to-red-50',     accent: 'from-rose-500 to-orange-500',  text: 'text-rose-700',    icon: 'bg-rose-500/10 text-rose-600' },
    yellow: { bg: 'from-amber-50 to-yellow-50', accent: 'from-amber-500 to-orange-400',  text: 'text-amber-700',   icon: 'bg-amber-500/10 text-amber-600' },
    purple: { bg: 'from-violet-50 to-purple-50', accent: 'from-violet-500 to-fuchsia-400', text: 'text-violet-700', icon: 'bg-violet-500/10 text-violet-600' },
  };
  const s = styles[color] || styles.blue;
  return (
    <div className={`bg-gradient-to-br ${s.bg} rounded-2xl p-5 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 border border-white/80`}>
      <div className="flex items-start justify-between">
        <div>
          <p className={`text-xs font-semibold tracking-wide uppercase ${s.text} opacity-70`}>{label}</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1.5">{value}</p>
          {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
        </div>
        {icon && <div className={`${s.icon} p-3 rounded-xl backdrop-blur-sm`}>{icon}</div>}
      </div>
    </div>
  );
}

// ---------- Badge ----------
export function Badge({ status }) {
  const map = {
    paid:     { cls: 'bg-emerald-100 text-emerald-700 ring-emerald-200', label: 'Lunas' },
    partial:  { cls: 'bg-amber-100 text-amber-700 ring-amber-200', label: 'Cicilan' },
    unpaid:   { cls: 'bg-rose-100 text-rose-700 ring-rose-200', label: 'Belum Bayar' },
    active:   { cls: 'bg-emerald-100 text-emerald-700 ring-emerald-200', label: 'Aktif' },
    inactive: { cls: 'bg-slate-100 text-slate-500 ring-slate-200', label: 'Nonaktif' },
    valid:    { cls: 'bg-sky-100 text-sky-700 ring-sky-200', label: 'Valid' },
    void:     { cls: 'bg-rose-100 text-rose-700 ring-rose-200', label: 'Dibatalkan' },
    income:   { cls: 'bg-emerald-100 text-emerald-700 ring-emerald-200', label: 'Masuk' },
    expense:  { cls: 'bg-rose-100 text-rose-700 ring-rose-200', label: 'Keluar' },
  };
  const entry = map[status] || { cls: 'bg-slate-100 text-slate-600 ring-slate-200', label: status };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ring-1 ring-inset ${entry.cls}`}>
      {entry.label}
    </span>
  );
}

// ---------- ConfirmDialog ----------
export function ConfirmDialog({ open, onClose, onConfirm, title = 'Konfirmasi', message, confirmLabel = 'Ya, lanjut', danger = true }) {
  const confirmBg = danger ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-200' : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200';
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors text-slate-700">
            Batal
          </button>
          <button onClick={onConfirm} className={`px-4 py-2 text-sm font-medium text-white rounded-xl transition-all shadow-md ${confirmBg}`}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-600 leading-relaxed">{message}</p>
    </Modal>
  );
}

// ---------- Skeleton ----------
export function Skeleton({ className = 'h-4 bg-slate-200 rounded-lg' }) {
  return <div className={`animate-pulse ${className}`} />;
}

// ---------- PageHeader ----------
export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

// ---------- Input helper ----------
export function formatRupiah(n) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n || 0);
}

export function formatDate(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const months = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

export function compareNim(nimA, nimB) {
  return String(nimA ?? '').localeCompare(String(nimB ?? ''), undefined, { numeric: true, sensitivity: 'base' });
}
