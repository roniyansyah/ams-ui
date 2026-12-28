# Dokumentasi Penyempurnaan Shell & Tab `/admin` — `roni-019-admin-layout`

Dokumentasi ini mencatat penyesuaian tampilan global pada area **`/admin`** tanpa mengubah rute yang ada, meliputi sorotan menu & tab aktif yang otomatis mengikuti palet tema database, perilaku *accordion* sidebar di versi mobile, serta dialog peringatan batas tab (`5 → 6` dan `10 → 11`).

> **Status**: **Sudah Diimplementasikan (Frontend Layout & Zustand State)**

---

## 1. Audit Sifat Data (Statis vs Dinamis)

| Bagian | Sifat Data | Sumber / Penyimpanan |
| :--- | :---: | :--- |
| Warna Tema (`--primary`, `--primary-foreground`, `--accent`) | **Dinamis (Database)** | `GET /api/v1/theme/palettes/active` & manajemen di `admin://view/colorpalette` (`backend/routes/admin.mjs`), diterapkan oleh `useThemeStore.ts` ke CSS variable DOM |
| Daftar Menu Sidebar Admin | **Dinamis (Database)** | `useMenuStore` (`admin:sidebar`) |
| Tab Terbuka, Tab Aktif & Status Sidebar | **Client State** | `useAdminStore` (persisted di `localStorage` key `admin-store`) |
| Status Dialog Peringatan Tab (`pendingTab`, `tabWarningThreshold`) | **Transient State** | `useAdminStore` (tidak dipersist ke `localStorage`) |
| Ambang Batas Peringatan (`5` & `10`) | **Konfigurasi UI Statis** | `TAB_WARNING_THRESHOLDS` di `src/store/useAdminStore.ts` |

> Tidak ada endpoint backend baru yang diperlukan karena palet tema dan menu sidebar sudah dinamis dari database/backend.

---

## 2. Rincian Perubahan

### 2.1. Sorotan Menu & Tab Aktif Mengikuti Tema
- **`AdminSidebar.tsx`**:
  - Item menu yang cocok dengan tab aktif (`activeView`) kini disorot menyerupai tombol aktif menggunakan **`bg-primary text-primary-foreground`** (baik pada mode sidebar penuh maupun mode ikon ringkas).
  - Hover item nonaktif menggunakan **`hover:bg-primary/10 hover:text-primary`** sehingga selalu selaras dengan palet warna aktif dari database.
  - Grup parent yang menaungi tab aktif mendapat aksen halus **`bg-primary/10 text-primary`** dan titik indikator kecil ketika grup sedang tertutup.
- **`AdminTabs.tsx`**:
  - Tab yang sedang aktif disorot penuh dengan **`bg-primary text-primary-foreground border-primary shadow-xs`**.
  - Tab nonaktif menggunakan hover selaras tema **`hover:bg-primary/10 hover:text-primary`**.

### 2.2. Navigasi Adaptif: Floating Pill Tabs (Mobile), Panah Overflow & Sidebar Sticky
- **`AdminHeader.tsx` & `AdminSidebar.tsx`**:
  - **Tombol Tema (`ModeToggle` Light/Dark)** dipindahkan dari kanan atas `AdminHeader` (di samping notifikasi) ke **bar utilitas sticky** tepat di bawah Logo pada `AdminSidebar`, sejajar dengan tombol **Search** dan **Accordion ON/OFF**. Saat sidebar desktop diciutkan (`80px`), seluruh bar utilitas ini disembunyikan agar area scroll hanya menampilkan ikon menu.
  - **Bar Utilitas Tetap (Sticky) tepat di bawah baris Logo** (tidak ikut scroll, hanya tampil saat sidebar diperluas / mobile drawer):
    - **Ikon Search** (`Search`) — saat ditekan barulah kotak input pencarian terbuka tepat di bawahnya (tekan `Escape` atau tombol `×` untuk menutup & mereset pencarian).
    - **Ikon Tema** (`ModeToggle`) — beralih Light/Dark langsung dari sidebar.
    - **Toggle Accordion ON/OFF** (disimpan di `localStorage` via `useAdminStore.sidebarAccordionMode` untuk **mobile maupun desktop**):
      - **ON**: otomatis menutup seluruh grup lain dan hanya membuka 1 grup milik tab aktif; membuka grup lain otomatis menutup grup sebelumnya.
      - **OFF**: setiap dropdown tetap bertahan di posisi terakhirnya dan bebas dibuka bersamaan.
  - **Pembeda Parent Menu vs Child Menu (mengikuti Color Palette `Chart 2` / `--chart-2`)**:
    - Tombol parent level-0 menggunakan permukaan **`bg-chart-2/10`** (atau **`bg-chart-2/20`** bila memuat tab aktif) dengan border & bayangan bawah tipis serta ikon/panah berwarna **`text-chart-2`**, sehingga dapat diubah langsung dari halaman **Color Palette** tanpa warna hardcoded.
    - Area child menu diberi garis vertikal tipis **`border-chart-2/40`** di sisi kiri agar hierarki langsung terbaca.
    - Tombol **Accordion ON** pada bar utilitas sidebar juga mengikuti aksen **`chart-2`**.
  - **Pemisah Grup saat Sidebar Desktop Diciutkan (`80px`)**:
    - Area di bawah tombol expand hanya menampilkan daftar ikon menu (tanpa bar Search, Tema, dan Accordion).
    - Ikon-ikon menu tidak lagi digabung datar; setiap grup parent dibungkus kapsul vertikal tipis **`border-chart-2/30 bg-chart-2/10`** (atau **`border-chart-2/70 bg-chart-2/20`** bila berisi tab aktif) dan dipisahkan garis horizontal **`bg-chart-2/35`** antar grup.
- **`AdminTabs.tsx`**:
  - **Versi mobile (`< md`)**: tampil sebagai **Floating Pill Navigation Bar** (`rounded-full border bg-card shadow-md`). Tab nonaktif diciutkan menjadi ikon saja, sedangkan hanya tab aktif yang menampilkan ikon + judul + tombol tutup (`×`).
  - **Posisi tab aktif otomatis ke tengah & scrollbar tersembunyi**: menggunakan `scrollTo` horizontal halus pada container tab (tanpa menggeser posisi vertikal halaman) dan menyembunyikan garis scrollbar lintas browser (`[scrollbar-width:none]`, `[-ms-overflow-style:none]`, `[&::-webkit-scrollbar]:hidden`).
  - **Versi desktop (`md+`)**: tetap menggunakan bar tab horizontal penuh bergaya tab browser.
  - **Tombol panah kiri & kanan (`‹` / `›`)**: berbentuk **lingkaran transparan halus** dengan fade tipis di tepi area scroll, otomatis muncul di **mobile maupun desktop** ketika lebar daftar tab melebihi layar.
  - **Aksi kanan tetap terlihat (dipisah garis `|`)**: badge jumlah tab (`>5`), tombol **Tutup Tab Lainnya**, dan **Tutup Semua** tidak ikut tersembunyi ke dalam panah scroll.

### 2.3. Dialog Peringatan Saat Tab Sudah 5 atau 10
- Di **`useAdminStore.ts`**:
  - Saat user mencoba membuka tab **baru** ketika `tabs.length === 5` (akan membuka tab ke-6) atau `tabs.length === 10` (akan membuka tab ke-11), pembukaan ditahan sementara di `pendingTab`.
  - Membuka menu yang sudah ada di tab aktif tidak memicu dialog (langsung fokus ke tab yang ada).
- Di **`AdminLayout.tsx`**:
  - Dialog peringatan menampilkan 2 aksi utama sesuai kebutuhan:
    1. **`Tutup Tab Lainnya`** — menutup tab yang sedang terbuka lalu langsung membuka tab yang baru dipilih.
    2. **`Lanjutkan Membuka Tab Berikutnya`** — tetap membuka tab ke-6 / ke-11 tanpa menutup tab yang sudah ada.
  - Dilengkapi tombol **`Batal`** / tutup dialog jika user ingin membatalkan.

---

## 3. Daftar File yang Diubah / Dibuat
- **`src/app/globals.css`** — Mengekspos `--color-chart-1` s.d. `--color-chart-5` pada `@theme` serta default `:root`/`.dark` sehingga token Color Palette dapat dipakai langsung sebagai class Tailwind.
- **`src/store/useAdminStore.ts`** — Menambah state `sidebarAccordionMode` (persisted), `pendingTab`, `tabWarningThreshold` (`5 | 10 | null`), serta aksi terkait.
- **`src/components/mode-toggle.tsx`** — Menambahkan prop opsional `className` dan tooltip aksesibilitas agar rapi dipakai di bar utilitas sidebar.
- **`src/components/admin/layout/AdminHeader.tsx`** — Memindahkan `ModeToggle` keluar dari sudut kanan atas header admin.
- **`src/components/admin/layout/AdminSidebar.tsx`** — Menambah bar utilitas sticky (Search + `ModeToggle` + Accordion ON/OFF, tersembunyi saat minimize), pembeda warna dinamis **`chart-2`** antara parent & child menu, serta pembungkus & pemisah ikon per grup saat desktop collapsed.
- **`src/components/admin/layout/AdminTabs.tsx`** — Menambah Floating Pill Navigation Bar (mobile), desktop full horizontal tabs, auto-center tab aktif halus, penyembunyian scrollbar lintas browser, panah kiri/kanan lingkaran transparan dengan tepi fade, aksi tutup tab terpisah garis `|`, dan badge jumlah tab (`>5` & `≥10`).
- **`src/components/admin/layout/AdminLayout.tsx`** — Menambahkan dialog peringatan batas tab (`5 → 6` dan `10 → 11`).
- **`roni-019-admin-layout.md`** *(baru)* — Dokumentasi ini.
