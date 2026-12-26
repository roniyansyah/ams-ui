# Dokumentasi Perubahan Halaman `/wallet` — `roni-008-wallet`

Dokumentasi ini mencatat seluruh perubahan pada halaman **`/wallet`** dan penambahan halaman detail mutasi **`/wallet/[id]`**, mencakup penggabungan **Dompet Siswa** dan **Dompet Mentor**, pembatasan fitur **Tarik Honor ke Rekening** khusus akun Mentor, kartu gradasi mobile-friendly, konten collapsible ketentuan wallet, tabel mutasi dengan panel mengambang kiri bawah, serta alur sederhana **Refund Program** dan **Penarikan Honor (Withdrawal)** lengkap dengan **bukti transaksi**.

## Ringkasan

- **Dompet Siswa & Mentor Digabung**: Dua kartu terpisah kini digabung menjadi satu **Kartu Saldo Wallet Terpadu** (total saldo siswa + mentor beserta rincian Deposit/Refund, Honor Mentor, dan saldo tertahan bila ada).
- **Tarik Honor Khusus Mentor**: Tombol **Tarik Honor ke Rekening** di dalam kartu dan endpoint `POST /api/v1/wallet/withdraw` hanya aktif untuk akun **Mentor** (`mentor`, `mentor_utama`, `mentor_harian`, atau profil mentor terdaftar). Akun siswa melihat tombol terkunci **`Tarik Honor (Khusus Mentor)`**.
- **Desain Kartu Gradasi Mobile & Tablet Friendly**: Kartu saldo terpadu menggunakan gradasi `emerald → teal → slate` yang responsif di layar mobile, tablet, dan desktop, lengkap dengan tombol **Belanja Program**, **Atur / Ubah PIN Wallet**, dan **Tarik Honor ke Rekening**.
- **Collapsible Informasi & Ketentuan Wallet**: Ditempatkan tepat di atas bagian **Riwayat Mutasi Saldo**, menjelaskan penggabungan dompet, syarat tarik honor mentor, alur refund program, pemisahan **PIN Wallet** dari **PIN Poin**, serta bukti transaksi.
- **Tabel Mutasi & Panel Kiri Bawah**: Riwayat mutasi tampil konsisten seperti `/orders`, `/programs`, `/store`, dan `/saldo-dan-points` (tabel sortable `md+`, kartu bertumpuk mobile `< md`, mode grid `ViewToggle`, pagination `6/10/12/20/50`, serta dock mengambang kiri bawah berisi **Cari** dan **Filter & Urutkan**).
- **Halaman Detail Mutasi & Bukti Transaksi (`/wallet/[id]`)**: Menampilkan rincian kontekstual (*Penarikan Honor*, *Refund Program*, *Honor Mengajar*, *Pembayaran Program*), linimasa status sederhana 2 langkah, serta **Bukti Transaksi Digital** yang siap dicetak/disimpan (`window.print()`).

---

## 1. Daftar File Terkait, Path Folder & Rute

### A. File Baru
| Path File | Peran |
| --- | --- |
| `src/lib/walletStatus.ts` | Helper kategori mutasi (`withdrawal`, `refund`, `honor`, `payment`, `other`), status sederhana (`pending`/`Diproses`, `completed`/`Selesai`, `rejected`/`Ditolak`), format Rupiah & tanggal, serta tipe data detail mutasi. |
| `src/app/wallet/[id]/page.tsx` | Halaman detail mutasi saldo: banner status, linimasa alur sederhana, rincian rekening penarikan / refund order / sesi mengajar, dan kartu **Bukti Transaksi Digital** yang dapat dicetak. |
| `roni-008-wallet.md` | Dokumentasi lengkap perubahan halaman `/wallet` dan `/wallet/[id]`. |

### B. File UI & Backend yang Diubah
| Path File | Ringkasan Perubahan |
| --- | --- |
| `src/app/wallet/page.tsx` | Dirombak menjadi satu kartu gradasi Saldo Wallet Terpadu, fitur Tarik Honor khusus Mentor, collapsible **Informasi & Ketentuan Pengelolaan Wallet**, tabel/daftar/grid riwayat mutasi dengan pagination & sorting, serta panel dock kiri bawah (*Cari* dan *Filter*). |
| `src/lib/api.ts` | Tipe respons `apiClient.wallet.me()` diperluas (`is_mentor`, `total_balance`, `total_pending_balance`) dan ditambahkan metode `apiClient.wallet.transactionDetail(id)`. |
| `backend/auth.mjs` | Menambahkan helper `userIsMentor(user)` untuk mengecek peran `mentor`, `mentor_utama`, dan `mentor_harian`. |
| `backend/routes/workspace.mjs` | Memperkaya `GET /wallet/me` (saldo gabungan, flag `is_mentor`, kategori/status/referensi mutasi), membatasi `POST /wallet/withdraw` khusus mentor (`403` jika non-mentor), menambahkan `GET /wallet/transactions/:id` (detail + linimasa + bukti transaksi), memperbarui `POST /wallet/pay-order` agar mendukung saldo gabungan, serta mencatat kredit mutasi otomatis ke Saldo Wallet saat `POST /orders/:id/refund` diproses. |
| `backend/db.mjs` | Menambahkan 2 data seed `walletTransactions` yang terhubung ke seed penarikan mentor (`withdrawal` ID 1 berstatus *Diproses* dan ID 2 berstatus *Selesai* dengan `TRF-20260918-0092`) serta menyelaraskan saldo berjalan. |

### C. Peta Rute & Endpoint API
| Rute / Endpoint | File Sumber | Keterangan |
| --- | --- | --- |
| `/wallet` | `src/app/wallet/page.tsx` | Halaman utama **Dompet Saya** (saldo terpadu, ketentuan collapsible, tabel mutasi, dock kiri bawah). |
| `/wallet/[id]` | `src/app/wallet/[id]/page.tsx` | Halaman detail mutasi saldo & bukti transaksi digital. |
| `GET /api/v1/wallet/me` | `backend/routes/workspace.mjs` | Data saldo terpadu siswa + mentor, status `is_mentor`, status PIN Wallet, dan hingga 200 mutasi ter-enrichment. |
| `GET /api/v1/wallet/transactions/:id` | `backend/routes/workspace.mjs` | Detail satu mutasi beserta data terkait (`withdrawal`, `refund`, `honor`, `order`), `timeline`, dan `proof`. |
| `POST /api/v1/wallet/pin` | `backend/routes/workspace.mjs` | Simpan/ubah PIN Wallet 6-digit (terpisah dari PIN Poin). |
| `POST /api/v1/wallet/withdraw` | `backend/routes/workspace.mjs` | Ajukan penarikan honor ke rekening bank (khusus akun Mentor). |
| `POST /api/v1/orders/:id/refund` | `backend/routes/workspace.mjs` | Memproses pengembalian dana pesanan program sekaligus mengkreditkan saldo & membuat mutasi wallet (`refund_program`). |

---

## 2. Alur Sederhana Status & Bukti Transaksi

### A. Penarikan Honor ke Rekening (`withdrawal` — Khusus Mentor)
1. **Pengajuan Dikirim** (`Diproses` / `pending`) — mentor mengisi nominal (min. Rp10.000), data rekening, dan PIN Wallet 6-digit.
2. **Diproses Admin / Transfer Selesai** (`Selesai` / `completed`) — nomor referensi transfer & bukti transaksi tersedia di `/wallet/[id]`.
   - Jika ditolak (`Ditolak` / `rejected`), dana otomatis dikembalikan ke Saldo Wallet dan tercatat jelas pada detail mutasi.

### B. Refund Program ke Saldo Wallet (`refund`)
1. **Pengajuan Refund Diterima** — alasan refund dan tautan pesanan program (`/orders/[id]`) dicatat.
2. **Dana Masuk ke Saldo Wallet** (`Selesai` / `completed`) — dana langsung dikreditkan ke Saldo Wallet terpadu beserta **Bukti Transaksi Digital** yang dapat dicetak/disimpan.

### C. Bukti Transaksi Digital (`/wallet/[id]`)
Setiap mutasi—khususnya **Refund Program** dan **Tarik Honor**—menampilkan kartu **Bukti Transaksi Digital** berisi:
- Nomor Bukti / Referensi (contoh: `TRF-20260918-0092`, `WD-00001`, `RFD-ORD-2026-0001`)
- Waktu Terbit & Status
- Sumber / Pengirim & Tujuan / Penerima
- Metode Transaksi
- Nominal & Saldo Setelah Transaksi
- Tombol **Cetak / Simpan Bukti** (`window.print()`) dan tautan **Lampiran Transfer** apabila admin melampirkan `proof_url`.

---

## 3. Struktur Panel Mengambang Kiri Bawah & Tabel Mutasi

- **Panel A — Cari Mutasi**: pencarian berdasarkan keterangan, kode referensi, kategori, status, nominal, dan tanggal.
- **Panel B — Filter & Urutkan**:
  - **Kategori**: *Semua*, *Tarik Honor*, *Refund Program*, *Honor Mengajar*, *Pembayaran*.
  - **Status**: *Semua*, *Diproses*, *Selesai*, *Ditolak*.
  - **Urutkan**: *Terbaru*, *Terlama*, *Nominal Terbesar*, *Nominal Terkecil*, *Keterangan A–Z*, *Keterangan Z–A*.
- **Responsivitas**: Tabel dengan header sortabel pada layar `md+`, kartu bertumpuk siap ketuk pada layar mobile `< md`, mode Grid 2–3 kolom lewat `ViewToggle`, serta spacing `md:pl-16` pada pagination agar tidak tertutup dock kiri bawah.
