# Blueprint v2: Sistem Pencatatan Kas Kelas

> **Versi 2.1 (keputusan desain final).** Stack: **React JS + Tailwind CSS + Google Spreadsheet (DB) + Google Apps Script (API)**
> Peran dokumen: Software Engineer & Project Manager

---

## 1. Ringkasan & Ruang Lingkup

### 1.1 Tujuan
Aplikasi internal untuk mencatat dan melaporkan kas kelas secara rapi, khusus dipakai oleh **2 pengguna**: Super Admin dan Bendahara.

### 1.2 Fitur yang DIKERJAKAN (final scope)
| # | Fitur | Ringkasan |
|---|---|---|
| 1 | Laporan pemasukan kas | Daftar & rekap semua pemasukan (iuran + pemasukan lain) |
| 2 | Laporan pengeluaran kas | Daftar & rekap semua pengeluaran per kategori |
| 3 | Saldo kas kelas | Saldo real-time hasil hitung otomatis |
| 4 | Daftar nama mahasiswa | CRUD data mahasiswa |
| 5 | Laporan bulanan | Rekap per bulan: pemasukan, pengeluaran, saldo awal/akhir, status iuran |
| 6 | Tagihan iuran per bulan | Tagihan tiap mahasiswa per bulan, **bisa dicicil dengan nominal bebas diinput** |
| 7 | Akses 2 user saja | `super_admin` dan `bendahara` |

### 1.3 DI LUAR scope (sengaja dibuang)
Login mahasiswa/anggota, mahasiswa baru di tengah periode (daftar mahasiswa = satu kelas yang tetap), wali kelas/viewer, notifikasi WA/email, PWA, multi-kelas, payment gateway, upload bukti, kwitansi otomatis.

---

## 2. Peran & Hak Akses (2 User)

| Kemampuan | Super Admin | Bendahara |
|---|---|---|
| Login & lihat semua data/laporan | ✅ | ✅ |
| Kelola daftar mahasiswa (tambah/ubah/nonaktif) | ✅ | ✅ |
| Catat pemasukan & pengeluaran | ✅ | ✅ |
| Buat tagihan iuran bulanan | ✅ | ✅ |
| Catat cicilan/pembayaran tagihan | ✅ | ✅ |
| Void (batalkan) transaksi | ✅ | ❌ (hanya mengajukan alasan, atau tidak ada) |
| Ubah pengaturan (nominal iuran default, saldo awal) | ✅ | ❌ |
| Ganti/reset password user | ✅ | ❌ (hanya password sendiri) |
| Lihat audit log | ✅ | ❌ |
| Export laporan | ✅ | ✅ |

> **Asumsi:** pembagian hak di atas adalah usulan. Silakan sesuaikan, terutama apakah bendahara boleh *void* transaksi. Hanya 2 akun yang ada; tidak ada fitur registrasi publik.

---

## 3. Arsitektur

```
┌──────────────┐   fetch (JSON)   ┌─────────────────────────┐   SpreadsheetApp   ┌───────────────────┐
│ React + TW   │ ───────────────► │ Google Apps Script       │ ─────────────────► │ Google Spreadsheet │
│ (Frontend)   │ ◄─────────────── │ Web App (API + Auth)     │ ◄───────────────── │ (Database)         │
└──────────────┘                  └─────────────────────────┘                    └───────────────────┘
   Hosting statis                   LockService, CacheService, Trigger (backup)
   (Vercel/Netlify)
```

### 3.1 Teknologi
| Layer | Pilihan |
|---|---|
| Frontend | React 18 + Vite, React Router, TanStack Query, React Hook Form + Zod, Recharts, lucide-react |
| Styling | Tailwind CSS |
| Backend | Google Apps Script (Web App) |
| Database | Google Spreadsheet |
| Tooling | Git/GitHub, `clasp` untuk sinkron kode Apps Script |
| Hosting FE | Vercel / Netlify / GitHub Pages |

### 3.2 Catatan Teknis Penting
1. Kirim `POST` dengan `Content-Type: text/plain;charset=utf-8` (isi JSON string) agar tidak memicu CORS preflight.
2. Deploy Web App: *Execute as: Me*, *Access: Anyone*. Keamanan lewat login + token buatan sendiri.
3. Semua operasi tulis dibungkus `LockService.getScriptLock()`.
4. Baca sheet sekali (`getDataRange().getValues()`), olah di memori; jangan baca per-sel dalam loop.
5. Setiap update backend: *Manage deployments → Edit → New version* agar URL tetap sama.
6. Zona waktu: `Asia/Jakarta`.

---

## 4. Desain Database (Spreadsheet)

> Satu file Spreadsheet, satu sheet = satu tabel, baris 1 = header, `id` = UUID.

### 4.1 `Users` (hanya 2 baris)
| Kolom | Keterangan |
|---|---|
| id | UUID |
| username | Unik |
| name | Nama tampilan |
| password_hash | SHA-256 + salt |
| salt | Acak per user |
| role | `super_admin` / `bendahara` |
| is_active | boolean |
| created_at | datetime |

### 4.2 `Students` (Daftar Mahasiswa)
| Kolom | Keterangan |
|---|---|
| id | UUID |
| nim | Nomor induk mahasiswa (unik) |
| name | Nama lengkap |
| status | `active` / `inactive` |
| created_at | datetime |

### 4.3 `Settings`
| key | contoh value |
|---|---|
| class_name | Nama kelas |
| academic_year | Tahun akademik |
| default_dues_amount | Nominal tagihan default per bulan (bisa diubah per tagihan) |
| opening_balance | Saldo awal kas |
| start_period | Bulan pertama tagihan (mis. `2026-09`) |
| end_period | Bulan terakhir tagihan (mis. `2027-06`); tagihan dibuat untuk semua bulan start–end |

### 4.4 `Bills` (Tagihan Iuran Bulanan)
| Kolom | Keterangan |
|---|---|
| id | UUID |
| student_id | FK → Students |
| period | Format `YYYY-MM` (mis. `2026-10`) |
| amount_due | Nominal tagihan (default dari Settings, bisa diedit) |
| amount_paid | Total cicilan terkumpul (cache dari `PaymentAllocations`) |
| status | `unpaid` / `partial` / `paid` |
| note | Catatan opsional |
| created_at, updated_at | datetime |

> Unik: kombinasi `student_id + period` (tidak boleh ada tagihan ganda).

### 4.5 `Transactions` (Satu-satunya sumber kebenaran arus kas)
| Kolom | Keterangan |
|---|---|
| id | UUID |
| date | Tanggal transaksi |
| type | `income` / `expense` |
| category | Iuran, Donasi, Lain-lain (income) / ATK, Konsumsi, Kegiatan, dll (expense) |
| amount | Angka positif |
| description | Keterangan |
| student_id | Terisi untuk pembayaran iuran (kategori `Iuran`) |
| status | `valid` / `void` |
| void_reason | Alasan pembatalan |
| created_by | FK → Users |
| created_at | datetime |

### 4.5b `PaymentAllocations` (Pembagian pembayaran ke tagihan)
| Kolom | Keterangan |
|---|---|
| id | UUID |
| transaction_id | FK → Transactions (pembayaran iuran) |
| bill_id | FK → Bills (tagihan bulan yang menerima alokasi) |
| amount | Bagian dari pembayaran yang dialokasikan ke tagihan ini |
| created_at | datetime |

> Satu pembayaran bisa terbagi ke beberapa tagihan (lunasi bulan ini, sisanya ke bulan berikutnya). Satu tagihan bisa menerima banyak alokasi (cicilan berkali-kali).

### 4.6 `AuditLog` (opsional tapi disarankan)
`id`, `timestamp`, `user_id`, `action`, `entity`, `entity_id`, `detail_json`

### 4.7 Relasi
```
Students ──< Bills
Students ──< Transactions (income, kategori "Iuran")
Transactions ──< PaymentAllocations >── Bills
Transactions (income lain / expense) berdiri sendiri, tanpa alokasi
Users ──< Transactions.created_by
```

### 4.8 Aturan Perhitungan
- **Saldo kas** = `opening_balance + Σ income(valid) − Σ expense(valid)`. Tidak disimpan di sel, selalu dihitung.
- **Pemasukan iuran** = transaksi `income` kategori `Iuran`. Pembagiannya ke tagihan dicatat di `PaymentAllocations`, sehingga laporan pemasukan, saldo, dan status tagihan selalu sinkron.
- `Bills.amount_paid` = Σ alokasi dari transaksi **valid** pada tagihan tersebut; `status` dihitung ulang setiap ada pembayaran/void:
  - `paid` jika `amount_paid >= amount_due`
  - `partial` jika `0 < amount_paid < amount_due`
  - `unpaid` jika `amount_paid = 0`
- Transaksi tidak pernah dihapus fisik; pembatalan lewat `void`.

---

## 5. Logika Fitur Inti: Tagihan, Cicilan & Kelebihan Bayar

### 5.1 Keputusan Desain (sudah disepakati)
1. Hak akses Super Admin vs Bendahara sesuai tabel Bagian 2.
2. **Kelebihan bayar dialokasikan otomatis ke bulan berikutnya.**
3. Daftar mahasiswa = **satu kelas yang tetap**; tidak ada skenario mahasiswa baru di tengah periode.
4. **Setiap mahasiswa boleh mencicil di setiap tagihan bulanannya**, berapa kali pun, dengan nominal bebas.

### 5.2 Membuat Tagihan
- Tagihan dibuat **sekaligus untuk seluruh bulan** dari `start_period` sampai `end_period`, untuk semua mahasiswa aktif (aksi "Generate tagihan periode").
- Nominal default dari Settings; bisa diubah per bulan atau per mahasiswa (mis. keringanan).
- Pembuatan bersifat idempotent: kombinasi `student_id + period` yang sudah ada dilewati.
- Tagihan bulan mendatang sudah ada sehingga bisa menampung alokasi kelebihan bayar.

### 5.3 Mencatat Cicilan / Pembayaran
```
Buka tagihan mahasiswa → klik "Bayar/Cicil" → isi nominal & tanggal
  → UI menampilkan PRATINJAU alokasi sebelum disimpan
  → (dalam Lock) insert Transactions (income, Iuran, student_id)
  → bagi nominal ke tagihan → insert PaymentAllocations
  → hitung ulang Bills.amount_paid & status → saldo & laporan ikut berubah
```

**Aturan alokasi (urut):**
1. Nominal pertama masuk ke **tagihan bulan yang dipilih** sampai lunas (maksimal sebesar sisanya).
2. Sisa nominal mengalir ke **bulan berikutnya yang belum lunas**, berurutan dari yang terdekat.
3. Jika seluruh tagihan sampai `end_period` sudah lunas dan masih ada sisa → **ditolak** dengan pesan jelas (nominal maksimum yang bisa diterima ditampilkan).

**Contoh** (iuran Rp 20.000/bulan, Budi mencicil tagihan Oktober):

| Kejadian | Nominal | Alokasi | Status Okt | Status Nov |
|---|---|---|---|---|
| Cicilan 1 (5 Okt) | 8.000 | Okt 8.000 | partial (sisa 12.000) | unpaid |
| Cicilan 2 (12 Okt) | 7.000 | Okt 7.000 | partial (sisa 5.000) | unpaid |
| Cicilan 3 (20 Okt) | 30.000 | Okt 5.000 + Nov 20.000 + Des 5.000 | paid | paid | 

> Contoh di atas menunjukkan satu tagihan bisa dicicil berkali-kali dan kelebihan bayar otomatis mengalir ke bulan berikutnya (Desember berstatus partial, sisa 15.000).

### 5.4 Pembatalan (Void)
Void transaksi iuran → seluruh `PaymentAllocations`-nya tidak lagi dihitung → `amount_paid` dan `status` semua tagihan terdampak dihitung ulang. Hanya Super Admin yang bisa void.

### 5.5 Tampilan Status Tagihan per Mahasiswa
Matriks mahasiswa × bulan dengan warna: hijau (lunas), kuning (cicil), merah (belum, lewat bulan berjalan), abu-abu (belum jatuh tempo). Klik sel → detail riwayat cicilan tagihan tersebut.

---

## 6. Desain API (Apps Script)

### 6.1 Format
```json
Request : { "action": "transactions.create", "token": "<token>", "payload": { } }
Response: { "success": true, "data": { }, "error": null }
```

### 6.2 Daftar Action
| Action | Role | Fungsi |
|---|---|---|
| `auth.login` / `auth.logout` / `auth.me` | publik/semua | Autentikasi & sesi |
| `auth.changePassword` | semua (diri sendiri) | Ganti password |
| `users.resetPassword` | super_admin | Reset password user lain |
| `dashboard.summary` | semua | Saldo, pemasukan & pengeluaran bulan ini, jumlah tagihan belum lunas |
| `students.list/create/update/setStatus` | semua | Kelola mahasiswa |
| `students.import` | semua | Import massal dari CSV |
| `bills.generate` | semua | Buat tagihan semua bulan (start–end) untuk semua mahasiswa aktif |
| `bills.list` | semua | Filter periode/mahasiswa/status |
| `bills.update` | semua | Ubah nominal/catatan tagihan |
| `bills.previewPay` | semua | Pratinjau pembagian alokasi sebelum disimpan |
| `bills.pay` | semua | Catat cicilan: buat transaksi income + alokasi ke tagihan (termasuk bulan berikutnya) |
| `bills.history` | semua | Riwayat cicilan satu tagihan |
| `transactions.list` | semua | Daftar + filter + pagination |
| `transactions.create` | semua | Pemasukan lain / pengeluaran |
| `transactions.update` | semua | Ubah transaksi non-cicilan |
| `transactions.void` | super_admin | Batalkan transaksi |
| `reports.income` | semua | Laporan pemasukan (rentang tanggal) |
| `reports.expense` | semua | Laporan pengeluaran (rentang tanggal) |
| `reports.monthly` | semua | Rekap bulanan |
| `reports.export` | semua | Ekspor CSV/PDF ke Drive |
| `settings.get` | semua | Baca pengaturan |
| `settings.update` | super_admin | Ubah pengaturan |
| `audit.list` | super_admin | Lihat audit log |

### 6.3 Struktur Folder Apps Script
```
/apps-script
 ├─ Code.gs          // doGet/doPost + router
 ├─ Config.gs        // nama sheet, ID spreadsheet
 ├─ Auth.gs          // login, token, hash, role guard
 ├─ Db.gs            // helper generik: readAll, insert, update, findBy
 ├─ Students.gs
 ├─ Bills.gs         // generate, pay, alokasi, recalc status
 ├─ Transactions.gs
 ├─ Reports.gs
 ├─ Settings.gs
 ├─ Triggers.gs      // backup mingguan
 └─ Utils.gs
```

---

## 7. Desain Frontend

### 7.1 Halaman
| Rute | Halaman | Isi |
|---|---|---|
| `/login` | Login | Form username & password |
| `/` | Dashboard | Kartu saldo, pemasukan/pengeluaran bulan ini, tagihan belum lunas, grafik tren 6 bulan, transaksi terakhir |
| `/mahasiswa` | Daftar Mahasiswa | Tabel, cari, tambah/ubah/nonaktif, import CSV |
| `/tagihan` | Tagihan Iuran | Pilih bulan → tabel mahasiswa (nominal, terbayar, sisa, status) + tombol **Cicil**; matriks status mahasiswa × bulan; tombol "Generate tagihan periode" |
| `/pemasukan` | Laporan Pemasukan | Filter tanggal/kategori, total, export |
| `/pengeluaran` | Laporan Pengeluaran | Filter tanggal/kategori, total, export, tombol tambah |
| `/laporan-bulanan` | Laporan Bulanan | Pilih bulan: saldo awal, total masuk, total keluar, saldo akhir, daftar transaksi, rekap iuran (lunas/cicil/belum) |
| `/pengaturan` | Pengaturan | Nominal default, saldo awal, kelola password (super admin: reset user lain, audit log) |

### 7.2 Komponen Kunci
StatCard, DataTable (sort/filter/pagination), BillTable dengan badge status (hijau lunas / kuning cicil / merah belum), PayModal (input nominal cicilan + sisa tagihan + pratinjau alokasi ke bulan berikutnya), DuesMatrix, TransactionFormModal, MonthPicker, ConfirmDialog, Toast, Skeleton.

### 7.3 Struktur Folder
```
/src
 ├─ api/            // client.js (fetch wrapper), per modul
 ├─ components/ui, components/layout
 ├─ features/ auth | dashboard | students | bills | income | expense | monthly | settings
 ├─ hooks/  lib/  routes/
 ├─ App.jsx  main.jsx
```

### 7.4 Pedoman UX
Mobile-first (bendahara sering input lewat HP), skeleton loading (GAS bisa 1–3 detik), format `Rp 10.000`, tanggal `dd MMM yyyy`, input nominal dengan pemisah ribuan otomatis, konfirmasi sebelum aksi destruktif.

---

## 8. Keamanan (Khusus 2 User)

| Risiko | Mitigasi |
|---|---|
| Web App publik | Semua action selain login wajib token valid |
| Password bocor | Hash SHA-256 + salt, tidak ada plaintext |
| Token dicuri | Token acak, kedaluwarsa 12 jam, disimpan di `CacheService`; logout menghapusnya |
| Brute force login | Batasi percobaan gagal (mis. 5x → tunggu 15 menit) via CacheService |
| Akses tidak sah | Role guard **di backend** untuk setiap action |
| Tidak ada registrasi | Akun dibuat manual langsung di sheet `Users` (seed awal); tidak ada endpoint pendaftaran |
| Edit manual di Sheet | Spreadsheet dibagikan privat; Protected Range pada sheet inti |
| Race condition | `LockService` |
| Injeksi formula | Sanitasi input yang diawali `=`, `+`, `-`, `@` |
| Kehilangan data | Void (bukan hapus), AuditLog, backup mingguan otomatis |
| URL API bocor | Simpan di `.env`, jangan commit |

---

## 9. Rencana Proyek

### 9.1 Roadmap (sprint 1 minggu)
| Sprint | Fokus | Hasil |
|---|---|---|
| **0** (2–3 hari) | Persiapan | Repo, Vite+Tailwind, Spreadsheet + skema, `clasp`, wireframe |
| **1** | Fondasi & Auth | Router API, helper DB, login/logout, 2 role, layout |
| **2** | Mahasiswa & Pengaturan | CRUD mahasiswa, import CSV, settings |
| **3** | Transaksi | Pemasukan lain & pengeluaran, daftar + filter, void |
| **4** | Tagihan & Cicilan | Generate tagihan periode, tabel/matriks tagihan, modal cicil + alokasi ke bulan berikutnya, hitung ulang status |
| **5** | Laporan & Dashboard | Laporan pemasukan, pengeluaran, bulanan, saldo, grafik, export |
| **6** | Hardening & UAT | Bug fix, uji dengan bendahara, dokumentasi, rilis v1.0 |

**Estimasi total (solo, paruh waktu): ± 4–5 minggu.**

### 9.2 Prioritas (MoSCoW)
- **Must:** login 2 user, mahasiswa, tagihan + cicilan, pemasukan/pengeluaran, saldo, laporan bulanan.
- **Should:** export CSV/PDF, audit log, void, import CSV.
- **Could:** grafik tren, backup otomatis terjadwal.
- **Won't (v1):** semua yang ada di bagian 1.3.

### 9.3 Acceptance Criteria Utama
| Fitur | Kriteria |
|---|---|
| Cicilan | Satu tagihan bisa dicicil berkali-kali dengan nominal bebas > 0; status & saldo berubah otomatis; tersimpan < 3 detik |
| Kelebihan bayar | Sisa nominal otomatis mengalir ke bulan berikutnya berurutan; ditolak hanya jika melebihi total sisa seluruh periode |
| Saldo | Selalu sama dengan saldo awal + Σ masuk − Σ keluar (transaksi valid) |
| Laporan bulanan | Saldo akhir bulan N = saldo awal bulan N+1 |
| Akses | Tanpa token/role salah → ditolak backend dengan `UNAUTHORIZED`/`FORBIDDEN` |
| Void | Transaksi void tidak terhitung di saldo/laporan; status tagihan ikut diperbarui |

### 9.4 Definition of Done
Sesuai acceptance criteria, validasi di FE & BE, responsif ≥ 360px, tanpa error console, error API ditampilkan ramah, ter-commit & lolos self-review.

### 9.5 Risiko
| Risiko | Mitigasi |
|---|---|
| GAS lambat | Cache, skeleton, pagination |
| Data rusak karena edit manual | Protected Range, backup, void |
| Selisih saldo | Saldo dihitung dari transaksi, bukan disimpan; uji rekonsiliasi |
| Scope creep | Patuhi daftar 7 fitur; tambahan masuk backlog |
| URL deploy GAS berubah | Selalu edit deployment yang ada, bukan buat baru |

---

## 10. Pengujian
- **Unit:** util hitung saldo, hitung status tagihan, format (Vitest).
- **Skenario cicilan:** bayar sebagian → bayar sisa → bayar berlebih (mengalir ke bulan berikutnya) → void → semua status kembali benar; bayar melebihi total sisa periode ditolak.
- **API:** koleksi request (Thunder Client/Postman) termasuk kasus token salah & role salah.
- **Data:** uji dengan ±50 mahasiswa × 12 bulan.
- **UAT:** bendahara memakai paralel dengan catatan manual selama 2 minggu.

---

## 11. Deployment & Operasional
1. `clasp push` kode Apps Script → buat versi baru di Deployments.
2. Set `VITE_API_URL` di hosting FE → deploy dari branch `main`.
3. Seed 2 user langsung di sheet `Users` (hash dibuat dengan fungsi helper sekali jalan di editor Apps Script).
4. Smoke test: login → buat tagihan → cicil → cek saldo & laporan bulanan.
5. Backup: trigger mingguan `makeCopy` ke folder Drive khusus.

---

## 12. Struktur Repositori
```
kas-kelas/
 ├─ frontend/
 ├─ apps-script/
 ├─ docs/
 ├─ Blueprint.md
 └─ README.md
```

---

## 13. Checklist Langkah Berikutnya
- [x] Hak akses Super Admin vs Bendahara disetujui (Bagian 2).
- [x] Kelebihan bayar dialokasikan ke bulan berikutnya (Bagian 5).
- [x] Mahasiswa tetap satu kelas, tanpa tambahan di tengah periode.
- [ ] Tentukan `start_period` dan `end_period` (mis. September 2026 – Juni 2027) dan nominal iuran default.
- [ ] Siapkan daftar kategori pemasukan & pengeluaran.
- [ ] Buat Spreadsheet & sheet sesuai Bagian 4.
- [ ] Inisialisasi Apps Script (`clasp`) & React (Vite + Tailwind).
- [ ] Kerjakan Sprint 1 (Auth & fondasi API).

---
*Versi dokumen: 2.1 — keputusan final: alokasi kelebihan bayar ke bulan berikutnya, cicilan per tagihan bulanan, roster mahasiswa tetap.*
