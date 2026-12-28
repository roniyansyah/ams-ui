# Dokumentasi Modul Admin Branch (`# Personal → Branch`) — `roni-018-admin-branches`

Dokumentasi ini mencatat fitur **CRUD lengkap**, **Quick Detail & Statistics Modal**, serta **Halaman Detail Cabang Lengkap** pada modul **Admin Branch (`admin://view/branches`)** tanpa mengubah rute frontend yang sudah ada. Sebelumnya `viewKey: 'branches'` masih diarahkan ke `ConsolidationView` (read-only laporan konsolidasi lintas cabang).

> **Status**: **Sudah Diimplementasikan (Simulasi Backend Dummy + Frontend CRUD & Detail Page)**

---

## 1. Audit Sifat Data (Statis vs Dinamis)

| Bagian | Sifat Data | Sumber / Endpoint |
| :--- | :---: | :--- |
| Daftar Cabang & Metrik (`Murid`, `Mentor Utama`, `Mentor Harian`, `Sisa Saldo Wallet`, `Sisa Point`, `Masa Berlaku`) | **Dinamis** | `GET /api/v1/admin/branches` |
| Detail Lengkap Cabang (`6 peran pengelola` + `riwayat pembayaran, wallet, point, aktivitas`) | **Dinamis** | `GET /api/v1/admin/branches/:id` |
| Upload Foto Tampilan Depan Cabang (dari folder) | **Dinamis** | `POST /api/v1/admin/branches/upload-photo` (`GET /api/v1/uploads/:id`) |
| Kelola Personel Pengelola Cabang (6 peran) | **Dinamis** | `POST /api/v1/admin/branches/:id/staff` & `DELETE /api/v1/admin/branches/:id/staff/:userId` |
| Tambah Cabang | **Dinamis** | `POST /api/v1/admin/branches` |
| Edit Cabang / Ubah Status (`Aktif` ↔ `Nonaktif`) | **Dinamis** | `PUT /api/v1/admin/branches/:id` & `PATCH /api/v1/admin/branches/:id` |
| Hapus Cabang (*soft delete* `row_status = -1`) | **Dinamis** | `DELETE /api/v1/admin/branches/:id` |
| Opsi Dropdown Manajer Cabang & Penugasan Personel | **Dinamis** | `GET /api/v1/admin/users?per_page=50` |
| Dropdown Cabang Publik (Pendaftaran/Profil) | **Dinamis** | `GET /api/v1/branches` (hanya `row_status === 1`) |
| Halaman Cabang Publik (`/branch/[id]`) | **Dinamis** | `GET /api/v1/branches/:id` (tanpa data privat/admin) |
| Foto Preset Tampilan Depan Cabang | **Aset Lokal** | `/images/branch-modern.jpg`, `/images/branch-classic.jpg` (`public/images/`) |
| Label, Placeholder, Opsi Filter Status/Tipe & Sort | **Statis (UI)** | `src/components/admin/views/Branches/view.tsx`, `types.ts`, `src/components/branch/BranchPublicPage.tsx`, `src/components/branch/BranchPhotoField.tsx` |

> **Catatan rute:** Tidak ada rute admin yang diubah. `admin://view/branches` tetap menjadi `viewKey: 'branches'` dengan permission `manage_branches | manage_global_settings`, dan **`/admin/consolidation`** tetap memanggil `ConsolidationView`. Ditambahkan rute publik baru **`/branch/[id]`** (`src/app/branch/[id]/page.tsx`) sebagai halaman khusus cabang yang bisa diakses publik maupun admin dengan pemisahan data yang dijaga di sisi server.

---

## 2. Data Dummy Backend (`backend/db.mjs`)

### Role Baru
- Menambahkan role **`admin_teknologi`** (`id: 12`) melengkapi 6 peran struktural pengelola cabang: `manajer_cabang`, `admin_operasional`, `admin_keuangan`, `admin_kemitraan`, `admin_teknologi`, `admin_pemasaran`.

### Cabang Dummy (7 Cabang: 5 Aktif, 2 Nonaktif)
Seluruh cabang telah diperkaya dengan `type` (`Core` | `Chapter` | `Partnership`), `province`, `city`, `address`, `maps_url`, `front_photo_url`, `operational_whatsapp`, `operational_email`, `pj_name`, `pj_phone`, `pj_email`, dan `expires_at` (bervariasi dari normal, peringatan `<= 30` hari, hingga kedaluwarsa):

| ID | Kode | Nama Cabang | Tipe | Provinsi / Kota | Masa Berlaku | Status |
| :---: | :---: | :--- | :---: | :--- | :--- | :---: |
| `1` | `JKT-SEL` | Cabang Jakarta Selatan | `Core` | DKI Jakarta / Jakarta Selatan | +312 hari | `1` (Aktif) |
| `2` | `BDG-DGO` | Cabang Bandung Dago | `Core` | Jawa Barat / Kota Bandung | +184 hari | `1` (Aktif) |
| `3` | `SBY-GBG` | Cabang Surabaya Gubeng | `Chapter` | Jawa Timur / Kota Surabaya | +19 hari (peringatan) | `1` (Aktif) |
| `4` | `YGY-MLI` | Cabang Yogyakarta Malioboro | `Chapter` | DI Yogyakarta / Kota Yogyakarta | +95 hari | `1` (Aktif) |
| `5` | `MKS-PNK` | Cabang Makassar Panakkukang | `Partnership` | Sulawesi Selatan / Kota Makassar | +6 hari (kritis) | `0` (Nonaktif) |
| `6` | `SMG-SPL` | Cabang Semarang Simpang Lima | `Partnership` | Jawa Tengah / Kota Semarang | +240 hari | `1` (Aktif) |
| `7` | `MDN-KPT` | Cabang Medan Kota | `Partnership` | Sumatera Utara / Kota Medan | -14 hari (kedaluwarsa) | `0` (Nonaktif) |

### Pengguna, Wallet & Point Tambahan
- Menambahkan pengguna dummy ID **`12` s.d. `22`** sehingga **Cabang Jakarta Selatan (`#1`)** memiliki seluruh **6 peran pengelola lengkap** (termasuk `admin_kemitraan`, `admin_teknologi`, dan `admin_pemasaran`), serta distribusi `mentor_utama`, `mentor_harian`, dan `student` tersebar di beberapa cabang.
- Menambahkan saldo dan mutasi pada `wallets`, `walletTransactions`, `pointAccounts`, dan `pointTransactions` sehingga **Sisa Saldo Wallet** dan **Sisa Point** tiap cabang menampilkan nilai realistis.

---

## 3. Kontrak API & Catatan Migrasi Backend Produksi (Laravel 11)

### Endpoint Publik (`backend/routes/auth.mjs`)
- **`GET /api/v1/branches`** — Daftar cabang aktif (`row_status === 1`) untuk dropdown publik.
- **`GET /api/v1/branches/:id`** (`optionalAuth`) — Informasi publik cabang untuk rute **`/branch/[id]`**.
  - Cabang nonaktif (`row_status === 0`) mengembalikan `404` untuk publik (hanya dapat dilihat admin).
  - **Field yang dikembalikan (publik)**: `id`, `code`, `name`, `type`, `province`, `city`, `address`, `maps_url`, `front_photo_url`, `phone`, `operational_whatsapp`, `operational_email`, `row_status`, `is_active`, `created_at`, `viewer_is_admin: false`.
  - **Diblokir keras di server untuk publik**: `total_students`, `total_mentor_utama`, `total_mentor_harian`, `total_mentors`, `total_wallet_balance`, `total_points_balance`, `manager_id`/`name`/`email`/`phone`, `pj_name`/`phone`/`email`, `expires_at`/`days_remaining`/`is_expired`, `staff`, `activities`, `total_orders`, `total_revenue`, `total_certificates`.

### Endpoint Admin (`backend/routes/admin.mjs`)
- **`GET /api/v1/admin/branches`**
  - Query opsional:
    - `search`: mencari berdasarkan `name`, `code`, `type`, `province`, `city`, `address`, `phone`, `operational_whatsapp`, `operational_email`, `manager_name`, `manager_email`, `manager_phone`, `pj_name`.
    - `status`: `all` | `active` | `inactive`.
    - `type`: `all` | `Core` | `Chapter` | `Partnership`.
    - `sort`: `id_asc`, `name_asc`, `name_desc`, `code_asc`, `students_desc`, `wallet_desc`, `points_desc`, `expires_asc`, `revenue_desc`, `newest`.
- **`GET /api/v1/admin/branches/:id`** (`requireAuth` + `requireAdmin`) — Mengembalikan seluruh field cabang ditambah `staff` (6 peran pengelola) dan `activities` (riwayat kronologis gabungan pembayaran, penarikan, mutasi wallet/point, dan log cabang).
- **`POST /api/v1/admin/branches`** & **`PUT | PATCH /api/v1/admin/branches/:id`** — Validasi dan penyimpanan seluruh kolom baru (`type`, `province`, `city`, `address`, `maps_url`, `front_photo_url`, `phone`, `operational_whatsapp`, `operational_email`, `pj_name`, `pj_phone`, `pj_email`, `expires_at`, `manager_id`, `is_active`/`row_status`). URL foto & Google Maps disanitasi agar hanya menerima path relatif `/` atau `http(s)://`.
- **`POST /api/v1/admin/branches/upload-photo`** (`requireAuth` + `requireAdmin`, `multipart/form-data` field `photo`) — Upload foto tampilan depan cabang dari folder lokal. Memvalidasi MIME (`image/jpeg`, `image/png`, `image/webp`, `image/gif`) dan ukuran maks **`5 MB`**, menyimpan biner ke `db.uploadedFiles[id]`, dan mengembalikan `{ url: '/api/v1/uploads/:id', original_name, mime_type }`.
- **`POST /api/v1/admin/branches/:id/staff`** (`requireAuth` + `requireAdmin`) — Menugaskan pengguna yang ada (`{ role, user_id }`) atau membuat personel baru (`{ role, name, email, phone }`) pada salah satu dari 6 peran pengelola cabang (`manajer_cabang`, `admin_operasional`, `admin_keuangan`, `admin_kemitraan`, `admin_teknologi`, `admin_pemasaran`). Jika `role === 'manajer_cabang'`, otomatis menyinkronkan `branch.manager_id`. Mengembalikan payload `buildBranchDetail(branch)` terbaru.
- **`DELETE /api/v1/admin/branches/:id/staff/:userId?role=...`** (`requireAuth` + `requireAdmin`) — Melepas peran pengelola dari pengguna pada cabang tersebut, mengosongkan `branch.manager_id` jika yang dilepas adalah Manajer Cabang, serta mengosongkan `branch_id` jika pengguna sudah tidak memiliki peran pengelola cabang tersisa. Mengembalikan payload `buildBranchDetail(branch)` terbaru.
- **`DELETE /api/v1/admin/branches/:id`** — *Soft delete* (`row_status = -1`).

### Catatan Migrasi Laravel 11
- Tambahkan kolom berikut pada tabel `branches`:
  - `type` (`enum('Core','Chapter','Partnership')` default `'Chapter'`)
  - `province`, `city` (`string`, nullable)
  - `maps_url`, `front_photo_url` (`text`, nullable)
  - `operational_whatsapp`, `operational_email` (`string`, nullable)
  - `pj_name`, `pj_phone`, `pj_email` (`string`, nullable)
  - `expires_at` (`timestamp`, nullable, indexed untuk job suspend otomatis)
- Tambahkan role `admin_teknologi` pada `RoleSeeder` (Spatie Permission).
- Untuk upload foto cabang di produksi, simpan file menggunakan `Storage::disk('public')->putFile('branches/photos', $request->file('photo'))` dengan validasi `mimes:jpg,jpeg,png,webp,gif|max:5120`, lalu simpan URL hasil `Storage::url($path)` ke kolom `front_photo_url`.
- Buat `PublicBranchController@show` untuk `GET /api/v1/branches/{branch}` dengan `JsonResource` khusus publik yang secara eksplisit mengecualikan seluruh metrik siswa/mentor/wallet/point, kontak pengelola, PJ, dan riwayat aktivitas.
- Buat `BranchStaffController@store` dan `@destroy` untuk penugasan/pencabutan 6 peran Spatie Permission pada cabang terkait dengan sinkronisasi `branches.manager_id`.
- Buat Scheduled Command (`branches:suspend-expired`) yang memeriksa `expires_at < now()` dan `row_status = 1` untuk otomatis mengubah status menjadi nonaktif/suspend.

---

## 4. Fitur UI & Alur Interaksi (`BranchesView` + `/branch/[id]`)

### 1. Kartu / Baris Cabang (Grid, Tabel Desktop `xl+`, dan List Mobile)
- **Branch Name**, **Branch ID (`#ID`) & Kode Cabang**
- **Type Branch**: badge `Core` (`primary`), `Chapter` (`chart-2`), `Partnership` (`chart-4`)
- **Manajer Cabang**: Nama, Nomor WA, dan Email
- **Status**: `Aktif` (`chart-3`) / `Nonaktif` (`chart-4`) + indikator kedaluwarsa (`destructive`) jika `expires_at` lewat
- **Statistik**: `Murid`, `Mentor Utama`, `Mentor Harian`, `Sisa Saldo Wallet`, dan `Sisa Point`
- **Dihapus dari kartu/tabel**: `Order Lunas` dan `Sertifikat`.

### 2. Klik Kartu Cabang → Quick Detail & Statistics Modal
- **Foto tampilan depan cabang** dengan badge sisa masa berlaku
- Statistik: `Murid`, `Mentor Utama`, `Mentor Harian`, `Sisa Saldo Wallet`, `Sisa Point`
- **Alamat terpisah**: `Provinsi`, `Kota/Kabupaten`, `Alamat Lengkap`, dan tombol eksternal **Buka di Google Maps**
- **Hanya Manajer Cabang & Kontak Cabang** (*Penanggung Jawab / PJ sengaja tidak ditampilkan di modal cepat*)
- Tanggal dibuat, masa berlaku s.d., dan sisa waktu
- Tombol aksi **`Lihat Halaman Detail`** (mengarahkan ke `/branch/[id]`), **`Edit`**, dan **`Aktifkan / Nonaktifkan`**

### 3. Klik Ikon Mata / `Lihat Halaman Detail` → Rute **`/branch/[id]`** (`BranchPublicPage`)
- Halaman independen berbasis URL nyata (`/branch/1`, `/branch/2`, dst.) yang dapat diakses oleh **publik maupun admin**.
- **Tanpa tombol `Kembali ke Beranda` / `Beranda`** (dihapus dari header, kartu error, maupun dock navigasi).
- **Tanpa kartu Penanggung Jawab (PJ)** — seluruh blok PJ dihapus dari halaman `/branch/[id]` (kontak resmi yang ditampilkan adalah Kontak Operasional Cabang dan Manajer Cabang/6 Pengelola untuk admin).
- **Pemisahan data ketat (server + client)**:
  - **Publik / Non-Admin** (memanggil `GET /api/v1/branches/:id`): hanya menampilkan section **Profil** (foto depan, nama, ID, kode, tipe, status, berdiri sejak), **Lokasi & Maps**, dan **Kontak Operasional Cabang**. Data **jumlah siswa, Mentor Utama, Mentor Harian, sisa saldo wallet, sisa saldo point, kontak pengelola/PJ, dan riwayat** tidak dikirim oleh server dan tidak ditampilkan.
  - **Admin terautentikasi** (memanggil `GET /api/v1/admin/branches/:id`, dengan fallback aman ke publik jika token kedaluwarsa/403): menampilkan seluruh info publik ditambah tombol **`Edit Cabang`** (header & dock kanan) yang membuka dialog edit lengkap (termasuk upload foto via `BranchPhotoField`), section **Statistik**, **Kontak & Masa Berlaku**, **Pengelola Cabang (6 peran)** dengan fitur kelola personel, serta **Riwayat Transaksi, Pembayaran & Aktivitas** berbentuk tabel.
- **Kelola Personel Pengelola (Khusus Admin)**:
  - Pada masing-masing dari 6 slot peran (`Manajer Cabang`, `Admin Operasional`, `Admin Keuangan`, `Admin Kemitraan`, `Admin Teknologi`, `Admin Pemasaran`), admin dapat menekan **`+ Tugaskan / Tambah`** untuk memilih pengguna yang ada (**tab `Pilih Pengguna`**) atau membuat personel baru (**tab `Personel Baru`**), serta menekan ikon **Lepas Personel** (`UserMinus`) pada tiap anggota.
- **Tabel Riwayat Transaksi, Pembayaran & Aktivitas (Khusus Admin)**:
  - Berbentuk **tabel (`<table>`)** dengan header **`bg-chart-2`**, filter tag (`Semua`, `Pembayaran`, `Wallet & Point`, `Aktivitas`), kolom pencarian teks, serta **pagination footer** solid (default **`5` baris/halaman**, opsi `5`/`10`/`20`).
- **Floating Hamburger Menu Kanan Bawah**:
  - Menggunakan sistem **hamburger menu collapsible** (`Menu` / `X` + indikator `aktif/total` bagian) bergaya **seragam dengan dock pada `/programs`, `/orders`, `/store`, dan `/notifications`**, namun diposisikan di **kanan bawah**.
  - Saat dibuka, menampilkan panel mengambang di atas tombol pemicu berisi daftar lompat cepat (*smooth scroll* + *active highlight* `chart-2`), serta aksi **`Edit Cabang`** dan **`Panel Admin`** (`/admin`) khusus admin. Menutup otomatis saat klik di luar, tekan `Escape`, atau memilih bagian.
  - Di mobile, ditempatkan dengan jarak **`bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))]`** (`md:bottom-6`) agar tidak menutup maupun tertutupi oleh bar navigasi bawah (`BottomNavigation` dengan tombol tengah Workspace yang menonjol), dan padding kanan paksa pada `<main>` telah dihapus agar konten mobile tetap lega simetris.

### 4. Upload Foto Tampilan Depan Cabang (`BranchPhotoField`)
- Tersedia di form **Tambah / Edit Cabang** pada `BranchesView` maupun dialog **Edit Cabang** pada `/branch/[id]`.
- Mendukung 3 cara pengisian: **Upload dari Folder** (`<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" />`, maks `5 MB`), input **URL manual**, dan pilihan **Preset Cepat** (`Foto Modern`, `Foto Klasik`), lengkap dengan pratinjau langsung dan tombol hapus.

### 5. Tetap Dipertahankan
- Statistik KPI **collapsible** di bagian atas (`Total Cabang`, `Total Murid`, `Mentor Utama/Harian`, `Saldo Wallet`, `Sisa Point`).
- Header tabel/strip kartu **`bg-chart-2`**, footer pagination solid terpadu (default **5 cabang/halaman**, pilihan `5`/`10`/`20`).
- **Floating buttons** kanan bawah terpisah di admin Branch: `Cari` (`primary`), `Filter` (`chart-2`, termasuk filter **Tipe Cabang**), `Ganti Tampilan` (`chart-4`), dan `Reset` (`destructive`).
- Seluruh dialog aman di layar mobile (`w-[calc(100vw-2rem)] max-h-[85dvh]`).

---

## 5. Daftar File yang Dibuat / Diubah
- **`public/images/branch-modern.jpg` & `public/images/branch-classic.jpg`** — Aset foto tampilan depan cabang.
- **`backend/db.mjs`** — Role `admin_teknologi`, 7 cabang diperkaya, pengguna ID `12–22`, dan data `wallets`/`pointAccounts`/transaksi terkait.
- **`backend/routes/auth.mjs`** — Menambah endpoint publik **`GET /api/v1/branches/:id`** (`optionalAuth`, hanya field publik aman).
- **`backend/routes/admin.mjs`** — `hydrateBranch`, `buildBranchDetail` (6 slot `staff` + timeline `activities`), filter `type`, sort baru, sanitasi URL, validasi kolom baru, `POST /api/v1/admin/branches/upload-photo`, `POST /api/v1/admin/branches/:id/staff`, dan `DELETE /api/v1/admin/branches/:id/staff/:userId`.
- **`src/lib/api.ts`** — Menambah `apiClient.auth.getBranch(id)` serta `uploadPhoto`, `assignStaff`, dan `removeStaff` pada `apiClient.admin.branches`.
- **`src/components/branch/BranchPhotoField.tsx`** *(baru)* — Komponen upload foto tampilan depan cabang dari folder (preview, hapus, input URL, dan preset cepat).
- **`src/components/admin/views/Branches/types.ts`** — Interface bersama (`BranchItem`, `BranchDetail`, `PublicBranchDetail`), `isUserAdmin`, serta helper format.
- **`src/components/admin/views/Branches/view.tsx`** — Menggunakan `BranchPhotoField` pada form tambah/edit, menghapus field Penanggung Jawab (PJ) dari form tambah/edit maupun modal detail cepat (serta pencarian UI), dan mengarahkan ikon mata & tombol `Lihat Halaman Detail` langsung ke `/branch/[id]`.
- **`src/components/branch/BranchPublicPage.tsx`** — Halaman publik & admin cabang tanpa tombol Beranda & tanpa kartu PJ, dilengkapi dialog `Edit Cabang` khusus admin, manajemen personel 6 peran, tabel riwayat berfilter & ber-pagination, serta floating dock vertikal kanan bawah bergaya seragam dengan `/programs`, `/orders`, dan `/store`.
- **`src/app/branch/[id]/page.tsx`** *(baru)* — Rute dinamis Next.js untuk `/branch/[id]`.
- **`roni-018-admin-branches.md`** — Dokumentasi ini.
