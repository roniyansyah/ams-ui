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

## 2. Perubahan yang Diterapkan

### `src/components/admin/views/RolesPermissions/view.tsx`
- **Mobile Role Switcher Bar (`< md`)**:
  - Tab platform **`Akses Web` / `Akses API`** berdampingan dengan tombol **`Daftar`**.
  - Strip **pill horizontal** scrollable menampilkan nama role dan jumlah izin aktif sehingga pindah role cukup 1 ketuk.
  - Tombol **`Daftar`** membuka dialog **Pilih Role** mobile-safe dengan kolom pencarian dan jumlah izin tiap role.
- **Desktop Role Sidebar (`md+`)**:
  - Tetap 2 kolom dengan sidebar **sticky**, kolom pencarian role, tab platform, dan badge jumlah izin.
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
  - Dialog Tambah Role dan Pilih Role menggunakan `w-[calc(100vw-2rem)] max-h-[82dvh/85dvh] rounded-2xl`.

### `src/components/admin/views/RolesPermissions/form.tsx`
- Dibungkus elemen `<form>` agar submit via keyboard `Enter` berjalan normal.
- Bahasa diperjelas ke Bahasa Indonesia dengan petunjuk format nama role dan tinggi sentuh `min-h-11` di mobile.

---

## 3. Kontrak API yang Digunakan (Tidak Berubah)
- `GET /api/v1/admin/roles`
- `GET /api/v1/admin/permissions`
- `POST /api/v1/admin/roles`
- `PUT /api/v1/admin/roles/:id` (`{ permissions: string[] }`)
