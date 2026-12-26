# Dokumentasi Perubahan Halaman `/workspace` — `roni-009-workspace`

Dokumentasi ini mencatat seluruh perubahan pada halaman **`/workspace`**, meliputi penghapusan bagian **kode akses/voucher**, perubahan istilah tab menjadi **`My Programs`** dan **`Schedule`**, penambahan tab **`Materials`**, serta pembuatan **menu mengambang (floating bar)** di bawah header `TopBar` untuk **desktop maupun mobile** yang otomatis tersembunyi mengikuti perilaku scroll `TopBar` tanpa menghapus menu navigasi yang sudah ada.

## Ringkasan

- **Penghapusan Bagian Kode Akses**: Blok *"Punya kode akses? / Voucher atau enrollment code"* beserta state, handler `redeemCode`, dan inputnya telah dihapus sepenuhnya dari `/workspace`.
- **Penggantian Istilah Menu**:
  - `Siswa (A+)` → **`My Programs`**
  - `Mengajar (A-Teams)` → **`Schedule`**
- **Penambahan Tab `Materials`**: Berdasarkan hasil penelusuran proyek, **belum ada halaman mandiri `/materials`** di `src/app/`. Materi belajar sebelumnya hanya berada di dalam tiap halaman detail enrollment (`/workspace/accesses/[accessId]#material`) dan editor admin. Oleh karena itu, ditambahkan tab **`Materials`** di `/workspace` (`WorkspaceMaterialsView`) yang mengumpulkan seluruh modul & materi terbit lintas program pengguna lengkap dengan pencarian, filter jenis (*Semua*, *Video*, *Bacaan*, *Tautan*), tombol buka/unduh langsung, dan pintasan ke ruang kelas masing-masing.
- **Menu Mengambang di Bawah Header (Desktop & Mobile)**:
  - Bar tab mengambang (`fixed left-1/2 top-[76px] z-30 -translate-x-1/2`) memuat **`My Programs`**, **`Schedule`**, dan **`Materials`**.
  - **Sinkron dengan `TopBar`**: menggunakan `useScroll` + `useMotionValueEvent` dengan ambang batas yang sama (`scrollY > 150` saat menggulir ke bawah) dan transisi `duration: 0.3, ease: 'easeInOut'` sehingga ikut tersembunyi ke atas bersama `TopBar` dan muncul kembali saat menggulir naik.
  - **Mobile Friendly tanpa Mengubah Menu Lama**: menu mengambang tampil rapi dan responsif di mobile (tanpa menabrak garis tarik *pull-handle* di bawah logo `TopBar`), sementara **`TopBar`**, panel pull-down statistik mobile, dan **`BottomNavigation`** tetap dipertahankan utuh.

---

## 1. Daftar File Terkait, Path Folder & Rute

### A. File Baru
| Path File | Peran |
| --- | --- |
| `src/components/workspace/WorkspaceMaterialsView.tsx` | Komponen tab **`Materials`** yang mengambil kurikulum terbit (`GET /api/v1/workspace/accesses/:accessId/curriculum`) dari seluruh enrollment pengguna, mendukung pencarian & filter jenis konten (`VIDEO`, `INFORMATION`/`EMBEDDED_PAGE`, `EXTERNAL_LINK`), unduh/buka media, serta tautan ke `/workspace/accesses/[accessId]#material`. |
| `roni-009-workspace.md` | Dokumentasi lengkap perubahan halaman `/workspace`. |

### B. File yang Diubah
| Path File | Ringkasan Perubahan |
| --- | --- |
| `src/app/workspace/page.tsx` | Menghapus blok *Punya kode akses? (Voucher / enrollment code)*, mengganti tab menjadi **`My Programs`**, **`Schedule`**, dan **`Materials`**, menambahkan floating pill bar di bawah `TopBar` (desktop & mobile) yang tersembunyi mengikuti scroll `TopBar`, serta menambahkan dukungan query opsional `?tab=programs\|schedule\|materials`. |

### C. Hasil Penelusuran Halaman Terkait `Materials`
| Lokasi | Status / Jenis | Keterangan |
| --- | --- | --- |
| `/materials` | **Belum tersedia** | Tidak ada file rute mandiri `src/app/materials/page.tsx`. |
| `/workspace/accesses/[accessId]#material` | **Tersedia (per program)** | Bagian *Materi belajar* per enrollment yang memuat modul & lesson terbit dari `GET /api/v1/workspace/accesses/:accessId/curriculum`. |
| `src/components/admin/views/ProgramContent/MaterialEditor.tsx` | **Khusus Admin** | Editor materi & kurikulum untuk tim pengelola, bukan tampilan belajar siswa/pengguna. |
| Tab **`Materials`** di `/workspace` (`?tab=materials`) | **Baru ditambahkan** | Mengagregasi seluruh materi terbit dari semua enrollment pengguna dalam satu tempat. |

---

## 2. Perilaku Menu Mengambang (Desktop & Mobile)

- **Posisi**: Mengambang terpusat tepat di bawah `TopBar` (`top-[76px]`), dengan ruang atas tambahan di `<main>` (`pt-[76px] sm:pt-[84px]`) agar tidak menutupi judul `Workspace` saat berada di atas halaman.
- **Animasi Sembunyi/Tampil**: Mengikuti aturan identik dengan `TopBar.tsx`—ketika pengguna menggulir ke bawah melewati `150px`, menu mengambang bergeser naik dan memudar (`y: -140, opacity: 0`); saat menggulir ke atas, menu langsung muncul kembali di bawah header.
- **Indikator Tab Aktif**: Menggunakan `framer-motion` `layoutId="workspaceFloatingTabIndicator"` agar perpindahan antar **`My Programs`**, **`Schedule`**, dan **`Materials`** terasa halus.
- **Kompatibilitas Menu yang Ada**: Tidak ada perubahan pada `TopBar.tsx` maupun `BottomNavigation.tsx`, sehingga seluruh navigasi desktop dan mobile sebelumnya tetap berfungsi normal.

---

## 3. Penyelarasan Tabel `My Programs` & Panel Mengambang Kiri Bawah

- **Tampilan Tabel / Daftar / Grid (`ViewToggle`)**: Selaras dengan `/programs`, `/store`, `/orders`, dan `/wallet`. Desktop (`md+`) menampilkan tabel dengan kolom sortabel (*Program*, *Status*, *Sesi Berikutnya*, *Progress*, *Aksi*), layar mobile (`< md`) menampilkan kartu bertumpuk ringkas, dan mode *Grid* menampilkan kartu `AccessCard` 2–3 kolom.
- **Statistik & Arsip Dipindah ke Panel Kiri Bawah**: Kotak ringkasan statis *Aktif / Menunggu / Selesai* di header dihapus dan digabungkan bersama **Arsip** ke dalam **Panel B (`Kategori`)** lengkap dengan jumlah live masing-masing.
- **Panel Mengambang Kiri Bawah (`My Programs`)**:
  - **Panel A (`Cari`)**: pencarian nama program, batch, topik, sesi, atau tag.
  - **Panel B (`Kategori`)**: filter **Status & Arsip** (*Aktif*, *Menunggu*, *Selesai*, *Semua*, *Arsip*) serta komponen `CategoryFilterContent` yang sama dengan `/programs` (*Core / Chapter / Partnership* & *Daring / Luring*).
  - **Panel C (`Tag`)**: komponen `TagFilterContent` yang sama dengan `/programs` (tag dikelompokkan berdasarkan grup database).
- **Toolbar & Pagination**: dilengkapi jumlah program cocok, chip filter aktif yang dapat dihapus satu per satu, tombol **Reset** & **Segarkan**, dropdown urutan cepat, pilihan `Per halaman` (`6 / 10 / 12 / 20 / 50`), tombol `Prev`/`Next`, nomor halaman desktop, indikator `Hal X / Y` mobile, serta jarak `md:pl-16` agar tidak tertutup dock kiri bawah.
- **Backend & Tipe Data**: `hydrateAccess` di `backend/routes/workspace.mjs` dan `src/types/workspace.ts` diperluas dengan `program.category_type` serta `id`/`group` pada `program.tags` agar filter kategori dan tag berjalan akurat.

---

## 4. Penyempurnaan Tampilan Grid & List, Toolbar, serta Petunjuk Penggunaan

- **Tampilan Default `Grid`**: State awal tampilan diubah dari `list` menjadi **`grid`** dengan default **`12`** program per halaman agar susunan 2 kolom (tablet) dan 3 kolom (desktop) simetris tanpa kartu yatim. Pengguna tetap dapat beralih ke mode **`List`** (tabel) kapan saja melalui `ViewToggle`.
- **Petunjuk Penggunaan (Collapsible Content)**: Ditambahkan panel lipat **`Petunjuk Penggunaan & Fungsi Tombol My Programs`** tepat sebelum toolbar dan daftar program (tertutup secara default agar halaman tetap ringkas), berisi penjelasan:
  - **Buka Workspace / Lihat Detail**: masuk ke ruang kelas (`/workspace/accesses/[accessId]`) untuk kurikulum, materi, rekaman sesi, tugas, dan presensi.
  - **CBT (Ujian & Evaluasi)**: mengarah ke halaman ujian berbasis komputer (`/exams?program_access_id=[accessId]`) khusus program tersebut.
  - **Class & Jadwal**: pintasan cepat pada kartu Grid menuju bagian `#material` dan `#next-session` di ruang kelas.
  - **Sertifikat**: membuka dialog verifikasi kelulusan (skor CBT &ge; 60 dan presensi &ge; 80%) beserta tautan cetak sertifikat resmi.
  - **Arsipkan / Pulihkan**: menyembunyikan kartu dari daftar utama tanpa menghapus hak akses belajar; dapat dipulihkan dari filter **Arsip** di panel mengambang kiri bawah.
  - **Tampilan & Filter Kiri Bawah**: ringkasan penggunaan toggle *Grid/List* serta panel filter mengambang kiri bawah.
- **Toolbar / Header Kontrol yang Lebih Rapi (Desktop & Mobile)**: Dibungkus dalam kartu berbingkai rapi (`rounded-2xl border bg-card/80`). Sisi kiri menata jumlah program, status, dan chip filter aktif secara sejajar (`h-8`); sisi kanan menyatukan dropdown urutan (*Terakhir Diakses*, dll.), tombol **Segarkan** (ikon ringkas di mobile, berlabel di `sm+`), dan `ViewToggle` dengan tinggi seragam **`h-9`**—tampil penuh & seimbang di layar mobile dan satu baris kompak di desktop.
- **Kartu `Grid` (`AccessCard`) Lebih Tertata**: Menggunakan tata letak *flex column* penuh sehingga *progress bar*, tombol pintasan, dan tombol utama selalu sejajar di bagian bawah antar kartu. Baris pintasan **`Class`**, **`CBT`**, **`Jadwal`**, dan **`Sertifikat`** ditata dalam grid **`2×2`** lega (`h-9`) sehingga tidak lagi sesak di mobile maupun desktop; tag dibatasi maksimal 3 dengan indikator `+N`; tombol **Arsipkan/Pulihkan** kini berbingkai seragam dan berada sebaris dengan tombol utama **Buka Workspace** di semua ukuran layar.
- **Tampilan `List` (Tabel Desktop & Kartu Mobile) Lebih Bersih**:
  - **Desktop (`md+`)**: kolom header dirapikan (`whitespace-nowrap`, ukuran seragam), sel *Program* dilengkapi ikon kecil + kode batch monospasi + kategori/tag ringkas (`+N`), *progress bar* lebih tegas, serta tombol aksi **CBT**, **Buka**, dan **Arsipkan/Pulihkan** dengan tooltip yang jelas.
  - **Mobile (`< md`)**: kartu bertumpuk dilengkapi strip aksen atas, ikon program, kotak info sesi berikutnya, *progress bar* berlabel, dan baris aksi `Buka Workspace` + `CBT` + `Arsipkan/Pulihkan` yang ramah sentuhan (`h-9`).
- **File Terkait Tambahan**: `src/components/workspace/CertificateModal.tsx` ditambahkan prop opsional `triggerClassName` agar tombol **Sertifikat** sejajar penuh dengan tombol **Class**, **CBT**, dan **Jadwal** pada kartu Grid.

---

## 5. Penyederhanaan Kartu Program (Minimalis), Grid 2–3 Kolom & Filter Header Ringkas

- **Grid Responsif 2–3 Kolom**: Tampilan Grid diubah menjadi **`grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:gap-5`** sehingga tampil **2 kartu per baris di mobile** dan adaptif **3 kartu per baris di tablet/desktop**.
- **Header/Toolbar Filter Lebih Minimalis**: Kotak bingkai luar toolbar dihapus dan diganti garis pemisah tipis (`border-b border-border/70 pb-3.5`). Chip filter aktif hanya tampil saat filter **berbeda dari bawaan** (tidak lagi memunculkan chip `Status: Aktif` secara permanen), dengan ukuran lebih ringkas (`h-6 text-[11px]`), tombol `Segarkan` ikon ringkas, serta `Select` urutan dan `ViewToggle` sejajar (`h-9`).
- **Kartu `Grid` (`AccessCard`) Disederhanakan (Minimalis)**:
  - **Isi kartu**: **Cover program** (`cover_url || thumbnail_url` dengan placeholder gradasi tenang per kategori `Core / Chapter / Partnership`), **Judul**, **Tag ringkas** (dipisah titik `·`), **Deskripsi singkat** (maks. 2 baris), tombol utama **`Detail Program`** (menggantikan `Buka Workspace`), dan tombol ikon **Arsipkan / Pulihkan**.
  - **Dihapus dari kartu & baris daftar**: tombol **`Class`**, **`CBT`**, **`Jadwal`**, **`Sertifikat`**, kotak metadata sesi, dan *progress bar* pada kartu Grid (seluruh fitur belajar, ujian, jadwal kelas, dan sertifikat sudah terpusat di dalam halaman **Detail Program** `/workspace/accesses/[accessId]`).
- **Daftar / Tabel (`List`) Ikut Diselaraskan**:
  - **Desktop (`md+`)**: kolom disederhanakan menjadi *Program* (thumbnail cover + judul + tag + deskripsi singkat), *Status*, *Progress*, dan *Aksi* (**`Detail Program`** + ikon **Arsipkan/Pulihkan**).
  - **Mobile (`< md`)**: tampilan horizontal ringkas (thumbnail cover + judul + tag + deskripsi + **`Detail Program`** + ikon **Arsipkan/Pulihkan**).
- **Klarifikasi Tab `Schedule`**: Tab **`Schedule`** di `/workspace` (`MentorWorkspaceView.tsx`) saat ini menampilkan **jadwal mengajar & honor mentor (A-Teams)** (`GET /api/v1/mentor/schedules` & `session-logs`), **bukan** jadwal sesi kelas siswa. Jadwal kelas siswa tetap berada di dalam **`Detail Program`** (`/workspace/accesses/[accessId]#next-session`). Hal ini juga dicantumkan pada panel lipat **`Petunjuk Penggunaan My Programs`**.

---

## 6. Revisi Grid Mobile (1 Kartu/Baris) & Kartu Ultra-Minimalis

- **Grid Responsif**: Diubah dari 2 kartu di mobile menjadi **`grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5`** (**1 kartu per baris di mobile**, 2 kartu di tablet `sm`, dan 3 kartu di desktop `lg`) agar ukuran kartu nyaman dibaca di layar kecil.
- **Tombol Ikon di Pojok Kiri Atas Cover**: Tombol teks `Detail Program` di bagian bawah kartu diganti menjadi tombol ikon **`TrendingUp`** (*grafik naik*) yang tersusun rapi berdampingan dengan tombol ikon **Arsipkan / Pulihkan** (`Archive` / `RotateCcw`) di **pojok kiri atas** cover program (dengan latar semi-transparan *blur*).
- **Bagian Bawah Kartu Lebih Bersih**: Deskripsi singkat dan baris tombol bawah dihapus dari kartu Grid, sehingga bagian bawah kartu **hanya menampilkan judul program, kategori, dan tag terkait** (maks. 3 tag + indikator `+N`).



