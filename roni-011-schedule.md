# Dokumentasi Rencana Perubahan Halaman `Schedule` Student di `/workspace` — `roni-011-schedule`

Dokumentasi ini merangkum rencana perombakan tab **`Schedule`** di halaman **`/workspace`** untuk **versi Student**, hasil penelusuran rute/komponen serupa yang sudah ada di proyek, kesenjangan backend/data yang perlu disiapkan, serta daftar pertanyaan klarifikasi sebelum implementasi kode dimulai.

> **Status**: **Sudah Diimplementasikan** (UI Kalender Student & Mentor, API Backend, Preferensi Warna, dan Catatan To-Do dengan 10 riwayat Undo/Redo tersimpan di database).

---

## 1. Hasil Penelusuran Rute & Komponen Serupa

Setelah menelusuri seluruh direktori `src/app/`, `src/components/`, dan `backend/`, **belum ditemukan rute halaman kalender siswa yang mirip dengan konsep ini**:

| Rute / File | Status | Keterangan |
| --- | --- | --- |
| `/schedule` atau `/calendar` atau `/workspace/schedule` | **Belum tersedia** | Tidak ada rute halaman kalender mandiri di `src/app/`. |
| Library kalender (`fullcalendar`, `react-big-calendar`, `react-day-picker`, dll.) | **Belum terpasang** | `package.json` hanya memiliki `lucide-react`, `framer-motion`, `recharts`, dan primitif Radix UI (`dialog`, `tabs`, `select`, dll.). Kalender dapat dibangun secara *native* menggunakan React + Tailwind CSS (ringan dan selaras dengan tema aplikasi). |
| `/workspace?tab=schedule` (`src/components/workspace/MentorWorkspaceView.tsx`) | **Ada (khusus Mentor)** | Saat ini tab `Schedule` di `/workspace` hanya menampilkan **jadwal mengajar & rekap honor mentor (A-Teams)** dari `GET /api/v1/mentor/schedules` dan `GET /api/v1/mentor/session-logs`, bukan kalender jadwal siswa. |
| `src/components/dashboard/MentorDashboard.tsx` | **Ada (khusus Mentor)** | Hanya berupa daftar tab sederhana (*Hari Ini*, *Lainnya*, *Permintaan Baru*), bukan tampilan kalender tabel. |
| `src/components/dashboard/ScheduleManagerModal.tsx` | **Ada (bisa dijadikan referensi)** | Modal CRUD jadwal mentor; memiliki palet **8 warna preset** (*Blueberry, Tomato, Basil, Flamingo, Banana, Tangerine, Peacock, Sage*) yang dapat diadaptasi untuk warna program di kalender Student. |
| `/workspace/accesses/[accessId]` | **Ada (terbatas 1 sesi)** | Bagian *meeting* pada Detail Program hanya menampilkan `next_session` (satu sesi terdekat per program), bukan seluruh rangkaian jadwal lintas program. |
| `src/components/admin/views/ComponentSchedules/view.tsx` | **Khusus Admin** | Manajemen konfigurasi komponen jadwal di panel admin, bukan tampilan kalender pengguna akhir. |

**Kesimpulan Penelusuran**: Halaman kalender jadwal Student dengan *filter warna per program*, *note dengan undo/redo 10 riwayat*, dan *multi-view* (`1D | 3D | W | M | List`) harus dibuat sebagai **komponen baru** (mis. `src/components/workspace/StudentScheduleView.tsx`) beserta **endpoint API baru** di `backend/routes/workspace.mjs`.

---

## 2. Rencana Fitur & Tata Letak UI (Versi Student)

### A. Area Tengah: Kalender Berbentuk Tabel
- Menampilkan **tabel kalender** utama yang memuat **angka tanggal**, **nama hari**, **bulan**, dan **tahun** (beserta navigasi periode sebelumnya/berikutnya `‹` / `›`).
- Setiap sesi/jadwal dari program yang dienroll tampil di dalam sel/slot kalender sebagai **notch/penanda berwarna** sesuai warna yang diatur pengguna pada program tersebut.
- Saat notch/sesi diklik, tampil rincian sesi (judul sesi, program, waktu, mode *Online/Offline/Hybrid*, lokasi atau tautan meeting, mentor, dan pintasan menuju Detail Program).

### B. Header Kalender — Sisi Kiri Atas (2 Tombol)
1. **`View by Program`**:
   - Membuka **popup/dialog** daftar seluruh **program yang sedang dienroll** oleh pengguna.
   - Setiap program dilengkapi:
     - **Checklist/Toggle** untuk memilih apakah jadwal program tersebut ditampilkan di kalender atau disembunyikan.
     - **Pemilih warna** (terutama berguna saat lebih dari 1 program/kalender aktif) sehingga setiap jadwal program tersebut muncul sebagai **notch** dengan warna yang sesuai di kalender.
2. **`Note` (Ikon Checklist Ring — mis. `ListChecks` / `CheckCircle2` / `ClipboardCheck`)**:
   - Membuka **jendela popup/dialog catatan mandiri** tempat *student* (maupun *mentor*) menuliskan catatan terkait jadwal mereka secara bebas.
   - Fitur yang diminta:
     - **Edit** (mode sunting / penulisan catatan)
     - **Save** (menyimpan perubahan ke database melalui API backend)
     - **Undo & Redo** dengan riwayat hingga **10 langkah (*history stack*)**
   - Status penyimpanan & indikator jumlah riwayat undo/redo ditampilkan secara ringkas agar jelas bagi pengguna.

### C. Header Kalender — Sisi Kanan Atas (3 Tombol)
1. **`Search` (Pencarian)**:
   - Mencari jadwal/sesi berdasarkan judul sesi, nama program, mentor, atau lokasi/mode.
2. **Ikon Kalender (*Hari Ini / Today*)**:
   - Mengarahkan kalender secara langsung kembali ke **tanggal hari ini**.
3. **Tombol Majemuk Mode Tampilan (`1D | 3D | W | M | List`)**:
   - Mengubah mode tampilan kalender secara instan:
     - **`1D`**: Agenda **1 hari** (fokus jam/sesi pada tanggal terpilih).
     - **`3D`**: Agenda **3 hari** berturut-turut.
     - **`W`**: Tampilan **per pekan** (7 hari).
     - **`M`**: Tampilan **per bulan** (tabel grid tanggal, hari, bulan, tahun).
     - **`List`**: Tampilan **daftar/agenda kronologis** seluruh jadwal.

---

## 3. Kondisi Data & Kebutuhan Backend Baru

Saat ini proyek menggunakan **Express 5 (`server.mjs`) dengan penyimpanan data *in-memory* ter-seed (`backend/db.mjs`)**. Berikut penyesuaian API yang dibutuhkan agar fitur bekerja penuh:

| Kebutuhan | Kondisi Saat Ini | Rencana Penambahan |
| --- | --- | --- |
| **Daftar seluruh sesi Student** | `hydrateAccess` hanya mengirim 1 `next_session` per program; belum ada endpoint lintas program untuk Student. | `GET /api/v1/workspace/schedules` — mengembalikan seluruh sesi dari `db.sessions` yang `program_id`-nya ada pada `db.programAccesses` milik pengguna (dilengkapi info program, batch, mode, lokasi, `meeting_url`, mentor). |
| **Preferensi warna & visibilitas program** | Belum tersedia di `db` maupun `workspace.mjs`. | `GET & PUT /api/v1/workspace/schedule-preferences` — menyimpan `hidden_program_ids` dan `program_colors` per `user_id`. |
| **Catatan mandiri (`Note`) + 10 riwayat Undo/Redo** | Belum ada koleksi `notes` khusus jadwal di `backend/db.mjs`. | `GET & PUT /api/v1/workspace/schedule-note` — menyimpan isi catatan mandiri per `user_id` beserta *history* (opsional hingga 10 versi) ke `db.scheduleNotes`. |
| **Data seed sesi agar kalender terlihat hidup** | `db.sessions` hanya memiliki beberapa sesi contoh. | Memastikan sesi contoh terhubung ke program enrollment siswa dan tersebar pada hari ini/beberapa hari ke depan/pekan ini agar semua mode `1D | 3D | W | M | List` langsung dapat diuji. |

> **Catatan Persistency**: Karena arsitektur aplikasi saat ini memakai *in-memory* store (`backend/db.mjs`), data catatan & preferensi warna akan tersimpan selama server berjalan melalui REST API backend (dan siap dipindahkan ke database permanen jika backend produksi dihubungkan).

---

## 4. Pertanyaan Klarifikasi Sebelum Implementasi

Mohon konfirmasi poin-poin berikut agar hasil implementasi tepat sesuai ekspektasi:

1. **Peralihan Student vs Mentor di Tab `Schedule`**:
   - Saat ini tab `Schedule` di `/workspace` menampilkan `MentorWorkspaceView` (jadwal mengajar & honor A-Teams). Jika tab ini dirombak untuk versi **Student**, bagaimana untuk pengguna yang memiliki peran **Mentor** (atau peran ganda)?
   - Opsi: (a) Tambahkan *toggle* **`Student | Mentor`** di atas tab `Schedule`, (b) Ganti tampilannya ke kalender Student dulu dan pindahkan panel honor/mengajar mentor ke tab/sub-bagian terpisah, atau (c) Selalu tampilkan kalender baru untuk semua peran dulu.
2. **Bentuk & Cakupan Fitur `Note`**:
   - Apakah catatan ini berupa **1 catatan bebas (teks)** per pengguna, atau **daftar checklist (to-do)** yang bisa dicentang per baris, atau **multi-catatan / per tanggal**?
   - Apakah **riwayat Undo/Redo (maks. 10)** cukup aktif selama jendela popup terbuka (reset setelah simpan/tutup) atau harus **ikut tersimpan ke backend** agar tetap bisa di-Undo setelah reload halaman?
   - Apakah *Save* dilakukan **manual** lewat tombol `Save` saja, atau perlu opsi *autosave*?
3. **Aturan Warna & Data Sesi Kalender**:
   - Apakah preferensi **ceklis program & warna notch** ingin disimpan di **backend** (mengikuti akun) atau cukup **`localStorage`** di browser?
   - Apakah sesi yang sudah **selesai/lampau** dan **dibatalkan** tetap ikut ditampilkan di kalender (mis. dengan tampilan agak redup/coret)?
   - Untuk program yang belum diatur warnanya (atau jika hanya ada 1 program), apakah otomatis diberi warna default (mis. warna tema utama / palet 8 warna seperti `ScheduleManagerModal`)?
4. **Perilaku `Search`, Default View Mobile, & Klik Sesi**:
   - Saat pengguna mengetik di **`Search`**, apakah tetap di mode kalender saat ini (hanya memfilter notch yang cocok) atau otomatis berpindah ke mode **`List`** agar hasil pencarian langsung mudah dibaca?
   - Apa tampilan default yang diinginkan pada **Desktop** (mis. `M` / Bulanan) dan **Mobile** (mis. `List` atau `1D` atau `M` dengan indikator titik/notch)?
   - Ketika pengguna mengklik salah satu **notch/sesi** di kalender, apakah sebaiknya membuka **modal detail sesi** (dengan tombol *Masuk Link Kelas* & *Buka Detail Program*) atau langsung navigasi ke `/workspace/accesses/[accessId]`?

---

## 5. Keputusan Final & Ringkasan Implementasi

Berdasarkan konfirmasi pengguna, berikut keputusan yang telah diimplementasikan:

1. **Tampilan Berubah Sesuai Role**:
   - **Student** (dan role non-mentor di `/workspace?tab=schedule`): menampilkan kalender jadwal belajar lintas program yang dienroll (`ScheduleCalendarView` dengan `mode="student"`). Pengaturan jadwal belajar bersama mentor tetap dilakukan di **My Programs → Detail Program → Komponen**.
   - **Mentor** (`mentor`, `mentor_utama`, `mentor_harian`): menampilkan kalender jadwal mengajar A-Teams (`MentorWorkspaceView` menyematkan `ScheduleCalendarView` dengan `mode="mentor"`), lengkap dengan tombol presensi/log sesi (`MentorSessionModal`), statistik honor, dan slip gaji digital.
2. **Catatan Mandiri (`Note`) Berupa To-Do List + 10 Riwayat di Database**:
   - Tombol ikon *checklist ring* (`ChecklistRingIcon`) membuka dialog **`ScheduleNoteDialog`** berisi daftar to-do per pengguna yang **tidak terikat tanggal**.
   - Mendukung tombol **Edit / Selesai Edit**, **Save**, **Undo**, dan **Redo**.
   - Setiap kali menekan **Save**, state baru dicatat ke database (`db.scheduleNotes`) dengan batas **10 slot riwayat ke belakang** (+ state aktif saat ini). Undo/Redo menelusuri slot riwayat tersebut dan ikut tersimpan di backend sehingga tetap tersedia setelah *reload*.
3. **Preferensi Warna & Visibilitas Tersimpan di Database**:
   - Tombol **`View by Program`** menampilkan popup seluruh program yang dienroll (atau diajar mentor) dengan **checkbox tampil/sembunyi** dan **pemilih 8 warna preset + warna kustom**.
   - Disimpan ke `db.schedulePreferences` melalui `PUT /api/v1/workspace/schedule-preferences`.
   - Sesi **lampau/selesai** tetap ditampilkan dengan indikator centang & opasitas redup; sesi **dibatalkan** ditampilkan dengan garis putus-putus merah, ikon larangan, teks coret, dan label *Dibatalkan*.
4. **Default View, Pencarian, & Popup Detail Sesi**:
   - Mode default pada **desktop maupun mobile** adalah **`M` (Bulanan)** dengan navigasi pindah bulan/periode (`‹` / `›`) dan tombol ikon kalender **Hari Ini**.
   - Mengetik pada **`Search`** secara otomatis memindahkan tampilan ke mode **`List`** agar hasil pencarian mudah dipindai.
   - Mengklik **notch sesi** maupun **sel tanggal** membuka **popup detail sesi** berisi waktu, mode (*Online/Offline/Hybrid*), lokasi, mentor, status, tautan kelas online, serta tombol **Detail Program** (Student) atau **Presensi & Log** (Mentor).

### Daftar File yang Dibuat & Diubah

| Path File | Jenis | Ringkasan |
| --- | --- | --- |
| `backend/db.mjs` | Diubah | Menambahkan seed sesi lampau, selesai, dibatalkan, dan multi-program (`id 4–9`), serta koleksi `schedulePreferences` dan `scheduleNotes` (lengkap dengan contoh awal untuk akun Student). |
| `backend/routes/workspace.mjs` | Diubah | Menambahkan `GET /workspace/schedules`, `GET/PUT /workspace/schedule-preferences`, `GET/PUT /workspace/schedule-note` (10 slot history Undo/Redo), serta memperkaya `GET /mentor/schedules` dengan filter mentor, `is_logged`, `is_past`, `is_cancelled`, `is_completed`. |
| `src/types/workspace.ts` | Diubah | Menambahkan tipe `ScheduleProgramFilter`, `ScheduleCalendarSession`, `SchedulePreferences`, `StudentSchedulesResponse`, `ScheduleNoteItem`, dan `ScheduleNotePayload`. |
| `src/lib/api.ts` | Diubah | Menambahkan method `apiClient.workspace.schedules`, `getSchedulePreferences`, `saveSchedulePreferences`, `getScheduleNote`, dan `updateScheduleNote`. |
| `src/components/workspace/ScheduleNoteDialog.tsx` | Baru | Komponen `ChecklistRingIcon` dan popup to-do list mandiri dengan **Edit**, **Save**, **Undo**, dan **Redo** (10 riwayat DB). |
| `src/components/workspace/ScheduleCalendarView.tsx` | Baru | Komponen kalender responsif (`1D | 3D | W | M | List`, default `M`) dengan `View by Program`, `Note`, `Search` (auto-`List`), tombol *Today*, penanda lampau/dibatalkan, dan popup detail sesi. |
| `src/components/workspace/MentorWorkspaceView.tsx` | Diubah | Mengganti daftar kartu statis dengan `ScheduleCalendarView` (`mode="mentor"`) sembari mempertahankan statistik saldo honor & slip gaji digital. |
| `src/app/workspace/page.tsx` | Diubah | Mengatur rendering tab `Schedule` sesuai role (**Student** vs **Mentor**) beserta judul/deskripsi header dinamis. |
| `roni-011-schedule.md` | Diubah | Memperbarui status menjadi selesai diimplementasikan beserta daftar file dan keputusan final. |

---

## 6. Perombakan Header Kalender, Panah Samping, Pemilih Bulan/Tahun, `Teaching Available Time`, & Lini Masa Jam

1. **Tata Letak Header Lebih Rapi**:
   - **Desktop**: satu baris bersih — kiri (`View by Program`, `Note`, dan khusus Mentor `Teaching Available Time`), tengah (tombol **pemilih Bulan & Tahun**), kanan (`Search`, tombol `Hari Ini`, dan `1D | 3D | W | M | List`).
   - **Mobile**: dua baris simetris tanpa tombol yatim atau tumpang tindih.
2. **Panah Kiri & Kanan Menyatu di Tepi Kalender**:
   - Tombol geser periode (`‹` dan `›`) dipindahkan dari header menjadi **rail samping terpadu** di tepi kiri dan kanan badan kalender untuk menggeser bulan (`M`/`List`), pekan (`W`), 3 hari (`3D`), atau hari (`1D`).
3. **Pemilih Bulan & Tahun Interaktif**:
   - Mengklik label bulan & tahun di header membuka popover **pemilih tahun** (`‹`/`›` + dropdown tahun) dan **grid 12 bulan (`Jan`–`Des`)** lengkap dengan pintasan *Bulan ini*.
4. **`Teaching Available Time` (Khusus Mentor — Ikon Obeng Bersilang)**:
   - Terhubung ke koleksi backend yang sama dengan panel Admin (`db.availableTimes`) melalui endpoint baru: `GET`, `POST` (satuan & generate berulang), `PATCH`, dan `DELETE /api/v1/mentor/available-times`.
   - **Isian saat ini**: Topik/Mata Pelajaran, Tanggal / Rentang Tanggal & Hari (`Sen`–`Min`), Jam Mulai–Selesai (plus Durasi & Jeda untuk mode berulang), Mode Mengajar (`ONLINE`/`OFFLINE`/`HYBRID`), Cabang & Ruangan Fisik, Lokasi/Tautan, Kapasitas Siswa per Slot, Catatan Persiapan, serta status (`available`/`blocked`/`booked`).
   - **Saran isian tambahan yang dapat dipertimbangkan**:
     - *Batas waktu pemesanan minimum (booking cut-off)*, mis. H-1 atau 2 jam sebelum sesi.
     - *Pengaitan ke Program / Batch tertentu* agar slot hanya muncul ke siswa yang berhak.
     - *Pengecualian tanggal libur / cuti* saat melakukan generate berulang.
     - *Jenis sesi* (privat 1-on-1 vs klinik kelompok vs konsultasi).
     - *Opsi konfirmasi manual oleh mentor* atau *auto-approve*.
5. **Tampilan `List` (dan `1D`) dengan Lini Masa Vertikal Berbasis Jam**:
   - Sisi kiri menampilkan kolom jam (`08:00`, `09:00`, dst. otomatis menyesuaikan rentang sesi hari tersebut), dihubungkan oleh garis poros vertikal dan titik node sesuai warna program (atau titik merah untuk sesi *Dibatalkan*).

### File Baru / Diubah pada Pembaruan Ini
- `backend/routes/workspace.mjs` — endpoint self-service `/mentor/available-times`.
- `src/lib/api.ts` — client `apiClient.mentor.availableTimes`.
- `src/components/workspace/TeachingAvailableTimeDialog.tsx` — komponen baru `CrossedToolsIcon` & dialog `Teaching Available Time`.
- `src/components/workspace/ScheduleCalendarView.tsx` — header ulang, rail panah kiri/kanan, popover bulan & tahun, tombol `Teaching Available Time`, serta lini masa jam vertikal di tampilan `List` & `1D`.

---

## 7. Pemisahan Fitur Keuangan ke `/wallet`, Saldo Terpadu `TopBar`, & Konsolidasi `/dashboard`

Berdasarkan konfirmasi pengguna, dilakukan penyesuaian batas tanggung jawab antarhalaman:

1. **Saldo Terpadu di Bar Atas (`TopBar`)**:
   - Memperbaiki `src/components/layout/TopBar.tsx` agar membaca `total_balance` (gabungan `student_wallet.balance + mentor_wallet.balance`) dari `/api/v1/wallet/me`, bukan hanya `student_wallet.balance`. Dengan demikian honor mengajar mentor dan saldo siswa tampil dalam **satu jalur saldo**.
2. **Tab `Schedule` Murni untuk Penjadwalan & Presensi**:
   - Seluruh elemen keuangan dikeluarkan dari **`MentorWorkspaceView.tsx`** (*Saldo Honor Tersedia*, tombol *Tarik Saldo di Dompet*, *Rekapitulasi Honor & Slip Gaji Digital*, dan dialog Slip Gaji Digital) serta dari **`MentorSessionModal.tsx`** (tarif per jam & estimasi honor).
   - Tombol penguncian di modal sesi diubah menjadi **“Selesaikan & Kunci Presensi”**. Proses pencatatan honor ke dompet terpadu tetap berjalan otomatis di sisi backend saat presensi dikunci.
3. **Pemindahan Rekapitulasi Honor & Slip Gaji Digital ke `/wallet`**:
   - Membuat komponen **`src/components/wallet/MentorHonorSection.tsx`** dan memasangnya di `/wallet` khusus untuk pengguna berperan **Mentor** (`isMentor`).
   - Endpoint `GET /api/v1/mentor/session-logs` dan `GET /api/v1/mentor/payslips/:id` diperkaya dengan `payslip_number`, `program_name`, `student_count`, `total_honor`, `mentor`, `session`, dan `payment`.
4. **Penghapusan `MentorDashboard` & Pengalihan `/dashboard` ke `/workspace`**:
   - `src/app/dashboard/page.tsx` kini mengarahkan seluruh pengguna non-admin (baik **Student** maupun **Mentor**) langsung ke **`/workspace`** (Admin tetap ke `/admin`).
   - Statistik non-keuangan mentor (*Jadwal Hari Ini*, *Jadwal Mendatang*, *Sesi Terselesaikan*, dan *Total Jam Mengajar*) dikonsolidasikan ke bagian ringkas di atas kalender `MentorWorkspaceView.tsx`.
   - File `src/components/dashboard/MentorDashboard.tsx` dihapus.
5. **Panel Kiri Bawah Floating di `Schedule` (Ditunda)**:
   - Sesuai permintaan pengguna, **panel navigasi mengambang kiri bawah** khusus halaman `Schedule` **belum diimplementasikan** dan masih menunggu diskusi struktur bagian/navigasi yang diinginkan.
