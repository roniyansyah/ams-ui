# Dokumentasi Penyesuaian Tampilan & Fitur Admin Users (`# Personal → User`) — `roni-021-admin-users`

Dokumentasi ini mencatat penyempurnaan antarmuka **desktop & mobile** serta penyesuaian alur pengelolaan akun pada modul **Admin Users (`src/components/admin/views/Users/`)**, halaman detail profil user (**`/admin/users/[id]`**), dan penguncian profil terverifikasi (**`IdentityForm.tsx`**), selaras dengan sistem desain `/admin` (`roni-018` Branches, `roni-019` Admin Layout, dan `roni-020` Roles & Permissions).

> **Status**: **Sudah Diimplementasikan & Terverifikasi Build (Frontend + Simulasi Backend `backend/*.mjs`)**

---

## 1. Audit Sifat Data (Statis vs Dinamis)

| Bagian | Sifat Data | Sumber / Endpoint |
| :--- | :---: | :--- |
| Daftar Pengguna, Pagination, Filter & Sort (`search`, `role`, `branch_id`, `status`, `verified`, `inactive_6m`, `sort`) | **Dinamis** | `GET /api/v1/admin/users` |
| Statistik KPI (Global: 6 kartu · Cabang: 5 kartu tanpa `Total Pengguna`) | **Dinamis** *(agregat penuh sesuai scope cabang)* | `payload.stats` dari `GET /api/v1/admin/users` |
| Detail Profil Lengkap User, Riwayat Program (`program_accesses`), Jumlah Order & Sertifikat | **Dinamis** | `GET /api/v1/admin/users/:id` |
| Tambah Pengguna baru (opsi password default `12345678`, WA, role, cabang, status, verifikasi) | **Dinamis** | `POST /api/v1/admin/users` |
| Edit Pengguna & Data Tambahan Profil | **Dinamis** | `PUT /api/v1/admin/users/:id` |
| Ubah Status (`active` / `suspend` / `non_active`) + cabut paksa akses belajar saat `suspend` | **Dinamis** | `POST /api/v1/admin/users/:id/status` |
| Toggle Verifikasi (`Verificated` / `Unverificate`) + kunci data tambahan profil | **Dinamis** | `POST /api/v1/admin/users/:id/verify` |
| Reset Kata Sandi (default `12345678` atau kustom) + cabut sesi login aktif | **Dinamis** | `POST /api/v1/admin/users/:id/reset-password` |
| Hapus Pengguna (*soft delete* `row_status = -1`, `deleted_at`) | **Dinamis** | `DELETE /api/v1/admin/users/:id` |
| Statistik & Log Aktivitas Publik User (untuk Orang Tua, tanpa login & tanpa data privasi) | **Dinamis** *(allowlist non-PII)* | `GET /api/v1/public/users/:id/statistics` |
| Opsi dropdown Role & Cabang | **Dinamis** | `GET /api/v1/admin/roles?guard_name=web`, `GET /api/v1/admin/branches` |
| State lipat KPI, panel melayang kanan bawah, mode `list`/`grid`, modal cepat, dialog konfirmasi, state salin tautan | **Client State (UI lokal)** | `useState` di `Users/view.tsx`, `admin/users/[id]/page.tsx`, & `profil/[id]/statistik/page.tsx` |
| Label status, opsi `perPage` (`5, 10, 15, 25, 50`), konstanta role pengelola | **Statis (UI)** | `Users/utils.ts`, `Users/view.tsx` |

---

## 2. Rincian Perubahan Fitur & UI

### A. Panel Melayang Kanan Bawah (`Users/view.tsx`)
Menyerupai pola **`Branches/view.tsx`**:
- Tombol vertikal terpisah di kanan bawah: **Cari** (`Search`), **Filter & Urutan** (`SlidersHorizontal` dengan badge jumlah filter aktif), **Ganti Tampilan List/Grid**, dan **Reset** (muncul saat ada filter aktif).
- Panel filter berisi: **Role** (termasuk opsi `Semua Pengelola (Admin)`), **Cabang** *(disembunyikan otomatis saat akun login adalah Manajer/Pengelola Cabang)*, **Status** (`Active` / `Suspend` / `Non Active`), **Verifikasi** (`Verificated` / `Unverificate`), **Urutkan**, serta filter cepat **Tidak login >6 bulan**.
- Strip **Filter aktif** dengan chip yang dapat dihapus satu per satu dan tombol **Reset Semua**.

### B. Ringkasan KPI & Pembatasan Cabang (Branch Scoping)
- **Superadmin / Direktur (Global)**: menampilkan **6 kartu KPI**:
  1. **Total Pengguna** *(klik untuk reset filter)*
  2. **Total Member** (`role = member`)
  3. **Total Student** (`role = student`)
  4. **Mentor Utama** (`role = mentor_utama`)
  5. **Mentor Harian** (`role = mentor_harian`)
  6. **Total Pengelola** *(semua role admin/manajemen)*
- **Manajer Cabang / Pengelola Cabang**:
  - Kartu **Total Pengguna dihapus** — hanya tampil **5 kartu KPI** (`Member`, `Student`, `Mentor Utama`, `Mentor Harian`, `Total Pengelola`).
  - Seluruh statistik dan daftar tabel **hanya menampilkan pengguna dari cabang tersebut**.
  - Field Cabang di form tambah/edit dan halaman profil **otomatis terkunci** ke cabang akun login.
- **Peringatan >6 Bulan Tidak Login (Non-Otomatis)**:
  - Banner peringatan di area KPI menampilkan jumlah user aktif yang belum login ≥ 6 bulan dengan tombol **Tinjau >6 Bulan**.
  - Badge peringatan tampil di baris/kartu user terkait; perubahan ke status `Non Active` tetap dilakukan manual oleh admin.

### C. Form Tambah & Edit User (`Users/form.tsx`)
- Field: **Nama Lengkap**, **Email**, **No. WhatsApp**, **Kata Sandi** *(dengan toggle cepat **Default `12345678`** atau kustom)*, **Role**, **Cabang / Branch** *(terkunci jika scoped cabang)*, **Status User** (`active`, `suspend`, `non_active`), dan **Verifikasi Profil** (`Unverificate` / `Verificated`).
- Penjelasan inline saat memilih `Suspend` (akses belajar program berjalan dicabut sementara) atau `Non Active` (>6 bulan tidak login).

### D. Aksi Tabel/Kartu & Halaman Detail Profil User
- **Klik card / baris user saja**: membuka **modal info sederhana** (identitas dasar, status, verifikasi, login terakhir, peringatan >6 bulan, jumlah program aktif) + tombol **`Tutup`** & **`Lihat Detail & Profil`**.
- **Menu Aksi (`...`) & Tombol Cepat pada setiap user**:
  - Tombol ikon **Link Statistik** (`Link2` → berubah sementara menjadi `Check` + toast) tersedia langsung di kolom **Aksi** tabel desktop, kartu mobile, kartu grid, menu dropdown **`Salin Link Statistik`**, serta bar aksi cepat di `/admin/users/[id]` untuk menyalin URL **`${origin}/profil/[id]/statistik`**.
  1. **Lihat Detail & Profil** → menuju `/admin/users/[id]`
  2. **Salin Link Statistik** → menyalin URL publik laporan belajar siswa/user untuk orang tua
  3. **Edit User** → dialog form arahan 4
  4. **Ubah Status** → dialog `Active` / `Suspend` *(warning cabut akses program berjalan)* / `Non Active`
  5. **Verificate Profil / Buka Verifikasi** → toggle kunci data tambahan profil
  6. **Reset Password** → opsi default **`12345678`** atau kata sandi kustom (cabut sesi aktif)
  7. **Hapus (Soft Delete)** → dialog konfirmasi yang menegaskan riwayat program, order, dan sertifikat siswa tetap tersimpan aman.
- **Halaman Detail Profil (`/admin/users/[id]/page.tsx`)**:
  - Menampilkan ringkasan akun, jumlah program aktif/order/sertifikat, login terakhir + peringatan >6 bulan, data tambahan identitas (`user_profiles`), serta daftar **Riwayat & Program Berjalan**.
  - Fitur **Edit Profil** (akun + data tambahan identitas) **hanya tersedia di halaman profil user ini**, dilengkapi aksi cepat **Link Statistik**, Status, Verificate, Reset Password, dan Soft Delete.

### E. Penguncian Profil Sisi User (`IdentityForm.tsx` & `PUT /auth/profile`)
- Saat `is_verified = true` / `profile_locked = true`, seluruh isian data tambahan pada `/profile` dikunci (`fieldset disabled` + banner penjelasan) dan tombol simpan disembunyikan; backend `PUT /auth/profile` juga mengabaikan perubahan pada field tambahan yang terkunci.

### F. Halaman Publik Link Statistik untuk Orang Tua (`/profil/[id]/statistik`)
- Dapat diakses **tanpa login** agar orang tua/wali cukup membuka link yang dibagikan admin.
- Menampilkan banner **Laporan Publik · Tanpa Data Privasi**, kartu profil dasar (nama, inisial/avatar, role, cabang, sekolah/jurusan, kota/provinsi, status akun & verifikasi, tanggal bergabung), **6 kartu KPI ringkasan** (Total Program, Progres Rata-Rata, Kehadiran Sesi, Jadwal/Booking, Ujian, Sertifikat & EXP/Streak), tab responsif (**Ringkasan**, **Program**, **Sesi & Jadwal**, **Ujian & Sertifikat**, **Log Aktivitas**), tautan verifikasi sertifikat (`/certificates/verify/[serial]`), serta tombol **Salin Link**.
- **Tidak menampilkan data privasi apa pun**: email, nomor WhatsApp/telepon, nama/telepon orang tua, alamat rumah, link Maps/koordinat, foto rumah, maupun data transaksi/wallet/fee.

---

## 3. Kontrak API & Catatan Migrasi Backend Produksi (Laravel 11)

### Kolom / Migrasi yang Diperlukan pada Tabel `users` & `program_accesses`
- `users`:
  - `status` (`string`/`enum`: `active`, `suspend`, `non_active`, default `active`) — normalisasi nilai lama `inactive` → `non_active`.
  - `is_verified` (`boolean`, default `false`) & `profile_verified_at` (`timestamp nullable`).
  - `last_login_at` (`timestamp nullable`) — perbarui di `AuthController@login`.
  - `deleted_at` (`SoftDeletes`) / `row_status = -1` agar histori program siswa tidak terhapus.
- `program_accesses`:
  - `suspended_by_user_status` (`boolean`, default `false`) & `suspended_at` (`timestamp nullable`) untuk membedakan suspend akibat status akun vs suspend manual per-program.

### Endpoint yang Digunakan
- `GET /api/v1/admin/users?page=&per_page=&search=&role=&branch_id=&status=&verified=&inactive_6m=&sort=`
  - Mengembalikan Laravel paginator (`data`, `current_page`, `last_page`, `per_page`, `total`) + objek:
    - `stats`: `{ total_all, member, student, mentor_utama, mentor_harian, pengelola, active, suspend, non_active, verified, unverified, inactive_6m_warning }`
    - `scope`: `{ is_branch_scoped, branch_id }`
  - Wajib menerapkan `where('branch_id', $authUser->branch_id)` di backend untuk non-`superadmin`/`direktur`.
- `GET /api/v1/admin/users/:id` — mengembalikan detail user + `profile` + `program_accesses` + `orders_count` + `certificates_count`.
- `POST /api/v1/admin/users` — menerima `{ name, email, phone?, password?, use_default_password?, role, branch_id?, status?, is_verified? }`.
- `PUT /api/v1/admin/users/:id` — mendukung pembaruan akun dan objek `profile` (data tambahan).
- `POST /api/v1/admin/users/:id/status` — `{ status: 'active' | 'suspend' | 'non_active' }`. Saat `suspend`, cabut semua `program_accesses` berstatus `ACTIVE` dan revoke token Sanctum user tersebut.
- `POST /api/v1/admin/users/:id/verify` — `{ is_verified: boolean }`.
- `POST /api/v1/admin/users/:id/reset-password` — `{ use_default?: boolean, password?: string }` (revoke token Sanctum aktif).
- `DELETE /api/v1/admin/users/:id` — *soft delete* (`SoftDeletes` / `row_status = -1`).
- `GET /api/v1/public/users/:id/statistics` — endpoint **publik (tanpa auth)** untuk laporan belajar orang tua/wali.
  - Wajib menggunakan **explicit allowlist (API Resource khusus Laravel)** dan **menolak user berstatus soft-deleted** (`404`).
  - Field yang dikembalikan:
    - `profile`: `{ id, name, initials, avatar_url, roles, status, is_verified, branch_name, branch_city, school_name, school_level, school_major, city, province, specialization, joined_at }`
    - `summary`: agregat program, progres rata-rata/materi selesai, sesi & rasio kehadiran, jadwal/booking, ujian & rata-rata skor, sertifikat, EXP/rank/streak
    - `programs`, `sessions`, `schedules`, `exams`, `certificates`, dan `activity_logs` (kronologis terbaru, hingga 30 item)
  - **Daftar Field Privasi yang Wajib Dikecualikan di Laravel 11**:
    - `email`, `phone` / WhatsApp, `parent_name`, `parent_phone`, `address`, `maps_url`, `latitude`, `longitude`, `house_photo_url`, `password`, `remember_token`, `pin_hash`
    - Data finansial: `student_offered_fee`, `mentor_fee`, `platform_margin`, saldo wallet, riwayat order/pembayaran
    - Log proctoring mentah (blur/pelanggaran raw)

---

## 4. Daftar File yang Diubah / Dibuat
- **`backend/db.mjs`** — menambahkan seed `is_verified`, `profile_verified_at`, `last_login_at`, `deleted_at`, serta contoh user `suspend`, `non_active`, dan >6 bulan tidak login.
- **`backend/auth.mjs`** — menambahkan `normalizeUserStatus`, `isUserInactiveOverSixMonths`, `isProfileComplete`, dan field ringkasan pada `sanitizeUser`/`sanitizeAdminUser`.
- **`backend/routes/auth.mjs`** — mencatat `last_login_at` saat login dan mengunci field data tambahan profil saat `is_verified = true`.
- **`backend/routes/admin.mjs`** — menambahkan branch scoping penuh, `stats`, filter/sort baru, dukungan edit `profile`, serta endpoint `/status`, `/verify`, dan `/reset-password` + soft delete aman.
- **`backend/routes/public.mjs`** — menambahkan endpoint publik non-PII `GET /api/v1/public/users/:id/statistics` dari koleksi program, materi, sesi, presensi, jadwal booking, ujian, sertifikat, dan log aktivitas.
- **`src/types/auth.ts`** — menambahkan field opsional `status`, `is_verified`, `profile_locked`, `profile_verified_at`, `last_login_at`.
- **`src/lib/api.ts`** — memperluas query params `admin.users.list`, menambahkan `updateStatus`, `updateVerify`, `resetPassword`, serta `publicUserStatistics.get(id)`.
- **`src/components/profile/IdentityForm.tsx`** — menampilkan banner terkunci & menonaktifkan field data tambahan saat profil diverifikasi.
- **`src/components/admin/views/Users/utils.ts`** *(baru)* — helper & tipe bersama untuk status, role, tanggal, WA link, branch scoping, `getPublicStatsUrl`, dan `copyTextToClipboard` (fallback iframe-safe).
- **`src/components/admin/views/Users/form.tsx`** — form tambah/edit dengan default password `12345678`, 3 status, verifikasi, dan penguncian cabang.
- **`src/components/admin/views/Users/view.tsx`** — panel melayang kanan bawah ala Branches, 6/5 kartu KPI, peringatan >6 bulan, modal info ringkas, tombol/menu **Salin Link Statistik**, serta seluruh dialog aksi.
- **`src/app/admin/users/[id]/page.tsx`** *(baru)* — halaman profil lengkap user tempat fitur Edit Profil, tombol cepat **Link Statistik**, & riwayat program berada.
- **`src/app/profil/[id]/statistik/page.tsx`** *(baru)* — halaman publik laporan statistik & log aktivitas user untuk orang tua tanpa data privasi.
- **`roni-021-admin-users.md`** — dokumentasi ini.
