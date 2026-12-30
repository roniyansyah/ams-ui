# Dokumentasi Fase 2: Katalog & Detail Program/Store Berbasis Dynamic Color Palette — `roni-022-fase2-catalog-palette`

Dokumentasi ini mencatat penyegaran visual **Fase 2** (termasuk penyempurnaan arah visual & cakupan halaman detail) pada seluruh alur katalog **Program** dan **Store** agar warna **terhubung dinamis** ke konfigurasi **Admin → Color Palette** di database (tanpa mengubah backend maupun kontrak API).

> **Status**: **Sudah Diimplementasikan (Murni Frontend, 0 perubahan backend)**

---

## 1. Prinsip Visual Dynamic Color Palette (Revisi Fase 2)
Seluruh warna hardcoded (`amber-*`, `indigo-*`, `sky-*`, `emerald-*`, `teal-*`, `violet-*`, `rose-*`, `cyan-*`, `stone-*`, `slate-*`, `zinc-*`) pada file katalog & detail telah diganti menjadi token CSS dinamis yang disuntikkan oleh `useThemeStore` dari database:
- `primary` / `primary-foreground`
- `chart-2`, `chart-3`, `chart-4`, `chart-5`
- `destructive` / `destructive-foreground`
- `card`, `background`, `foreground`, `muted`, `secondary`, `border`

Penerapan warna kini difokuskan pada 4 elemen utama:
1. **Permukaan & Border Kartu** — gradasi tint halus berbasis palet kategori (`from-chart-*/10 via-card to-card` + border berwarna).
2. **Tombol Aksi** — tombol `Lihat Detail`, ikon keranjang, tombol enrollment code, tombol filter cepat, dan CTA checkout menggunakan warna solid/tint palet dinamis.
3. **Label & Badge** — label kategori, mode belajar, tag, status stok, dan diskon tampil berwarna di area body (bukan menutupi foto).
4. **Latar Halaman** — wash gradien lembut dinamis pada latar `/programs`, `/store`, `/programs/[id]`, dan `/store/[slug]`.

**Aturan Foto & Banner (`Photo-First`)**:
- Jika `thumbnail_url` / `cover_url` / `image_url` **tersedia**, gambar ditampilkan **bersih tanpa overlay/label yang menutupi foto** (`object-cover`).
- Template warna gradien & ikon berbasis Color Palette **hanya muncul saat foto kosong**.

---

## 2. Perubahan per File

### `src/components/programs/ProgramFilterGroups.tsx`
- Seluruh `TONE_MAP` & `FALLBACK_TONES` menggunakan token dinamis:
  - `Tipe Program` & `Akademik & Ujian` → `chart-2`
  - `Mode Belajar` & `Format & Akses` → `chart-3`
  - `Karier & ASN` → `chart-4`
  - `Bahasa & Global` → `chart-5`
  - `Sekolah & Kompetisi` → `primary`
  - Fallback berotasi: `chart-2` → `chart-3` → `chart-4` → `chart-5` → `primary`.

### `src/components/programs/ProgramCard.tsx`
- Mengekspor helper `getProgramPalette(categoryType)` agar konsisten dipakai di kartu maupun halaman detail `/programs/[id]`:
  - `Core` → `primary`
  - `Chapter` → `chart-2`
  - `Partnership` → `chart-4`
- **Kartu Grid & List**: permukaan kartu bertint warna dinamis (`cardSurface`), strip aksen atas (`h-1.5`) / kiri (`border-l-4`), tombol CTA & tombol ikon berwarna (`button`, `iconButton`), label kategori/mode/tag/diskon dipindahkan ke area body.
- **Thumbnail**: menggunakan `thumbnail_url || cover_url` bersih tanpa elemen penghalang; template gradien palet hanya tampil jika kosong.

### `src/components/store/StoreProductCard.tsx`
- Helper `getStoreCategoryMeta(category)` diperluas dengan token `cardSurface`, `pageWash`, `badge`, `button`, `iconButton`, dan `divider`:
  - `book` (`Buku Fisik`) → `chart-4`
  - `module` (`Modul Cetak`) → `chart-2`
  - `merchandise` (`Merchandise`) → `chart-3`
  - default → `primary`
- Label kategori, stok (`chart-3` tersedia / `destructive` habis), dan tombol keranjang dipindahkan ke body kartu agar foto produk tetap bersih.
- Template gradien & ikon palet hanya tampil jika `image_url` kosong.

### `src/app/programs/page.tsx`
- Latar halaman bergradasi lembut dinamis (`from-chart-2/12 via-background to-chart-4/10` + lapisan aksen atas).
- Header katalog dibuat lebih bersih & siap banner foto dengan garis aksen atas, label `primary`, dan kartu ringkasan angka berwarna (`chart-2` & `chart-4`).
- Strip filter cepat 1-ketuk, chip aktif, dan floating dock kiri bawah (`bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))]`) seluruhnya terhubung ke palet dinamis.

### `src/app/store/page.tsx`
- Latar halaman bergradasi lembut dinamis (`from-chart-4/12 via-background to-chart-2/10` + lapisan aksen atas).
- Header katalog bersih & siap banner foto dengan garis aksen atas, label `chart-4`, dan kartu statistik berwarna (`chart-4` & `chart-2`).
- Setiap tombol filter cepat kategori (`Buku Fisik`, `Modul Cetak`, `Merchandise`) mengikuti warna masing-masing dari `getStoreCategoryMeta()`.
- Panel filter poin & floating dock seluruhnya memakai token palet dinamis.

### `src/app/programs/[id]/page.tsx`
- Latar halaman dinamis mengikuti `palette.pageWash` berdasarkan `category_type` program.
- Tombol `Kembali ke Katalog`, label kategori/mode/diskon/tag, pilihan batch aktif, kartu **Biaya Program / Checkout**, kartu **Tentang Program**, dan tombol CTA mengikuti palet dinamis.
- Slot **Cover / Banner** menampilkan `cover_url || thumbnail_url` bersih; jika kosong, tampil template palet dinamis.

### `src/app/store/[slug]/page.tsx`
- Menghapus seluruh warna hardcoded (`zinc-*`, `emerald-*`, `indigo-*`, `amber-*`).
- Latar halaman dinamis mengikuti `categoryMeta.pageWash`.
- Bingkai foto produk bersih tanpa badge menutupi foto; template palet hanya muncul jika `image_url` kosong.
- Kartu **Keunggulan**, kartu **Harga Penukaran & Jumlah**, saldo poin, notice checkout, tombol **Tambah ke Keranjang**, dan tombol **Lanjut ke Checkout** menggunakan token dinamis.

### `src/components/programs/ProgramPreviewModal.tsx`
- Menghapus seluruh `emerald-*` dan menggantinya dengan `chart-3`.
- Menambahkan garis aksen atas & tint header/ringkasan biaya berbasis token palet dinamis serta label berwarna untuk kategori, mode, dan tag.

### `src/components/programs/ProgramLearningPathView.tsx`
- Menghapus seluruh `emerald-*` → `chart-3` dan `amber-*` → `chart-4` pada indikator status lock/unlock, badge akses, side navigation, dan floating dock mobile.

### `src/components/programs/EnrollmentCodeModal.tsx`
- Menyesuaikan ukuran pop up di tampilan mobile agar tidak menempel ke tepi layar (`w-[calc(100%-2rem)] max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl`).
- Memperbarui warna latar & hierarki pop up memakai token Color Palette dinamis: garis aksen atas (`primary → chart-2 → chart-4`), header bertint (`from-primary/12 via-card to-chart-2/10`) dengan ikon kunci berwarna, body bertint halus, chip contoh kode (`ARKANIN2026`, `TRYOUTGRATIS`) yang dapat langsung diketuk untuk mengisi input, serta footer bertombol penuh di mobile.

### `src/store/useAlertStore.ts`, `src/components/ui/alert.tsx`, & `src/components/ui/app-alert-provider.tsx`
- Menambahkan tipe notifikasi **`info`** (`alertActions.info`) yang otomatis menutup dalam 5 detik, tanpa memutus kompatibilitas panggilan `alertActions.success` dan `alertActions.error` di seluruh aplikasi.
- Mengganti warna statis lama di `alert.tsx` menjadi token dinamis (`chart-3` untuk sukses, `chart-2` untuk info, `destructive` untuk error).
- Merancang ulang toast global `AppAlertProvider` menjadi kartu notifikasi modern dengan animasi halus, latar `bg-card/95` yang tetap terbaca jelas di atas halaman berwarna, garis aksen kiri (`border-l-4`), kotak ikon bertint, badge status (`BERHASIL`, `INFO`, `PERHATIAN`), tombol tutup nyaman disentuh, dan bilah progres auto-dismiss.
- Mengubah notifikasi informasional seperti **`Program gratis`** (`ProgramCard.tsx`, `ProgramPreviewModal.tsx`) dan **`Komponen terkunci`** (`/programs/[id]/page.tsx`) agar memakai varian **`alertActions.info`**.
- **Pemerataan ke semua halaman & semua role**: `<AppAlertProvider />` sudah terpasang global di `src/app/layout.tsx` (mencakup Guest, Member, Student, Mentor, dan Admin — 500+ pemanggilan `alertActions.*`). Selain itu, seluruh **24 panggilan `alert()` bawaan browser** yang tersisa di 7 modul Admin (`FinanceHolds`, `DatabaseManager`, `ComponentLinks`, `ComponentSchedules`, `MonitorSessions`, `MonitorScheduleEvaluations`, `MonitorProctoring`) telah diganti menjadi `alertActions.success` / `alertActions.error` sehingga tidak ada lagi pop up browser bawaan yang tidak seragam.

---

## 3. Catatan Cakupan & Migrasi Backend (Laravel 11)
- **Tidak ada perubahan backend atau migrasi database tambahan yang diperlukan untuk Fase 2.**
- Seluruh endpoint yang digunakan tetap sama (`GET /api/v1/programs`, `GET /api/v1/program-tags`, `GET /api/v1/store/products`, `GET /api/v1/store/products/:slug`, serta endpoint tema Color Palette di `useThemeStore`).
- Catatan lanjutan: halaman riwayat pesanan `src/app/store/orders/` masih memiliki beberapa class warna statis lama dan belum termasuk pada penyegaran katalog/detail kali ini.
