/**
 * ============================================================
 * KAS KELAS - Google Apps Script Backend (Single File)
 * ============================================================
 * Stack: Google Apps Script Web App + Google Spreadsheet
 * Versi: 1.0
 * Zona Waktu: Asia/Jakarta
 *
 * CARA PAKAI:
 * 1. Buat Google Spreadsheet baru
 * 2. Buka Extensions > Apps Script
 * 3. Paste seluruh kode ini ke Code.gs
 * 4. Sesuaikan SPREADSHEET_ID di bagian CONFIG
 * 5. Deploy sebagai Web App (Execute as: Me, Access: Anyone)
 * 6. Jalankan fungsi setupAll() sekali untuk inisialisasi
 * ============================================================
 */

// ============================================================
// CONFIG - SESUAIKAN INI
// ============================================================
const CONFIG = {
  // GANTI INI dengan ID spreadsheet (diambil dari URL, bukan nama file)
  // Contoh URL: https://docs.google.com/spreadsheets/d/1AbC.../edit
  // ID = string panjang di tengah, contoh: '1AbC...xyz'
  SPREADSHEET_ID: '1TGZUD5l4vz-TCPeAX0p3hCZPribpGY7wY6bWAZ4NaPo', // <--- ID spreadsheet baru
  TIMEZONE: 'Asia/Jakarta',
  TOKEN_EXPIRY_HOURS: 12,
  MAX_LOGIN_ATTEMPTS: 5,
  LOGIN_LOCKOUT_MINUTES: 15,
  DEFAULT_DUES_AMOUNT: 20000,
  OPENING_BALANCE: 0
};

// Marker versi build — dipakai untuk verifikasi deploy (action: admin.deployInfo)
// Naikkan angka ini tiap kali mengubah kode agar tahu versi mana yang aktif di server.
const BUILD_MARKER = 'v6-sort-students-by-nim';

// ============================================================
// NAMA SHEET (PASTIKAN SAMA PERSIS HURUF BESAR/KECILNYA)
// ============================================================
const SHEET_NAMES = {
  USERS: 'Users',
  STUDENTS: 'Students',
  SETTINGS: 'Settings',
  BILLS: 'Bills',
  TRANSACTIONS: 'Transactions',
  PAYMENT_ALLOCATIONS: 'PaymentAllocations',
  AUDIT_LOG: 'AuditLog'
};

// ============================================================
// KOLOM SHEET (HEADER BARIS 1, PASTIKAN SAMA PERSIS)
// ============================================================
const COLUMNS = {
  // Sheet: Users
  USERS: {
    ID: 'id',
    USERNAME: 'username',
    NAME: 'name',
    PASSWORD_HASH: 'password_hash',
    SALT: 'salt',
    ROLE: 'role',
    IS_ACTIVE: 'is_active',
    CREATED_AT: 'created_at'
  },

  // Sheet: Students
  STUDENTS: {
    ID: 'id',
    NIM: 'nim',
    NAME: 'name',
    STATUS: 'status',
    CREATED_AT: 'created_at'
  },

  // Sheet: Settings
  SETTINGS: {
    KEY: 'key',
    VALUE: 'value'
  },

  // Sheet: Bills
  BILLS: {
    ID: 'id',
    STUDENT_ID: 'student_id',
    PERIOD: 'period',
    AMOUNT_DUE: 'amount_due',
    AMOUNT_PAID: 'amount_paid',
    STATUS: 'status',
    NOTE: 'note',
    CREATED_AT: 'created_at',
    UPDATED_AT: 'updated_at'
  },

  // Sheet: Transactions
  TRANSACTIONS: {
    ID: 'id',
    DATE: 'date',
    TYPE: 'type',
    CATEGORY: 'category',
    AMOUNT: 'amount',
    DESCRIPTION: 'description',
    STUDENT_ID: 'student_id',
    STATUS: 'status',
    VOID_REASON: 'void_reason',
    CREATED_BY: 'created_by',
    CREATED_AT: 'created_at'
  },

  // Sheet: PaymentAllocations
  PAYMENT_ALLOCATIONS: {
    ID: 'id',
    TRANSACTION_ID: 'transaction_id',
    BILL_ID: 'bill_id',
    AMOUNT: 'amount',
    CREATED_AT: 'created_at'
  },

  // Sheet: AuditLog
  AUDIT_LOG: {
    ID: 'id',
    TIMESTAMP: 'timestamp',
    USER_ID: 'user_id',
    ACTION: 'action',
    ENTITY: 'entity',
    ENTITY_ID: 'entity_id',
    DETAIL_JSON: 'detail_json'
  }
};

// ============================================================
// KATEGORI DEFAULT
// ============================================================
const CATEGORIES = {
  INCOME: ['Iuran', 'Donasi', 'Lain-lain'],
  EXPENSE: ['ATK', 'Konsumsi', 'Kegiatan', 'Transport', 'Lain-lain']
};

const ROLES = {
  SUPER_ADMIN: 'super_admin',
  BENDAHARA: 'bendahara'
};

const BILL_STATUS = {
  UNPAID: 'unpaid',
  PARTIAL: 'partial',
  PAID: 'paid'
};

const TRANSACTION_STATUS = {
  VALID: 'valid',
  VOID: 'void'
};

const TRANSACTION_TYPE = {
  INCOME: 'income',
  EXPENSE: 'expense'
};

// ============================================================
// ENTRY POINT: doGet & doPost
// ============================================================
function doGet(e) {
  return jsonResponse({ success: true, message: 'Kas Kelas API is running' });
}

function doPost(e) {
  try {
    let request;
    if (e.postData && e.postData.type === 'text/plain') {
      request = JSON.parse(e.postData.contents);
    } else if (e.postData && e.postData.type === 'application/json') {
      request = JSON.parse(e.postData.contents);
    } else {
      return jsonResponse({ success: false, error: 'Invalid content type. Use text/plain or application/json' }, 400);
    }

    const { action, token, payload } = request;

    if (!action) {
      return jsonResponse({ success: false, error: 'Action is required' }, 400);
    }

    const result = routeAction(action, token, payload || {});
    return jsonResponse(result);

  } catch (error) {
    console.error('doPost error:', error);
    return jsonResponse({ success: false, error: error.message || 'Internal server error' }, 500);
  }
}

function jsonResponse(data, statusCode) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// ============================================================
// ROUTER
// ============================================================
function routeAction(action, token, payload) {
  const authActions = ['auth.login', 'auth.logout'];
  const isAuthAction = authActions.includes(action);

  let user = null;
  if (!isAuthAction) {
    user = validateToken(token);
    if (!user) {
      return { success: false, error: 'UNAUTHORIZED', message: 'Token tidak valid atau sudah kadaluarsa' };
    }
  }

  // Auth routes
  if (action === 'auth.login') return handleLogin(payload);
  if (action === 'auth.logout') return handleLogout(payload);
  if (action === 'auth.me') {
    if (!user) return { success: false, error: 'UNAUTHORIZED' };
    return { success: true, data: { id: user.id, username: user.username, name: user.name, role: user.role } };
  }
  if (action === 'auth.changePassword') return handleChangePassword(user, payload);

  // Super Admin only
  if (action === 'users.resetPassword') {
    if (user.role !== ROLES.SUPER_ADMIN) return { success: false, error: 'FORBIDDEN' };
    return handleResetPassword(payload);
  }
  if (action === 'transactions.void') {
    return handleVoidTransaction(user, payload);
  }
  if (action === 'settings.update') {
    if (user.role !== ROLES.SUPER_ADMIN) return { success: false, error: 'FORBIDDEN' };
    return handleUpdateSettings(user, payload);
  }
  if (action === 'audit.list') {
    if (user.role !== ROLES.SUPER_ADMIN) return { success: false, error: 'FORBIDDEN' };
    return handleListAudit(payload);
  }

  // Dashboard
  if (action === 'dashboard.summary') return handleDashboardSummary();

  // Students
  if (action === 'students.list') return handleListStudents(payload);
  if (action === 'students.create') return handleCreateStudent(user, payload);
  if (action === 'students.update') return handleUpdateStudent(user, payload);
  if (action === 'students.setStatus') return handleSetStudentStatus(user, payload);
  if (action === 'students.import') return handleImportStudents(user, payload);
  if (action === 'students.delete') return handleDeleteStudent(user, payload);

  // Bills
  if (action === 'bills.generate') return handleGenerateBills(user, payload);
  if (action === 'bills.list') return handleListBills(payload);
  if (action === 'bills.update') return handleUpdateBill(user, payload);
  if (action === 'bills.previewPay') return handlePreviewPay(payload);
  if (action === 'bills.pay') return handlePayBill(user, payload);
  if (action === 'bills.history') return handleBillHistory(payload);
  if (action === 'bills.generateActive') return handleGenerateActiveBills(user, payload);
  if (action === 'bills.matrix') return handleBillsMatrix(payload);
  if (action === 'bills.delete') return handleDeleteBills(user, payload);

  // Transactions
  if (action === 'transactions.list') return handleListTransactions(payload);
  if (action === 'transactions.create') return handleCreateTransaction(user, payload);
  if (action === 'transactions.update') return handleUpdateTransaction(user, payload);

  // Reports
  if (action === 'reports.income') return handleReportIncome(payload);
  if (action === 'reports.expense') return handleReportExpense(payload);
  if (action === 'reports.monthly') return handleReportMonthly(payload);

  // Settings
  if (action === 'settings.get') return handleGetSettings();

  // Admin
  if (action === 'admin.wipeBills') {
    if (user.role !== ROLES.SUPER_ADMIN) return { success: false, error: 'FORBIDDEN' };
    return wipeBills();
  }
  if (action === 'admin.wipeStudents') {
    if (user.role !== ROLES.SUPER_ADMIN) return { success: false, error: 'FORBIDDEN' };
    return handleWipeStudents(user);
  }
  if (action === 'admin.deployInfo') {
    if (user.role !== ROLES.SUPER_ADMIN) return { success: false, error: 'FORBIDDEN' };
    return { success: true, data: { build: BUILD_MARKER, has_bills_delete: !!typeof handleDeleteBills, has_wipeBills: !!typeof wipeBills, has_students_delete: !!typeof handleDeleteStudent, has_wipeStudents: !!typeof handleWipeStudents } };
  }

  return { success: false, error: 'UNKNOWN_ACTION', message: 'Action tidak dikenali: ' + action };
}

// ============================================================
// AUTHENTICATION
// ============================================================
function handleLogin(payload) {
  const { username, password } = payload;
  if (!username || !password) {
    return { success: false, error: 'MISSING_CREDENTIALS' };
  }

  const cache = CacheService.getScriptCache();
  const lockoutKey = 'lockout_' + username;
  const lockout = cache.get(lockoutKey);
  if (lockout) {
    return { success: false, error: 'LOCKOUT', message: 'Terlalu banyak percobaan gagal. Coba lagi dalam ' + CONFIG.LOGIN_LOCKOUT_MINUTES + ' menit.' };
  }

  const users = readSheet(SHEET_NAMES.USERS);
  const user = users.find(u => u[COLUMNS.USERS.USERNAME] === username && u[COLUMNS.USERS.IS_ACTIVE] === 'true');

  if (!user) {
    incrementLoginAttempt(username);
    return { success: false, error: 'INVALID_CREDENTIALS' };
  }

  const hash = hashPassword(password, user[COLUMNS.USERS.SALT]);
  if (hash !== user[COLUMNS.USERS.PASSWORD_HASH]) {
    incrementLoginAttempt(username);
    return { success: false, error: 'INVALID_CREDENTIALS' };
  }

  cache.remove('attempts_' + username);

  const token = generateToken();
  const tokenData = {
    id: user[COLUMNS.USERS.ID],
    user_id: user[COLUMNS.USERS.ID],
    username: user[COLUMNS.USERS.USERNAME],
    name: user[COLUMNS.USERS.NAME],
    role: user[COLUMNS.USERS.ROLE]
  };

  cache.put('token_' + token, JSON.stringify(tokenData), CONFIG.TOKEN_EXPIRY_HOURS * 3600);

  logAudit(user[COLUMNS.USERS.ID], 'LOGIN', 'Users', user[COLUMNS.USERS.ID], {});

  return {
    success: true,
    data: {
      token: token,
      user: {
        id: user[COLUMNS.USERS.ID],
        username: user[COLUMNS.USERS.USERNAME],
        name: user[COLUMNS.USERS.NAME],
        role: user[COLUMNS.USERS.ROLE]
      }
    }
  };
}

function handleLogout(payload) {
  const { token } = payload;
  if (token) {
    const cache = CacheService.getScriptCache();
    cache.remove('token_' + token);
  }
  return { success: true, data: { message: 'Logout berhasil' } };
}

function handleChangePassword(user, payload) {
  const { oldPassword, newPassword } = payload;
  if (!oldPassword || !newPassword || newPassword.length < 6) {
    return { success: false, error: 'INVALID_INPUT', message: 'Password baru minimal 6 karakter' };
  }

  const userId = user.id || user.user_id;
  if (!userId) return { success: false, error: 'UNAUTHORIZED' };

  const users = readSheet(SHEET_NAMES.USERS);
  const userRow = users.find(u => u[COLUMNS.USERS.ID] === userId);
  if (!userRow) return { success: false, error: 'USER_NOT_FOUND', message: 'User tidak ditemukan' };

  const hash = hashPassword(oldPassword, userRow[COLUMNS.USERS.SALT]);
  if (hash !== userRow[COLUMNS.USERS.PASSWORD_HASH]) {
    return { success: false, error: 'WRONG_PASSWORD', message: 'Password lama salah' };
  }

  const newSalt = generateUUID();
  const newHash = hashPassword(newPassword, newSalt);

  updateRow(SHEET_NAMES.USERS, COLUMNS.USERS.ID, userId, {
    [COLUMNS.USERS.PASSWORD_HASH]: newHash,
    [COLUMNS.USERS.SALT]: newSalt
  });

  logAudit(userId, 'CHANGE_PASSWORD', 'Users', userId, {});
  return { success: true, data: { message: 'Password berhasil diubah' } };
}

function handleResetPassword(payload) {
  const { userId, newPassword } = payload;
  if (!userId || !newPassword || newPassword.length < 6) {
    return { success: false, error: 'INVALID_INPUT' };
  }

  const users = readSheet(SHEET_NAMES.USERS);
  const userRow = users.find(u => u[COLUMNS.USERS.ID] === userId);
  if (!userRow) return { success: false, error: 'USER_NOT_FOUND' };

  const newSalt = generateUUID();
  const newHash = hashPassword(newPassword, newSalt);

  updateRow(SHEET_NAMES.USERS, COLUMNS.USERS.ID, userId, {
    [COLUMNS.USERS.PASSWORD_HASH]: newHash,
    [COLUMNS.USERS.SALT]: newSalt
  });

  return { success: true, data: { message: 'Password user berhasil direset' } };
}

function validateToken(token) {
  if (!token) return null;
  const cache = CacheService.getScriptCache();
  const data = cache.get('token_' + token);
  if (!data) return null;
  try {
    const parsed = JSON.parse(data);
    if (!parsed.id && parsed.user_id) parsed.id = parsed.user_id;
    return parsed;
  } catch (e) {
    return null;
  }
}

function incrementLoginAttempt(username) {
  const cache = CacheService.getScriptCache();
  const key = 'attempts_' + username;
  let attempts = parseInt(cache.get(key) || '0', 10) + 1;
  cache.put(key, attempts.toString(), CONFIG.LOGIN_LOCKOUT_MINUTES * 60);

  if (attempts >= CONFIG.MAX_LOGIN_ATTEMPTS) {
    cache.put('lockout_' + username, 'true', CONFIG.LOGIN_LOCKOUT_MINUTES * 60);
  }
}

// ============================================================
// DASHBOARD
// ============================================================
function handleDashboardSummary() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const currentPeriod = year + '-' + month;

  const transactions = readSheet(SHEET_NAMES.TRANSACTIONS);
  const bills = readSheet(SHEET_NAMES.BILLS);
  const settings = getSettings();

  let totalIncome = 0;
  let totalExpense = 0;
  let monthIncome = 0;
  let monthExpense = 0;

  transactions.forEach(t => {
    if (t[COLUMNS.TRANSACTIONS.STATUS] !== TRANSACTION_STATUS.VALID) return;
    const amt = parseFloat(t[COLUMNS.TRANSACTIONS.AMOUNT]) || 0;
    const tDate = t[COLUMNS.TRANSACTIONS.DATE];
    const tYearMonth = tDate ? tDate.substring(0, 7) : '';

    if (t[COLUMNS.TRANSACTIONS.TYPE] === TRANSACTION_TYPE.INCOME) {
      totalIncome += amt;
      if (tYearMonth === currentPeriod) monthIncome += amt;
    } else {
      totalExpense += amt;
      if (tYearMonth === currentPeriod) monthExpense += amt;
    }
  });

  const openingBalance = parseFloat(settings.opening_balance) || 0;
  const balance = openingBalance + totalIncome - totalExpense;

  const unpaidBills = bills.filter(b => b[COLUMNS.BILLS.STATUS] === BILL_STATUS.UNPAID || b[COLUMNS.BILLS.STATUS] === BILL_STATUS.PARTIAL).length;

  return {
    success: true,
    data: {
      balance: balance,
      month_income: monthIncome,
      month_expense: monthExpense,
      unpaid_bills: unpaidBills,
      total_income: totalIncome,
      total_expense: totalExpense,
      opening_balance: openingBalance
    }
  };
}

// ============================================================
// STUDENTS
// ============================================================
function handleListStudents(payload) {
  const { search, status } = payload || {};
  let students = readSheet(SHEET_NAMES.STUDENTS);

  if (status) {
    students = students.filter(s => s[COLUMNS.STUDENTS.STATUS] === status);
  }
  if (search) {
    const q = search.toLowerCase();
    students = students.filter(s =>
      (s[COLUMNS.STUDENTS.NAME] && s[COLUMNS.STUDENTS.NAME].toLowerCase().includes(q)) ||
      (s[COLUMNS.STUDENTS.NIM] && s[COLUMNS.STUDENTS.NIM].toLowerCase().includes(q))
    );
  }

  students.sort((a, b) => {
    const nimCmp = compareNim(a[COLUMNS.STUDENTS.NIM], b[COLUMNS.STUDENTS.NIM]);
    if (nimCmp !== 0) return nimCmp;
    return String(a[COLUMNS.STUDENTS.NAME] || '').localeCompare(String(b[COLUMNS.STUDENTS.NAME] || ''));
  });

  return { success: true, data: students };
}

function handleCreateStudent(user, payload) {
  const { nim, name } = payload;
  if (!nim || !name) {
    return { success: false, error: 'MISSING_FIELDS', message: 'NIM dan nama wajib diisi' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const students = readSheet(SHEET_NAMES.STUDENTS);
    if (students.find(s => s[COLUMNS.STUDENTS.NIM] === nim)) {
      return { success: false, error: 'DUPLICATE_NIM', message: 'NIM sudah terdaftar' };
    }

    const newStudent = {
      [COLUMNS.STUDENTS.ID]: generateUUID(),
      [COLUMNS.STUDENTS.NIM]: sanitizeInput(nim),
      [COLUMNS.STUDENTS.NAME]: sanitizeInput(name),
      [COLUMNS.STUDENTS.STATUS]: 'active',
      [COLUMNS.STUDENTS.CREATED_AT]: nowISO()
    };

    appendRow(SHEET_NAMES.STUDENTS, newStudent);
    logAudit(user.id, 'CREATE', 'Students', newStudent[COLUMNS.STUDENTS.ID], { nim, name });

    return { success: true, data: newStudent };
  } finally {
    lock.releaseLock();
  }
}

function handleUpdateStudent(user, payload) {
  const { id, nim, name } = payload;
  if (!id) return { success: false, error: 'MISSING_ID' };

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const students = readSheet(SHEET_NAMES.STUDENTS);
    if (nim !== undefined && students.find(s => s[COLUMNS.STUDENTS.NIM] === nim && s[COLUMNS.STUDENTS.ID] !== id)) {
      return { success: false, error: 'DUPLICATE_NIM' };
    }

    const updates = {};
    if (nim !== undefined) updates[COLUMNS.STUDENTS.NIM] = sanitizeInput(nim);
    if (name !== undefined) updates[COLUMNS.STUDENTS.NAME] = sanitizeInput(name);

    updateRow(SHEET_NAMES.STUDENTS, COLUMNS.STUDENTS.ID, id, updates);
    logAudit(user.id, 'UPDATE', 'Students', id, updates);

    return { success: true, data: { message: 'Data mahasiswa diperbarui' } };
  } finally {
    lock.releaseLock();
  }
}

function handleSetStudentStatus(user, payload) {
  const { id, status } = payload;
  if (!id || !['active', 'inactive'].includes(status)) {
    return { success: false, error: 'INVALID_INPUT' };
  }

  updateRow(SHEET_NAMES.STUDENTS, COLUMNS.STUDENTS.ID, id, {
    [COLUMNS.STUDENTS.STATUS]: status
  });

  logAudit(user.id, 'SET_STATUS', 'Students', id, { status });
  return { success: true, data: { message: 'Status mahasiswa diperbarui' } };
}

function handleImportStudents(user, payload) {
  const { students: studentList } = payload;
  if (!Array.isArray(studentList) || studentList.length === 0) {
    return { success: false, error: 'INVALID_INPUT' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const existing = readSheet(SHEET_NAMES.STUDENTS);
    const existingNims = new Set(existing.map(s => s[COLUMNS.STUDENTS.NIM]));
    const created = [];
    const skipped = [];

    studentList.forEach(item => {
      const nim = sanitizeInput((item.nim || '').toString().trim());
      const name = sanitizeInput((item.name || '').toString().trim());
      if (!nim || !name) {
        skipped.push({ nim, name, reason: 'Data tidak lengkap' });
        return;
      }
      if (existingNims.has(nim)) {
        skipped.push({ nim, name, reason: 'NIM sudah ada' });
        return;
      }

      const newStudent = {
        [COLUMNS.STUDENTS.ID]: generateUUID(),
        [COLUMNS.STUDENTS.NIM]: nim,
        [COLUMNS.STUDENTS.NAME]: name,
        [COLUMNS.STUDENTS.STATUS]: 'active',
        [COLUMNS.STUDENTS.CREATED_AT]: nowISO()
      };

      appendRow(SHEET_NAMES.STUDENTS, newStudent);
      existingNims.add(nim);
      created.push(newStudent);
    });

    logAudit(user.id, 'IMPORT', 'Students', null, { count: created.length });
    return { success: true, data: { created: created.length, skipped: skipped } };
  } finally {
    lock.releaseLock();
  }
}

function handleDeleteStudent(user, payload) {
  const { id } = payload;
  if (!id) return { success: false, error: 'MISSING_ID' };

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const students = readSheet(SHEET_NAMES.STUDENTS);
    const target = students.find(s => s[COLUMNS.STUDENTS.ID] === id);
    if (!target) return { success: false, error: 'NOT_FOUND' };

    deleteRow(SHEET_NAMES.STUDENTS, COLUMNS.STUDENTS.ID, id);

    // Bersihkan tagihan + alokasi pembayaran yang melekat pada mahasiswa ini
    const bills = readSheet(SHEET_NAMES.BILLS).filter(b => b[COLUMNS.BILLS.STUDENT_ID] === id);
    if (bills.length) {
      const billsSheet = getSheet(SHEET_NAMES.BILLS);
      const bData = billsSheet.getDataRange().getValues();
      const bHeaders = bData[0];
      const bIdIdx = bHeaders.indexOf(COLUMNS.BILLS.ID);
      const billIdSet = new Set(bills.map(b => b[COLUMNS.BILLS.ID]));
      for (let i = bData.length - 1; i >= 1; i--) {
        if (billIdSet.has(String(bData[i][bIdIdx]))) billsSheet.deleteRow(i + 1);
      }
    }
    const allocs = readSheet(SHEET_NAMES.PAYMENT_ALLOCATIONS)
      .filter(a => bills.some(b => b[COLUMNS.BILLS.ID] === a[COLUMNS.PAYMENT_ALLOCATIONS.BILL_ID]));
    if (allocs.length) {
      const allocSheet = getSheet(SHEET_NAMES.PAYMENT_ALLOCATIONS);
      const aData = allocSheet.getDataRange().getValues();
      const aHeaders = aData[0];
      const aIdIdx = aHeaders.indexOf(COLUMNS.PAYMENT_ALLOCATIONS.ID);
      const allocIdSet = new Set(allocs.map(a => a[COLUMNS.PAYMENT_ALLOCATIONS.ID]));
      for (let i = aData.length - 1; i >= 1; i--) {
        if (allocIdSet.has(String(aData[i][aIdIdx]))) allocSheet.deleteRow(i + 1);
      }
    }

    logAudit(user.id, 'DELETE', 'Students', id, { nim: target.nim, name: target.name });
    return { success: true, data: { message: 'Mahasiswa dihapus' } };
  } finally {
    lock.releaseLock();
  }
}

function handleWipeStudents(user) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const studentsSheet = getSheet(SHEET_NAMES.STUDENTS);
    const data = studentsSheet.getDataRange().getValues();
    let removed = 0;
    if (data.length > 1) {
      studentsSheet.deleteRows(2, data.length - 1);
      removed = data.length - 1;
    }

    // Bersihkan semua tagihan + alokasi (yatim total)
    const billsSheet = getSheet(SHEET_NAMES.BILLS);
    const bData = billsSheet.getDataRange().getValues();
    if (bData.length > 1) billsSheet.deleteRows(2, bData.length - 1);
    const allocSheet = getSheet(SHEET_NAMES.PAYMENT_ALLOCATIONS);
    const aData = allocSheet.getDataRange().getValues();
    if (aData.length > 1) allocSheet.deleteRows(2, aData.length - 1);

    setSetting('generated_periods', '[]');
    logAudit(user.id, 'WIPE', 'Students', null, { removed });
    return { success: true, data: { removed } };
  } finally {
    lock.releaseLock();
  }
}

// ============================================================
// BILLS
// ============================================================
function handleGenerateBills(user, payload) {
  const settings = getSettings();
  const startPeriod = settings.start_period;
  const endPeriod = settings.end_period;
  const defaultAmount = parseFloat(settings.default_dues_amount) || CONFIG.DEFAULT_DUES_AMOUNT;

  if (!startPeriod || !endPeriod) {
    return { success: false, error: 'SETTINGS_INCOMPLETE', message: 'Pengaturan periode belum lengkap' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const students = readSheet(SHEET_NAMES.STUDENTS)
    .filter(s => s[COLUMNS.STUDENTS.STATUS] === 'active')
    .sort((a, b) => {
      const nimCmp = compareNim(a[COLUMNS.STUDENTS.NIM], b[COLUMNS.STUDENTS.NIM]);
      if (nimCmp !== 0) return nimCmp;
      return String(a[COLUMNS.STUDENTS.NAME] || '').localeCompare(String(b[COLUMNS.STUDENTS.NAME] || ''));
    });
    const existingBills = readSheet(SHEET_NAMES.BILLS);
    const existingKeys = new Set(existingBills.map(b => b[COLUMNS.BILLS.STUDENT_ID] + '_' + b[COLUMNS.BILLS.PERIOD]));

    const periods = generatePeriods(startPeriod, endPeriod);
    let created = 0;
    let skipped = 0;

    students.forEach(student => {
      periods.forEach(period => {
        const key = student[COLUMNS.STUDENTS.ID] + '_' + period;
        if (existingKeys.has(key)) {
          skipped++;
          return;
        }

        const bill = {
          [COLUMNS.BILLS.ID]: generateUUID(),
          [COLUMNS.BILLS.STUDENT_ID]: student[COLUMNS.STUDENTS.ID],
          [COLUMNS.BILLS.PERIOD]: period,
          [COLUMNS.BILLS.AMOUNT_DUE]: defaultAmount,
          [COLUMNS.BILLS.AMOUNT_PAID]: 0,
          [COLUMNS.BILLS.STATUS]: BILL_STATUS.UNPAID,
          [COLUMNS.BILLS.NOTE]: '',
          [COLUMNS.BILLS.CREATED_AT]: nowISO(),
          [COLUMNS.BILLS.UPDATED_AT]: nowISO()
        };

        appendRow(SHEET_NAMES.BILLS, bill);
        existingKeys.add(key);
        created++;
      });
    });

    logAudit(user.id, 'GENERATE_BILLS', 'Bills', null, { created, skipped, periods });

    // Simpan periode aktif ke Settings agar menu tagihan ikut tersinkron
    setSetting('generated_periods', JSON.stringify(periods));

    return { success: true, data: { created, skipped, periods } };
  } finally {
    lock.releaseLock();
  }
}

function handleGenerateActiveBills(user, payload) {
  const settings = getSettings();
  const startNorm = normalizePeriod(settings.start_period);
  const endNorm = normalizePeriod(settings.end_period);
  const defaultAmount = parseFloat(settings.default_dues_amount) || CONFIG.DEFAULT_DUES_AMOUNT;

  if (!startNorm || !endNorm) {
    return { success: false, error: 'SETTINGS_INCOMPLETE', message: 'Pengaturan periode belum lengkap' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const students = readSheet(SHEET_NAMES.STUDENTS)
    .filter(s => s[COLUMNS.STUDENTS.STATUS] === 'active')
    .sort((a, b) => {
      const nimCmp = compareNim(a[COLUMNS.STUDENTS.NIM], b[COLUMNS.STUDENTS.NIM]);
      if (nimCmp !== 0) return nimCmp;
      return String(a[COLUMNS.STUDENTS.NAME] || '').localeCompare(String(b[COLUMNS.STUDENTS.NAME] || ''));
    });
    const existingBills = readSheet(SHEET_NAMES.BILLS);
    const existingKeys = new Set(existingBills.map(b => b[COLUMNS.BILLS.STUDENT_ID] + '_' + b[COLUMNS.BILLS.PERIOD]));

    const activePeriods = generatePeriods(startNorm, endNorm);
    let created = 0;
    let skipped = 0;

    students.forEach(student => {
      activePeriods.forEach(period => {
        const key = student[COLUMNS.STUDENTS.ID] + '_' + period;
        if (existingKeys.has(key)) {
          skipped++;
          return;
        }

        const bill = {
          [COLUMNS.BILLS.ID]: generateUUID(),
          [COLUMNS.BILLS.STUDENT_ID]: student[COLUMNS.STUDENTS.ID],
          [COLUMNS.BILLS.PERIOD]: period,
          [COLUMNS.BILLS.AMOUNT_DUE]: defaultAmount,
          [COLUMNS.BILLS.AMOUNT_PAID]: 0,
          [COLUMNS.BILLS.STATUS]: BILL_STATUS.UNPAID,
          [COLUMNS.BILLS.NOTE]: '',
          [COLUMNS.BILLS.CREATED_AT]: nowISO(),
          [COLUMNS.BILLS.UPDATED_AT]: nowISO()
        };

        appendRow(SHEET_NAMES.BILLS, bill);
        existingKeys.add(key);
        created++;
      });
    });

    logAudit(user.id, 'GENERATE_ACTIVE_BILLS', 'Bills', null, { created, skipped, periods: activePeriods });
    setSetting('generated_periods', JSON.stringify(activePeriods));

    return { success: true, data: { created, skipped, periods: activePeriods } };
  } finally {
    lock.releaseLock();
  }
}

function handleDeleteBills(user, payload) {
  const { ids, all } = payload || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const billsSheet = getSheet(SHEET_NAMES.BILLS);
    const data = billsSheet.getDataRange().getValues();
    const headers = data[0];
    const idIdx = headers.indexOf(COLUMNS.BILLS.ID);
    if (idIdx === -1) return { success: false, error: 'NO_ID_COLUMN' };

    let removed = 0;
    if (all) {
      // Hapus semua baris tagihan (biarkan header)
      if (data.length > 1) {
        billsSheet.deleteRows(2, data.length - 1);
        removed = data.length - 1;
      }
    } else if (Array.isArray(ids) && ids.length) {
      const idSet = new Set(ids.map(String));
      for (let i = data.length - 1; i >= 1; i--) {
        if (idSet.has(String(data[i][idIdx]))) {
          billsSheet.deleteRow(i + 1);
          removed++;
        }
      }
    }

    // Bersihkan alokasi pembayaran yang sudah tidak punya induk tagihannya
    const allocs = readSheet(SHEET_NAMES.PAYMENT_ALLOCATIONS);
    const remainingBillIds = new Set(readSheet(SHEET_NAMES.BILLS).map(b => b[COLUMNS.BILLS.ID]));
    const orphans = allocs.filter(a => !remainingBillIds.has(a[COLUMNS.PAYMENT_ALLOCATIONS.BILL_ID]));
    if (orphans.length) {
      const allocSheet = getSheet(SHEET_NAMES.PAYMENT_ALLOCATIONS);
      const aData = allocSheet.getDataRange().getValues();
      const aHeaders = aData[0];
      const aIdIdx = aHeaders.indexOf(COLUMNS.PAYMENT_ALLOCATIONS.ID);
      for (let i = aData.length - 1; i >= 1; i--) {
        if (orphans.some(o => o[COLUMNS.PAYMENT_ALLOCATIONS.ID] === aData[i][aIdIdx])) {
          allocSheet.deleteRow(i + 1);
        }
      }
    }

    logAudit(user.id, 'DELETE_BILLS', 'Bills', null, { removed, all: !!all, ids: ids || null });
    setSetting('generated_periods', '[]');

    return { success: true, data: { removed } };
  } finally {
    lock.releaseLock();
  }
}

function handleBillsMatrix(payload) {
  const { period } = payload || {};

  const settings = getSettings();
  const allBills = readSheet(SHEET_NAMES.BILLS);
  const students = readSheet(SHEET_NAMES.STUDENTS)
    .filter(s => s[COLUMNS.STUDENTS.STATUS] === 'active')
    .sort((a, b) => {
      const nimCmp = compareNim(a[COLUMNS.STUDENTS.NIM], b[COLUMNS.STUDENTS.NIM]);
      if (nimCmp !== 0) return nimCmp;
      return String(a[COLUMNS.STUDENTS.NAME] || '').localeCompare(String(b[COLUMNS.STUDENTS.NAME] || ''));
    });

  // Kumpulan semua periode (dari tagihan + generated_periods di settings), urut kronologis
  const periodSet = new Set();
  allBills.forEach(b => { if (b[COLUMNS.BILLS.PERIOD]) periodSet.add(b[COLUMNS.BILLS.PERIOD]); });
  try {
    const gp = settings.generated_periods ? JSON.parse(settings.generated_periods) : [];
    if (Array.isArray(gp)) gp.forEach(p => { if (p) periodSet.add(p); });
  } catch (_) {}
  const periods = Array.from(periodSet).sort();

  const filteredPeriods = period ? periods.filter(p => p === period) : periods;

  // Indeks tagihan: student_id + '_' + period -> bill
  const billMap = {};
  allBills.forEach(b => {
    const key = b[COLUMNS.BILLS.STUDENT_ID] + '_' + b[COLUMNS.BILLS.PERIOD];
    billMap[key] = b;
  });

  const matrix = students.map(s => {
    const row = {
      student_id: s[COLUMNS.STUDENTS.ID],
      nim: s[COLUMNS.STUDENTS.NIM],
      name: s[COLUMNS.STUDENTS.NAME],
      cells: {}
    };
    filteredPeriods.forEach(p => {
      const bill = billMap[s[COLUMNS.STUDENTS.ID] + '_' + p];
      if (bill) {
        row.cells[p] = {
          id: bill[COLUMNS.BILLS.ID],
          amount_due: parseFloat(bill[COLUMNS.BILLS.AMOUNT_DUE]) || 0,
          amount_paid: parseFloat(bill[COLUMNS.BILLS.AMOUNT_PAID]) || 0,
          status: bill[COLUMNS.BILLS.STATUS] || 'unpaid'
        };
      } else {
        row.cells[p] = null;
      }
    });
    return row;
  });

  return {
    success: true,
    data: {
      periods: filteredPeriods,
      rows: matrix
    }
  };
}

function handleListBills(payload) {
  const { student_id, period, status } = payload || {};
  let bills = readSheet(SHEET_NAMES.BILLS);
  const students = readSheet(SHEET_NAMES.STUDENTS);
  const studentMap = {};
  students.forEach(s => { studentMap[s[COLUMNS.STUDENTS.ID]] = s; });

  if (student_id) bills = bills.filter(b => b[COLUMNS.BILLS.STUDENT_ID] === student_id);
  if (period) bills = bills.filter(b => b[COLUMNS.BILLS.PERIOD] === period);
  if (status) bills = bills.filter(b => b[COLUMNS.BILLS.STATUS] === status);

  bills.sort((a, b) => {
    const periodeCompare = (a[COLUMNS.BILLS.PERIOD] || '').localeCompare(b[COLUMNS.BILLS.PERIOD] || '');
    if (periodeCompare !== 0) return periodeCompare;
    const stuA = studentMap[a[COLUMNS.BILLS.STUDENT_ID]] || {};
    const stuB = studentMap[b[COLUMNS.BILLS.STUDENT_ID]] || {};
    const nimCmp = compareNim(stuA[COLUMNS.STUDENTS.NIM], stuB[COLUMNS.STUDENTS.NIM]);
    if (nimCmp !== 0) return nimCmp;
    return String(stuA[COLUMNS.STUDENTS.NAME] || '').localeCompare(String(stuB[COLUMNS.STUDENTS.NAME] || ''));
  });

  const result = bills.map(b => {
    const student = studentMap[b[COLUMNS.BILLS.STUDENT_ID]];
    return {
      ...b,
      student_name: student ? student[COLUMNS.STUDENTS.NAME] : '',
      student_nim: student ? student[COLUMNS.STUDENTS.NIM] : ''
    };
  });

  return { success: true, data: result };
}

function handleUpdateBill(user, payload) {
  const { id, amount_due, note } = payload;
  if (!id) return { success: false, error: 'MISSING_ID' };

  const updates = {};
  if (amount_due !== undefined) updates[COLUMNS.BILLS.AMOUNT_DUE] = amount_due;
  if (note !== undefined) updates[COLUMNS.BILLS.NOTE] = sanitizeInput(note);
  updates[COLUMNS.BILLS.UPDATED_AT] = nowISO();

  updateRow(SHEET_NAMES.BILLS, COLUMNS.BILLS.ID, id, updates);
  logAudit(user.id, 'UPDATE', 'Bills', id, updates);

  return { success: true, data: { message: 'Tagihan diperbarui' } };
}

function handlePreviewPay(payload) {
  const { student_id, amount, target_period } = payload;
  if (!student_id || !amount || amount <= 0 || !target_period) {
    return { success: false, error: 'INVALID_INPUT' };
  }

  const bills = readSheet(SHEET_NAMES.BILLS)
    .filter(b => b[COLUMNS.BILLS.STUDENT_ID] === student_id)
    .sort((a, b) => (a[COLUMNS.BILLS.PERIOD] || '').localeCompare(b[COLUMNS.BILLS.PERIOD] || ''));

  let remaining = amount;
  const allocations = [];

  const targetBill = bills.find(b => b[COLUMNS.BILLS.PERIOD] === target_period && b[COLUMNS.BILLS.STATUS] !== BILL_STATUS.PAID);
  if (targetBill) {
    const due = parseFloat(targetBill[COLUMNS.BILLS.AMOUNT_DUE]) || 0;
    const paid = parseFloat(targetBill[COLUMNS.BILLS.AMOUNT_PAID]) || 0;
    const needed = due - paid;
    const alloc = Math.min(remaining, needed);
    if (alloc > 0) {
      allocations.push({
        bill_id: targetBill[COLUMNS.BILLS.ID],
        period: targetBill[COLUMNS.BILLS.PERIOD],
        amount: alloc,
        remaining_after: due - (paid + alloc)
      });
      remaining -= alloc;
    }
  }

  if (remaining > 0) {
    for (const bill of bills) {
      if (remaining <= 0) break;
      if (bill[COLUMNS.BILLS.PERIOD] === target_period) continue;
      if (bill[COLUMNS.BILLS.STATUS] === BILL_STATUS.PAID) continue;

      const due = parseFloat(bill[COLUMNS.BILLS.AMOUNT_DUE]) || 0;
      const paid = parseFloat(bill[COLUMNS.BILLS.AMOUNT_PAID]) || 0;
      const needed = due - paid;
      const alloc = Math.min(remaining, needed);
      if (alloc > 0) {
        allocations.push({
          bill_id: bill[COLUMNS.BILLS.ID],
          period: bill[COLUMNS.BILLS.PERIOD],
          amount: alloc,
          remaining_after: due - (paid + alloc)
        });
        remaining -= alloc;
      }
    }
  }

  let totalNeeded = 0;
  bills.forEach(b => {
    if (b[COLUMNS.BILLS.STATUS] !== BILL_STATUS.PAID) {
      totalNeeded += (parseFloat(b[COLUMNS.BILLS.AMOUNT_DUE]) || 0) - (parseFloat(b[COLUMNS.BILLS.AMOUNT_PAID]) || 0);
    }
  });

  return {
    success: true,
    data: {
      amount: amount,
      allocations: allocations,
      remaining_unallocated: remaining,
      total_needed: totalNeeded,
      can_pay: remaining === 0,
      message: remaining > 0 ? 'Nominal melebihi total sisa tagihan. Maksimum: ' + totalNeeded : 'OK'
    }
  };
}

function handlePayBill(user, payload) {
  const { student_id, amount, target_period, date, description } = payload;
  if (!student_id || !amount || amount <= 0 || !target_period || !date) {
    return { success: false, error: 'INVALID_INPUT', message: 'Data pembayaran tidak lengkap' };
  }

  const preview = handlePreviewPay({ student_id, amount, target_period });
  if (!preview.success) return preview;
  if (!preview.data.can_pay) {
    return { success: false, error: 'OVERPAYMENT', message: preview.data.message };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const transaction = {
      [COLUMNS.TRANSACTIONS.ID]: generateUUID(),
      [COLUMNS.TRANSACTIONS.DATE]: date,
      [COLUMNS.TRANSACTIONS.TYPE]: TRANSACTION_TYPE.INCOME,
      [COLUMNS.TRANSACTIONS.CATEGORY]: 'Iuran',
      [COLUMNS.TRANSACTIONS.AMOUNT]: amount,
      [COLUMNS.TRANSACTIONS.DESCRIPTION]: sanitizeInput(description || 'Pembayaran iuran ' + target_period),
      [COLUMNS.TRANSACTIONS.STUDENT_ID]: student_id,
      [COLUMNS.TRANSACTIONS.STATUS]: TRANSACTION_STATUS.VALID,
      [COLUMNS.TRANSACTIONS.VOID_REASON]: '',
      [COLUMNS.TRANSACTIONS.CREATED_BY]: user.id,
      [COLUMNS.TRANSACTIONS.CREATED_AT]: nowISO()
    };

    appendRow(SHEET_NAMES.TRANSACTIONS, transaction);

    const allocations = preview.data.allocations;
    allocations.forEach(alloc => {
      const allocation = {
        [COLUMNS.PAYMENT_ALLOCATIONS.ID]: generateUUID(),
        [COLUMNS.PAYMENT_ALLOCATIONS.TRANSACTION_ID]: transaction[COLUMNS.TRANSACTIONS.ID],
        [COLUMNS.PAYMENT_ALLOCATIONS.BILL_ID]: alloc.bill_id,
        [COLUMNS.PAYMENT_ALLOCATIONS.AMOUNT]: alloc.amount,
        [COLUMNS.PAYMENT_ALLOCATIONS.CREATED_AT]: nowISO()
      };
      appendRow(SHEET_NAMES.PAYMENT_ALLOCATIONS, allocation);
    });

    recalculateBills(allocations.map(a => a.bill_id));

    logAudit(user.id, 'PAY_BILL', 'Transactions', transaction[COLUMNS.TRANSACTIONS.ID], {
      amount, student_id, target_period, allocations
    });

    return {
      success: true,
      data: {
        transaction: transaction,
        allocations: allocations,
        message: 'Pembayaran berhasil dicatat'
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function handleBillHistory(payload) {
  const { bill_id } = payload;
  if (!bill_id) return { success: false, error: 'MISSING_ID' };

  const allocs = readSheet(SHEET_NAMES.PAYMENT_ALLOCATIONS)
    .filter(a => a[COLUMNS.PAYMENT_ALLOCATIONS.BILL_ID] === bill_id);

  const transactions = readSheet(SHEET_NAMES.TRANSACTIONS);
  const transMap = {};
  transactions.forEach(t => { transMap[t[COLUMNS.TRANSACTIONS.ID]] = t; });

  const history = allocs.map(a => {
    const trans = transMap[a[COLUMNS.PAYMENT_ALLOCATIONS.TRANSACTION_ID]];
    return {
      allocation_id: a[COLUMNS.PAYMENT_ALLOCATIONS.ID],
      amount: a[COLUMNS.PAYMENT_ALLOCATIONS.AMOUNT],
      date: trans ? trans[COLUMNS.TRANSACTIONS.DATE] : '',
      description: trans ? trans[COLUMNS.TRANSACTIONS.DESCRIPTION] : '',
      transaction_status: trans ? trans[COLUMNS.TRANSACTIONS.STATUS] : ''
    };
  }).filter(h => h.transaction_status === TRANSACTION_STATUS.VALID);

  return { success: true, data: history };
}

function recalculateBills(billIds) {
  const allocs = readSheet(SHEET_NAMES.PAYMENT_ALLOCATIONS);
  const transactions = readSheet(SHEET_NAMES.TRANSACTIONS);
  const validTransIds = new Set(
    transactions.filter(t => t[COLUMNS.TRANSACTIONS.STATUS] === TRANSACTION_STATUS.VALID)
      .map(t => t[COLUMNS.TRANSACTIONS.ID])
  );

  const bills = readSheet(SHEET_NAMES.BILLS);

  billIds.forEach(billId => {
    const bill = bills.find(b => b[COLUMNS.BILLS.ID] === billId);
    if (!bill) return;

    const billAllocs = allocs.filter(a =>
      a[COLUMNS.PAYMENT_ALLOCATIONS.BILL_ID] === billId &&
      validTransIds.has(a[COLUMNS.PAYMENT_ALLOCATIONS.TRANSACTION_ID])
    );

    const totalPaid = billAllocs.reduce((sum, a) => sum + (parseFloat(a[COLUMNS.PAYMENT_ALLOCATIONS.AMOUNT]) || 0), 0);
    const amountDue = parseFloat(bill[COLUMNS.BILLS.AMOUNT_DUE]) || 0;

    let status = BILL_STATUS.UNPAID;
    if (totalPaid >= amountDue) status = BILL_STATUS.PAID;
    else if (totalPaid > 0) status = BILL_STATUS.PARTIAL;

    updateRow(SHEET_NAMES.BILLS, COLUMNS.BILLS.ID, billId, {
      [COLUMNS.BILLS.AMOUNT_PAID]: totalPaid,
      [COLUMNS.BILLS.STATUS]: status,
      [COLUMNS.BILLS.UPDATED_AT]: nowISO()
    });
  });
}

// ============================================================
// TRANSACTIONS
// ============================================================
function handleListTransactions(payload) {
  const { type, category, status, start_date, end_date, student_id, page, limit } = payload || {};
  let transactions = readSheet(SHEET_NAMES.TRANSACTIONS);

  if (type) transactions = transactions.filter(t => t[COLUMNS.TRANSACTIONS.TYPE] === type);
  if (category) transactions = transactions.filter(t => t[COLUMNS.TRANSACTIONS.CATEGORY] === category);
  if (status) transactions = transactions.filter(t => t[COLUMNS.TRANSACTIONS.STATUS] === status);
  if (student_id) transactions = transactions.filter(t => t[COLUMNS.TRANSACTIONS.STUDENT_ID] === student_id);
  if (start_date) transactions = transactions.filter(t => t[COLUMNS.TRANSACTIONS.DATE] >= start_date);
  if (end_date) transactions = transactions.filter(t => t[COLUMNS.TRANSACTIONS.DATE] <= end_date);

  transactions.sort((a, b) => (b[COLUMNS.TRANSACTIONS.DATE] || '').localeCompare(a[COLUMNS.TRANSACTIONS.DATE] || ''));

  const total = transactions.length;
  const pageNum = parseInt(page) || 1;
  const pageSize = parseInt(limit) || 50;
  const startIdx = (pageNum - 1) * pageSize;
  const paginated = transactions.slice(startIdx, startIdx + pageSize);

  const students = readSheet(SHEET_NAMES.STUDENTS);
  const studentMap = {};
  students.forEach(s => { studentMap[s[COLUMNS.STUDENTS.ID]] = s; });

  const enriched = paginated.map(t => ({
    ...t,
    student_name: t[COLUMNS.TRANSACTIONS.STUDENT_ID] ? (studentMap[t[COLUMNS.TRANSACTIONS.STUDENT_ID]] || {})[COLUMNS.STUDENTS.NAME] || '' : ''
  }));

  return {
    success: true,
    data: enriched,
    meta: { total, page: pageNum, limit: pageSize, total_pages: Math.ceil(total / pageSize) }
  };
}

function handleCreateTransaction(user, payload) {
  const { date, type, category, amount, description, student_id } = payload;
  if (!date || !type || !category || !amount || amount <= 0) {
    return { success: false, error: 'MISSING_FIELDS' };
  }
  if (![TRANSACTION_TYPE.INCOME, TRANSACTION_TYPE.EXPENSE].includes(type)) {
    return { success: false, error: 'INVALID_TYPE' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const transaction = {
      [COLUMNS.TRANSACTIONS.ID]: generateUUID(),
      [COLUMNS.TRANSACTIONS.DATE]: date,
      [COLUMNS.TRANSACTIONS.TYPE]: type,
      [COLUMNS.TRANSACTIONS.CATEGORY]: category,
      [COLUMNS.TRANSACTIONS.AMOUNT]: amount,
      [COLUMNS.TRANSACTIONS.DESCRIPTION]: sanitizeInput(description || ''),
      [COLUMNS.TRANSACTIONS.STUDENT_ID]: student_id || '',
      [COLUMNS.TRANSACTIONS.STATUS]: TRANSACTION_STATUS.VALID,
      [COLUMNS.TRANSACTIONS.VOID_REASON]: '',
      [COLUMNS.TRANSACTIONS.CREATED_BY]: user.id,
      [COLUMNS.TRANSACTIONS.CREATED_AT]: nowISO()
    };

    appendRow(SHEET_NAMES.TRANSACTIONS, transaction);
    logAudit(user.id, 'CREATE', 'Transactions', transaction[COLUMNS.TRANSACTIONS.ID], { type, category, amount });

    return { success: true, data: transaction };
  } finally {
    lock.releaseLock();
  }
}

function handleUpdateTransaction(user, payload) {
  const { id, date, category, amount, description } = payload;
  if (!id) return { success: false, error: 'MISSING_ID' };

  const trans = readSheet(SHEET_NAMES.TRANSACTIONS).find(t => t[COLUMNS.TRANSACTIONS.ID] === id);
  if (!trans) return { success: false, error: 'NOT_FOUND' };
  if (trans[COLUMNS.TRANSACTIONS.STATUS] === TRANSACTION_STATUS.VOID) {
    return { success: false, error: 'VOIDED', message: 'Transaksi yang sudah dibatalkan tidak bisa diubah' };
  }

  if (trans[COLUMNS.TRANSACTIONS.CATEGORY] === 'Iuran' && trans[COLUMNS.TRANSACTIONS.STUDENT_ID]) {
    return { success: false, error: 'FORBIDDEN', message: 'Transaksi iuran hanya bisa diubah melalui menu tagihan' };
  }

  const updates = {};
  if (date !== undefined) updates[COLUMNS.TRANSACTIONS.DATE] = date;
  if (category !== undefined) updates[COLUMNS.TRANSACTIONS.CATEGORY] = category;
  if (amount !== undefined) updates[COLUMNS.TRANSACTIONS.AMOUNT] = amount;
  if (description !== undefined) updates[COLUMNS.TRANSACTIONS.DESCRIPTION] = sanitizeInput(description);

  updateRow(SHEET_NAMES.TRANSACTIONS, COLUMNS.TRANSACTIONS.ID, id, updates);
  logAudit(user.id, 'UPDATE', 'Transactions', id, updates);

  return { success: true, data: { message: 'Transaksi diperbarui' } };
}

function handleVoidTransaction(user, payload) {
  const { id, reason } = payload;
  if (!id || !reason) {
    return { success: false, error: 'MISSING_FIELDS', message: 'ID dan alasan pembatalan wajib diisi' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const trans = readSheet(SHEET_NAMES.TRANSACTIONS).find(t => t[COLUMNS.TRANSACTIONS.ID] === id);
    if (!trans) return { success: false, error: 'NOT_FOUND' };
    if (trans[COLUMNS.TRANSACTIONS.STATUS] === TRANSACTION_STATUS.VOID) {
      return { success: false, error: 'ALREADY_VOID', message: 'Transaksi sudah dibatalkan' };
    }

    updateRow(SHEET_NAMES.TRANSACTIONS, COLUMNS.TRANSACTIONS.ID, id, {
      [COLUMNS.TRANSACTIONS.STATUS]: TRANSACTION_STATUS.VOID,
      [COLUMNS.TRANSACTIONS.VOID_REASON]: sanitizeInput(reason)
    });

    const allocs = readSheet(SHEET_NAMES.PAYMENT_ALLOCATIONS)
      .filter(a => a[COLUMNS.PAYMENT_ALLOCATIONS.TRANSACTION_ID] === id);
    const billIds = allocs.map(a => a[COLUMNS.PAYMENT_ALLOCATIONS.BILL_ID]);
    if (billIds.length > 0) {
      recalculateBills(billIds);
    }

    logAudit(user.id, 'VOID', 'Transactions', id, { reason });
    return { success: true, data: { message: 'Transaksi berhasil dibatalkan' } };
  } finally {
    lock.releaseLock();
  }
}

// ============================================================
// REPORTS
// ============================================================
function handleReportIncome(payload) {
  const { start_date, end_date, category } = payload || {};
  let transactions = readSheet(SHEET_NAMES.TRANSACTIONS)
    .filter(t => t[COLUMNS.TRANSACTIONS.TYPE] === TRANSACTION_TYPE.INCOME && t[COLUMNS.TRANSACTIONS.STATUS] === TRANSACTION_STATUS.VALID);

  if (start_date) transactions = transactions.filter(t => t[COLUMNS.TRANSACTIONS.DATE] >= start_date);
  if (end_date) transactions = transactions.filter(t => t[COLUMNS.TRANSACTIONS.DATE] <= end_date);
  if (category) transactions = transactions.filter(t => t[COLUMNS.TRANSACTIONS.CATEGORY] === category);

  transactions.sort((a, b) => (a[COLUMNS.TRANSACTIONS.DATE] || '').localeCompare(b[COLUMNS.TRANSACTIONS.DATE] || ''));

  const total = transactions.reduce((sum, t) => sum + (parseFloat(t[COLUMNS.TRANSACTIONS.AMOUNT]) || 0), 0);

  const byCategory = {};
  transactions.forEach(t => {
    const cat = t[COLUMNS.TRANSACTIONS.CATEGORY] || 'Lain-lain';
    byCategory[cat] = (byCategory[cat] || 0) + (parseFloat(t[COLUMNS.TRANSACTIONS.AMOUNT]) || 0);
  });

  return { success: true, data: { transactions, total, by_category: byCategory } };
}

function handleReportExpense(payload) {
  const { start_date, end_date, category } = payload || {};
  let transactions = readSheet(SHEET_NAMES.TRANSACTIONS)
    .filter(t => t[COLUMNS.TRANSACTIONS.TYPE] === TRANSACTION_TYPE.EXPENSE && t[COLUMNS.TRANSACTIONS.STATUS] === TRANSACTION_STATUS.VALID);

  if (start_date) transactions = transactions.filter(t => t[COLUMNS.TRANSACTIONS.DATE] >= start_date);
  if (end_date) transactions = transactions.filter(t => t[COLUMNS.TRANSACTIONS.DATE] <= end_date);
  if (category) transactions = transactions.filter(t => t[COLUMNS.TRANSACTIONS.CATEGORY] === category);

  transactions.sort((a, b) => (a[COLUMNS.TRANSACTIONS.DATE] || '').localeCompare(b[COLUMNS.TRANSACTIONS.DATE] || ''));

  const total = transactions.reduce((sum, t) => sum + (parseFloat(t[COLUMNS.TRANSACTIONS.AMOUNT]) || 0), 0);

  const byCategory = {};
  transactions.forEach(t => {
    const cat = t[COLUMNS.TRANSACTIONS.CATEGORY] || 'Lain-lain';
    byCategory[cat] = (byCategory[cat] || 0) + (parseFloat(t[COLUMNS.TRANSACTIONS.AMOUNT]) || 0);
  });

  return { success: true, data: { transactions, total, by_category: byCategory } };
}

function handleReportMonthly(payload) {
  const { period } = payload || {};
  if (!period) return { success: false, error: 'MISSING_PERIOD' };

  const settings = getSettings();
  const transactions = readSheet(SHEET_NAMES.TRANSACTIONS)
    .filter(t => t[COLUMNS.TRANSACTIONS.STATUS] === TRANSACTION_STATUS.VALID);

  let openingBalance = parseFloat(settings.opening_balance) || 0;
  transactions.forEach(t => {
    if (t[COLUMNS.TRANSACTIONS.DATE] < period + '-01') {
      const amt = parseFloat(t[COLUMNS.TRANSACTIONS.AMOUNT]) || 0;
      if (t[COLUMNS.TRANSACTIONS.TYPE] === TRANSACTION_TYPE.INCOME) openingBalance += amt;
      else openingBalance -= amt;
    }
  });

  const monthTrans = transactions.filter(t => t[COLUMNS.TRANSACTIONS.DATE].startsWith(period));
  let income = 0;
  let expense = 0;
  monthTrans.forEach(t => {
    const amt = parseFloat(t[COLUMNS.TRANSACTIONS.AMOUNT]) || 0;
    if (t[COLUMNS.TRANSACTIONS.TYPE] === TRANSACTION_TYPE.INCOME) income += amt;
    else expense += amt;
  });

  const closingBalance = openingBalance + income - expense;

  const bills = readSheet(SHEET_NAMES.BILLS).filter(b => b[COLUMNS.BILLS.PERIOD] === period);
  const billSummary = {
    total: bills.length,
    paid: bills.filter(b => b[COLUMNS.BILLS.STATUS] === BILL_STATUS.PAID).length,
    partial: bills.filter(b => b[COLUMNS.BILLS.STATUS] === BILL_STATUS.PARTIAL).length,
    unpaid: bills.filter(b => b[COLUMNS.BILLS.STATUS] === BILL_STATUS.UNPAID).length,
    total_due: bills.reduce((sum, b) => sum + (parseFloat(b[COLUMNS.BILLS.AMOUNT_DUE]) || 0), 0),
    total_paid: bills.reduce((sum, b) => sum + (parseFloat(b[COLUMNS.BILLS.AMOUNT_PAID]) || 0), 0)
  };

  return {
    success: true,
    data: {
      period: period,
      opening_balance: openingBalance,
      income: income,
      expense: expense,
      closing_balance: closingBalance,
      transactions: monthTrans,
      bill_summary: billSummary
    }
  };
}

// ============================================================
// SETTINGS
// ============================================================
function handleGetSettings() {
  return { success: true, data: getSettings() };
}

function handleUpdateSettings(user, payload) {
  const allowedKeys = ['class_name', 'academic_year', 'default_dues_amount', 'opening_balance', 'start_period', 'end_period'];
  const updates = {};

  allowedKeys.forEach(key => {
    if (payload[key] !== undefined) {
      updates[key] = payload[key];
    }
  });

  if (Object.keys(updates).length === 0) {
    return { success: false, error: 'NO_UPDATES' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    Object.keys(updates).forEach(key => {
      setSetting(key, updates[key]);
    });

    // Deteksi perubahan yang memengaruhi tagihan iuran
    const before = getSettings();
    const after = { ...before, ...updates };
    const billKeys = ['start_period', 'end_period', 'default_dues_amount'];
    const billAffected = billKeys.some(k => updates[k] !== undefined && String(updates[k]) !== String(before[k] || ''));

    let regen = null;
    if (billAffected) {
      // Hapus semua tagihan + alokasi yatim + reset generated_periods
      const billsSheet = getSheet(SHEET_NAMES.BILLS);
      const bData = billsSheet.getDataRange().getValues();
      if (bData.length > 1) billsSheet.deleteRows(2, bData.length - 1);
      const allocs = readSheet(SHEET_NAMES.PAYMENT_ALLOCATIONS);
      if (allocs.length) {
        getSheet(SHEET_NAMES.PAYMENT_ALLOCATIONS).deleteRows(2, allocs.length);
      }
      setSetting('generated_periods', '[]');

      // Regenerate dari mahasiswa aktif
      regen = handleGenerateActiveBills(user, {});
    }

    logAudit(user.id, 'UPDATE', 'Settings', null, { updates: updates, regen: regen ? regen.data : null });
    return {
      success: true,
      data: {
        message: billAffected
          ? 'Pengaturan disimpan. Tagihan iuran otomatis disesuaikan.'
          : 'Pengaturan diperbarui'
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function getSettings() {
  const settingsSheet = getSheet(SHEET_NAMES.SETTINGS);
  if (!settingsSheet) return {};

  const data = settingsSheet.getDataRange().getValues();
  const settings = {};
  for (let i = 1; i < data.length; i++) {
    const key = data[i][0];
    const value = data[i][1];
    if (key) settings[key] = value !== undefined ? value.toString() : '';
  }
  return settings;
}

function setSetting(key, value) {
  const settingsSheet = getSheet(SHEET_NAMES.SETTINGS);
  const data = settingsSheet.getDataRange().getValues();
  let found = false;
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === key) {
      settingsSheet.getRange(i + 1, 2).setValue(value);
      found = true;
      break;
    }
  }
  if (!found) settingsSheet.appendRow([key, value]);
}

// ============================================================
// AUDIT LOG
// ============================================================
function handleListAudit(payload) {
  const { limit } = payload || {};
  let logs = readSheet(SHEET_NAMES.AUDIT_LOG);
  logs.sort((a, b) => (b[COLUMNS.AUDIT_LOG.TIMESTAMP] || '').localeCompare(a[COLUMNS.AUDIT_LOG.TIMESTAMP] || ''));
  const pageSize = parseInt(limit) || 100;
  return { success: true, data: logs.slice(0, pageSize) };
}

function logAudit(userId, action, entity, entityId, detail) {
  try {
    const log = {
      [COLUMNS.AUDIT_LOG.ID]: generateUUID(),
      [COLUMNS.AUDIT_LOG.TIMESTAMP]: nowISO(),
      [COLUMNS.AUDIT_LOG.USER_ID]: userId || '',
      [COLUMNS.AUDIT_LOG.ACTION]: action,
      [COLUMNS.AUDIT_LOG.ENTITY]: entity,
      [COLUMNS.AUDIT_LOG.ENTITY_ID]: entityId || '',
      [COLUMNS.AUDIT_LOG.DETAIL_JSON]: JSON.stringify(detail || {})
    };
    appendRow(SHEET_NAMES.AUDIT_LOG, log);
  } catch (e) {
    console.error('Audit log error:', e);
  }
}

// ============================================================
// DATABASE HELPERS
// ============================================================
function getSpreadsheet() {
  return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
}

function getSheet(name) {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    const headers = getHeadersForSheet(name);
    if (headers.length > 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    }
  }
  return sheet;
}

function getHeadersForSheet(name) {
  switch (name) {
    case SHEET_NAMES.USERS:
      return [COLUMNS.USERS.ID, COLUMNS.USERS.USERNAME, COLUMNS.USERS.NAME, COLUMNS.USERS.PASSWORD_HASH, COLUMNS.USERS.SALT, COLUMNS.USERS.ROLE, COLUMNS.USERS.IS_ACTIVE, COLUMNS.USERS.CREATED_AT];
    case SHEET_NAMES.STUDENTS:
      return [COLUMNS.STUDENTS.ID, COLUMNS.STUDENTS.NIM, COLUMNS.STUDENTS.NAME, COLUMNS.STUDENTS.STATUS, COLUMNS.STUDENTS.CREATED_AT];
    case SHEET_NAMES.SETTINGS:
      return [COLUMNS.SETTINGS.KEY, COLUMNS.SETTINGS.VALUE];
    case SHEET_NAMES.BILLS:
      return [COLUMNS.BILLS.ID, COLUMNS.BILLS.STUDENT_ID, COLUMNS.BILLS.PERIOD, COLUMNS.BILLS.AMOUNT_DUE, COLUMNS.BILLS.AMOUNT_PAID, COLUMNS.BILLS.STATUS, COLUMNS.BILLS.NOTE, COLUMNS.BILLS.CREATED_AT, COLUMNS.BILLS.UPDATED_AT];
    case SHEET_NAMES.TRANSACTIONS:
      return [COLUMNS.TRANSACTIONS.ID, COLUMNS.TRANSACTIONS.DATE, COLUMNS.TRANSACTIONS.TYPE, COLUMNS.TRANSACTIONS.CATEGORY, COLUMNS.TRANSACTIONS.AMOUNT, COLUMNS.TRANSACTIONS.DESCRIPTION, COLUMNS.TRANSACTIONS.STUDENT_ID, COLUMNS.TRANSACTIONS.STATUS, COLUMNS.TRANSACTIONS.VOID_REASON, COLUMNS.TRANSACTIONS.CREATED_BY, COLUMNS.TRANSACTIONS.CREATED_AT];
    case SHEET_NAMES.PAYMENT_ALLOCATIONS:
      return [COLUMNS.PAYMENT_ALLOCATIONS.ID, COLUMNS.PAYMENT_ALLOCATIONS.TRANSACTION_ID, COLUMNS.PAYMENT_ALLOCATIONS.BILL_ID, COLUMNS.PAYMENT_ALLOCATIONS.AMOUNT, COLUMNS.PAYMENT_ALLOCATIONS.CREATED_AT];
    case SHEET_NAMES.AUDIT_LOG:
      return [COLUMNS.AUDIT_LOG.ID, COLUMNS.AUDIT_LOG.TIMESTAMP, COLUMNS.AUDIT_LOG.USER_ID, COLUMNS.AUDIT_LOG.ACTION, COLUMNS.AUDIT_LOG.ENTITY, COLUMNS.AUDIT_LOG.ENTITY_ID, COLUMNS.AUDIT_LOG.DETAIL_JSON];
    default:
      return [];
  }
}

function readSheet(name) {
  const sheet = getSheet(name);
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];
  const headers = data[0];
  const rows = [];
  for (let i = 1; i < data.length; i++) {
    const row = {};
    for (let j = 0; j < headers.length; j++) {
      const raw = data[i][j];
      let val;
      if (raw instanceof Date && !isNaN(raw.getTime())) {
        // Kolom period: simpan sebagai YYYY-MM agar dedup konsisten
        if (headers[j] === 'period') {
          val = raw.getFullYear() + '-' + String(raw.getMonth() + 1).padStart(2, '0');
        } else {
          // Kolom tanggal lain: pakai ISO agar konsisten
          val = raw.toISOString();
        }
      } else {
        val = raw !== undefined && raw !== null ? raw.toString() : '';
      }
      row[headers[j]] = val;
    }
    rows.push(row);
  }
  return rows;
}

function appendRow(name, rowData) {
  const sheet = getSheet(name);
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const row = headers.map(h => rowData[h] !== undefined ? rowData[h] : '');
  sheet.appendRow(row);
}

function updateRow(name, keyColumn, keyValue, updates) {
  const sheet = getSheet(name);
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const keyIndex = headers.indexOf(keyColumn);
  if (keyIndex === -1) return false;
  for (let i = 1; i < data.length; i++) {
    if (data[i][keyIndex].toString() === keyValue.toString()) {
      Object.keys(updates).forEach(col => {
        const colIndex = headers.indexOf(col);
        if (colIndex !== -1) {
          sheet.getRange(i + 1, colIndex + 1).setValue(updates[col]);
        }
      });
      return true;
    }
  }
  return false;
}

function deleteRow(name, keyColumn, keyValue) {
  const sheet = getSheet(name);
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const keyIndex = headers.indexOf(keyColumn);
  if (keyIndex === -1) return false;
  for (let i = data.length - 1; i >= 1; i--) {
    if (String(data[i][keyIndex]) === String(keyValue)) {
      sheet.deleteRow(i + 1);
      return true;
    }
  }
  return false;
}

// ============================================================
// UTILITIES
// ============================================================
function compareNim(nimA, nimB) {
  return String(nimA || '').localeCompare(String(nimB || ''), undefined, { numeric: true, sensitivity: 'base' });
}

function generateUUID() {
  return Utilities.getUuid();
}

function nowISO() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss");
}

function hashPassword(password, salt) {
  const input = password + salt;
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input, Utilities.Charset.UTF_8);
  return digest.map(byte => {
    const hex = (byte < 0 ? byte + 256 : byte).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('');
}

function generateToken() {
  const bytes = Utilities.getUuid() + Date.now().toString() + Math.random().toString();
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes, Utilities.Charset.UTF_8);
  return digest.map(byte => {
    const hex = (byte < 0 ? byte + 256 : byte).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('');
}

function sanitizeInput(input) {
  if (!input) return '';
  let str = input.toString().trim();
  if (/^[=+\-@]/.test(str)) {
    str = '\'' + str;
  }
  return str;
}

function normalizePeriod(input) {
  if (!input) return null;
  const s = String(input).trim();
  // If it's already YYYY-MM
  let m = s.match(/^(\d{4})-(\d{1,2})$/);
  if (m) return m[1] + '-' + String(m[2]).padStart(2, '0');
  // If it's a Date-like string, try Date parsing
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }
  return null;
}

function generatePeriods(start, end) {
  const startNorm = normalizePeriod(start);
  const endNorm = normalizePeriod(end);
  if (!startNorm || !endNorm) return [];
  const periods = [];
  let [sy, sm] = startNorm.split('-').map(Number);
  const [ey, em] = endNorm.split('-').map(Number);
  while (sy < ey || (sy === ey && sm <= em)) {
    periods.push(sy + '-' + String(sm).padStart(2, '0'));
    sm++;
    if (sm > 12) { sm = 1; sy++; }
  }
  return periods;
}

// ============================================================
// SEED FUNCTIONS - JALANKAN SEKALI DI EDITOR
// ============================================================
function seedUsers() {
  const sheet = getSheet(SHEET_NAMES.USERS);
  const data = sheet.getDataRange().getValues();
  if (data.length > 1) {
    Logger.log('Users sudah ada. Lewati seed.');
    return;
  }
  const salt1 = generateUUID();
  const salt2 = generateUUID();
  const password1 = 'admin123';
  const password2 = 'bendahara123';
  const users = [
    {
      [COLUMNS.USERS.ID]: generateUUID(),
      [COLUMNS.USERS.USERNAME]: 'super_admin',
      [COLUMNS.USERS.NAME]: 'Super Admin',
      [COLUMNS.USERS.PASSWORD_HASH]: hashPassword(password1, salt1),
      [COLUMNS.USERS.SALT]: salt1,
      [COLUMNS.USERS.ROLE]: ROLES.SUPER_ADMIN,
      [COLUMNS.USERS.IS_ACTIVE]: 'true',
      [COLUMNS.USERS.CREATED_AT]: nowISO()
    },
    {
      [COLUMNS.USERS.ID]: generateUUID(),
      [COLUMNS.USERS.USERNAME]: 'bendahara',
      [COLUMNS.USERS.NAME]: 'Bendahara',
      [COLUMNS.USERS.PASSWORD_HASH]: hashPassword(password2, salt2),
      [COLUMNS.USERS.SALT]: salt2,
      [COLUMNS.USERS.ROLE]: ROLES.BENDAHARA,
      [COLUMNS.USERS.IS_ACTIVE]: 'true',
      [COLUMNS.USERS.CREATED_AT]: nowISO()
    }
  ];
  users.forEach(u => appendRow(SHEET_NAMES.USERS, u));
  Logger.log('Seed users berhasil!');
  Logger.log('Super Admin: username=super_admin, password=' + password1);
  Logger.log('Bendahara: username=bendahara, password=' + password2);
  Logger.log('PENTING: Ganti password setelah login pertama kali!');
}

function seedSettings() {
  const settings = {
    class_name: 'Kelas Contoh',
    academic_year: '2026/2027',
    default_dues_amount: CONFIG.DEFAULT_DUES_AMOUNT,
    opening_balance: CONFIG.OPENING_BALANCE,
    start_period: '2026-09',
    end_period: '2027-06'
  };
  Object.keys(settings).forEach(key => setSetting(key, settings[key]));
  Logger.log('Seed settings berhasil!');
}

function setupAll() {
  const ss = getSpreadsheet();
  Logger.log('Target spreadsheet: ' + ss.getName() + ' (ID: ' + ss.getId() + ')');
  Object.values(SHEET_NAMES).forEach(name => getSheet(name));
  seedUsers();
  seedSettings();
  Logger.log('Setup lengkap selesai!');
}

// JALANKAN SEKALI: perbaiki start_period/end_period yang tersimpan sebagai Date,
// hapus semua tagihan lama, lalu generate ulang dari mahasiswa aktif.
function fixPeriodsAndRegen() {
  const startNorm = normalizePeriod(getSettings().start_period);
  const endNorm = normalizePeriod(getSettings().end_period);
  if (startNorm) setSetting('start_period', startNorm);
  if (endNorm) setSetting('end_period', endNorm);
  Logger.log('Periode dinormalisasi: ' + startNorm + ' s/d ' + endNorm);

  const billsSheet = getSheet(SHEET_NAMES.BILLS);
  const data = billsSheet.getDataRange().getValues();
  if (data.length > 1) {
    billsSheet.deleteRows(2, data.length - 1);
    Logger.log('Hapus ' + (data.length - 1) + ' tagihan lama');
  }

  const result = handleGenerateBills({ id: 'system-fix' }, {});
  Logger.log('Hasil regenerate: ' + JSON.stringify(result));
  return result;
}

// ============================================================
// DIAGNOSTIK - JALANKAN UNTUK CEK KONDISI SPREADSHEET
// ============================================================
function wipeBills() {
  const billsSheet = getSheet(SHEET_NAMES.BILLS);
  const data = billsSheet.getDataRange().getValues();
  let removed = 0;
  if (data.length > 1) {
    billsSheet.deleteRows(2, data.length - 1);
    removed = data.length - 1;
  }
  // Bersihkan alokasi yatim
  const allocs = readSheet(SHEET_NAMES.PAYMENT_ALLOCATIONS);
  if (allocs.length) {
    const allocSheet = getSheet(SHEET_NAMES.PAYMENT_ALLOCATIONS);
    allocSheet.deleteRows(2, allocs.length);
  }
  setSetting('generated_periods', '[]');
  Logger.log('Hapus ' + removed + ' tagihan + semua alokasi. Generated_periods direset.');
  return { success: true, data: { removed } };
}

function diagnose() {
  const ss = getSpreadsheet();
  const sheetNames = ss.getSheets().map(s => s.getName());
  const report = {
    spreadsheet_name: ss.getName(),
    spreadsheet_id: ss.getId(),
    sheets: sheetNames
  };

  ['Users', 'Settings'].forEach(name => {
    const sh = ss.getSheetByName(name);
    if (sh) {
      const vals = sh.getDataRange().getValues();
      report[name + '_rows'] = Math.max(0, vals.length - 1);
    } else {
      report[name + '_rows'] = 'SHEET TIDAK ADA';
    }
  });

  // Cetak ke Logger (liat di View > Executions) dan kirim lewat API
  const text = JSON.stringify(report, null, 2);
  Logger.log('DIAGNOSTIK:\n' + text);

  return jsonResponse({ success: true, data: report });
}
