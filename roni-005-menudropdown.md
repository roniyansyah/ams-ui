# Dokumentasi Perubahan UI & Fitur — `roni-005-menudropdown`

Dokumentasi ini mencatat seluruh perubahan setelah `roni-004-ui-store.md`, mencakup **Menu Dropdown Ringkasan TopBar** (mobile & desktop), **ikon akun mobile untuk Masuk/Daftar**, **menu & halaman gabungan `/orders` (Program + Store)**, serta **fitur baru Missions, EXP, dan Rank (`/missions`)** beserta file, path folder, rute, dan endpoint API terkait.

## Ringkasan

- **TopBar Mobile — Tombol Collapsible di Kiri Atas Sejajar Logo**: Tombol panah collapsible (`ChevronDown`, berputar `180°` saat terbuka, dengan titik indikator hijau berdenyut bila ada misi siap diklaim) kini ditempatkan di **kiri atas sejajar logo Arkanin** (notch gantung di bawah header dihapus agar batas header bersih). Saat dibuka, panel turun menampilkan 3 ringkasan yang dapat diklik: **Saldo & Point** (`/points`), **EXP & Rank** (`/missions`), dan **1 Misi Aktif** (`/missions`).
- **TopBar Desktop — Saldo/Point & Dropdown Lengkap Rank/EXP/Mission**: Menampilkan tombol langsung **`Saldo Rp.x.xxx.xxx | Point N`** (`/points`) berdampingan dengan tombol dropdown **`Rank · EXP`** (responsif pada tablet `md` hingga desktop `lg+`) yang membuka panel lengkap berisi kartu gradasi **Gelar Rank & progres EXP**, grid **Saldo Wallet & Point Reward**, **1 Misi Aktif** dengan bilah progres & hadiah, serta tautan ke `/missions`.
- **TopBar Mobile — Tombol Masuk & Daftar dalam Ikon Orang**: Untuk pengguna yang belum login pada layar `< sm`, tombol **Masuk** dan **Daftar** dikemas ke dalam satu ikon `User` dengan dropdown (`/auth/login` dan `/auth/register`) agar header mobile lebih lega.
- **Menu & Halaman Gabungan `/orders`**: Menu **`Order`** ditambahkan di dropdown avatar kanan atas dengan urutan **`Profile → Order → Achievement → Setting`**. Halaman `/orders` ditingkatkan untuk menampilkan gabungan riwayat pesanan **Program Digital** dan **Produk Store Fisik** lengkap dengan tab filter (*Semua*, *Program*, *Store*), status, info pengiriman/resi, dan paginasi.
- **Fitur Baru Missions, EXP & Rank (`/missions`)**: Ditambahkan seed 6 tingkatan gelar Rank (*Novice → Apprentice → Warrior → Knight → Guardian → Grandmaster*), 6 misi (*Harian*, *Mingguan*, *Milestone*), endpoint backend `/api/v1/missions/me` & `/api/v1/missions/:id/claim`, serta halaman `/missions` interaktif untuk memantau EXP, tangga Rank, dan klaim reward.
- **Status verifikasi**: `tsc --noEmit`, `next build`, restart dev server, dan smoke test seluruh rute & endpoint API lulus.

---

## 1. Daftar File Terkait, Path Folder & Rute

### A. File Baru
| Path File | Peran |
| --- | --- |
| `src/app/missions/page.tsx` | Halaman baru **Missions, EXP & Rank**: hero banner gelar Rank aktif + progres EXP ke Rank berikutnya, tangga 6 gelar Rank, filter tab misi (*Semua*, *Harian*, *Mingguan*, *Milestone*), dan tombol **Klaim Reward** yang otomatis menambah EXP, Poin, dan menaikkan Rank. |
| `roni-005-menudropdown.md` | Dokumentasi lengkap perubahan dropdown TopBar, ikon akun mobile, halaman `/orders` gabungan, serta fitur baru Missions/EXP/Rank. |

### B. File UI & Klien yang Diubah
| Path File | Ringkasan Perubahan |
| --- | --- |
| `src/components/layout/TopBar.tsx` | • Fetch live `apiClient.wallet.me()`, `apiClient.points.me()`, dan `apiClient.missions.me()` saat login.<br>• Mengecualikan `/points` dari `navLinks` agar tidak duplikat.<br>• **Desktop (`md+`)**: chip **`Saldo Rp.x.xxx.xxx | Point N`** (`/points`) + dropdown **`Rank · EXP`** (kartu Rank/EXP gradasi, grid Saldo/Point, 1 Misi Aktif, tautan `/missions`).<br>• **Mobile (`md:hidden`)**: tombol collapsible dipindahkan ke **kiri atas sejajar logo** (dengan `mobileTriggerRef` & `mobilePanelRef`, penutupan otomatis saat klik luar, `Escape`, atau ganti rute; notch bawah dihapus); panel dropdown turun menampilkan 3 kartu ringkasan.<br>• **Mobile Belum Login (`< sm`)**: tombol **Masuk** & **Daftar** dikemas ke dalam dropdown ikon `User`.<br>• **Dropdown Avatar**: menambah menu **`Order`** (`/orders`) di antara `Profile` dan `Achievement`. |
| `src/app/orders/page.tsx` | Ditingkatkan menjadi halaman riwayat order gabungan (**Program Digital** + **Produk Store Fisik**) dengan tab *Semua / Program / Store*, pengurutan kronologis terbaru, badge status, info resi/pengiriman Store, tautan *Detail* (`/orders/[id]`) & *Lacak* (`/store/orders`), paginasi, dan dukungan mode gelap. |
| `src/components/layout/MainLayout.tsx` | Menjaga padding atas konten halaman utama pada `pt-24 md:pt-28` karena sub-strip mobile sudah tidak permanen (kini collapsible dari tombol sejajar logo). |
| `src/store/useCartStore.ts` | Menambah action `selectOnlyStoreItem(productId)` agar aksi **Lanjut ke Checkout** dari `/store/[slug]` hanya mencentang produk yang sedang dilihat tanpa menghapus item lain di keranjang. |
| `src/app/store/[slug]/page.tsx` | Memanggil `selectOnlyStoreItem(product.id)` saat klik **Lanjut ke Checkout** dan tetap mempertahankan tampilan baca-saja **Saldo Poin Anda**. |
| `src/lib/api.ts` | Menambahkan `apiClient.missions.me()` dan `apiClient.missions.claim(missionId)`. |

### C. File Backend yang Diubah
| Path File | Ringkasan Perubahan |
| --- | --- |
| `backend/db.mjs` | Menambahkan seed `rankTiers` (6 tingkatan: *Novice* s.d. *Grandmaster*), `missions` (6 misi), `userExpAccounts`, `userMissionClaims`, serta helper `ensureExpAccount(db, userId)` dan `computeRankInfo(db, expValue)`. |
| `backend/routes/public.mjs` | Menambahkan helper `buildUserMissionsPayload(userId)` serta endpoint terproteksi auth `GET /api/v1/missions/me` dan `POST /api/v1/missions/:id/claim` (menambah EXP, Poin, dan menghitung kenaikan Rank otomatis). |

### D. Peta Rute & Endpoint API
| Rute / Endpoint | File Sumber | Keterangan |
| --- | --- | --- |
| `/points` | `src/app/points/page.tsx` | Tujuan klik **Saldo & Point** di TopBar desktop & panel dropdown mobile. |
| `/missions` | `src/app/missions/page.tsx` | Tujuan klik **EXP & Rank** serta **Mission** di dropdown desktop & mobile. |
| `/orders` | `src/app/orders/page.tsx` | Halaman gabungan riwayat order Program & Store (akses dari menu **Order** di dropdown avatar kanan atas). |
| `/orders/[id]` | `src/app/orders/[id]/page.tsx` | Detail pesanan Program Digital. |
| `/store/orders` | `src/app/store/orders/page.tsx` | Pelacakan pengiriman pesanan Store Fisik. |
| `/auth/login`, `/auth/register` | `src/app/auth/*` | Tujuan klik **Masuk** & **Daftar** dari dropdown ikon `User` pada mobile. |
| `GET /api/v1/missions/me` | `backend/routes/public.mjs` | Mengambil EXP, gelar Rank aktif/berikutnya, persentase progres, daftar Rank, **1 misi aktif**, dan seluruh daftar misi (wajib auth). |
| `POST /api/v1/missions/:id/claim` | `backend/routes/public.mjs` | Klaim reward misi selesai, menambah EXP & Poin, serta mengembalikan flag `leveled_up` jika Rank naik (wajib auth). |

---

## 2. Rincian Perubahan UI & Fitur

### 2.1. TopBar Mobile — Tombol Collapsible Kiri Atas Sejajar Logo
**File**: `src/components/layout/TopBar.tsx`

- **Posisi tombol**: berada di sisi paling kiri di sebelah logo **`Arkanin A+`**, satu baris horizontal (`flex items-center gap-2 sm:gap-3 md:gap-6`).
- **Tampilan tombol**: tombol `size-9` membulat (`rounded-xl`) dengan ikon `ChevronDown` yang berputar `180°` saat panel terbuka, berubah warna menjadi `bg-primary text-primary-foreground` saat aktif, dan memiliki titik indikator hijau berdenyut di sudut kanan atas bila ada misi siap diklaim.
- **Notch bawah header dihapus** agar batas bawah header tetap bersih dan tidak mengganggu ruang baca halaman mobile.
- **Isi panel dropdown saat dibuka** (animasi `AnimatePresence`, tertutup otomatis saat klik luar `pointerdown`, tekan `Escape`, atau berpindah halaman):
  1. **Saldo & Point** (`Saldo Rp.x.xxx.xxx | Point N`) → mengarah ke `/points`.
  2. **EXP & Rank** (badge gelar seperti **Warrior**, angka **EXP**, dan bilah progres menuju Rank berikutnya) → mengarah ke `/missions`.
  3. **Mission** (hanya menampilkan **1 misi aktif/siap klaim**, judul, progres `x/y`, `+EXP` reward, serta label *Siap Klaim* bila selesai) → mengarah ke `/missions`.
- **Penanganan ref terpisah**: memakai `mobileTriggerRef` (tombol) dan `mobilePanelRef` (panel) agar klik ulang pada tombol toggle bekerja akurat tanpa bentrok dengan listener klik luar.

### 2.2. TopBar Desktop — Saldo/Point & Dropdown Lengkap
**File**: `src/components/layout/TopBar.tsx`

- **Chip `Saldo Rp.x.xxx.xxx | Point N`** (muncul di `md+`, langsung menautkan ke `/points`; label kata *Saldo*/*Point* disembunyikan pada tablet `md` dan tampil penuh pada `lg+`).
- **Tombol Dropdown `Rank · EXP`** (ikon `Swords` + gelar Rank + `Zap` + angka EXP + `ChevronDown` + titik hijau jika ada misi siap diklaim) membuka panel `w-[340px]` berisi:
  1. Kartu gradasi gelap **Gelar Rank Saat Ini**, kotak **EXP**, dan bilah progres menuju Rank berikutnya (`/missions`).
  2. Grid 2 kolom **Saldo Wallet** & **Point Reward** (`/points`).
  3. Kartu **1 Mission Aktif** lengkap dengan kategori (*Harian/Mingguan/Milestone*), bilah progres, hadiah `+EXP` & `+Poin`, dan badge *Siap Klaim* (`/missions`).
  4. Footer tautan **`Lihat Semua Misi & Tangga Rank →`** (`/missions`).

### 2.3. Dropdown Akun Mobile (`Masuk` / `Daftar`) & Menu `Order`
**File**: `src/components/layout/TopBar.tsx`

- Saat belum login:
  - **Desktop (`sm+`)**: tombol **Masuk** dan **Daftar** tetap tampil berdampingan.
  - **Mobile (`< sm`)**: diringkas ke satu tombol ikon orang (`User`) yang membuka dropdown berisi **Masuk** (`/auth/login`) dan **Daftar** (`/auth/register`).
- Saat sudah login, isi dropdown avatar kanan atas menjadi:
  1. `Admin Panel` *(khusus role admin/superadmin/manajer cabang)*
  2. **`Profile`** (`/profile`)
  3. **`Order`** (`/orders`)
  4. **`Achievement`** (`/achievements`)
  5. **`Setting`** (`/settings`)
  6. `Logout`

### 2.4. Halaman Gabungan `/orders`
**File**: `src/app/orders/page.tsx`

- Menggabungkan data **Program Digital** (`useSalesStore().fetchOrders()`) dan **Produk Store Fisik** (`apiClient.store.orders()`), diurutkan berdasarkan `created_at` terbaru.
- Filter segment tab: **`Semua`**, **`Program`**, dan **`Store`** beserta penghitung jumlah masing-masing.
- Kartu **Program** menampilkan badge *Program*, nomor order, status, daftar program, total Rupiah, dan tombol **Detail** (`/orders/[id]`).
- Kartu **Store** menampilkan badge *Store*, nomor `order_number`, status, daftar barang × qty, total Poin/Rupiah, ringkasan alamat & **No. Resi**, serta tombol **Lacak** (`/store/orders`).

### 2.5. Sistem Missions, EXP & Rank (`/missions`)
**File**: `src/app/missions/page.tsx`, `backend/db.mjs`, `backend/routes/public.mjs`

| Tingkatan Rank | Minimal EXP | Keterangan |
| --- | --- | --- |
| `Novice` | `0 EXP` | Awal perjalanan belajar di Arkanin. |
| `Apprentice` | `250 EXP` | Konsisten membangun fondasi materi. |
| `Warrior` | `600 EXP` | Pejuang latihan soal dan TryOut CBT. |
| `Knight` | `1.100 EXP` | Tangguh menaklukkan modul dan target mingguan. |
| `Guardian` | `1.800 EXP` | Ahli strategi ujian dengan disiplin tinggi. |
| `Grandmaster` | `2.800 EXP` | Puncak prestasi dan penguasaan belajar. |

*(Akun siswa seed `user_id: 8` mulai dengan `680 EXP` sehingga langsung berstatus **Warrior** dengan misi harian & mingguan siap diklaim untuk menguji kenaikan EXP/Rank.)*

---

## 3. Hasil Verifikasi

- `lint_applet` (`tsc --noEmit`): **Lulus (0 error)**
- `compile_applet` (`next build`): **Berhasil**
- `restart_dev_server`: **Berhasil**
- Smoke test HTTP route & API:
  - `GET /` → **`200`**
  - `GET /missions` → **`200`**
  - `GET /points` → **`200`**
  - `GET /orders` → **`200`**
  - `GET /store` → **`200`**
  - `GET /store/buku-sakti-snbt-2026` → **`200`**
  - `GET /api/v1/health` → **`200`**
  - `GET /api/v1/missions/me` → **`401`** *(endpoint aktif & terproteksi auth)*
