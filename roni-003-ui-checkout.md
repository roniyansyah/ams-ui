# Dokumentasi Perubahan UI — `roni-003-ui-checkout`

Dokumentasi ini mencatat seluruh perubahan UI pada **Keranjang Belanja Dual-Item dengan Checklist** serta **Halaman Checkout Terpisah Berbasis Step Progress** (`/checkout/program` dan `/checkout/store`) beserta seluruh file dan path folder yang terlibat hingga kondisi terkini.

## Ringkasan

- **Arsitektur keranjang**: Satu pop-up **Keranjang Belanja** di Top Bar dengan satu badge total item, tetapi terbagi menjadi 2 bagian independen (**Program Digital** & **Produk Store Fisik**). Masing-masing memiliki **checklist**, subtotal item tercentang, tombol telusuri, serta tombol checkout terpisah.
- **Arsitektur checkout**: Terpisah menjadi 2 halaman (`/checkout/program` dan `/checkout/store`) dengan layout, komponen alur (`StepCheckoutFlow`), **menu hamburger floating kiri bawah** khusus mobile (konten penuh 1 kolom), **panel side sticky** di desktop, serta indikator status langkah berbasis **perubahan warna ikon** tanpa mengganti ikon menjadi tanda ceklis.
- **Keamanan keranjang**: Jika pengguna masuk ke checkout namun belum menyelesaikan pesanan lalu kembali, **seluruh item tetap aman di keranjang**. Setelah pesanan berhasil dibuat, hanya item yang dicentang/dipesan yang dihapus dari keranjang.
- **File UI/klien baru**: 3 file (`StepCheckoutFlow.tsx`, `checkout/program/page.tsx`, `checkout/store/page.tsx`)
- **File UI/klien diubah**: 8 file
- **File backend pendukung diubah**: 4 file
- **Status verifikasi**: `tsc --noEmit`, `next build`, restart dev server, dan smoke test API + route (`/checkout`, `/checkout/program`, `/checkout/store`, `/api/v1/health`) lulus (`200 OK`)

---

## 1. Daftar File Terkait & Path Folder

### A. File UI Baru
| Path File | Peran |
| --- | --- |
| `src/components/checkout/StepCheckoutFlow.tsx` | Komponen alur checkout bersama berbasis **penyusunan vertikal** untuk mode `program` (5 langkah) dan `store` (7 langkah), tanpa tab navigasi langkah di atas, dengan **menu hamburger floating kiri bawah di mobile** (konten 1 kolom penuh) dan **panel side sticky di desktop** lengkap dengan indikator **Aktif**, **Sudah diisi**, dan **Belum diisi** berbasis **warna ikon asli** (tanpa mengganti ikon menjadi ceklis). |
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

### 2.3. Navigasi Langkah Checkout (Hamburger Floating Mobile & Side Sticky Desktop)
**File**: `src/components/checkout/StepCheckoutFlow.tsx`

- **Tab navigasi langkah di bagian atas dihapus** baik di versi mobile maupun desktop.
- **Versi Mobile (`< md`) — Full-Width + Hamburger Floating Kiri Bawah**:
  - Kolom rel vertikal di sisi kiri **dihapus** sehingga seluruh kartu langkah checkout tampil **penuh satu kolom** (`grid-cols-1`) demi keterbacaan formulir yang lebih baik.
  - Navigasi langkah dikemas dalam **tombol hamburger floating (`Menu`/`X`) di kiri bawah** (`fixed bottom-[76px] left-3 z-40 md:hidden`, berada rapi di atas `BottomNavigation`) dengan badge sudut progres `N/total` (berubah hijau saat seluruh langkah selesai).
  - Saat ditekan, panel daftar langkah membuka ke atas (`bottom-full left-0 mb-2.5`) dengan *backdrop* lembut, animasi transisi `framer-motion` (`AnimatePresence`), serta otomatis tertutup saat pengguna memilih langkah, menekan area di luar panel, atau menekan tombol `Escape`.
- **Versi Desktop (`md+`) — Panel Side Sticky**:
  - Tetap menggunakan kolom **side sticky** (`hidden md:sticky md:top-24 md:z-20 md:block`) di sisi kiri konten utama, menampilkan ikon asli langkah, label singkat langkah, serta keterangan status (**Aktif**, **Sudah diisi**, **Belum diisi**).
- Dilengkapi **scroll-spy (`IntersectionObserver`)** agar indikator langkah aktif pada panel desktop maupun menu hamburger mobile otomatis mengikuti bagian yang sedang dilihat saat halaman digulir.
- **Penanda status berbasis warna ikon asli (Mobile & Desktop — tanpa tanda ceklis langkah)**:
  - Tanda ceklis (`Check`) pada badge header setiap kartu (`renderSectionBadge`), panel side sticky desktop, dan daftar langkah di menu hamburger mobile **diganti dengan ikon asli masing-masing langkah** (`BookOpen`, `Package`, `StickyNote`, `MapPin`, `Truck`, `TicketPercent`, `CreditCard`, `ReceiptText`) agar tetap mudah dikenali.
  - **Sudah diisi**: ikon tetap tampil dengan warna hijau (`bg-emerald-500/12 text-emerald-600 dark:text-emerald-400`).
  - **Aktif / sedang dilihat**: latar warna primer dengan ikon kontras (`bg-primary text-primary-foreground` pada badge kartu; `bg-primary-foreground/15 text-primary-foreground` pada tombol aktif di navigasi).
  - **Belum diisi**: latar sekunder netral dengan ikon abu-abu (`bg-secondary text-muted-foreground`).
  - *(Catatan: checkbox pemilihan item dan tanda centang opsi kurir/pembayaran tetap dipertahankan karena berfungsi sebagai kontrol pilihan, bukan indikator langkah.)*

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
- `restart_dev_server` & smoke test route (`GET /checkout`, `GET /checkout/program`, `GET /checkout/store`, `GET /api/v1/health`): **HTTP 200**
- Validasi sebelumnya — `GET /api/v1/checkout/config?scope=store`: **10 metode pembayaran aktif** (`manual` + `duitku`), 4 opsi pengiriman (`jne_reg`, `jnt_exp`, `sicepat_best`, `pickup_branch`)

---

## 5. Riwayat Revisi Terbaru — Navigasi Hamburger Mobile & Indikator Warna Ikon

### Ringkasan Revisi
- **Masalah sebelumnya**: Rel vertikal langkah di sisi kiri layar mobile (`44px`–`48px`) mempersempit ruang baca formulir checkout, dan tanda ceklis hijau pada badge langkah menyembunyikan ikon asli sehingga sulit dibedakan sekilas.
- **Solusi**:
  1. Mengubah layout mobile menjadi satu kolom penuh (`grid-cols-1`) dan mengemas navigasi langkah ke dalam **tombol hamburger floating di kiri bawah** (`fixed bottom-[76px] left-3 z-40 md:hidden`) dengan panel popup ke atas (`AnimatePresence`).
  2. Menambahkan penutupan otomatis menu saat memilih langkah, klik/tap di luar panel (`pointerdown`), atau menekan `Escape`.
  3. Mempertahankan **ikon asli setiap langkah** di badge header kartu (`renderSectionBadge`), panel side sticky desktop, dan menu hamburger mobile—status selesai ditandai **hanya dengan perubahan warna ikon** ke hijau (`emerald-600` / `dark:text-emerald-400`).

### File yang Diubah
| Path File | Ringkasan Perubahan |
| --- | --- |
| `src/components/checkout/StepCheckoutFlow.tsx` | Menambah import `Menu` (`lucide-react`) dan `AnimatePresence`/`motion` (`framer-motion`), state `mobileMenuOpen` + `mobileMenuRef` + listener klik luar/`Escape`, menghapus kolom rel kiri di mobile (`hidden md:block`), menambah komponen hamburger floating kiri bawah (`md:hidden`), serta mengganti ikon `<Check />` pada indikator langkah di mobile & desktop menjadi ikon asli langkah dengan perubahan warna status. |
| `roni-003-ui-checkout.md` | Memperbarui dokumentasi UI checkout sesuai implementasi hamburger floating mobile dan indikator status berbasis warna ikon. |

### Detail Perilaku UI
- **Posisi tombol hamburger (mobile)**: `fixed bottom-[76px] left-3 z-40 md:hidden` (berjarak `12px` di atas `BottomNavigation` tinggi `64px` dan tidak mengganggu input formulir).
- **Badge progres pada tombol**: menampilkan `{completedCount}/{steps.length}` di sudut kanan atas tombol; berubah hijau solid (`bg-emerald-600 text-white`) saat semua langkah siap.
- **Spacing halaman mobile**: `<main>` menggunakan `px-3.5 pb-28` agar kartu lega dan area bawah tidak bertabrakan dengan tombol floating maupun bottom navigation.
- **Verifikasi revisi**:
  - `compile_applet` (`next build`): **Berhasil**
  - `lint_applet` (`tsc --noEmit`): **Lulus (0 error)**
  - `GET /checkout`, `GET /checkout/program`, `GET /checkout/store`, `GET /api/v1/health`: **HTTP 200**

