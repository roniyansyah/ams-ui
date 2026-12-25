# Panduan Pengguna Admin — Enrollment Access & Sertifikat

Panduan penggunaan menu **Enrollment Manager**, **Certificate Template**, dan **Certificate Validation**.

---

## 1. Enrollment Manager (`admin://view/enrollments`)
1. Buka **Workspace > Enrollment**.
2. Untuk memberikan akses program manual tanpa checkout, klik **Berikan Akses (Grant)**, pilih **Siswa** dan **Program**, tentukan tanggal berakhir (opsional), lalu isi alasan pemberian akses.
3. Pada baris siswa di tabel:
   - Klik **Suspend** untuk membekukan akses sementara, atau **Restore** untuk mengaktifkan kembali.
   - Klik **Extend** untuk memperpanjang masa aktif program.
   - Klik **Revoke** untuk mencabut akses permanen.
   - Pada siswa dengan skema cicilan, gunakan **Bayar** atau **Bypass** langsung pada termin terkait.

---

## 2. Certificate Template (`admin://view/component-certificates`)
1. Buka **Component > Certificate**.
2. Klik **Buat Template**, isi nama template, pilih program target (atau **Global** untuk semua program), dan tentukan prefix nomor seri (contoh: `ARK/UTBK`).
3. Atur **Min. Skor CBT** dan **Min. Presensi (%)** sebagai syarat kelulusan.
4. Aktifkan sakelar **Wajib Validasi Admin Manual** jika klaim siswa harus melewati antrean persetujuan admin terlebih dahulu.

---

## 3. Certificate Validation (`admin://view/monitor-certificate-validation`)
1. Buka **Monitor > Certificate Validation**.
2. Filter status **Pending Approval** untuk meninjau sertifikat yang baru diklaim siswa.
3. Periksa skor CBT dan tingkat kehadiran pada kolom **Nilai CBT / Presensi**, lalu klik **Setujui** agar sertifikat sah di portal siswa dan lolos verifikasi publik (`/certificates/verify/{serial}`).
4. Gunakan **Terbitkan Manual** untuk menerbitkan sertifikat langsung bagi siswa tertentu, atau **Revoke / Restore** bila diperlukan peninjauan ulang keabsahan sertifikat.
