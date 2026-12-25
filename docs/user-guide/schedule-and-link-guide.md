# User Guide: Manajemen Jadwal Mentor, Presensi QR/PIN, External Link & Evaluasi Sesi

Panduan operasional ini ditujukan bagi Admin Cabang, Admin Program, dan Mentor dalam mengoperasikan 4 modul terintegrasi di panel Admin AMS dengan antarmuka **Minimalist Editorial UI**.

---

## 1. Schedule Tool > Available Time (`admin://view/schedule-available-time`)

1. Buka menu **Schedule > Available Time**.
2. Klik tombol **Generate Bulk Slots** di kanan atas untuk membuka generator jadwal mentor massal.
3. Pilih **Mentor**, isi **Topik Keilmuan**, pilih **Cabang** (dan **Ruangan Fisik** apabila kelas tatap muka). Sistem otomatis menyaring ruangan yang berada pada cabang yang sama.
4. Tentukan rentang tanggal (**Start Date** s/d **End Date**), klik hari mengajar (**Sen..Min**), masukkan jam mulai & selesai, durasi per sesi, dan jeda antar sesi.
5. Klik **Generate Slots**. Sistem otomatis memecah slot dan melewati waktu yang bentrok.
6. Pada tabel daftar slot, admin dapat memblokir/membuka ketersediaan slot dengan tombol **Blokir / Buka**.

---

## 2. Component Tool > Schedule Component (`admin://view/component-schedules`)

### Tab 1: Template Komponen Jadwal
- Klik **Buat Template Jadwal** untuk mendefinisikan aturan dasar bimbingan:
  - **Mode Sesi**: *Offline On-Site (Cabang)*, *Online Live Meeting*, atau *Hybrid*.
  - **Min. Kehadiran (%)**: Standar kelulusan wajib (default **80%**).
  - **Aturan Reschedule**: Batas minimal **24 jam (H-1)** sebelum sesi dan maksimal **1x** reschedule mandiri.
  - **Presensi Aktif**: Aktifkan Dynamic QR Check-In dan 6-Digit PIN Check-In.

### Tab 2: Instance Sesi Kelas & Presensi QR/PIN
1. Klik **Jadwalkan Sesi Kelas**, pilih mentor, cabang, ruangan (disaring otomatis berdasarkan cabang yang sama), link virtual (jika online), serta waktu mulai dan selesai.
2. Ketika sesi akan dimulai, klik tombol **Buka Sesi** pada baris jadwal.
3. Sistem akan menampilkan modal berisi **Dynamic QR Matrix SVG** dan **6-Digit Check-In PIN**. Siswa dapat melakukan check-in dengan memindai QR atau memasukkan PIN tersebut.
4. Untuk penjadwalan ulang mendadak, klik **Reschedule**. Secara otomatis sistem memblokir permohonan jika $< 24\text{ jam}$ atau sudah melebihi batas $1\times$, namun admin dapat mengaktifkan toggle **Admin Discretionary Override** pada kondisi darurat.

---

## 3. Component Tool > External Link (`admin://view/component-links`)

1. Buka **Component > Link** (`admin://view/component-links`).
2. Klik **Tambah Link Baru** dan masukkan **Judul Resource Link**, **URL Tujuan** (Google Drive tugas, repository GitHub, atau link meeting cadangan), serta opsional **Program Terkait**.
3. Aktifkan saklar **Kunci jika Cicilan Menunggak** apabila tautan tersebut hanya boleh dibuka oleh peserta yang cicilannya lancar/lunas.

---

## 4. Monitor > Schedule Evaluation (`admin://view/monitor-schedule-evaluations`)

1. Buka **Monitor > Schedule Evaluation** untuk memantau ringkasan kehadiran keseluruhan (`%`), jumlah sesi selesai, dan rata-rata skor kepuasan mentor (skala `1–10`).
2. Pada tiap kartu sesi kelas:
   - Klik **Dokumentasi Sesi** untuk mengunggah foto kelas (tersimpan ke Cloudflare R2/Storage) atau URL foto, menambahkan catatan mentor, dan menandai sesi selesai (*Completed*).
   - Klik **Presensi Manual** apabila perlu melakukan koreksi kehadiran (*Hadir*, *Izin*, *Sakit*, *Rescheduled*, *Alpa*) disertai alasan wajib.
   - Klik **Input Evaluasi 2 Arah** untuk mencatat rating kepuasan siswa (skala `1–10`), 4 sub-kriteria Likert (*Kedisiplinan*, *Penyampaian Materi*, *Penguasaan*, *Komunikasi* skala `1–5`), ulasan siswa, serta catatan evaluasi dari mentor untuk siswa.
