# Dokumentasi Perubahan UI — `roni-004-ui-store`

Dokumentasi ini mencatat seluruh perubahan UI pada **Halaman Katalog Store** (`/store`), **Komponen Kartu Produk Store**, serta **Halaman Detail Produk Store** (`/store/[slug]`), termasuk pemusatan metode pembayaran & alamat pengiriman ke `/checkout/store`, lengkap dengan daftar file, path folder, rute, serta perbandingan fitur.

## Ringkasan

- **Katalog murni dengan Header Gradasi**: Mengembalikan banner gradasi pada `/store` dan menghapus seluruh tombol/tautan **Saldo Poin** serta **Riwayat Pesanan Saya** agar halaman `/store` berfokus penuh sebagai katalog produk Store.
- **Panel mengambang kiri bawah (`A` & `B`)**: Tetap menggunakan **Pencarian** (`A`) dan **Kategori** (`B`). Filter **Stok tersedia** dihapus dan diganti dengan **Urutkan Berdasarkan Poin** (*Default*, *Poin Terendah*, *Poin Tertinggi*) serta **Rentang Poin** (preset cepat `≤ 400 Poin`, `401–550 Poin`, `> 550 Poin` dan input manual *Poin Min / Poin Maks*).
- **Kartu produk (Grid & List)**: Posisi **harga & poin di kiri**, tombol **`Lihat Detail`** (menggantikan tombol `Beli`) di **kanan**. Sistem harga coret dipertahankan: **harga Rupiah dicoret & berukuran lebih besar**, sedangkan **poin tampil lebih kecil** sebagai nilai tukar utama Store.
- **Detail produk bebas form checkout**: Seluruh form **Pilih Metode Pembayaran**, **Catatan Pesanan**, dan **Alamat Pengiriman** dihapus dari `/store/[slug]` karena seluruh fitur tersebut sudah tersedia lebih lengkap dan terpusat di `/checkout/store`.
- **File baru**: 2 file (`StoreProductCard.tsx`, `StoreProductCardSkeleton.tsx`, serta dokumen ini)
- **File diubah**: 2 file (`src/app/store/page.tsx`, `src/app/store/[slug]/page.tsx`)
- **Status verifikasi**: `tsc --noEmit`, `next build`, restart dev server, dan smoke test seluruh rute & API lulus (`200 OK`)

---

## 1. Daftar File Terkait, Path Folder & Rute

### A. File UI yang Diubah
| Path File | Ringkasan Perubahan |
| --- | --- |
| `src/app/store/page.tsx` | Mengembalikan banner header gradasi (`from-amber-600 via-zinc-900 to-indigo-950`), menghapus pemanggilan `apiClient.points.me()`, `useAuthStore`, strip saldo poin, dan tautan *Riwayat Pesanan Saya*. Mengganti filter stok pada Panel `B` dengan **Urutkan Berdasarkan Poin** dan **Rentang Poin** (preset + input min/maks), serta memperbarui chip filter aktif di toolbar. |
| `src/components/store/StoreProductCard.tsx` | Memindahkan **harga & poin ke kiri** dan tombol aksi ke **kanan** (pada layout *Grid* maupun *List*), mempertahankan **harga Rupiah dicoret & lebih besar** serta **poin lebih kecil** sebagai harga utama Store, mengganti tombol **`Beli`** menjadi **`Lihat Detail`**, dan tetap mengizinkan klik detail produk saat stok habis (ikon keranjang tetap *disabled* bila stok `0`). |
| `src/app/store/[slug]/page.tsx` | Menghapus form **Pilih Metode Pembayaran**, **Catatan**, **Alamat Pengiriman**, dan submit langsung `apiClient.store.checkout(...)`. Menyelaraskan tampilan harga (Rupiah dicoret lebih besar, poin lebih kecil), mempertahankan galeri gambar, badge stok, highlight produk, pemilih jumlah (`−`/`+`), pratinjau subtotal, serta info baca-saja saldo poin, lalu menambahkan tombol **`Tambah ke Keranjang`** dan **`Lanjut ke Checkout`** (`/checkout/store`). |

### B. File UI Pendukung (Dibuat untuk Katalog Store)
| Path File | Peran |
| --- | --- |
| `src/components/store/StoreProductCard.tsx` | Komponen kartu produk Store (layout `grid` & `list`) beserta helper `formatStoreRupiah`, `getStoreCategoryMeta`, dan tipe `StoreProductItem`. |
| `src/components/store/StoreProductCardSkeleton.tsx` | Komponen skeleton loading kartu produk Store untuk tampilan grid. |

### C. File Pendukung yang Tidak Diubah
| Path File | Keterkaitan |
| --- | --- |
| `src/app/checkout/store/page.tsx` | Entry route `/checkout/store` yang merender `<StepCheckoutFlow mode="store" />`. |
| `src/components/checkout/StepCheckoutFlow.tsx` | Pusat alur checkout 7 langkah khusus Store (item & qty, catatan, alamat, pengiriman, voucher promo & ongkir, metode pembayaran Poin/Manual/Duitku, serta rincian akhir). |
| `src/store/useCartStore.ts` | State keranjang persisten (`storeItems`) yang menyimpan item beserta `quantity` dan status `selected` saat berpindah dari `/store` atau `/store/[slug]` ke `/checkout/store`. |
| `src/components/programs/CartDrawer.tsx` | Drawer keranjang bersama untuk melihat item Store & menuju `/checkout/store`. |
| `src/app/store/orders/page.tsx` | Halaman riwayat pesanan produk fisik Store (tujuan redirect setelah checkout selesai). |
| `src/app/points/page.tsx` | Halaman khusus saldo, mutasi, aturan perolehan poin, dan leaderboard siswa. |
| `backend/db.mjs` | Seed 4 produk Store aktif (`book`, `module`, `merchandise`) dengan rentang `350`–`600` poin. |

### D. Peta Rute Terkait
| Rute | Sumber File | Peran Saat Ini |
| --- | --- | --- |
| `/store` | `src/app/store/page.tsx` | Katalog murni produk Store (header gradasi, grid/list, paginasi, panel mengambang Cari + Kategori & Filter Poin). |
| `/store/[slug]` | `src/app/store/[slug]/page.tsx` | Detail produk (foto, deskripsi, harga coret + poin, jumlah, tombol *Tambah ke Keranjang* & *Lanjut ke Checkout*). Bebas form metode pembayaran & alamat pengiriman. |
| `/checkout/store` | `src/app/checkout/store/page.tsx` | Satu-satunya halaman untuk mengisi catatan, alamat pengiriman, memilih kurir/ambil mandiri, memakai voucher, memilih metode pembayaran (Poin/Manual/Duitku), dan membuat pesanan. |
| `/store/orders` | `src/app/store/orders/page.tsx` | Riwayat & pelacakan pesanan produk Store setelah checkout selesai. |
| `/points` | `src/app/points/page.tsx` | Pusat saldo, mutasi, aturan poin, dan leaderboard. |

---

## 2. Rincian Perubahan UI

### 2.1. Header Gradasi Murni Katalog (`/store`)
**File**: `src/app/store/page.tsx`

- Banner gradasi dikembalikan dengan gaya visual konsisten terhadap Arkanin (`rounded-3xl bg-gradient-to-br from-amber-600 via-zinc-900 to-indigo-950`) lengkap dengan aksen blur halus dan teks:
  - Eyebrow: `Katalog Store Arkanin`
  - Judul: `Produk Fisik & Reward`
  - Deskripsi ringkas katalog buku fisik, modul cetak, dan merchandise resmi Arkanin.
- **Dihapus dari `/store`**:
  - Kartu/tombol **Saldo Poin** (beserta fetch `apiClient.points.me()`).
  - Tombol **Riwayat Pesanan Saya**.
  - Tautan **Masuk untuk cek saldo poin & riwayat pesanan**.
- Halaman `/store` kini murni berfungsi sebagai katalog produk.

### 2.2. Panel Mengambang Kiri Bawah (`A` Pencarian & `B` Kategori & Filter Poin)
**File**: `src/app/store/page.tsx`

- **Panel `A` — Cari Produk Store**: pencarian real-time berdasarkan nama, deskripsi, dan kategori produk (auto-focus saat dibuka, bisa ditutup dengan `Enter`, klik luar, atau `Escape`).
- **Panel `B` — Kategori & Filter Poin**:
  - **Kategori Produk**: `Buku Fisik`, `Modul Cetak`, `Merchandise`.
  - **Filter Stok (`Tampilkan stok tersedia saja`)**: **dihapus**.
  - **Urutkan Berdasarkan Poin**: pilihan `Default`, `Poin Terendah`, dan `Poin Tertinggi`.
  - **Rentang Poin**:
    - Preset cepat: `≤ 400 Poin`, `401–550 Poin`, `> 550 Poin` (dapat ditekan ulang untuk menonaktifkan).
    - Input manual **Poin Min** dan **Poin Maks** agar tetap fleksibel untuk produk baru di masa mendatang.
- Toolbar di atas grid/list menampilkan jumlah produk hasil filter serta chip aktif yang bisa dihapus satu per satu (**pencarian**, **kategori**, **urutan poin**, **rentang poin**) dan tombol **Reset**.
- Badge angka pada tombol floating `B` menghitung total filter aktif (kategori + urutan non-default + rentang poin).

### 2.3. Kartu Produk Store (Grid & List)
**File**: `src/components/store/StoreProductCard.tsx`

- **Format harga (dipertahankan dengan sistem coret)**:
  - **Harga Rupiah (`price_cash`)**: tampil **lebih besar** (`text-base sm:text-lg` di *Grid*; `text-sm sm:text-base` di *List*) dengan gaya **dicoret** (`line-through text-muted-foreground decoration-muted-foreground/75`).
  - **Harga Poin (`price_points`)**: tampil **lebih kecil** (`text-xs` di *Grid* dan *List* desktop; `text-[11px]` di *List* mobile) berwarna `amber-600`/`dark:text-amber-400` dengan ikon `Coins` sebagai nilai tukar utama Store.
- **Tata letak footer (Grid & List)**:
  - **Kiri**: blok harga Rupiah dicoret (lebih besar) di atas nilai Poin (lebih kecil).
  - **Kanan**: tombol **`Lihat Detail`** (menggantikan tombol **`Beli`**) menuju `/store/[slug]`.
- Tombol cepat **Tambah ke Keranjang** (ikon `ShoppingCart`/`Check`) tetap tersedia di pojok kanan atas (*Grid*) dan di samping tombol `Lihat Detail` (*List*), dan nonaktif saat `stock <= 0`.
- Tombol **`Lihat Detail`** tetap aktif bahkan ketika stok habis sehingga pengguna tetap dapat melihat deskripsi dan detail produk.

### 2.4. Penyederhanaan Halaman Detail Produk (`/store/[slug]`)
**File**: `src/app/store/[slug]/page.tsx`

- **Bagian yang dipertahankan**:
  - Tombol kembali ke `/store`.
  - Galeri gambar produk, badge stok, dan kartu *highlights* produk resmi.
  - Badge kategori, judul, deskripsi produk.
  - Kartu harga (selaras dengan kartu katalog: **Rupiah dicoret & lebih besar**, **Poin lebih kecil** sebagai nilai utama), pemilih **Jumlah (`−`/`+`)**, pratinjau subtotal saat `quantity > 1`, serta info baca-saja **Saldo Poin Anda** saat sudah login.
- **Bagian yang dihapus (dipindahkan/dipusatkan ke `/checkout/store`)**:
  - Pemilih metode pembayaran statis (`points` / `cash`).
  - Form alamat pengiriman (nama penerima, nomor WhatsApp/HP, alamat lengkap, kota/kabupaten, kode pos).
  - Input catatan pengiriman dan fungsi submit pesanan langsung (`apiClient.store.checkout`).
- **Aksi utama baru**:
  - **`Tambah ke Keranjang`**: memasukkan produk beserta jumlah terpilih ke keranjang (`useCartStore`) dan membuka `CartDrawer` tanpa mengubah status centang item lain.
  - **`Lanjut ke Checkout`**: memasukkan produk beserta jumlah terpilih ke keranjang, memanggil `selectOnlyStoreItem(product.id)` agar **hanya produk yang sedang dilihat yang tercentang** (item lain tetap tersimpan aman dalam kondisi tidak tercentang), lalu mengarahkan pengguna ke **`/checkout/store`**.
  - Info baca-saja **Saldo Poin Anda** saat login tetap dipertahankan di `/store/[slug]`.

---

## 3. Perbandingan Fitur: `/store/[slug]` vs `/checkout/store`

| Fitur | `/store/[slug]` (Sebelumnya) | `/checkout/store` (`StepCheckoutFlow`) | Status Setelah Perubahan |
| --- | --- | --- | --- |
| Lihat foto, deskripsi, kategori & stok | Ada | Ringkas di daftar item | **Tetap di `/store/[slug]`** |
| Atur jumlah (`−` / `+`) | Ada | Ada (Langkah 1: *Tentukan Produk Store*) | **Ada di keduanya** |
| Info saldo poin pengguna | Ada | Ada (Langkah 6: *Metode Pembayaran*) | Read-only di detail; aktif saat memilih *Tukar Poin Penuh* di `/checkout/store` |
| Catatan pesanan | Input 1 baris di form kirim | Textarea khusus (Langkah 2: *Catatan Pesanan*) | **Dipusatkan di `/checkout/store`** |
| Alamat pengiriman (nama, HP, alamat, kota, kode pos) | Form wajib tanpa opsi ambil mandiri | Form lengkap + adaptif untuk ambil mandiri (Langkah 3) | **Dipusatkan di `/checkout/store`** |
| Metode pengiriman | Tidak ada | Self-service *Ambil di Cabang* (Gratis) + JNE, J&T, SiCepat (Langkah 4) | **Hanya di `/checkout/store`** |
| Voucher promo & voucher ongkir | Tidak ada | Publik & private terpisah (Langkah 5) | **Hanya di `/checkout/store`** |
| Metode pembayaran | 2 opsi statis (`points` / `cash`) | `Tukar Poin Penuh`, `Manual Payment`, + kanal `Duitku` sesuai toggle Admin (Langkah 6) | **Dipusatkan di `/checkout/store`** |
| Rincian akhir & biaya layanan | Hanya total kasar | Harga awal, diskon, ongkir, subsidi ongkir, biaya layanan, & verifikasi server (Langkah 7) | **Hanya di `/checkout/store`** |

---

## 4. Hasil Verifikasi

- `lint_applet` (`tsc --noEmit`): **Lulus (0 error)**
- `compile_applet` (`next build`): **Berhasil**
- `restart_dev_server`: **Berhasil**
- Smoke test HTTP route & API:
  - `GET /store` → **`200`**
  - `GET /store/buku-sakti-snbt-2026` → **`200`**
  - `GET /checkout/store` → **`200`**
  - `GET /store/orders` → **`200`**
  - `GET /points` → **`200`**
  - `GET /api/v1/store/products` → **`200`**
  - `GET /api/v1/health` → **`200`**
