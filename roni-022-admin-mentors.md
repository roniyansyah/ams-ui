# Dokumentasi Penyesuaian Tampilan & Fitur Admin Mentor (`# Personal → Mentor`) — `roni-022-admin-mentors`

Dokumentasi ini mencatat penyempurnaan antarmuka **desktop & mobile** modul **Admin Mentor (`src/components/admin/views/Mentors/`)**, integrasi master **Learning Topic** (`Materials → Learning Topic`), halaman detail profil khusus Admin (**`/admin/mentors/[id]`**), serta sinkronisasi **Withdrawal Channel** dari **Saldo Wallet → Tarik Honor** dan **Pengaturan (`/settings`)**.

> **Status**: **Sudah Diimplementasikan & Terverifikasi Build (Frontend + Simulasi Backend `backend/*.mjs`)**

---

## 1. Audit Sifat Data (Statis vs Dinamis)

| Bagian | Sifat Data | Sumber / Endpoint |
| :--- | :---: | :--- |
| Daftar Mentor, Pagination, Filter & Sort (`search`, `topic_id`, `branch_id`, `status`, `sort`) | **Dinamis** *(branch-scoped untuk non-Superadmin/Direktur)* | `GET /api/v1/learning/mentors` |
| Detail Profil Mentor (Learning Topic, Deskripsi Pribadi, Pengalaman, Lampiran CV, **Withdrawal Channel**, riwayat penarikan & sesi) | **Dinamis** *(admin-only)* | `GET /api/v1/learning/mentors/:id` |
| Tambah Mentor baru dari kandidat user + pilihan checkbox Learning Topic | **Dinamis** | `GET /api/v1/learning/mentor-candidates`, `POST /api/v1/learning/mentors` |
| Edit Data Mentor (Learning Topic, WA, Cabang, Jenis, Pengalaman, Bio, Lampiran CV, Status) | **Dinamis** | `PUT /api/v1/learning/mentors/:id` |
| Ubah Status Mengajar (`Aktif` / `Tidak Aktif`) + sembunyikan dari pencarian mentor saat `Tidak Aktif` | **Dinamis** | `POST /api/v1/learning/mentors/:id/status` |
| Arsipkan / Hapus Mentor (*soft delete* `row_status = -1`) | **Dinamis** | `DELETE /api/v1/learning/mentors/:id` |
| Master **Learning Topic** (Parent Menu **Materials → Learning Topic**) | **Dinamis** | `GET/POST/PUT/DELETE /api/v1/learning/topics` |
| **Withdrawal Channel** Mentor (diisi mentor di Tarik Honor / Settings) | **Dinamis** | `GET /api/v1/wallet/withdrawal-channels`, `PUT /api/v1/wallet/withdrawal-channel`, upsert otomatis di `POST /api/v1/wallet/withdraw` |
| Opsi filter Cabang | **Dinamis** | `GET /api/v1/admin/branches` |
| Panel melayang kanan bawah, mode `list`/`grid`, modal ringkas, dialog konfirmasi | **Client State (UI lokal)** | `useState` di `Mentors/view.tsx` |
| Label status (`Aktif` / `Tidak Aktif`), opsi `perPage` (`5, 10, 15, 25, 50`), urutan | **Statis (UI)** | `Mentors/utils.ts`, `Mentors/view.tsx` |

---

## 2. Rincian Perubahan Fitur & UI

### A. Tampilan Konsisten dengan Modul User (Tanpa Statistik KPI)
- Mengikuti desain **`Users/view.tsx`**: header bersih dengan tombol **Muat Ulang** & **Tambah Mentor**, **tanpa kartu statistik KPI**.
- **Panel melayang kanan bawah** berisi tombol: **Cari**, **Filter & Urutkan** (`Learning Topic`, `Cabang`, `Status Mengajar`, `Urutkan`), **Ganti Tampilan List/Grid**, dan **Reset** (muncul saat filter aktif).
- **Strip Filter Aktif** dengan chip yang dapat dihapus satu per satu.

### B. Kolom Tabel Dasar Desktop & Kartu Responsif Mobile
Kolom tabel desktop disederhanakan sesuai kebutuhan:
1. **Nama** *(avatar inisial + nama + email)*
2. **Learning Topic** *(label/badge rapi menggantikan kolom Specialization)*
3. **Whatsapp** *(tautan langsung ke WhatsApp `wa.me`)*
4. **Status** *(badge `Aktif` / `Tidak Aktif` menggunakan token palet)*
5. **Branch** *(nama cabang)*
6. **Actions** *(menu dropdown `...` tanpa duplikasi tombol di luar)*

- **Klik baris/kartu**: membuka modal ringkasan sederhana dengan tombol **Lihat Profil Mentor**.
- **Menu Actions (`...`)**:
  1. **Lihat Profil Mentor** → menuju `/admin/mentors/[id]` *(hanya di dalam menu titik tiga, tidak diduplikasi)*
  2. **Edit Mentor** → membuka dialog form lengkap
  3. **Aktifkan / Nonaktifkan Mentor** → jika `Tidak Aktif`, mentor tidak lagi mengajar dan otomatis **tidak muncul di pencarian mentor / pilihan slot booking**
  4. **Hapus / Arsipkan** → *soft delete* agar histori sesi dan honor tetap aman

### C. Master Learning Topic & Checkbox Multi-Select
- Data **Learning Topic** berasal dari menu **Materials → Learning Topic** (`src/components/admin/views/LearningTopics/view.tsx`, wired ke `admin://view/materials-learning-topics`).
- Pada **form Tambah/Edit Mentor** dan halaman **`/admin/mentors/[id]`**, admin memilih topik mentor dengan sistem **checkbox multi-select** yang dikelompokkan berdasarkan rumpun/grup serta dilengkapi kotak pencarian cepat dan pratinjau label terpilih.
- Di tabel dan kartu, topik tampil sebagai **label/badge** rapi.

### D. Halaman Profil Mentor (`/admin/mentors/[id]`) & Visibilitas Data
- **Dapat tampil di publik / pilihan penjadwalan Program**:
  - **Learning Topic** (label & mode edit checkbox)
  - **Deskripsi Pribadi (`bio`)**
  - **Pengalaman (`experience_years`)**
- **Khusus Admin (tidak pernah muncul di publik)**:
  - **Lampiran CV (`cv_url`)**
  - **Withdrawal Channel (Data Keuangan)** — read-only, ditarik dari data rekening penarikan keuangan mentor yang diisi di:
    - **`/wallet` (Saldo Wallet → Tarik Honor)** — otomatis prefill dan otomatis menyimpan rekening saat mengajukan penarikan.
    - **`/settings` (Rekening Penarikan Honor · khusus akun Mentor)** — mentor dapat mengisi/memperbarui rekening langsung dari menu Pengaturan.
- Riwayat singkat penarikan honor terakhir & sesi mengajar terakhir.

### E. Dampak Status `Tidak Aktif` pada Pencarian Mentor
Saat mentor berstatus **`Tidak Aktif`** (`is_active = false` / `row_status = 0`):
- Otomatis **disaring keluar** dari endpoint pencarian/booking siswa (`GET /api/v1/workspace/schedule-quotas`, `GET /api/v1/workspace/available-mentor-slots`).
- Otomatis **disaring keluar** dari opsi penugasan admin (`GET /api/v1/admin/mentor-options`, daftar mentor di `booking-approvals`).

---

## 3. Kontrak API & Catatan Migrasi Backend Produksi (Laravel 11)

### Tabel / Migrasi yang Diperlukan
- **`learning_topics`**: `id`, `code` (unique), `name`, `group` (nullable), `description` (nullable), `sort_order`, `is_active`, timestamps.
- **`mentor_learning_topic`** *(pivot)*: `mentor_id`, `learning_topic_id`.
- **`mentors`**: pastikan memiliki `cv_url` (`nullable`), `is_active` (`boolean`, default `true`), `row_status` (`1` aktif, `0` nonaktif, `-1` soft delete), `branch_id`.
- **`user_withdrawal_channels`**: `id`, `user_id`, `bank_name`, `bank_account_number`, `bank_account_name`, `is_primary` (`boolean`), `source` (`wallet_withdraw` | `settings`), timestamps.

### Endpoint yang Digunakan
- `GET /api/v1/learning/topics?search=&include_inactive=` — daftar master Learning Topic.
- `POST/PUT/DELETE /api/v1/learning/topics[/:id]` — CRUD master Learning Topic (admin).
- `GET /api/v1/learning/mentors?page=&per_page=&search=&topic_id=&branch_id=&status=&sort=` — mendukung mode paginated (`scope` + Laravel paginator) dan mode array penuh bila tanpa param pagination (kompatibilitas store lama).
- `GET /api/v1/learning/mentors/:id` — detail mentor khusus Admin termasuk `cv_url`, `withdrawal_channels`, `recent_withdrawals`, dan `recent_sessions`.
- `POST /api/v1/learning/mentors` — tambah mentor dengan `topic_ids[]`.
- `PUT /api/v1/learning/mentors/:id` — perbarui `topic_ids[]`, `bio`, `experience_years`, `cv_url`, `branch_id`, `phone`, `is_active`.
- `POST /api/v1/learning/mentors/:id/status` — `{ is_active: boolean }`.
- `DELETE /api/v1/learning/mentors/:id` — *soft delete*.
- `GET /api/v1/wallet/withdrawal-channels` & `PUT /api/v1/wallet/withdrawal-channel` — kelola rekening penarikan oleh mentor (juga di-upsert otomatis saat `POST /api/v1/wallet/withdraw`).

> **Catatan Keamanan Publik**: `bio`, `experience_years`, dan `learning_topics` **boleh** ditampilkan pada endpoint publik/penjadwalan Program (`/api/v1/workspace/schedule-quotas`, `/api/v1/workspace/available-mentor-slots`, dan `/api/v1/public/users/:id/statistics`). Sebaliknya, `cv_url`, `withdrawal_channels`, `bank_account_number`, dan data keuangan mentor **wajib** khusus Admin dan tidak pernah disertakan pada endpoint publik.

---

## 4. Daftar File yang Diubah / Dibuat
- **`backend/db.mjs`** — menambahkan seed `learningTopics`, memperkaya `mentors` (`topic_ids`, `cv_url`, `is_active`, termasuk contoh mentor tidak aktif), serta menambahkan `withdrawalChannels`.
- **`backend/auth.mjs`** — menyertakan `topic_ids`, `learning_topic`, dan `is_active` pada objek ringkas mentor (tanpa mengekspos `cv_url` / `withdrawal_channels`).
- **`backend/routes/workspace.mjs`** — menyinkronkan `withdrawalChannels` di `/wallet/me`, menambahkan `GET /wallet/withdrawal-channels` & `PUT /wallet/withdrawal-channel`, auto-upsert saat `POST /wallet/withdraw`, serta menyaring mentor tidak aktif dari pencarian & slot booking.
- **`backend/routes/admin.mjs`** — menambahkan CRUD `/learning/topics`, CRUD lengkap `/learning/mentors` + `/:id/status` + branch scoping + `withdrawal_channels` admin-only, dan menyaring mentor tidak aktif di `mentor-options` & `booking-approvals`.
- **`src/lib/api.ts`** — menambahkan `wallet.withdrawalChannels`, `learning.topics`, serta method `get/create/update/updateStatus` pada `learning.mentors`.
- **`src/components/admin/layout/AdminLayout.tsx`** — mendaftarkan `LearningTopicsView` pada `materials-learning-topics`.
- **`src/components/admin/views/LearningTopics/view.tsx`** *(baru)* — tampilan manajemen master **Materials → Learning Topic**.
- **`src/components/admin/views/Mentors/utils.ts`** *(baru)* — helper & tipe bersama modul Mentor.
- **`src/components/admin/views/Mentors/form.tsx`** — form Tambah/Edit Mentor dengan **checkbox Learning Topic**, WA, Branch, Pengalaman, Bio, Lampiran CV, dan Status Aktif/Tidak Aktif.
- **`src/components/admin/views/Mentors/view.tsx`** — redesign ala User tanpa KPI, kolom `Nama`, `Learning Topic`, `Whatsapp`, `Status`, `Branch`, `Actions`, floating search/filter panel, modal ringkas, dan navigasi ke profil mentor.
- **`src/app/admin/mentors/[id]/page.tsx`** *(baru)* — halaman detail profil Mentor khusus Admin (Learning Topic, Deskripsi Pribadi, Pengalaman, Lampiran CV, Withdrawal Channel, riwayat tarik honor & sesi).
- **`src/components/profile/MentorWithdrawalChannelSection.tsx`** *(baru)* — form rekening penarikan honor khusus akun Mentor di halaman `/settings`.
- **`src/app/settings/page.tsx`** — memasang `MentorWithdrawalChannelSection` untuk akun Mentor.
- **`src/app/wallet/page.tsx`** — prefill otomatis rekening di modal Tarik Honor dari `primary_withdrawal_channel` & catatan sinkronisasi Withdrawal Channel.
- **`roni-022-admin-mentors.md`** *(baru)* — dokumentasi ini.
