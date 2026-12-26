# Dokumentasi Perubahan UI & Fitur — `roni-005-menudropdown`

Dokumentasi ini mencatat seluruh perubahan setelah `roni-004-ui-store.md`, mencakup **Menu Dropdown Ringkasan TopBar** (mobile & desktop), **ikon akun mobile untuk Masuk/Daftar**, **menu & halaman gabungan `/orders` (Program + Store)**, serta **fitur baru Missions, EXP, dan Rank (`/missions`)** beserta file, path folder, rute, dan endpoint API terkait.

## Ringkasan

- **TopBar Mobile — Garis Handle Minimalis di Tepi Bawah Logo**: Notch gantung diganti menjadi **garis handle minimalis** (`h-[5px]`, tanpa kotak/border/rotasi) yang menyatu persis pada tepi bawah TopBar tepat di bawah logo **Arkanin** (tengahnya otomatis disinkronkan terhadap logo). Garis ini **ketarik lurus ke bawah** mengikuti panel saat dibuka dan kembali menyatu di tepi TopBar saat ditutup, dengan titik indikator hijau kecil berdenyut di sampingnya bila ada misi siap diklaim. Saat dibuka, panel turun menampilkan 3 ringkasan yang dapat diklik: **Saldo & Point** (`/points`), **EXP & Rank** (`/missions`), dan **1 Misi Aktif** (`/missions`).
- **TopBar Desktop — Saldo/Point & Dropdown Lengkap Rank/EXP/Mission**: Menampilkan tombol langsung **`Saldo Rp.x.xxx.xxx | Point N`** (`/points`) berdampingan dengan tombol dropdown **`Rank · EXP`** (responsif pada tablet `md` hingga desktop `lg+`) yang membuka panel lengkap berisi kartu gradasi **Gelar Rank & progres EXP**, grid **Saldo Wallet & Point Reward**, **1 Misi Aktif** dengan bilah progres & hadiah, serta tautan ke `/missions`.
- **TopBar Mobile — Tombol Masuk & Daftar dalam Ikon Orang**: Untuk pengguna yang belum login pada layar `< sm`, tombol **Masuk** dan **Daftar** dikemas ke dalam satu ikon `User` dengan dropdown (`/auth/login` dan `/auth/register`) agar header mobile lebih lega.
- **Menu & Halaman Gabungan `/orders`**: Menu **`Order`** ditambahkan di dropdown avatar kanan atas dengan urutan **`Profile → Order → Achievement → Setting`**. Rincian lengkap halaman `/orders`, menu melayang, standar status, dan halaman detail `/orders/[id]` & `/store/orders/[id]` dipindahkan ke **`roni-006-order.md`**.
- **Fitur Baru Missions, EXP & Rank (`/missions`)**: Ditambahkan seed 6 tingkatan gelar Rank (*Novice → Apprentice → Warrior → Knight → Guardian → Grandmaster*), 6 misi (*Harian*, *Mingguan*, *Milestone*), endpoint backend `/api/v1/missions/me` & `/api/v1/missions/:id/claim`, serta halaman `/missions` interaktif untuk memantau EXP, tangga Rank, dan klaim reward.
- **Status verifikasi**: `tsc --noEmit`, `next build`, restart dev server, dan smoke test lulus.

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
| `src/components/layout/TopBar.tsx` | • Fetch live `apiClient.wallet.me()`, `apiClient.points.me()`, dan `apiClient.missions.me()` saat login.<br>• Mengecualikan `/points` dari `navLinks` agar tidak duplikat.<br>• **Desktop (`md+`)**: chip **`Saldo Rp.x.xxx.xxx | Point N`** (`/points`) + dropdown **`Rank · EXP`** (kartu Rank/EXP gradasi, grid Saldo/Point, 1 Misi Aktif, tautan `/missions`).<br>• **Mobile (`md:hidden`)**: notch gantung diganti **garis handle minimalis** (`h-[5px]`, tanpa kotak/border/rotasi) yang menyatu persis pada tepi bawah TopBar tepat di bawah logo (`logoRef` + `notchTrackRef` + `ResizeObserver`); garis **ketarik lurus ke bawah** mengikuti tinggi panel saat dibuka dengan area sentuh transparan `h-6 w-20`, dot hijau kecil jika ada misi siap klaim, penutupan otomatis saat klik luar/`Escape`/ganti rute, serta TopBar tetap tampil saat panel terbuka.<br>• **Mobile Belum Login (`< sm`)**: tombol **Masuk** & **Daftar** dikemas ke dalam dropdown ikon `User`.<br>• **Dropdown Avatar**: menambah menu **`Order`** (`/orders`) di antara `Profile` dan `Achievement`. |
| `src/app/orders/page.tsx` | Halaman gabungan riwayat order Program & Store *(dokumentasi lengkap dipindahkan ke `roni-006-order.md`)*. |
| `src/components/layout/MainLayout.tsx` | Menjaga padding atas konten halaman utama pada `pt-24 md:pt-28` karena sub-strip mobile sudah tidak permanen (kini collapsible dari garis handle di tepi bawah logo). |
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

### 2.1. TopBar Mobile — Garis Handle Minimalis di Tepi Bawah Logo
**File**: `src/components/layout/TopBar.tsx`

- **Bentuk & posisi**: notch gantung kotak diganti menjadi **garis handle minimalis** (`h-[5px] w-9 rounded-full`, tanpa kotak/border/shadow/ikon panah) yang menyatu langsung di atas garis tepi bawah TopBar tepat di bawah logo **`Arkanin`**. Pusat horizontal disinkronkan langsung terhadap logo memakai `logoRef`, `notchTrackRef`, `ResizeObserver`, dan listener `resize`.
- **Area sentuh nyaman**: tombol transparan `h-6 w-20` dipusatkan tepat pada tepi bawah (`top-[-12px]`) sehingga mudah ditekan tanpa menambah tonjolan visual pada header.
- **Animasi tanpa rotasi (ketarik ke bawah saja)**:
  - Saat **tertutup**: garis `w-9 bg-foreground/30` (melebar ke `w-11` dan menguat ke `bg-foreground/60` saat hover) menyatu rapi pada tepi bawah TopBar.
  - Saat **dibuka**: panel `AnimatePresence` memanjang dari `height: 0` ke `height: 'auto'` (`duration: 0.24`, curve `[0.22, 1, 0.36, 1]`), dan **garis handle ikut ketarik lurus ke bawah** menempel di tepi bawah panel sambil berubah menjadi `w-11 bg-primary`.
- **Indikator misi siap klaim**: titik hijau kecil (`size-1.5`) berdenyut tampil tepat di samping garis saat panel tertutup dan `activeMission?.can_claim` bernilai `true`.
- **Perilaku scroll**: TopBar tidak disembunyikan otomatis selama panel mobile terbuka (`!mobileStatsOpen`), dan saat TopBar tersembunyi karena scroll turun, posisi `y` disetel ke `calc(-100% - 8px)` agar garis handle ikut tersembunyi bersih.
- **Isi panel dropdown saat dibuka** (tertutup otomatis saat klik luar `pointerdown`, tekan `Escape`, atau berpindah halaman):
  1. **Saldo & Point** (`Saldo Rp.x.xxx.xxx | Point N`) → mengarah ke `/points`.
  2. **EXP & Rank** (badge gelar seperti **Warrior**, angka **EXP**, dan bilah progres menuju Rank berikutnya) → mengarah ke `/missions`.
  3. **Mission** (hanya menampilkan **1 misi aktif/siap klaim**, judul, progres `x/y`, `+EXP` reward, serta label *Siap Klaim* bila selesai) → mengarah ke `/missions`.
- **Penanganan ref terpisah**: memakai `mobileTriggerRef` (garis handle) dan `mobilePanelRef` (wrapper panel + garis handle) agar klik ulang bekerja akurat tanpa bentrok dengan listener klik luar.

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
**Dipindahkan ke**: `roni-006-order.md`

Seluruh dokumentasi mengenai tampilan tabel/grid `/orders`, menu melayang kiri bawah, standar status Order Program & Order Store, serta halaman detail `/orders/[id]` dan `/store/orders/[id]` kini dikelola terpisah pada file **`roni-006-order.md`**.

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
