// API client for Google Apps Script backend
const BASE_URL = 'https://script.google.com/macros/s/AKfycbzS8jIODG20I_s5GIVj6vp0hyNvszmVhOcHAYDw5GlK6AeJ-2aAaEhzQpr0Ik6o-HLW/exec';

export async function apiCall(action, payload = {}, token = null) {
  const body = JSON.stringify({
    action,
    token: token || localStorage.getItem('token') || null,
    payload,
  });

  const res = await fetch(BASE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body,
  });

  const data = await res.json();
  if (!data.success) {
    const errMap = {
      FORBIDDEN: 'Akses ditolak (hanya Super Admin)',
      NOT_FOUND: 'Data tidak ditemukan',
      INVALID_INPUT: 'Input tidak valid',
      DUPLICATE_NIM: 'NIM sudah terdaftar',
      ALREADY_VOID: 'Transaksi sudah dibatalkan',
      VOIDED: 'Transaksi yang sudah dibatalkan tidak bisa diubah',
    };
    const msg = data.message || errMap[data.error] || data.error || 'Terjadi kesalahan';
    const err = new Error(msg);
    err.code = data.error;
    throw err;
  }
  return data.data;
}

export const api = {
  // AUTH
  login: (username, password) => apiCall('auth.login', { username, password }),
  logout: (token) => apiCall('auth.logout', { token }),
  me: () => apiCall('auth.me'),
  changePassword: (oldPassword, newPassword) =>
    apiCall('auth.changePassword', { oldPassword, newPassword }),

  // DASHBOARD
  dashboard: () => apiCall('dashboard.summary'),

  // STUDENTS
  studentsList: (filters = {}) => apiCall('students.list', filters),
  studentsCreate: (payload) => apiCall('students.create', payload),
  studentsUpdate: (payload) => apiCall('students.update', payload),
  studentsSetStatus: (payload) => apiCall('students.setStatus', payload),
  studentsImport: (payload) => apiCall('students.import', payload),
  studentsDelete: (payload) => apiCall('students.delete', payload),
  adminWipeStudents: () => apiCall('admin.wipeStudents'),

  // BILLS
  billsGenerate: (payload) => apiCall('bills.generate', payload),
  billsList: (filters = {}) => apiCall('bills.list', filters),
  billsUpdate: (payload) => apiCall('bills.update', payload),
  billsPreviewPay: (payload) => apiCall('bills.previewPay', payload),
  billsPay: (payload) => apiCall('bills.pay', payload),
  billsHistory: (payload) => apiCall('bills.history', payload),
  billsGenerateActive: (payload) => apiCall('bills.generateActive', payload),
  billsMatrix: (filters = {}) => apiCall('bills.matrix', filters),
  billsDelete: (payload) => apiCall('bills.delete', payload),
  adminWipeBills: () => apiCall('admin.wipeBills'),

  // TRANSACTIONS
  transactionsList: (filters = {}) => apiCall('transactions.list', filters),
  transactionsCreate: (payload) => apiCall('transactions.create', payload),
  transactionsUpdate: (payload) => apiCall('transactions.update', payload),
  transactionsVoid: (payload) => apiCall('transactions.void', payload),

  // REPORTS
  reportIncome: (payload) => apiCall('reports.income', payload),
  reportExpense: (payload) => apiCall('reports.expense', payload),
  reportMonthly: (payload) => apiCall('reports.monthly', payload),

  // SETTINGS
  settingsGet: () => apiCall('settings.get'),
  settingsUpdate: (payload) => apiCall('settings.update', payload),
};
