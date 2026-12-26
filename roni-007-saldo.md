# Dokumentasi Perubahan Halaman `/points` → `/saldo-dan-points` — `roni-007-saldo`

Dokumentasi ini mencatat seluruh perubahan saat mengubah halaman **`/points`** menjadi **`/saldo-dan-points`**, menambahkan **mutasi saldo**, memindahkan **Leaderboard Siswa** ke halaman **`/achievements`**, serta menyelaraskan tampilan **tabel mutasi** (pagination, pencarian, filter, pengurutan, dan responsivitas mobile/tablet) agar konsisten dengan halaman `/programs`, `/store`, dan `/orders`.

## Ringkasan

- **Perubahan URL**: Rute utama berpindah dari `/points` ke **`/saldo-dan-points`**. Halaman `/points` tetap disediakan sebagai redirect otomatis menuju `/saldo-dan-points` agar tautan lama tidak mengalami 404.
- **Mutasi Saldo & Mutasi Poin Terpadu**: Menggabungkan data **Saldo Wallet** (`GET /api/v1/wallet/me`) dan **Poin Reward** (`GET /api/v1/points/me`) dalam satu halaman pribadi berisi kartu ringkasan saldo/poin dan riwayat mutasi lengkap.
- **Pemindahan Leaderboard Siswa**: Karena **Poin** bersifat pribadi, bagian **Leaderboard Siswa** dihapus sepenuhnya dari `/saldo-dan-points` dan dipindahkan ke tab **Leaderboard** di halaman **`/achievements`**.
- **Tabel Mutasi Selaras `/programs`, `/store`, & `/orders`**: Mendukung **tampilan tabel/daftar & grid (`ViewToggle`)**, **pagination** (`6 / 10 / 12 / 20 / 50`), **pencarian**, **filter sumber** (*Semua*, *Mutasi Saldo*, *Mutasi Poin*), **filter arah** (*Semua*, *Masuk*, *Keluar*), serta **pengurutan** (*Terbaru*, *Terlama*, *Nominal Terbesar*, *Nominal Terkecil*, *Keterangan A–Z*, *Keterangan Z–A*).
- **Mobile & Tablet Friendly**: Dilengkapi kartu ringkasan responsif, kartu mutasi bertumpuk untuk layar `< md`, tabel `overflow-x-auto` untuk `md+`, kontrol ramah sentuhan, backdrop mobile pada panel melayang, serta ruang `md:pl-16` pada navigasi pagination.

---

## 1. Daftar File Terkait, Path Folder & Rute

### A. File Baru
| Path File | Peran |
| --- | --- |
| `src/app/saldo-dan-points/page.tsx` | Halaman utama **Saldo & Poin** pribadi: kartu Saldo Wallet & Saldo Poin, aturan perolehan poin ringkas, tabel/daftar/grid mutasi gabungan dengan pagination, pencarian, filter, pengurutan, dan dock menu melayang kiri bawah. |
| `roni-007-saldo.md` | Dokumentasi lengkap perubahan `/points` → `/saldo-dan-points`, pemindahan leaderboard ke `/achievements`, dan fitur tabel mutasi. |

### B. File UI & Backend yang Diubah
| Path File | Ringkasan Perubahan |
| --- | --- |
| `src/app/points/page.tsx` | Diubah menjadi server redirect menuju `/saldo-dan-points` (`redirect('/saldo-dan-points')`). |
| `src/app/achievements/page.tsx` | Menerima pindahan bagian **Leaderboard Siswa** dari `/points` pada tab **`Leaderboard`**, memuat data live `apiClient.points.leaderboard()` lengkap dengan medali Top 3, avatar/inisial, badge `Anda`, total poin diraih, dan tombol **Segarkan**. |
| `src/components/layout/TopBar.tsx` | Seluruh tautan & pengecekan route aktif **Saldo & Poin** (chip desktop, kartu dropdown desktop, kartu panel mobile, dan filter pengecualian `navLinks`) diperbarui ke `/saldo-dan-points`. |
| `src/app/settings/page.tsx` | Tautan pintas *Poin Reward* diperbarui menjadi **`Saldo & Poin`** (`/saldo-dan-points`). |
| `src/app/store/orders/[id]/page.tsx` | Tombol **`Cek Saldo & Poin`** pada status *Pengembalian* diperbarui ke `/saldo-dan-points`. |
| `backend/routes/workspace.mjs` | Batas riwayat transaksi `GET /api/v1/wallet/me` dinaikkan dari `.slice(0, 20)` menjadi `.slice(0, 200)` agar pagination, pencarian, filter, dan pengurutan mencakup riwayat yang lebih lengkap. |
| `backend/db.mjs` | Seed menu topbar `users.points` diperbarui menjadi nama **`Saldo & Poin`** dan URL **`/saldo-dan-points`**. |

### C. Peta Rute & Endpoint API
| Rute / Endpoint | File Sumber | Keterangan |
| --- | --- | --- |
| `/saldo-dan-points` | `src/app/saldo-dan-points/page.tsx` | Halaman pribadi **Saldo & Poin** beserta mutasi gabungan. |
| `/points` | `src/app/points/page.tsx` | Redirect otomatis ke `/saldo-dan-points`. |
| `/achievements` | `src/app/achievements/page.tsx` | Menampung **Leaderboard Siswa** live pada tab *Leaderboard*. |
| `GET /api/v1/wallet/me` | `backend/routes/workspace.mjs` | Saldo wallet siswa/mentor, saldo tertahan, dan hingga 200 transaksi mutasi saldo terbaru. |
| `GET /api/v1/points/me` | `backend/routes/public.mjs` | Saldo poin aktif, total diperoleh/dibelanjakan, dan mutasi poin pengguna. |
| `GET /api/v1/points/leaderboard` | `backend/routes/public.mjs` | Data **Top 20 Leaderboard Siswa** (kini dikonsumsi oleh `/achievements`). |

---

## 2. Rincian Fitur `/saldo-dan-points`

### 2.1. Ringkasan Saldo & Poin (Bar Gradasi Minimalis & PIN Terpisah)
- **Bar Gradasi Saldo Wallet Aktif** (gradasi emerald–teal): menampilkan saldo aktif siswa (Rupiah), ringkasan saldo tertahan & saldo mentor/jumlah mutasi, serta 2 tombol ringkas **`Beli Program`** (`/programs`) dan **`Kelola Wallet & PIN`** (`/wallet`).
- **Bar Gradasi Saldo Poin Aktif** (gradasi amber–orange): menampilkan saldo poin aktif, ringkasan poin masuk & keluar, serta 2 tombol ringkas **`Tukar di Store`** (`/store`) dan **`Kelola PIN Poin`** (terhubung ke endpoint terpisah `POST /api/v1/points/pin`).
- **PIN Wallet & PIN Poin Terpisah**:
  - **PIN Wallet**: dikelola melalui halaman `/wallet` (`POST /api/v1/wallet/pin`, disimpan pada `user.pin_hash`).
  - **PIN Poin**: dikelola langsung melalui dialog **`Kelola PIN Poin`** di `/saldo-dan-points` (`POST /api/v1/points/pin`, disimpan pada `user.points_pin_hash`).
- **Collapsible Dropdown Peraturan**: menggantikan baris status statis di bawah kedua bar gradasi, berisi daftar peraturan pengelolaan Saldo Wallet, Poin Reward, **PIN Wallet**, **PIN Poin** (lengkap dengan status *Aktif*/*Belum diatur*), transparansi mutasi, serta pintasan langsung ke **Kelola Wallet & PIN** dan **Kelola PIN Poin**.
- **Pembersihan tampilan**: tombol *Riwayat Order*, tombol *Lihat Leaderboard & Prestasi*, serta 3 kartu statis (*Kelulusan CBT TryOut*, *Presensi Hadir Kelas*, *Cashback Pembelian*) telah dihapus agar tampilan mobile maupun desktop lebih bersih dan minimalis.

### 2.2. Tabel Mutasi, Pencarian, Filter, Pengurutan & Pagination
- **Tampilan responsif**:
  - **Desktop (`md+`)**: tabel dengan header kolom yang dapat diklik untuk mengurutkan (*Tanggal*, *Keterangan & Referensi*, *Nominal*).
  - **Mobile / Tablet kecil (`< md`)**: kartu daftar bertumpuk yang ringkas dan mudah dibaca.
  - **Mode Grid (`ViewToggle`)**: kartu grid 2 kolom (`sm`) hingga 3 kolom (`lg`).
- **Menu Melayang Kiri Bawah (Dock Terpadu)**:
  - **Panel A — Cari Mutasi**: mencari keterangan, jenis sumber/referensi, nominal, dan tanggal.
  - **Panel B — Sumber Mutasi**: *Semua Mutasi*, *Mutasi Saldo*, dan *Mutasi Poin* lengkap dengan jumlah live & centang aktif.
  - **Panel C — Filter & Urutkan**: filter arah (*Semua*, *Masuk*, *Keluar*) dan pilihan urutan (*Terbaru*, *Terlama*, *Nominal Terbesar*, *Nominal Terkecil*, *Keterangan A–Z*, *Keterangan Z–A*).
- **Kontrol Toolbar & Pagination**: dropdown urutan cepat langsung di toolbar, chip filter aktif yang dapat dihapus satu per satu, tombol **Reset** & **Segarkan**, pilihan `Per halaman` (`6 / 10 / 12 / 20 / 50`), tombol `Prev`/`Next`, nomor halaman (desktop), dan indikator `Hal X / Y` (mobile).

### 2.3. Pemindahan Leaderboard Siswa
- **Dihapus** dari `/saldo-dan-points` karena saldo & poin bersifat pribadi.
- **Dipindahkan** ke **`/achievements` → Tab `Leaderboard`** di atas papan peringkat cabang, lengkap dengan indikator **Top 20**, medali peringkat 1–3, avatar/inisial, badge **`Anda`**, total poin diraih, dan tombol **Segarkan**.
