# Dokumentasi Perubahan: Perbaikan Tampilan Workspace (Rail Terpisah Schedule, Tab Mobile & Keselarasan Warna Program)

**Tanggal:** 2026-12-30  
**Cakupan:** Frontend-only (Next.js / React) — `My Programs`, `Schedule`, dan `Materials`  
**Perubahan Backend:** **0 perubahan** (seluruh API, kontrak data, dan konfigurasi Laravel 11 tidak disentuh)

---

## Ringkasan Perubahan

### 1. `src/components/workspace/ScheduleWorkspaceShell.tsx` (Tombol Dock Kiri Bawah Terpisah)
- **Menggantikan 1 tombol gabungan (`1/4` dropdown) menjadi deretan tombol ikon mengambang terpisah** persis seperti pola `/programs` dan `/store`:
  - Posisi: `fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] left-3 z-40 md:bottom-6 md:left-6`
  - Tumpukan vertikal: `flex flex-col items-start gap-2`
  - Setiap tombol berdiri sendiri (`h-11 min-w-11 rounded-xl border px-3 shadow-md backdrop-blur-md`) dengan label muncul otomatis saat hover di desktop:
    - **Student:** `Kalender` (`chart-2`), `Kuota` (`primary`), `Slot` (`chart-3`), `Escrow` (`chart-4`, dengan lencana jumlah pending `border-2 border-card bg-foreground text-background`).
    - **Mentor:** `Kalender` (`chart-2`), `Inbox` (`chart-4`, dengan lencana jumlah pending), dan `Waktu Mengajar` (`primary` — membuka dialog `TeachingAvailableTimeDialog`).
- **Scroll offset diperbarui** (`scroll-mt-40`) agar bagian yang dituju tidak tertutup TopBar maupun bilah tab mengambang.

### 2. `src/app/workspace/page.tsx` (Tab Mengambang Mobile & Warna `My Programs` = `/programs`)
- **Bilah Tab Mengambang Bersih & Anti-Gulir Samping di Mobile:**
  - Diubah dari `overflow-x-auto max-w-fit` menjadi **`grid grid-cols-3`** pada mobile (`w-[calc(100%-24px)] max-w-[460px]`) dan `sm:flex sm:w-auto` pada layar lebih besar.
  - Seluruh tab (`My Programs`, `Schedule`, `Materials`) muat proporsional sejajar tanpa tergencet dan tanpa gulir samping.
  - Lapisan pill geser tunggal (`motion.span`) menggunakan `layoutId="workspaceFloatingTabPill"` (`bg-primary`, `bg-chart-2`, `bg-chart-3`) sehingga lebih bersih.
- **Keselarasan Warna 100% dengan `/programs`:**
  - Menggunakan langsung helper **`getProgramPalette()`** dari `src/components/programs/ProgramCard.tsx` (memperbaiki urutan warna `Chapter` → `chart-2`, `Partnership` → `chart-4`, `Core`/default → `primary` + `chart-3`).
  - Header halaman ditingkatkan menjadi kartu header bersih bergaya `/programs` (`rounded-3xl`, garis aksen gradien atas `h-1.5`, latar lembut sesuai tab aktif) lengkap dengan kotak ringkasan `Aktif`, `Selesai`, dan `Arsip` saat berada di tab `My Programs`.
  - **`AccessCard` (Grid)** kini menampilkan strip atas berwarna kategori, wash cover `palette.tone`, pembatas `palette.divider`, progres bar `palette.bar`, angka persen `palette.accentText`, serta info kode batch ringkas.
  - **Tampilan Tabel Desktop & List Mobile** diselaraskan dengan `getProgramPalette()` (`border-l-4`, wash thumbnail, warna progres bar, dan header tabel tanpa `all-caps`).
  - **Panduan Penggunaan** diberi aksen `border-primary/20` + header `bg-primary/[0.04]` dan chip filter aktif di toolbar memakai tone `getGroupTone()` identik dengan `/programs`.

### 3. `src/components/workspace/BookingRequestUI.tsx` (Perbaikan Isi Tab `Schedule`)
- Menghapus gaya label `uppercase tracking-wider` dan menggantinya dengan label kalimat natural yang rapi.
- Memberi identitas warna jelas per bagian bertumpuk:
  - **Kuota Pertemuan & Ajukan Jadwal (Skenario A):** aksen **`primary`** + kotak ringkasan saldo (`chart-3`) dan escrow ditahan (`chart-4`) + kartu kuota dengan grid 4 metrik ringkas (`Total`, `Terbuka`, `Pakai`, `Ajukan`) + header formulir berlatar lembut + tombol kirim penuh di mobile.
  - **Cari Slot Tersedia Mentor (Skenario B):** aksen **`chart-3`** + strip atas berdasarkan mode (`ONLINE` → `chart-2`, `OFFLINE` → `chart-4`, `HYBRID` → `chart-3`) + kotak ikon lembut tanggal/jam/lokasi + kolom cari penuh di mobile.
  - **Pengajuan Jadwal & Status Escrow / Pengajuan Booking Masuk:** aksen **`chart-4`** + garis samping status (`border-l-4`) berwarna dinamis sesuai status pengajuan, catatan admin/mentor berlatar lembut, kotak honor mentor `bg-chart-3/10`, dan tombol respons rapi di mobile.

### 4. `src/components/workspace/ScheduleCalendarView.tsx` (Poles Kalender)
- Header kalender diberi wash lembut **`chart-2` → `primary`**, tombol mode aktif (`1D|3D|W|M|List`) dan penanda hari ini memakai solid **`bg-chart-2 text-primary-foreground`**.
- Menghapus `uppercase` pada header hari dan tanggal list view.
- Mengganti dua nilai warna inline `#e11d48` untuk sesi dibatalkan ke kelas token semantik **`bg-destructive`**.

### 5. `src/components/workspace/WorkspaceMaterialsView.tsx` & `MentorWorkspaceView.tsx`
- Mempertahankan identitas warna dinamis **`chart-3`** pada tab `Materials` (filter jenis materi berbeda warna) dan kotak ikon berwarna pada 4 ringkasan mengajar mentor.

---

## Verifikasi
- Audit `grep` untuk kelas warna UI hardcoded pada seluruh berkas Workspace: **0 warna UI statis tersisa** (array `COLOR_PRESETS` dipertahankan sebagai data pilihan label kalender pengguna).
- `compile_applet` (build produksi) dan `lint_applet` (`tsc --noEmit`).
- Restart dev server dan verifikasi HTTP `200` pada `/workspace`, `/`, `/programs`, dan `/store`.

---

## Catatan Migrasi Backend (Laravel 11)
- **Tidak ada migrasi atau perubahan backend yang diperlukan.**
- Seluruh endpoint Workspace, Schedule, Booking, Materials, dan Color Palette tetap 100% sama.
