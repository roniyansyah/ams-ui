# Dokumentasi Riwayat Order, Filter Melayang & Detail Status — `roni-006-order`

Dokumentasi ini memindahkan dan melengkapi catatan terkait fitur **Order** dari `roni-005-menudropdown.md`, mencakup halaman gabungan **`/orders`**, **menu melayang kiri bawah terpadu**, standar **status Order Program & Order Store**, serta halaman detail dan pengelolaan status di **`/orders/[id]`** dan **`/store/orders/[id]`**.

## Ringkasan

- **Halaman Gabungan `/orders`**: Selaras dengan `/programs` dan `/store`, menampilkan riwayat pesanan **Program Digital** dan **Produk Store Fisik** (termasuk yang masih menunggu pembayaran/konfirmasi) dengan pilihan tampilan **tabel desktop / daftar mobile** atau **grid kartu (`ViewToggle`)**, pagination (`6 / 10 / 12 / 20 / 50`), tombol **Segarkan**, serta chip filter aktif.
- **Menu Melayang Kiri Bawah Terpadu**: 3 tombol (*Cari*, *Tipe*, *Status*) dirangkai dalam satu kartu dock vertikal rapi dengan panel samping responsif (header ikon + subjudul, isi terstruktur, serta footer live count + tombol *Reset* & *Terapkan*).
- **Standar Status Order yang Disepakati**:
  - **Order Program**: `Menunggu Pembayaran`, `Lunas`, `Pengembalian`, `Dibatalkan`.
  - **Order Store**: `Belum Bayar`, `Dikemas`, `Dikirim`, `Selesai`, `Pengembalian`, `Dibatalkan`.
- **Halaman Detail & Pengelolaan Status Lengkap**:
  - **Order Program (`/orders/[id]`)**: kini menangani keempat status (*Menunggu Pembayaran*, *Lunas*, *Pengembalian*, *Dibatalkan*) lengkap dengan progres alur, pembayaran Midtrans/Wallet, batalkan pesanan, unduh/cetak invoice, serta pengajuan pengembalian dana.
  - **Order Store (`/store/orders/[id]`)**: halaman baru per pesanan yang menangani keenam status (*Belum Bayar*, *Dikemas*, *Dikirim*, *Selesai*, *Pengembalian*, *Dibatalkan*) lengkap dengan linimasa 4 tahap, salin nomor resi, konfirmasi *Pesanan Diterima*, batalkan pesanan, serta pengajuan pengembalian barang/dana.

---

## 1. Daftar File Terkait, Path Folder & Rute

### A. File Baru
| Path File | Peran |
| --- | --- |
| `src/lib/orderStatus.ts` | Sumber tunggal (*single source of truth*) definisi, label, warna badge/dot, fungsi normalisasi, dan pencocokan filter untuk seluruh status **Order Program** & **Order Store**. |
| `src/app/store/orders/[id]/page.tsx` | Halaman detail & pengelolaan status per pesanan **Order Store** (`/store/orders/[id]`) untuk keenam status: *Belum Bayar*, *Dikemas*, *Dikirim*, *Selesai*, *Pengembalian*, *Dibatalkan*. |
| `roni-006-order.md` | Dokumentasi lengkap halaman `/orders`, menu melayang, standar status, serta halaman detail `/orders/[id]` dan `/store/orders/[id]`. |

### B. File UI & Klien yang Diubah
| Path File | Ringkasan Perubahan |
| --- | --- |
| `src/app/orders/page.tsx` | • Tata letak tabel/daftar & grid (`ViewToggle`), pagination, dan chip filter aktif.<br>• Menu melayang kiri bawah terpadu (dock tunggal) untuk *Cari*, *Tipe Order*, dan *Status Order*.<br>• Memakai helper dari `src/lib/orderStatus.ts`.<br>• Seluruh tombol **Detail** pada Order Store kini mengarah langsung ke `/store/orders/[id]`. |
| `src/app/orders/[id]/page.tsx` | Ditingkatkan menjadi halaman detail & kelola status **Order Program** untuk seluruh status yang disepakati (*Menunggu Pembayaran*, *Lunas*, *Pengembalian*, *Dibatalkan*), dengan navigasi kembali ke `/orders`, form batalkan pesanan (`pending`), serta form pengajuan pengembalian dana (`paid`). |
| `src/app/store/orders/page.tsx` | Diselaraskan badge statusnya memakai `src/lib/orderStatus.ts`, navigasi kembali ke `/orders` & `/store`, serta tombol **Detail & Kelola Status** menuju `/store/orders/[id]`. |
| `src/types/sales.ts` | Memperluas tipe `Order['status']` dengan `'refunded'` dan `'cancelled'` di samping `'pending'`, `'paid'`, `'failed'`, `'expired'`. |
| `src/lib/api.ts` | Menambahkan `apiClient.sales.cancelOrder`, `apiClient.sales.requestOrderRefund`, `apiClient.store.cancelOrder`, `apiClient.store.confirmReceived`, dan `apiClient.store.requestRefund`. |

### C. File Backend yang Diubah
| Path File | Ringkasan Perubahan |
| --- | --- |
| `backend/routes/workspace.mjs` | Menambahkan `POST /api/v1/orders/:id/cancel` (*Menunggu Pembayaran* → *Dibatalkan*) dan `POST /api/v1/orders/:id/refund` (*Lunas* → *Pengembalian*). |
| `backend/routes/public.mjs` | Menambahkan `POST /api/v1/store/orders/:id/cancel` (*Belum Bayar* → *Dibatalkan*), `POST /api/v1/store/orders/:id/confirm-received` (*Dikirim* → *Selesai*), dan `POST /api/v1/store/orders/:id/refund` (*Dikemas*/*Dikirim*/*Selesai* → *Pengembalian*). |

### D. Peta Rute & Endpoint API
| Rute / Endpoint | File Sumber | Keterangan |
| --- | --- | --- |
| `/orders` | `src/app/orders/page.tsx` | Daftar gabungan riwayat order Program & Store (akses via dropdown avatar → **Order**). |
| `/orders/[id]` | `src/app/orders/[id]/page.tsx` | Detail & kelola status **Order Program**. |
| `/store/orders` | `src/app/store/orders/page.tsx` | Daftar riwayat khusus pesanan **Order Store**. |
| `/store/orders/[id]` | `src/app/store/orders/[id]/page.tsx` | Detail & kelola status **Order Store**. |
| `GET /api/v1/orders`, `GET /api/v1/orders/:id` | `backend/routes/workspace.mjs` | Daftar & detail Order Program milik pengguna. |
| `POST /api/v1/orders/:id/cancel` | `backend/routes/workspace.mjs` | Membatalkan Order Program berstatus `pending`. |
| `POST /api/v1/orders/:id/refund` | `backend/routes/workspace.mjs` | Mengajukan pengembalian dana untuk Order Program berstatus `paid`. |
| `GET /api/v1/store/orders`, `GET /api/v1/store/orders/:id` | `backend/routes/public.mjs` | Daftar & detail Order Store milik pengguna. |
| `POST /api/v1/store/orders/:id/cancel` | `backend/routes/public.mjs` | Membatalkan Order Store berstatus `pending`. |
| `POST /api/v1/store/orders/:id/confirm-received` | `backend/routes/public.mjs` | Mengonfirmasi penerimaan paket (`shipped` → `completed`). |
| `POST /api/v1/store/orders/:id/refund` | `backend/routes/public.mjs` | Mengajukan pengembalian untuk Order Store (`packed`/`confirmed`/`shipped`/`completed` → `refunded`). |

---

## 2. Rincian Status & Tampilan Detail

### 2.1. Order Program (`/orders` & `/orders/[id]`)
| Status Menu (ID) | Nilai Backend yang Dipetakan | Judul & Tampilan di `/orders/[id]` | Aksi Tersedia |
| --- | --- | --- | --- |
| **Menunggu Pembayaran** (`pending`) | `pending` | *Menunggu Pembayaran* (ikon jam kuning, progres tahap 1/2) | **Bayar Sekarang** (Midtrans), **Bayar dengan Wallet**, **Batalkan Pesanan** (dengan alasan opsional) |
| **Lunas** (`paid`) | `paid` | *Pembayaran Lunas* (ikon centang hijau, progres tahap 2/2) | **Mulai Belajar** (`/dashboard`), **Unduh Invoice** (`window.print()`), **Ajukan Pengembalian Dana** |
| **Pengembalian** (`refunded`) | `refunded` | *Pengembalian Dana* (ikon putar ulang ungu + panel status & alasan pengembalian) | **Lihat Saldo Wallet** (`/wallet`), **Cari Program Lain** (`/programs`) |
| **Dibatalkan** (`cancelled`) | `cancelled`, `failed`, `expired` | *Pesanan Dibatalkan* (ikon silang merah + keterangan alasan / gagal / kedaluwarsa) | **Kembali ke Riwayat Order** (`/orders`), **Cari Program Lain** (`/programs`) |

### 2.2. Order Store (`/orders`, `/store/orders` & `/store/orders/[id]`)
| Status Menu (ID) | Nilai Backend yang Dipetakan | Judul & Tampilan di `/store/orders/[id]` | Aksi Tersedia |
| --- | --- | --- | --- |
| **Belum Bayar** (`pending`) | `pending` | *Belum Bayar* (ikon jam kuning, linimasa tahap 1/4) | **Daftar Pesanan Store**, **Batalkan Pesanan** |
| **Dikemas** (`packed`) | `packed`, `confirmed` | *Sedang Dikemas* (ikon paket biru langit, linimasa tahap 2/4) | **Daftar Pesanan Store**, **Ajukan Pengembalian** |
| **Dikirim** (`shipped`) | `shipped` | *Sedang Dikirim* (ikon truk indigo, linimasa tahap 3/4, kartu **No. Resi + Salin**) | **Pesanan Diterima (Selesaikan)**, **Ajukan Pengembalian Barang/Dana** |
| **Selesai** (`completed`) | `completed` | *Pesanan Selesai* (ikon centang hijau, linimasa tahap 4/4) | **Kembali ke Riwayat Order**, **Belanja Lagi**, **Ajukan Pengembalian** |
| **Pengembalian** (`refunded`) | `refunded` | *Pengembalian Pesanan* (ikon putar ulang ungu + panel alasan pengembalian) | **Cek Saldo & Poin** (`/points`), **Kembali ke Riwayat Order** |
| **Dibatalkan** (`cancelled`) | `cancelled` | *Pesanan Dibatalkan* (ikon silang merah + panel alasan pembatalan) | **Kembali ke Riwayat Order**, **Belanja Lagi** (`/store`) |

### 2.3. Menu Melayang Kiri Bawah (`/orders`)
- **Dock Vertikal Tunggal**: ketiga tombol berada di satu wadah kartu melayang (`fixed bottom-[76px] left-3 md:bottom-6 md:left-6`) dengan pemisah tipis, hover label pada desktop, dan badge indikator aktif.
- **Panel A — Cari Order**: pencarian lintas nomor order, nama program/produk, status, referensi pembayaran, alamat/nama penerima, dan nomor resi.
- **Panel B — Tipe Order**: daftar vertikal seragam untuk **Semua Order**, **Order Program**, dan **Order Store** lengkap dengan deskripsi singkat, jumlah order, dan tanda centang aktif.
- **Panel C — Status Order**: grid **2 kolom seragam** dengan titik warna status dan jumlah live per status untuk **Order Program** (4 status) dan **Order Store** (6 status).

### 2.4. Catatan Alur Checkout → Orders
- Seluruh pesanan Program maupun Store (termasuk status menunggu pembayaran/konfirmasi) tergabung di `/orders`.
- Sesaat setelah checkout selesai:
  - Checkout **Program** diarahkan ke `/orders/[id]`.
  - Checkout **Store** saat ini diarahkan ke `/store/orders` (daftar pesanan Store), yang kini menyediakan tombol **Detail & Kelola Status** menuju `/store/orders/[id]`.
