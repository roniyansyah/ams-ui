# Dokumentasi Perbaikan Mobile Modul Admin Roles & Permissions — `roni-020-admin-roles`

Dokumentasi ini mencatat peningkatan antarmuka **mobile-first** pada modul **Admin Roles & Permissions (`src/components/admin/views/RolesPermissions/`)** agar jauh lebih mudah dibaca, dinavigasi, dan dikelola pada layar ponsel maupun desktop.

> **Status**: **Sudah Diimplementasikan (Frontend UI/UX, tanpa mengubah kontrak API)**

---

## 1. Masalah Sebelumnya di Mobile
1. Daftar role bertumpuk vertikal setinggi `60vh` di atas panel permission sehingga admin harus menggulir panjang hanya untuk berpindah role atau mencapai permission.
2. Seluruh kategori permission selalu terbuka tanpa fitur pencarian, filter, atau lipat (*accordion*).
3. Tidak ada penanda perubahan belum disimpan (*dirty state*) atau bilah simpan mengambang di mobile — admin harus scroll ke paling bawah untuk menekan `Save Changes`.
4. Dialog tambah role belum memiliki margin aman mobile (`w-[calc(100vw-2rem)]`) dan belum mendukung submit via tombol `Enter`.
5. Checkbox permission berisiko terhimpit ketika nama permission panjang pada layar sempit.

---

## 2. Audit Sifat Data (Statis vs Dinamis)

| Bagian | Sifat Data | Sumber / Endpoint |
| :--- | :---: | :--- |
| Daftar Role & jumlah izin per role | **Dinamis** | `GET /api/v1/admin/roles` |
| Total izin pembanding (`X/Y`) & persentase cakupan | **Dinamis** | `GET /api/v1/admin/permissions` (difilter per `guard_name`) |
| Tambah Role baru | **Dinamis** | `POST /api/v1/admin/roles` |
| Simpan perubahan izin role | **Dinamis** | `PUT /api/v1/admin/roles/:id` (`{ permissions: string[] }`) |
| Status lipat kartu daftar role mobile (`isMobileRolesOpen`) | **Client State (UI lokal)** | `useState` di `RolesPermissions/view.tsx` |
| Label, placeholder, tab `Akses Web` / `Akses API` | **Statis (UI)** | `RolesPermissions/view.tsx` |

> Tidak ada perubahan pada `backend/*`, database, maupun `src/lib/api.ts`.

---

## 3. Perubahan yang Diterapkan

### `src/components/admin/views/RolesPermissions/view.tsx`
- **Kartu `Daftar Role` Vertikal Collapsible Mobile (`< md`)**:
  - Menggantikan strip pill horizontal scrollable (yang sebelumnya mudah memotong nama role panjang seperti `admin operasional` atau `admin kemitraan`) dengan kartu **`rounded-2xl border border-chart-2/30 bg-card`** yang seragam dengan `Ringkasan Akses` dan sidebar desktop.
  - **Header kartu (`bg-chart-2/10`)**: tombol lipat/buka (`ChevronUp`/`ChevronDown`), ikon `Shield`, judul **`Daftar Role`**, badge jumlah role (`{guardRoles.length}`), serta tombol **`Semua`** untuk membuka dialog daftar penuh.
  - **Mode terlipat**: menampilkan baris ringkas **role aktif** (ikon, nama lengkap, progress bar tipis, rasio `X/Y`, dan label **`Ganti`**) agar ruang vertikal layar maksimal saat mengatur checkbox permission.
  - **Mode terbuka** *(default terbuka)*:
    - Tab platform **`Akses Web` / `Akses API`** dan pencarian realtime **`Cari nama role...`** (dengan tombol reset `×`).
    - Daftar **vertikal terstruktur** (`divide-y`, `max-h-60 overflow-y-auto`, tanpa scroll horizontal). Tiap baris menampilkan ikon role, nama role lengkap, progress bar cakupan izin (`bg-chart-3` penuh, `bg-chart-2` sebagian), badge **`X/Y`**, serta ikon centang (`Check`) pada role aktif.
    - Baris ringkasan jumlah role di bawah daftar (`Menampilkan X dari Y role`).
- **Dialog `Daftar Role` Layar Penuh Mobile**:
  - Header bertema `bg-chart-2/10` konsisten dengan kartu utama.
  - Dilengkapi tab **`Akses Web` / `Akses API`** di atas kolom pencarian.
  - Menggunakan tampilan baris vertikal yang seragam (ikon role, nama, progress bar + persentase, badge `X/Y`, dan ikon centang aktif) serta footer jumlah role.
- **Desktop Role Sidebar (`md+`)**:
  - Tetap 2 kolom dengan sidebar **sticky**, kolom pencarian role, tab platform, dan badge jumlah izin (tidak diubah).
- **Collapsible KPI Strip (`Ringkasan Akses`)**:
  - Menampilkan total role, izin aktif role terpilih, dan jumlah kategori menggunakan token warna Color Palette (`chart-2`, `chart-3`, `primary`).
- **Ringkasan Role & Progress Bar**:
  - Kartu role terpilih menampilkan platform (`WEB` / `API`), rasio izin aktif (`X/Y`), dan progress bar **`bg-chart-2`**.
- **Pencarian, Filter Tag & Accordion Kategori Permission**:
  - Pencarian realtime berdasarkan nama permission maupun kategori.
  - Filter tag: **`Semua`**, **`Aktif`**, dan **`Belum Aktif`**.
  - Tombol **`Buka Semua` / `Tutup Semua`**.
  - Setiap kategori menjadi **accordion collapsible** (default di mobile hanya kategori pertama yang terbuka agar ringkas; di desktop semua terbuka) dengan badge rasio berwarna (`chart-3` penuh, `chart-4` sebagian) serta tombol **`Pilih Semua` / `Hapus Semua`**.
  - Checkbox `size-5 shrink-0` dengan `min-h-12` dan `break-words` agar nyaman disentuh dan tidak meluap di layar 360px.
- **Dirty-State Tracking & Sticky Save Bar Mobile**:
  - Menghitung selisih perubahan izin terhadap data tersimpan secara akurat; tombol **`Reset`** mengembalikan pilihan secara instan tanpa request ulang.
  - Saat ada perubahan belum disimpan di mobile (`< sm`), muncul bilah mengambang di bawah layar dengan tombol **`Reset`** dan **`Simpan`**.
  - Setelah menambah role baru, role tersebut otomatis dipilih agar permission bisa langsung diatur.
- **Dialog Mobile-Safe**:
  - Dialog Tambah Role dan Daftar Role menggunakan `w-[calc(100vw-2rem)] max-h-[85dvh] rounded-2xl`.

### `src/components/admin/views/RolesPermissions/form.tsx`
- Dibungkus elemen `<form>` agar submit via keyboard `Enter` berjalan normal.
- Bahasa diperjelas ke Bahasa Indonesia dengan petunjuk format nama role dan tinggi sentuh `min-h-11` di mobile.

---

## 4. Kontrak API & Catatan Migrasi Backend Produksi (Laravel 11)
Tidak ada perubahan rute, nama variabel kontrak, maupun skema backend:
- `GET /api/v1/admin/roles` — daftar role beserta `guard_name` (`web` / `sanctum`) dan array `permissions`.
- `GET /api/v1/admin/permissions` — daftar permission beserta `guard_name`.
- `POST /api/v1/admin/roles` — membuat role baru (Spatie Permission).
- `PUT /api/v1/admin/roles/:id` — menyinkronkan `{ permissions: string[] }` (`$role->syncPermissions(...)`).

---

## 5. Daftar File yang Diubah
- **`src/components/admin/views/RolesPermissions/view.tsx`**
- **`src/components/admin/views/RolesPermissions/form.tsx`**
- **`roni-020-admin-roles.md`** *(dokumentasi gabungan)*
