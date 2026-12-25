# Dokumentasi Perubahan UI — `roni-003-ui-checkout`

Dokumentasi ini mencatat seluruh perubahan UI pada **Keranjang Belanja Dual-Item dengan Checklist** serta **Halaman Checkout Terpisah Berbasis Step Progress** (`/checkout/program` dan `/checkout/store`) beserta seluruh file dan path folder yang terlibat hingga kondisi terkini.

## Ringkasan

- **Arsitektur keranjang**: Satu pop-up **Keranjang Belanja** di Top Bar dengan satu badge total item, tetapi terbagi menjadi 2 bagian independen (**Program Digital** & **Produk Store Fisik**). Masing-masing memiliki **checklist**, subtotal item tercentang, tombol telusuri, serta tombol checkout terpisah.
- **Arsitektur checkout**: Terpisah menjadi 2 halaman (`/checkout/program` dan `/checkout/store`) dengan layout, komponen alur (`StepCheckoutFlow`), dan panel langkah mengambang kiri bawah yang seragam.
- **Keamanan keranjang**: Jika pengguna masuk ke checkout namun belum menyelesaikan pesanan lalu kembali, **seluruh item tetap aman di keranjang**. Setelah pesanan berhasil dibuat, hanya item yang dicentang/dipesan yang dihapus dari keranjang.
- **File UI/klien baru**: 3 file (`StepCheckoutFlow.tsx`, `checkout/program/page.tsx`, `checkout/store/page.tsx`)
- **File UI/klien diubah**: 7 file
- **File backend pendukung diubah**: 4 file
- **Status verifikasi**: `node --check`, `tsc --noEmit`, `next build`, restart dev server, dan smoke test API + seluruh route (`/checkout`, `/checkout/program`, `/checkout/store`, `/programs`, `/store`) lulus (`200 OK`)

---

## 1. Daftar File Terkait & Path Folder

### A. File UI Baru
| Path File | Peran |
| --- | --- |
| `src/components/checkout/StepCheckoutFlow.tsx` | Komponen alur checkout bersama berbasis **penyusunan vertikal** untuk mode `program` (5 langkah) dan `store` (7 langkah), tanpa tab navigasi langkah di atas, dengan **panel side sticky menyatu ke halaman** (mobile & desktop) lengkap dengan indikator **Aktif**, **Sudah diisi (ceklis hijau)**, dan **Belum diisi**. |
| `src/app/checkout/program/page.tsx` | Halaman checkout khusus **Program Digital** (`<StepCheckoutFlow mode="program" />`). |
| `src/app/checkout/store/page.tsx` | Halaman checkout khusus **Produk Fisik Store** (`<StepCheckoutFlow mode="store" />`). |

### B. File UI & Klien yang Diubah
| Path File | Ringkasan Perubahan |
| --- | --- |
| `src/app/checkout/page.tsx` | Diubah menjadi router redirect pintar yang mempertahankan query string (`?program_id=...` → `/checkout/program?program_id=...`, `?type=store` → `/checkout/store`, atau berdasarkan item tercentang di keranjang). |
| `src/store/useCartStore.ts` | Menambahkan flag `selected?: boolean` pada `CartItem` & `StoreCartItem`, helper `isItemSelected`, serta action checklist & hapus selektif (`toggleProgramSelected`, `setAllProgramsSelected`, `removeSelectedPrograms`, `toggleStoreSelected`, `setAllStoreSelected`, `removeSelectedStoreItems`). |
| `src/components/programs/CartDrawer.tsx` | Menghapus tombol **`Bayar`** per item program, menambahkan checkbox **Pilih semua** & checklist per item di kedua bagian, serta memisahkan tombol **`Telusuri Program Lainnya`** + **`Checkout Program (N)`** di bagian Program dan **`Pilih Produk di Store`** + **`Checkout Store (M)`** di bagian Store. |
| `src/components/layout/TopBar.tsx` | Badge ikon keranjang di Top Bar menghitung gabungan total Program Digital + total quantity Produk Store Fisik dalam keranjang yang sama. |
| `src/app/store/page.tsx` | Menambahkan tombol ikon keranjang (`ShoppingCart`/`Check`) di samping tombol **`Beli`** pada setiap kartu produk Store. |
| `src/app/store/[slug]/page.tsx` | Menambahkan tombol **`Tambah ke Keranjang`** di samping tombol **`Pesan Sekarang`** pada halaman detail produk Store. |
| `src/types/sales.ts` | Menambahkan field opsional `subtotal`, `discount_amount`, `promo_code`, `payment_fee`, `payment_channel`, `payment_channel_name`, dan `notes` pada `Order` serta `payment_channel`, `promo_code`, `notes` pada `CreateOrderPayload`. |
| `src/lib/api.ts` | Menambahkan `apiClient.checkout.getConfig(scope)` & `apiClient.checkout.validateVoucher(...)` dan memperluas payload `apiClient.store.checkout(...)` untuk `manual`/`duitku`, `shipping_method`, `promo_code`, dan `shipping_voucher_code`. |

### C. File Pendukung Data/API (Backend)
| Path File | Ringkasan Keterkaitan dengan UI Checkout |
| --- | --- |
| `backend/db.mjs` | Seed `paymentGatewaySettings` (`manual_enabled`, `duitku_enabled`), `paymentMethods` (Manual Transfer + 9 kanal Duitku), `checkoutVouchers` (publik & private, promo & ongkir), dan `shippingOptions` (Self-Service kantor + 3 ekspedisi). |
| `backend/routes/public.mjs` | Endpoint `GET /api/v1/checkout/config`, `POST /api/v1/checkout/validate-voucher` (public & private), serta perluasan `POST /api/v1/store/orders` (ongkir, diskon promo, diskon ongkir, biaya layanan, catatan). |
| `backend/routes/workspace.mjs` | Perluasan `POST /api/v1/orders` untuk validasi `promo_code` program, `payment_fee`, kanal pembayaran, dan `notes`. |
| `backend/routes/admin.mjs` | Endpoint pengaturan admin `GET /api/v1/admin/payment-methods`, `PATCH /api/v1/admin/payment-methods/:code`, dan `PATCH /api/v1/admin/payment-gateway/duitku`. |

---

## 2. Rincian Perubahan UI

### 2.1. Pop-Up Keranjang Belanja (`CartDrawer`) dengan Checklist & Checkout Terpisah
**File**: `src/components/programs/CartDrawer.tsx`, `src/store/useCartStore.ts`, `src/components/layout/TopBar.tsx`

- **Satu keranjang, satu badge angka di Top Bar**, tetapi dibagi menjadi 2 kartu bagian independen:
  1. **Program Digital**:
     - Checkbox **Pilih semua** & checklist per program (item yang tidak dicentang tetap aman tersimpan di keranjang).
     - Tombol **`Bayar`** per item **dihapus**.
     - Subtotal hanya menghitung program yang sedang dicentang.
     - Dua tombol di bagian bawah kartu Program: **`Telusuri Program Lainnya`** (`/programs`) dan **`Checkout Program (N)`** (`/checkout/program`).
  2. **Produk Store Fisik**:
     - Checkbox **Pilih semua** & checklist per produk fisik + tombol qty (`−`/`+`).
     - Subtotal hanya menghitung produk fisik yang sedang dicentang (uang tunai & opsi poin).
     - Dua tombol di bagian bawah kartu Store: **`Pilih Produk di Store`** (`/store`) dan **`Checkout Store (M)`** (`/checkout/store`).
- **Kembali tanpa menyelesaikan checkout**: Item tidak pernah dihapus saat membuka halaman checkout. Hanya item yang dipesan yang dihapus **setelah** pesanan berhasil dibuat oleh server.

### 2.2. Halaman Checkout Terpisah Berbasis Step Progress
**File**: `src/components/checkout/StepCheckoutFlow.tsx`, `src/app/checkout/program/page.tsx`, `src/app/checkout/store/page.tsx`

Urutan langkah (**Step Progress**):

- **Program Digital (`/checkout/program` — 5 langkah)**:
  1. **Tentukan Program** *(checklist program atau single `program_id`)*
  2. **Catatan Pesanan**
  3. **Voucher / Kode Promo** *(public tampil & bisa diklik; private tersembunyi & bisa diketik manual)*
  4. **Metode Pembayaran** *(Manual Payment + kanal Duitku sesuai status aktif Admin)*
  5. **Rincian Akhir** *(Harga Awal, Diskon Katalog, Diskon Voucher, Biaya Layanan, **Harga Akhir**)*

- **Produk Fisik Store (`/checkout/store` — 7 langkah)**:
  1. **Tentukan Produk Store** *(checklist & kontrol qty `−`/`+`)*
  2. **Catatan Pesanan**
  3. **Alamat Pengiriman** *(nama, WhatsApp/HP, alamat lengkap, kota, kode pos — opsional alamat jalan jika memilih ambil mandiri di kantor)*
  4. **Metode Pengiriman**:
     - **Self-Service · Pengambilan Mandiri di Kantor**: *Ambil di Cabang Arkanin* (**Gratis**)
     - **Daftar Ekspedisi Pengiriman**: *JNE Reguler* (`Rp18.000`), *J&T Express* (`Rp20.000`), *SiCepat BEST* (`Rp30.000`) beserta estimasi pengiriman
  5. **Voucher & Ongkir**: *Voucher / Kode Promo* + *Voucher Pengiriman* terpisah (public tampil, private manual; otomatis tidak diperlukan saat self-pickup)
  6. **Metode Pembayaran**: opsi **Tukar Poin Penuh**, **Manual Payment**, dan **Duitku Payment Gateway** (QRIS, VA Bank, E-Wallet, Retail — mengikuti toggle Admin)
  7. **Rincian Akhir** *(Harga Awal, Diskon Promo, Ongkos Kirim, Diskon Ongkir, Biaya Layanan, Total Hemat, **Harga Akhir**)*

Tersedia tombol **`Kembali ke Keranjang`** di bagian atas dan seluruh langkah disusun **vertikal dalam satu halaman** (tanpa tab navigasi horizontal di bagian atas dan tanpa tombol *Sebelumnya/Lanjut* terpisah), disertai kartu **Ringkasan Biaya** sticky di sisi kanan layar desktop.

### 2.3. Panel Side Sticky Step Checkout (Menyatu ke Halaman — Mobile & Desktop)
**File**: `src/components/checkout/StepCheckoutFlow.tsx`

- **Tab navigasi langkah di bagian atas dihapus** baik di versi mobile maupun desktop.
- Panel langkah dipindahkan menjadi **kolom side sticky yang menyatu ke grid halaman** (`sticky top-[72px] md:top-24`) di sisi kiri konten utama:
  - **Mobile**: rel ikon ramping terintegrasi (`44px`–`48px`) di sisi kiri tanpa menutupi input/formulir, menampilkan progres `N/total` di bagian bawah panel; klik ikon untuk langsung menggulir halus (*smooth scroll*) ke bagian tersebut.
  - **Desktop (`md+`)**: menampilkan nomor/ceklis langkah, label singkat langkah, serta status (**Aktif**, **Sudah diisi**, **Belum diisi**).
- Dilengkapi **scroll-spy (`IntersectionObserver`)** agar indikator langkah aktif pada panel side otomatis mengikuti bagian yang sedang dilihat saat pengguna menggulir halaman ke atas atau ke bawah.
- Penanda status:
  - **Ceklis hijau (`Check`)**: langkah **Sudah diisi**.
  - **Warna primer (`bg-primary`)**: langkah **Aktif / sedang dilihat**.
  - **Netral**: langkah **Belum diisi**.

---

## 3. Data Simulasi Voucher

### Voucher Promo Belanja
| Kode | Visibilitas | Berlaku Untuk | Benefit | Min. Belanja |
| --- | --- | --- | --- | --- |
| `HEMAT15` | Public (tampil) | Program & Store | Diskon 15% maks Rp100.000 | Rp100.000 |
| `ARKANIN50K` | Public (tampil) | Program | Potongan Rp50.000 | Rp200.000 |
| `STORE20K` | Public (tampil) | Store | Potongan Rp20.000 | Rp75.000 |
| `VIPPRIVATE30` | Private (tersembunyi) | Program & Store | Diskon 30% maks Rp250.000 | Rp0 |

### Voucher Pengiriman (Khusus Store + Kurir Ekspedisi)
| Kode | Visibilitas | Benefit | Min. Belanja |
| --- | --- | --- | --- |
| `ONGKIRGRATIS` | Public (tampil) | Subsidi ongkir s.d. Rp25.000 | Rp50.000 |
| `ONGKIRHEMAT10` | Public (tampil) | Subsidi ongkir Rp10.000 | Rp0 |
| `ONGKIRVIP` | Private (tersembunyi) | Subsidi ongkir s.d. Rp50.000 | Rp0 |

---

## 4. Hasil Verifikasi

- `tsc --noEmit` (`lint_applet`): **Lulus (0 error)**
- `next build` (`compile_applet`): **Berhasil**
- `GET /api/v1/checkout/config?scope=store`: **10 metode pembayaran aktif** (`manual` + `duitku`), 4 opsi pengiriman (`jne_reg`, `jnt_exp`, `sicepat_best`, `pickup_branch`)
- `GET /checkout`, `GET /checkout/program`, `GET /checkout/store`, `GET /programs`, `GET /store`: **HTTP 200**
