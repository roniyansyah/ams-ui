# Dokumentasi Penyempurnaan Halaman Auth (Login, Register & Reset Password) — `roni-023-auth-pages-ux`

Dokumentasi ini mencatat penyeragaman tampilan berbasis **Dynamic Color Palette**, perbaikan alur `?redirect=` dan reset password, serta peningkatan UX form pada halaman **`/auth/login`**, **`/auth/register`**, dan **`/auth/forgot-password`**.

> **Status**: **Sudah Diimplementasikan (Murni Frontend, 0 perubahan backend)**

---

## 1. Tujuan & Komponen Baru

### `src/lib/safe-redirect.ts`
- `getSafeRedirectPath(raw)` — memvalidasi parameter `?redirect=` agar hanya menerima path internal aplikasi (menolak URL eksternal, `//...`, backslash, serta loop ke `/auth/*`).
- `buildAuthHref(path, redirect)` — menjaga parameter `?redirect=` saat pengguna berpindah antara Login, Register, dan Reset Password.
- `getDefaultPostLoginPath(roles)` — mengarahkan role admin ke `/admin` dan role lainnya ke `/dashboard` bila tidak ada `?redirect=`.

### `src/components/auth/AuthShell.tsx`
- Layout bersama untuk Login, Register, dan Reset Password yang seluruhnya terhubung ke token **Admin → Color Palette** (`primary`, `chart-2`, `chart-3`, `chart-4`, `destructive`, `card`, `background`, `foreground`, `muted`, `border`).
- **Header atas non-overlapping** (tombol `Kembali` + logo Arkanin) menggantikan tombol `absolute` lama agar aman di layar ponsel yang pendek.
- **Desktop**: tampilan **split-screen** dengan panel brand/keunggulan bertint dinamis di kiri dan kartu form bersih di kanan.
- **Mobile**: satu kolom ringkas dengan jarak nyaman dan kontras terbaca baik di mode terang maupun gelap.
- Menyediakan komponen `AuthDivider` (`flex items-center gap-3`) agar garis pemisah tidak menabrak teks.

### `src/components/auth/PasswordInput.tsx`
- Input password reusable dengan tombol tampilkan/sembunyikan password (`Eye` / `EyeOff`), atribut aksesibilitas (`aria-label`, `aria-pressed`), tinggi sentuh nyaman (`min-h-11`), dan ring fokus `primary`.

---

## 2. Perubahan per Halaman

### `src/app/auth/login/page.tsx`
- Menggunakan `AuthShell` & `PasswordInput`.
- Membaca dan menyimpan `?redirect=...` secara aman; setelah login berhasil, pengguna kembali ke halaman tujuan awal (mis. halaman detail program/checkout) atau fallback ke `/admin` / `/dashboard`.
- Mempertahankan `?redirect=` saat beralih ke Register atau Reset Password.
- Pesan `?reason=session_expired` kini tampil sebagai `Alert variant="info"` yang ramah (bukan kotak merah error keras), sedangkan error login tampil sebagai `Alert variant="destructive"`.
- Menambahkan `autoComplete="email"` / `"current-password"`, `inputMode="email"`, placeholder password, dan tombol Google konsisten (`Masuk dengan Google`).

### `src/app/auth/register/page.tsx`
- Menghapus seluruh warna hardcoded lama (`purple-500`, `blue-500`, `red-500`, `white/10`, `white/20`) sehingga input terbaca jelas di light mode maupun dark mode dan ikut berubah mengikuti Color Palette Admin.
- Menggunakan `AuthShell` & `PasswordInput` pada kolom Password dan Konfirmasi Password.
- Menambahkan **indikator kekuatan password realtime** (4 segmen warna dinamis: `Lemah`, `Cukup`, `Kuat`, `Sangat Kuat` + chip syarat `8+ karakter`, `Huruf besar`, `Angka`, `Simbol`) dan badge kecocokan password (`Cocok` / `Belum cocok`).
- Menghormati `?redirect=` setelah registrasi berhasil.
- Menyeragamkan label tombol Google (`Daftar dengan Google`), divider, `autoComplete`, serta catatan singkat persetujuan ketentuan layanan & kebijakan privasi.

### `src/app/auth/forgot-password/page.tsx` *(Halaman Baru — UI Ready)*
- Mengatasi tautan `Lupa password?` dari Login yang sebelumnya 404.
- Menyediakan form input email bervalidasi Zod, state loading, dan tampilan konfirmasi permintaan terkirim dengan tombol `Ganti Email` dan `Kembali ke Login`.
- Menampilkan pemberitahuan transparan bahwa pengiriman tautan email otomatis akan diaktifkan saat integrasi backend Laravel 11.

---

## 3. Kebutuhan Migrasi Backend (Laravel 11)
- Seluruh perbaikan pada Login, Register, toggle password, indikator kekuatan password, Color Palette, dan redirect aman **tidak memerlukan perubahan backend**.
- **Endpoint yang perlu disiapkan saat migrasi Laravel 11 untuk mengaktifkan Reset Password penuh**:
  - `POST /api/v1/auth/forgot-password` — menerima `{ email }` dan mengirim tautan reset password bertoken sementara.
  - `POST /api/v1/auth/reset-password` — menerima `{ email, token, password, password_confirmation }` untuk menyimpan kata sandi baru (beserta halaman frontend `/auth/reset-password` saat endpoint siap).
