# Dokumentasi Pembaruan Halaman Notifikasi — `roni-013-notifications`

Dokumentasi ini mencatat penyesuaian tampilan halaman **`/notifications`** agar seragam dengan pola **panel sisi mengambang kiri bawah (*floating icon dock*)** yang digunakan di **`/programs`** dan **`/orders`**.

> **Status**: **Sudah Diimplementasikan (Front-End)**

---

## 1. Perubahan Utama UI & Interaksi

1. **Menghapus Bar Tab Horizontal**:
   - Bar tab horizontal lama (*Semua | Akademik | Transaksi | Promo*) digantikan dengan daftar notifikasi bersih dalam wadah bergaris halus (*hairline border*) serta **ringkasan chip filter aktif** yang hanya muncul saat ada pencarian/filter berjalan.
2. **Panel Sisi Mengambang Kiri Bawah (`fixed bottom-[76px] left-3 z-40 md:bottom-6 md:left-6`)**:
   - Mengikuti pola ikon vertikal 3 tombol dari `/programs` dan `/orders` (lengkap dengan label hover di desktop, backdrop di mobile, serta penutupan otomatis lewat klik luar atau tombol `Escape`):
     - **Panel A — `Cari` (Biru/Primary, ikon `Search`)**: pencarian kata kunci berdasarkan judul, isi pesan, atau kategori.
     - **Panel B — `Kategori` (Indigo, ikon `Layers`)**: *Semua Notifikasi*, *Akademik & Jadwal*, *Transaksi & Escrow*, dan *Promo & Pengumuman* beserta jumlah item tiap kategori.
     - **Panel C — `Status` (Amber, ikon `ListFilter`)**: *Semua Status*, *Belum Dibaca*, *Sudah Dibaca*, serta tombol cepat **Tandai Semua Dibaca**.
3. **Aksi Per Item**:
   - Indikator titik belum dibaca, tombol **Tandai sudah/belum dibaca** per item, dan tautan **Buka Detail →** yang otomatis menandai notifikasi sebagai telah dibaca saat diklik.

---

## 2. Daftar File yang Diubah / Dibuat
- `src/app/notifications/page.tsx` — perombakan halaman dengan panel mengambang kiri bawah 3 ikon (`Cari`, `Kategori`, `Status`).
- `roni-013-notifications.md` — dokumentasi perubahan ini.

---

## 3. Catatan Kontrak API (Kesiapan Backend / Laravel)

Saat dihubungkan ke backend produksi (Laravel Sanctum), halaman ini dapat langsung memetakan 3 endpoint standar:
- `GET /api/v1/notifications?search=&category=&read_status=` — daftar notifikasi + `unread_count` & jumlah per kategori.
- `PATCH /api/v1/notifications/{id}/read` — toggle/tandai satu notifikasi telah dibaca.
- `POST /api/v1/notifications/read-all` — tandai seluruh notifikasi milik pengguna sebagai telah dibaca.
