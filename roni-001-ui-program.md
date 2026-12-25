# Dokumentasi Perubahan UI — `roni-001-ui-program`

Dokumentasi ini mencatat seluruh perubahan UI pada halaman **Katalog Program** (`/programs`) beserta daftar lengkap file dan path folder yang dibuat, diubah, atau terkait langsung hingga kondisi terkini.

## Ringkasan

- **Fokus perubahan**: Redesign & penyempurnaan UX halaman Katalog Program (`/programs`) untuk versi **desktop** dan **mobile**
- **File baru**: 4 file (3 komponen UI + 1 store keranjang)
- **File diubah (UI & klien)**: 6 file
- **File pendukung data/API (terkait langsung dengan UI)**: 2 file di `backend/`
- **Status verifikasi**: `node --check backend/db.mjs`, `tsc --noEmit`, `next build`, restart dev server, serta smoke test API `/api/v1/programs` dan halaman `/programs` lulus tanpa error (`200 OK`)

---

## 1. Daftar File Terkait & Path Folder

### A. File UI Baru
| Path File | Peran |
| --- | --- |
| `src/components/programs/ProgramPreviewModal.tsx` | Jendela pop-up preview detail program (header sticky/pinned, tombol keranjang di samping tombol tutup `X`, harga coret & jual, Learning Path collapsible dengan ikon gembok terbuka/tertutup, serta 3 tombol aksi vertikal rata tengah). |
| `src/components/programs/ProgramFilterGroups.tsx` | Komponen reusable untuk isi filter terkelompok dengan penanda warna berbeda: **Tipe Program** & **Mode Belajar** (`CategoryFilterContent`) serta **Tag Database** per kelompok (`TagFilterContent`). |
| `src/components/programs/CartDrawer.tsx` | Drawer/dialog keranjang global untuk melihat daftar program yang dipilih, menghapus item, mengosongkan keranjang, dan melanjutkan langsung ke halaman `/checkout`. |
| `src/store/useCartStore.ts` | Store Zustand persisten (`arkanin-program-cart`) untuk mengelola item keranjang (`items`, `isOpen`, `addItem`, `removeItem`, `clearCart`, `hasItem`, `setOpen`). |

### B. File UI & Klien yang Diubah
| Path File | Ringkasan Perubahan |
| --- | --- |
| `src/app/programs/page.tsx` | Toolbar ringkasan filter aktif + `ViewToggle`, pagination default `10`/halaman (opsi `6/10/12/20/50`) dengan tombol `Prev`/`Next`, serta panel mengambang kiri bawah **A (`Cari`)**, **B (`Kategori`)**, **C (`Tag`)** versi icon-only yang membuka label saat hover (desktop) atau disentuh/dibuka (mobile). |
| `src/components/programs/ProgramCard.tsx` | Tombol ikon kunci (`KeyRound`) & keranjang (`ShoppingCart`/`Check`) di kanan atas, tag metadata tanpa kotak (`·`-separated) di bawah judul, harga coret (`original_price`) & harga jual (`base_price`) di kanan bawah, klik `Lihat Detail` membuka `ProgramPreviewModal`, serta tampilan **List** horizontal minimalis yang berbeda jelas dari **Grid** di mobile. |
| `src/components/programs/EnrollmentCodeModal.tsx` | Menambahkan mode controlled (`open`, `onOpenChange`, `programName`) agar dapat dipanggil dari tombol kunci di card maupun dari dalam `ProgramPreviewModal`, tombol `Batal`, styling input monospace huruf besar, ukuran target sentuh ramah mobile (`min-h-11`), dan petunjuk kode simulasi (`ARKANIN2026` / `TRYOUTGRATIS`). |
| `src/components/layout/TopBar.tsx` | Menghubungkan ikon keranjang (`ShoppingCart`) di samping ikon notifikasi (`Bell`) untuk membuka `<CartDrawer />`, lengkap dengan badge jumlah item aktif (aman dari hydration mismatch). |
| `src/types/sales.ts` | Menambahkan field opsional `group` pada `ProgramTag` serta `original_price`, `category_type`, dan `delivery_mode` pada `Program`. |
| `src/lib/api.ts` | Menambahkan helper `apiClient.sales.getProgramTags()` untuk mengambil daftar tag terkelompok langsung dari endpoint database. |

### C. File Pendukung Data/API (Non-UI, Terkait Langsung)
| Path File | Ringkasan Keterkaitan dengan UI |
| --- | --- |
| `backend/db.mjs` | Memperbarui `hydrateProgram` agar seluruh 14 program memiliki komponen yang dikelompokkan ke dalam **Learning Path** (`configuration.learning_path`, `learning_path_order`, `is_free_access`)—termasuk 9 tag terkelompok dan atribut harga coret/kategori/mode untuk filter & preview modal. |
| `backend/routes/public.mjs` | Menyediakan `GET /api/v1/programs/tags` dan dukungan query filter (`search`, `category`, `mode`, `tag`) serta pagination opsional pada `GET /api/v1/programs`. |

---

## 2. Rincian Perubahan UI Berdasarkan Tahapan

### 2.1. Panel Pencarian & Filter Mengambang (`A`, `B`, `C`)
**File**: `src/app/programs/page.tsx`, `src/components/programs/ProgramFilterGroups.tsx`

- Menyeragamkan posisi filter **desktop** dan **mobile** di **kiri bawah** dalam bentuk tumpukan vertikal 3 tombol:
  - **Panel A**: Pencarian kata kunci (`Cari`)
  - **Panel B**: Filter kategori & mode belajar (`Kategori`) — dikelompokkan menjadi **Tipe Program** (`Core`, `Chapter`, `Partnership`) dengan aksen indigo dan **Mode Belajar** (`Daring`, `Luring`) dengan aksen teal
  - **Panel C**: Filter tag lapisan kedua (`Tag`) — mengambil indeks tag dari database API dan mengelompokkannya berdasarkan `tag.group` dengan penanda warna berbeda
- Tampilan tombol trigger dibuat **icon-only** saat diam (`h-11 min-w-11`), dengan indikator titik/badge jumlah filter aktif di sudut tombol.
- Saat **diarahkan kursor (desktop)** atau **disentuh/dibuka (mobile)**, tombol yang bersangkutan melebar halus untuk menampilkan label lengkapnya (`Cari`, `Kategori`, `Tag`) tanpa menggeser atau melebarkan tombol lain.
- Panel terbuka di **atas** rail pada mobile dan di **samping kanan** rail pada desktop, dengan backdrop tipis di mobile dan penutupan otomatis lewat klik luar atau tombol `Esc`.
- Ringkasan filter aktif (chips yang bisa dihapus satu per satu + tombol `Reset`) ditampilkan rapi di toolbar atas sejajar `ViewToggle`.

### 2.2. Keranjang Global di Top Bar
**File**: `src/components/layout/TopBar.tsx`, `src/components/programs/CartDrawer.tsx`, `src/store/useCartStore.ts`

- Menghapus bar info keranjang yang sebelumnya berada di atas daftar program.
- Memindahkan akses keranjang ke **Top Bar** tepat di samping ikon notifikasi (`Bell`) dengan badge jumlah program terpilih.
- Program yang ditambahkan dari card atau pop-up detail tersimpan secara persisten di `localStorage` (`arkanin-program-cart`) dan dapat dikelola melalui `CartDrawer` menuju `/checkout`.

### 2.3. Pagination Katalog Program
**File**: `src/app/programs/page.tsx`

- Menambahkan navigasi pagination di bagian bawah katalog dengan default **10 program per halaman**.
- Pilihan jumlah item per halaman dapat diubah: `6`, `10`, `12`, `20`, dan `50`.
- Tersedia tombol **`Prev`**, nomor halaman (desktop), indikator ringkas **`Hal X / Y`** (mobile), serta tombol **`Next`**.
- Otomatis mereset ke halaman `1` ketika kata kunci pencarian, kategori, mode, tag, atau jumlah per halaman berubah.

### 2.4. Redesign Card Program & Perbedaan Grid vs List di Mobile
**File**: `src/components/programs/ProgramCard.tsx`, `src/app/programs/page.tsx`

- **Grid Card**:
  - Tombol aksi kanan atas berisi pasangan ikon **Kunci (`KeyRound`)** untuk membuka pop-up enrollment code dan ikon **Keranjang (`ShoppingCart` / `Check`)**.
  - Urutan konten: thumbnail rasio `16/10` → judul program → tag/label tanpa kotak (`·`-separated) di bawah judul → deskripsi singkat (`line-clamp-2`).
  - Footer: tombol **`Lihat Detail`** di kiri bawah dan tumpukan **harga coret (`original_price`) + harga jual (`base_price`)** di kanan bawah dengan angka `tabular-nums`.
- **List View Minimalis**:
  - Di **mobile**, kartu List berubah menjadi **baris horizontal ringkas**: thumbnail persegi kecil (`size-14`), judul 1 baris, metadata singkat 1 baris, deskripsi panjang disembunyikan di mobile, lalu harga inline dan 3 tombol ikon mini (**Kunci**, **Keranjang**, **Mata/Detail**) di baris bawah.
  - Di **desktop (`sm:`+)**, menampilkan thumbnail `size-20`, judul, metadata, deskripsi 1 baris, harga di kanan, serta tombol **Kunci**, **Keranjang**, dan **`Lihat Detail`**.
- Jarak antar item List diperkecil (`gap-2.5 sm:gap-3`) agar terlihat lebih padat dan mudah dipindai dibanding mode Grid.

### 2.5. Pop-Up Preview Detail Program & Collapsible Learning Path
**File**: `src/components/programs/ProgramPreviewModal.tsx`, `src/components/programs/EnrollmentCodeModal.tsx`, `backend/db.mjs`

- Klik **`Lihat Detail`** (atau thumbnail/judul pada card) membuka pop-up preview **terlebih dahulu** sebelum pindah ke halaman detail penuh `/programs/[slug]`.
- **Header sticky/pinned saat scroll (mobile & desktop)**:
  - `DialogContent` menggunakan layout `flex max-h-[90dvh] flex-col overflow-hidden p-0`.
  - **Judul program**, **metadata ringkas**, **tombol keranjang** (di samping kanan atas), dan **tombol tutup (`X`)** berada di luar area scroll sehingga selalu tertahan di atas saat isi pop-up digulir.
  - Hanya bagian isi (**deskripsi**, **biaya program**, **Learning Path**, dan **3 tombol aksi bawah**) yang dapat digulir (`flex-1 overflow-y-auto overscroll-contain`).
- **Pengelompokan Learning Path (Collapsible Accordion)**:
  - Komponen di dalam setiap program dikelompokkan per **Learning Path** yang dapat dibuka-tutup (path pertama otomatis terbuka saat modal dibuka).
  - Contoh struktur komponen default (program 5–14):
    - **Learning Path 1 · Pengenalan & Fondasi** — ikon **gembok terbuka hijau (`LockOpen`)** / **Akses Gratis** tanpa enroll (Silabus & Pengantar, Kelas Live Orientasi, Evaluasi Diagnostik Awal)
    - **Learning Path 2 · Modul Inti** — ikon **gembok tertutup (`Lock`)** / **Perlu Enroll** (Modul 1, Modul 2, Modul 3)
    - **Learning Path 3 · Kelas Live & Evaluasi Akhir** — ikon **gembok tertutup (`Lock`)** / **Perlu Enroll** (Sesi Live Mentoring / Tatap Muka, Evaluasi Akhir & Tryout CBT, Sertifikat Resmi)
  - Program gratis (harga `0`) otomatis menandai seluruh path dan komponennya dengan **gembok terbuka (`LockOpen`)**.
  - Program 1–4 yang memiliki komponen eksplisit juga otomatis dipetakan ke Learning Path 1–3 (`announcement`/`guide` → Path 1 gratis, `material` → Path 2, `assessment`/`meeting`/`feedback_form`/`certificate` → Path 3).
- **3 Tombol Aksi Bawah (Vertikal, Rata Tengah)**:
  - Tombol keranjang dipindahkan ke pojok kanan atas di samping tombol `X`.
  - Di bagian bawah tersisa 3 tombol tersusun vertikal rata tengah (`max-w-xs`) dengan urutan:
    1. **`Lihat Detail Komponen`** (utama → menuju `/programs/[slug]`)
    2. **`Checkout Langsung`** (sekunder → menuju `/checkout?program_id=...`, atau **`Daftar Gratis`** untuk program gratis)
    3. **`Punya kode pendaftaran? Masukkan Enrollment Code`** (ghost dengan ikon `KeyRound`, teks membungkus rapi di layar kecil → menutup preview lalu membuka `EnrollmentCodeModal`)

### 2.6. Konsistensi Ikon Kunci (`KeyRound`) vs Gembok (`Lock` / `LockOpen`)
**File**: `src/components/programs/ProgramCard.tsx`, `src/components/programs/ProgramPreviewModal.tsx`

- **`KeyRound` (ikon kunci)**: digunakan secara konsisten untuk seluruh tombol **Enrollment Code** (di samping keranjang pada Grid card, List card, serta tombol bawah di pop-up detail).
- **`LockOpen` / `Lock` (ikon gembok)**: dikhususkan untuk menandai status akses **Gratis tanpa enroll** vs **Terkunci (perlu enroll/beli)** pada header Learning Path dan tiap baris komponen di pop-up detail.

---

## 3. Catatan Pengujian & Simulasi

- **Kode simulasi Enrollment Code**: `ARKANIN2026`, `TRYOUTGRATIS`
- **Jumlah data katalog**: `14` program terpublikasi dengan komponen Learning Path lengkap (tidak ada program dengan daftar komponen kosong)
- **Hasil verifikasi akhir**:
  - `node --check backend/db.mjs`: **Lulus**
  - `tsc --noEmit` (`lint_applet`): **Lulus (0 error)**
  - `next build` (`compile_applet`): **Berhasil**
  - `GET /api/v1/programs`: **14 program**, seluruh komponen terkelompok ke Learning Path dengan penanda `is_free_access`
  - `GET /programs`: **HTTP 200**
