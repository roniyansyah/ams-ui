# Panduan Pengguna: Assessment Tools (Context Bank & Question Bank)

Modul **Assessment Tools** *(sebelumnya Master Assessment)* adalah Layer 1 sistem CBT Arkanin untuk mengelola wacana stimulus (**Context Bank**) dan bank soal 7 format (**Question Bank**). Dokumentasi teknis lengkap tersedia pada **`/roni-024-admin-assessment-tools.md`**.

## 1. Context Bank (`admin://view/assessment-contexts`)
- **Statistik**: pantau **Total Context**, **Belum Berelasi**, dan **Total Topic Context**.
- **Kelola Topic Context**: klik tombol *Kelola Topic Context* di bagian atas untuk menambah, mengubah, menyimpan, atau menghapus topic yang tidak sedang dipakai.
- **Buat / Ubah Wacana**: isi Judul, Topic Context, Type Context, URL Media atau Upload Media (tersimpan di *Media Library*), dan tulis isi wacana menggunakan mode **Visual** atau **Code** dengan dukungan Markdown dan rumus LaTeX (`$...$`, `$$...$$`).
- **Aksi Cepat**: klik kartu atau ikon *Lihat Detail* untuk melihat wacana beserta tabel soal terkait (klik **Tag** untuk melompat ke Question Bank terfilter ke tag tersebut). Gunakan ikon **Add Question** untuk membuat soal baru yang otomatis terhubung ke wacana tersebut.
- **Tampilan**: pilih mode **Grid** atau **List**, gunakan pagination, dan akses pencarian serta filter lewat panel *floating* di kanan bawah.

## 2. Question Bank (`admin://view/assessment-questions`)
- **Statistik**: pantau **Total Question**, **Total Tag Question**, dan rincian jumlah soal pada masing-masing dari **7 Type Question**.
- **Kelola Tag Question**: dikelola terpisah dari Topic Context; tag hanya bisa dihapus jika belum dipakai soal mana pun.
- **Wizard Tambah / Ubah Soal (3 Tahap)**:
  1. **Context & Tipe Soal**: pilih wacana (boleh dilewati) dan pilih salah satu dari 7 tipe soal (`Single Choice`, `MCMA`, `True/False / Categorize`, `Fill in the Blank / Short Answer`, `Matching / Drag & Drop / Reorder`, `Hot Text / Hotspot`, `Essay / Uraian`).
  2. **Tulis Soal & Jawaban**: atur *Learning Topic*, *Question Level*, *Tag Question*, estimasi waktu, bobot skor, stem soal (Visual/Code + Markdown/LaTeX), kunci jawaban dengan editor interaktif visual, dan pembahasan opsional.
  3. **Pratinjau & Status**: uji coba tampilan soal seperti peserta ujian (**hanya isi wacana tanpa judul yang ditampilkan**), pilih status, lalu simpan.
- **Review & Poin Mentor**: tetap gunakan aksi *Ajukan Review*, *Setujui + Poin*, *Revisi*, serta *Review Massal* untuk mengontrol mutu bank soal.
