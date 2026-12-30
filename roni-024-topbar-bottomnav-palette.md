# Dokumentasi Perubahan: Top Bar (Gradasi Palet, Ikon Berwarna & Animasi Wallet Mobile) & Mobile Floating Dock

**Tanggal:** 2026-12-29  
**Cakupan:** Frontend-only (Next.js / React)  
**Perubahan Backend:** **0 perubahan** (tidak ada perubahan API, database, maupun konfigurasi Laravel 11)

---

## Ringkasan Perubahan

### 1. `src/components/layout/TopBar.tsx`
- **Permukaan Header & Panel Saldo Mobile (Netral Solid `bg-card` — Serasi dengan BottomNavigation):**
  - Header TopBar kembali ke permukaan netral **`bg-card` solid** tanpa gradasi dan tanpa efek transparan, dengan garis bawah bersih (`border-primary/20`, menguat ke `border-primary/30` saat di-scroll), teks logo `text-foreground`, subtitle `text-muted-foreground`, dan garis pemisah vertikal `bg-border`.
  - Seluruh kotak/pil putih terpisah pada menu nav, utilitas kanan (`Notifikasi`, `Keranjang`, `ModeToggle`), dan chip akun dilepas sehingga menyatu bersih dengan permukaan header.
  - **Panel Collapsible Saldo/Rank/Mission Mobile:** menyamai header dengan latar **`bg-card` solid** (`border-t border-border`) dan 3 kartu dalam netral lembut (`bg-muted/35`, aksen `chart-3` saat ada misi siap klaim).
- **Ikon & Indikator TopBar Sesuai Palet (Serasi dengan BottomNavigation):**
  - **Nav Menu Desktop (Opsi 2 + 3 tetap dipertahankan):** tanpa kotak pembungkus `<nav>`, garis pemisah vertikal tipis dari logo (`h-5 w-px bg-border`), animasi *sliding expand* dengan fallback membuka **`Beranda`** di halaman luar menu utama. Item non-aktif memakai warna netral (`text-muted-foreground`), sementara item aktif/terbuka memakai tint lembut + garis bawah sesuai palet:
    - `/` (`Beranda`) & `/workspace` (`Workspace`) → `primary`
    - `/programs` (`Programs`) → `chart-2`
    - `/store` (`Store`) → `chart-3`
    - `/notifications` → `chart-4` (fallback bergilir hingga `chart-5` untuk menu dinamis tambahan)
  - **Ikon Utilitas Kanan:**
    - `Notifikasi` (`Bell`) netral, aksen `chart-4` saat aktif/hover.
    - `Keranjang` (`ShoppingCart`) netral, aksen `chart-3` saat hover/berisi item.
    - `ModeToggle` tampil langsung di permukaan `bg-card` tanpa pembungkus tambahan.
- **1 Chip Kompak Saldo & Rank Desktop (Opsi B):**
  - Tetap menampilkan ikon Rank (`chart-2`) + gelar singkat, saldo ringkas (`Rp 150rb`, `Rp 1,2jt`) pada `lg+`, dan dot berdenyut `chart-3` saat ada misi siap klaim.
- **Mobile Garis Bawah Terputus + Kotak Persegi Panjang Panah `'v'` (di Tengah):**
  - Garis bawah TopBar terputus (`h-[2px] bg-primary/20`, menguat ke `bg-primary/30` saat di-scroll) membagi kiri dan kanan sama panjang sehingga **wadah kotak berada tepat di tengah**.
  - Wadah berbentuk **persegi panjang netral solid `bg-card`** (`h-6 w-12 rounded-md border border-primary/25`) berisi ikon SVG **`'v'`** berwarna `text-foreground`; saat di-hover berubah ke **warna solid penuh** dari palet (`bg-primary`, `border-primary`, `text-primary-foreground`) tanpa transparansi. **Kotak dan panah bergerak naik-turun bersamaan** (`y: 0 → 3px → 0`, `1.8s`) saat tertutup, dan ikon **`'v'`** berputar `180°` menjadi **`^`** saat panel terbuka (kotak tetap tegak rapi).
  - Tetap mempertahankan dot berdenyut `chart-3` di sudut kotak bila ada misi siap klaim, dan garis terputus ini ikut turun rapi mengikuti tepi bawah panel saat terbuka.
  - Pada desktop (`md+`) dan mobile belum login, garis bawah tetap menyambung utuh seperti biasa.
- **Role Badge:** Role badge **mentor** tetap satu badge terpadu (`chart-3`).
- **Sumber Menu:** Tetap membaca `users:topbar` secara dinamis dari `useMenuStore`.

### 2. `src/components/layout/BottomNavigation.tsx`
- **Floating Dock Tanpa Bayangan (`rounded-2xl`)** dengan warna ikon per tab dari palet (`primary`, `chart-2`, `chart-3`, `chart-4`, fallback `chart-5`), notch atas penanda aktif, tombol tengah **`Workspace`** solid dengan SVG *cradle* memeluk tombol, serta animasi aktif mobile (spring lift, cincin halo berdenyut lembut, garis *cradle* menegas `stroke-primary/70`, notch bawah beranimasi, dan efek tekan `whileTap`).
- **Sumber Menu:** Tetap membaca `users:bottomnavigation` secara dinamis dari `useMenuStore`.

---

## Verifikasi
- Pengecekan statis `grep` pada `TopBar.tsx` dan `BottomNavigation.tsx`: **0 warna hardcoded** tersisa.
- Build (`compile_applet`) dan Lint (`lint_applet`) dijalankan untuk memastikan tidak ada error TypeScript maupun impor.

---

## Catatan Migrasi Backend (Laravel 11)
- **Tidak ada migrasi atau perubahan backend yang diperlukan.**
- Kontrak API menu (`users:topbar`, `users:bottomnavigation`), wallet, points, missions, dan Color Palette tetap 100% sama.
