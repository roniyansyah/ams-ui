# Panduan Pengguna: Manajemen Sesi Ujian, Pengawas & Pelaporan CBT

Panduan operasional bagi Admin Akademik, Admin Cabang, dan Pengawas Ujian (*Proctor*) dalam menyelenggarakan asesmen terpadu CBT pada Arkanin Management System (AMS).

---

## 1. Menentukan Mode Pelaksanaan Ujian

Dalam arsitektur Arkanin, asesmen dapat dijalankan dalam 2 mode operasional:

### A. Ujian Mandiri (Self-Paced / On-Demand)
* **Karakteristik**: Cocok untuk program *online course* atau paket latihan mandiri.
* **Cara Mengaktifkan**:
  1. Masuk ke menu **Workspace > Program Builder**.
  2. Buka tab **Components**, lalu aktifkan komponen **Assessment**.
  3. Pada konfigurasi komponen, pilih paket soal dan set `delivery_mode = 'self_paced'` (tanpa mengunci jendela jadwal).
  4. Siswa bebas menekan tombol **"Mulai Ujian"** kapan pun selama masa aktif programnya belum kedaluwarsa.

### B. Ujian Serentak Terjadwal (Scheduled / Simultaneous Exam)
* **Karakteristik**: Cocok untuk TryOut Akbar, Ujian Akhir Semester, atau seleksi resmi CPNS/UTBK.
* **Cara Mengaktifkan**:
  1. Buat jadwal sesi di menu **Monitor > Assessment Sessions**.
  2. Tentukan tanggal, jam mulai, jam selesai, serta batas toleransi keterlambatan (*Late Entry Limit*).
  3. Siswa hanya dapat membuka soal jika jam ujian telah tiba dan memasukkan **Token Ujian Dinamis** dari Pengawas.

---

## 2. Langkah-Langkah Penyelenggaraan Sesi Ujian

### Langkah 1: Membuat Sesi Ruang Ujian Baru
1. Masuk ke menu **Monitor > Assessment Sessions**, lalu klik **[ + Buat Sesi Ujian ]**.
2. Isi formulir penjadwalan:
   - **Judul Sesi**: Contoh *"TryOut Akbar CPNS Gelombang 1"*.
   - **Paket Soal**: Pilih Blueprint Ujian yang telah dirancang di Master Component.
   - **Cabang & Ruangan**: Jika ujian tatap muka (offline), pilih kantor cabang dan ruangan kelas fisik. Sistem akan memvalidasi kuota agar tidak melebihi kapasitas kursi ruangan.
   - **Tipe Pengiriman**: Pilih `online`, `offline_branch`, atau `hybrid`.
   - **Waktu & Durasi**: Tentukan tanggal, jam mulai, jam selesai, dan durasi pengerjaan.
3. Klik **Simpan Sesi**.

### Langkah 2: Menugaskan Pengawas (Proctor Assignment)
1. Pada baris sesi yang telah dibuat, klik tab **Pengawas (Proctors)**.
2. Klik **[ + Tambah Pengawas ]**, cari nama tentor/staf, dan pilih perannya:
   - `Chief Proctor`: Pengawas utama pemegang kendali token dan pembatalan sesi.
   - `Assistant Proctor`: Pengawas pendamping pemantau kecurangan peserta.
   - `Technical Support`: Tim teknis penanganan kendala jaringan peserta.
3. Klik **Tugaskan**.

### Langkah 3: Mendaftarkan Roster Peserta (Roster Pre-assignment)
1. Buka tab **Roster Peserta**.
2. Klik **[ Bulk Roster dari Program ]**.
3. Pilih Program atau Batch yang akan diikutsertakan. Sistem otomatis mendaftarkan seluruh siswa yang memiliki hak akses aktif (`ACTIVE`) dan mengalokasikan nomor meja jika diselenggarakan secara offline.

### Langkah 4: Operasional Hari Ujian (Hari H)
1. Siswa yang membuka portal ujian pada jam pelaksanaan akan masuk ke **Waiting Room** (layar tunggu).
2. Pengawas membuka dasbor sesi di admin dan mengklik tombol **[ Rilis Token Ujian ]**.
3. Sistem menghasilkan kode acak 6-karakter (misal: `ARK789`).
4. Pengawas membagikan token tersebut kepada peserta (di layar proyektor ruang kelas atau chat webinar).
5. Peserta menginput token untuk melakukan check-in dan serentak memulai pengerjaan.

---

## 3. Pencetakan Dokumen Resmi Ujian

AMS menyediakan ekspor dokumen berstandar resmi tanpa membutuhkan instalasi software tambahan:

### 1. Cetak Kartu Peserta Ujian
* Klik ikon **Kartu Peserta** pada baris peserta di daftar roster.
* Halaman HTML siap cetak akan terbuka di tab baru.
* Klik tombol **🖨️ Cetak Kartu Peserta** atau gunakan pintasan `Ctrl + P` untuk mencetak ke printer atau menyimpannya sebagai file PDF.

### 2. Cetak Berita Acara Pelaksanaan Ujian
* Pasca ujian selesai, Pengawas Utama mengklik tombol **[ Berita Acara Ujian ]**.
* Dokumen otomatis memuat statistik kehadiran resmi, nama seluruh pengawas, dan catatan kejadian.
* Klik **🖨️ Cetak Berita Acara**, lalu bubuhkan tanda tangan fisik atau stempel basah cabang.

### 3. Ekspor Rekapitulasi Nilai ke Excel
* Masuk ke menu **Monitor > Assessment Results**.
* Klik tombol **[ Ekspor CSV ]**.
* File CSV siap olah akan langsung terunduh secara instan dan dapat dibuka langsung pada Microsoft Excel.

---

## 4. Penanganan Butir Soal Cacat (Anulir / Drop Question)

Jika pasca ujian tim akademik mendapati adanya soal yang cacat atau berdaya beda negatif pada menu **Monitor > Assessment Analysis**:
1. Klik butir soal yang bermasalah pada tabel analisis.
2. Klik tombol **[ Anulir / Drop Soal ]**.
3. Pilih kebijakan rekalkulasi nilai:
   - **Exclude (Keluarkan Soal)**: Butir soal tidak dihitung; nilai total peserta dihitung dari sisa soal yang valid.
   - **Bonus Credit (Skor Penuh)**: Seluruh peserta yang telah mengikuti ujian otomatis dianggap benar dan memperoleh poin penuh.
4. Tuliskan alasan pembatalan pada kolom catatan, lalu klik **Konfirmasi Anulir**.
5. Sistem secara otomatis merevisi skor seluruh peserta secara instan dan mencatat log audit ke sistem.
