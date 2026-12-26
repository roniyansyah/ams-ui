# Dokumentasi Pembaruan Halaman `/profile` & Perbandingan dengan `/settings` — `roni-014-profile`

Dokumentasi ini mencatat penataan ulang halaman **`/profile`**, pemisahan tanggung jawab yang jelas antara **`/profile`** dan **`/settings`** (menghapus duplikasi form di kedua halaman), pengelompokan tautan terkait bergaya gradasi halus, serta penggunaan **panel sisi mengambang kiri bawah** (*page navigation dock*).

> **Status**: **Sudah Diimplementasikan (Front-End)**

---

## 1. Perbandingan `/profile` vs `/settings`

Sebelumnya kedua halaman menampilkan form yang tumpang tindih (`IdentityForm`, `PasswordForm`, dan `HelpCenter` muncul di **keduanya**). Berikut pembagian akhir yang lebih rapi dan bebas duplikasi:

| Fitur / Pengaturan | Sebelumnya | Lokasi Ideal Sekarang | Alasan |
| --- | --- | --- | --- |
| **Profil Utama** (Foto, Nama, Email/WA OTP, ID, Waktu Bergabung, Cabang) | Hanya `/profile` | **`/profile`** | Identitas inti akun pengguna. |
| **Spesialisasi Mentor** (`MentorTopicSection`) | Hanya `/profile` | **`/profile`** | Informasi personal & kompetensi pengajar. |
| **Data Tambahan / Identitas** (`IdentityForm`: TTL, Wali, Sekolah, Peta Lokasi, Foto Rumah) | Duplikat di `/profile` & `/settings` | **`/profile`** (`#profile-identity`) | Bagian dari identitas diri; dari `/settings` cukup disediakan pintasan tautan. |
| **Keamanan & Kata Sandi** (`PasswordForm`) | Duplikat di `/profile` & `/settings` | **`/settings?tab=password`** | Pengaturan keamanan/autentikasi adalah domain *Settings*. |
| **Pusat Bantuan** (`HelpCenter`) | Duplikat di `/profile` & `/settings` | **`/settings?tab=help`** | Dukungan & FAQ terpusat bersama pengaturan akun. |
| **PIN Dompet & Saldo** | Tautan terpisah | **`/wallet`** & **`/saldo-dan-points`** | Transaksi & PIN keuangan dipusatkan di halaman dompet. |
| **Notifikasi** | Tautan terpisah | **`/notifications`** | Feed pembaruan terpisah dengan filter *floating dock* sendiri. |

---

## 2. Susunan Baru Halaman `/profile`

Bar tab horizontal lama (`Profil Akun | Data Tambahan | Kata Sandi | Bantuan`) diganti menjadi **alur vertikal satu halaman** yang dipandu **panel navigasi mengambang kiri bawah**:

1. **`1. Profil Utama`** (`#profile-overview`) — `StudentProfileCard` + toggle opsional bagian mentor untuk non-mentor.
2. **`2. Spesialisasi Mentor`** (`#profile-mentor`) — tampil otomatis bagi mentor (atau saat dibuka).
3. **`3. Data Tambahan & Identitas`** (`#profile-identity`) — `IdentityForm`.
4. **`4. Akses Cepat & Halaman Terkait`** (`#profile-shortcuts`) — 3 kartu kelompok **gradasi lembut (*subtle tinted gradient*)**:
   - **Belajar & Pencapaian** (biru/primary): `/workspace`, `/workspace?tab=schedule`, `/achievements`.
   - **Keuangan & Transaksi** (hijau/emerald): `/wallet`, `/saldo-dan-points`, `/orders`.
   - **Pengaturan & Bantuan** (kuning/amber): `/settings?tab=password`, `/notifications`, `/settings?tab=help`.

### Panel Sisi Mengambang Kiri Bawah
- Mengikuti pola standar aplikasi (`fixed bottom-[76px] left-3 z-40 md:bottom-6 md:left-6`):
  - Menampilkan posisi bagian aktif otomatis saat *scroll* (*scroll-spy*).
  - Klik bagian untuk *smooth jump* ke `#profile-overview`, `#profile-mentor`, `#profile-identity`, atau `#profile-shortcuts`.
  - Dilengkapi pintasan bawah **Buka Pengaturan Akun** menuju `/settings`.

---

## 3. Daftar File yang Diubah / Dibuat
- `src/app/profile/page.tsx` — penataan vertikal, 3 kelompok kartu gradasi halus, serta *floating page-navigation dock* kiri bawah.
- `src/app/settings/page.tsx` — difokuskan ke **Keamanan & Kata Sandi** dan **Pusat Bantuan**, hapus duplikasi `IdentityForm`, dukung query `?tab=password|help`, dan tambah tautan gradasi halus.
- `roni-014-profile.md` — dokumentasi perubahan & tabel perbandingan `/profile` vs `/settings`.
