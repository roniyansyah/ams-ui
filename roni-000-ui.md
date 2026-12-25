# Dokumentasi Perubahan — `roni-000-ui`

Dokumentasi ini mencatat seluruh perubahan yang dilakukan pada repositori `roniyansyah/ams-ui` sejak import awal agar aplikasi Next.js dapat di-install, di-build, dan dijalankan di lingkungan AI Studio.

## Ringkasan

- **Runtime**: Node.js 22 (`npm`)
- **Framework**: Next.js 15 (`15.5.31` terpasang) App Router dengan React 19 & Tailwind CSS v4
- **Perubahan pada kode aplikasi asli**: Hanya 2 baris di 2 file untuk kompatibilitas TypeScript
- **File baru yang ditambahkan**: 6 file konfigurasi root (sebelumnya tidak ada pada repositori hasil import)
- **Status verifikasi**: `next build` dan `tsc --noEmit` lulus tanpa error

---

## 1. Perubahan pada Kode Sumber Asli

Seluruh logika bisnis, routing, UI, store, dan komponen lainnya **tidak diubah**. Hanya dua baris berikut yang disesuaikan:

### `lib/api.ts` (baris 111)
Menambahkan type assertion `as Promise<R>` pada nilai balik wrapper `api.get` agar cocok dengan definisi tipe `axios` terbaru (`1.7.x`+).

```diff
- return promise;
+ return promise as Promise<R>;
```

### `components/admin/views/Dashboard/view.tsx` (baris 99)
Menambahkan anotasi tipe eksplisit `: any` pada parameter `value` di prop `tickFormatter` komponen `YAxis` (`recharts`) untuk menghindari error implicit `any`.

```diff
- tickFormatter={(value) =>`Rp${value}`}
+ tickFormatter={(value: any) =>`Rp${value}`}
```

---

## 2. File Konfigurasi Baru yang Ditambahkan

Saat import awal, direktori root hanya berisi `app/`, `components/`, `lib/`, `store/`, `types/`, dan `README.md`. File konfigurasi berikut ditambahkan:

| File | Keterangan |
| --- | --- |
| `package.json` | Mendefinisikan scripts (`dev`, `build`, `start`, `lint`) serta seluruh dependency dan devDependency yang di-import oleh kode sumber. Server dev dikonfigurasi di port `3000` dengan host `0.0.0.0`. |
| `next.config.mjs` | Mengatur `output: 'standalone'` dan `images: { unoptimized: true }`. |
| `tsconfig.json` | Konfigurasi TypeScript untuk Next.js App Router dengan alias path `@/* -> ./*` dan `allowJs: true` (untuk `components/admin/layout/adminSidebarMenu.js`). |
| `postcss.config.mjs` | Mengaktifkan plugin `@tailwindcss/postcss` untuk Tailwind CSS v4. |
| `.env.example` | Mendokumentasikan semua variabel lingkungan `NEXT_PUBLIC_*` yang dirujuk di dalam kode sumber. |
| `metadata.json` | Metadata aplikasi (`name: "Arkanin v1.0"`, `description: "Arkanin - Edutech Platform"`), selaras dengan `app/layout.tsx`. |

---

## 3. Dependency yang Dipasang

Seluruh package dipasang berdasarkan hasil pemindaian `import` di dalam proyek:

- **Core**: `next`, `react`, `react-dom`
- **UI & Animasi**: `@radix-ui/react-accordion`, `@radix-ui/react-avatar`, `@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-label`, `@radix-ui/react-select`, `@radix-ui/react-separator`, `@radix-ui/react-slot`, `@radix-ui/react-tabs`, `class-variance-authority`, `clsx`, `tailwind-merge`, `framer-motion`, `lucide-react`, `next-themes`
- **State & Data**: `zustand`, `axios`
- **Form & Validasi**: `react-hook-form`, `@hookform/resolvers`, `zod`
- **Chart & Dokumen**: `recharts`, `jspdf`, `jspdf-autotable`
- **Dev**: `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `tailwindcss`, `@tailwindcss/postcss`, `postcss`

---

## 4. Environment Variables (`.env.example`)

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_MIDTRANS_SNAP_URL=https://app.sandbox.midtrans.com/snap/snap.js
NEXT_PUBLIC_MIDTRANS_CLIENT_KEY=
NEXT_PUBLIC_CLOUDFLARE_CDN_URL=
NEXT_PUBLIC_SESSION_IDLE_MINUTES=30
NEXT_PUBLIC_EXAM_SESSION_IDLE_MINUTES=120
NEXT_PUBLIC_SESSION_WARNING_MINUTES=2
NEXT_PUBLIC_SESSION_MAX_MINUTES=240
```

> **Catatan**: Frontend ini terhubung ke backend eksternal melalui `NEXT_PUBLIC_API_URL`. Untuk data API secara langsung, arahkan variabel tersebut ke server API yang aktif.

---

## 5. Catatan Aset Statis

Beberapa file merujuk aset lokal di bawah `/logo/` (seperti `/logo/arkanin-logo.png` dan `/logo/arkanin.ico`), namun folder `public/` tidak termasuk dalam repositori hasil import dan belum ditambahkan pada tahap ini.

---

## 6. Hasil Verifikasi

- `npm install` (via installer): **Berhasil**
- `tsc --noEmit`: **Berhasil (0 error)**
- `next build`: **Berhasil**
- Dev server: **Aktif di port `3000` (`0.0.0.0`)**
