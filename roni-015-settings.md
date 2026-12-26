# Dokumentasi Pembaruan Halaman `/settings` — `roni-015-settings`

Dokumentasi ini mencatat penataan ulang halaman **`/settings`** agar selaras penuh dengan gaya **`/profile`** (`roni-014-profile.md`): tanpa bar tab horizontal, seluruh bagian tersusun vertikal dengan **panel sisi mengambang kiri bawah (*floating page-navigation dock*)**, dan pintasan terkait dikelompokkan dalam kartu **gradasi halus**.

> **Status**: **Sudah Diimplementasikan (Front-End)**

---

## 1. Susunan Baru Halaman `/settings`

1. **`1. Keamanan & Kata Sandi`** (`#settings-password`) — formulir ubah kata sandi (`PasswordForm`).
2. **`2. Preferensi Aplikasi`** (`#settings-preferences`):
   - **Tema Tampilan** (`Terang` | `Gelap` | `Sistem`) — terhubung langsung ke `next-themes` (`ThemeProvider`).
   - **Preferensi Notifikasi** — toggle *Pengingat Jadwal Sesi*, *Pembaruan Status Booking & Escrow*, dan *Promo & Event Poin* (tersimpan di `localStorage`, siap disambungkan ke backend Laravel).
3. **`3. Pusat Bantuan`** (`#settings-help`) — FAQ dan saluran dukungan (`HelpCenter`).
4. **`4. Pengaturan & Halaman Terkait`** (`#settings-shortcuts`) — 3 kelompok kartu **gradasi halus (*subtle tinted gradient*)**:
   - **Akun & Identitas** (biru/primary): `/profile`, `/profile#profile-identity`.
   - **Keamanan Keuangan** (hijau/emerald): `/wallet`, `/saldo-dan-points`.
   - **Informasi & Transaksi** (kuning/amber): `/notifications`, `/orders`.

### Panel Sisi Mengambang Kiri Bawah
- Mengikuti pola standar aplikasi (`fixed bottom-[76px] left-3 z-40 md:bottom-6 md:left-6`):
  - Indikator bagian aktif otomatis mengikuti *scroll* (*scroll-spy*).
  - Klik item untuk *smooth jump* ke tiap bagian; mendukung deep-link `?tab=password|preferences|help`.
  - Pintasan bawah langsung ke **Buka Profil Lengkap** (`/profile`).

---

## 2. Daftar File yang Diubah / Dibuat
- `src/app/settings/page.tsx` — perombakan halaman dengan susunan vertikal, preferensi tema & notifikasi, kelompok kartu gradasi halus, serta *floating page-navigation dock* kiri bawah.
- `roni-015-settings.md` — dokumentasi perubahan ini.

---

## 3. Catatan Kontrak API Backend (Laravel)

Saat sinkronisasi preferensi pengguna ke server Laravel:
- `GET /api/v1/user/preferences` — mengembalikan `{ theme, schedule_reminder, booking_updates, promo_announcement }`.
- `PUT /api/v1/user/preferences` — menyimpan perubahan preferensi pengguna ke kolom JSON `users.preferences` atau tabel `user_preferences`.
