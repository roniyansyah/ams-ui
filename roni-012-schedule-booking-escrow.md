# Dokumentasi Arsitektur Booking Jadwal, Kuota Cicilan, Escrow, & Mediasi Admin — `roni-012-schedule-booking-escrow`

Dokumentasi ini merancang alur **penjadwalan tiga pihak (`Student ↔ Admin ↔ Mentor`)** yang menghubungkan **kuota pertemuan dari komponen `schedule`**, **pembukaan kuota bertahap berbasis cicilan**, **skema *escrow* (hold saldo)**, serta **wajib persetujuan Admin** pada dua skenario booking.

> **Status**: **Rancangan Disepakati — Siap Diimplementasikan**

---

## 1. Aset Eksisting yang Langsung Dipakai Ulang

Berdasarkan penelusuran codebase, fondasi utama sudah tersedia di backend & panel Admin sehingga tidak perlu dibangun dari nol:

| Aset Eksisting | Lokasi | Peran dalam Alur Baru |
| --- | --- | --- |
| `db.installmentTrackers` + API bypass/mark-paid | `backend/db.mjs`, `backend/routes/admin.mjs`, `src/components/admin/views/Enrollments/view.tsx` | Diperluas dengan kolom **`session_quota_unlock`** per termin (jumlah pertemuan yang terbuka saat termin lunas/di-bypass). |
| `db.walletHolds` + `wallets.pending_balance` | `backend/db.mjs`, `backend/routes/admin.mjs`, `src/components/admin/views/FinanceHolds/view.tsx` | Dipakai untuk mekanisme **escrow/hold saldo *student*** saat mengajukan booking dan pelepasan/pencairan otomatis. |
| `db.availableTimes` | `backend/db.mjs`, `TeachingAvailableTimeDialog.tsx`, `ScheduleAvailableTime/view.tsx` | Diperluas dengan **rentang fee/honor mentor** (`fee_min`, `fee_max`, `fee_unit`) untuk Skenario B. |
| `db.sessions`, `db.attendances`, `db.mentorSessionLogs` | `backend/routes/workspace.mjs`, `MentorSessionModal.tsx` | Tujuan akhir saat booking resmi *approved*; presensi terkunci memicu pencairan honor dari *escrow* ke wallet terpadu mentor. |

---

## 2. Aturan Inti yang Sudah Disepakati

1. **Admin Wajib Approve**:
   - Baik Skenario A (*Student-initiated*) maupun Skenario B (*Mentor-initiated*) **wajib melewati persetujuan Admin** sebelum status jadwal menjadi *confirmed/booked* di kalender.
2. **Escrow / Hold Saldo Otomatis**:
   - Saat *student* mengajukan jadwal atau memilih slot + mengajukan biaya, nominal `offered_fee` **langsung dipotong dari saldo tersedia (`student_wallet.balance`) dan ditahan di `pending_balance`** dengan catatan `db.walletHolds` (`status: 'held'`, referensi `booking_request_id`).
   - Jika pengajuan **ditolak / dibatalkan / kedaluwarsa** → hold dilepas (`status: 'released'`) dan saldo kembali penuh ke `student_wallet.balance`.
   - Jika pengajuan **disetujui Admin & Mentor** → hold tetap terkunci selama menunggu kelas berlangsung.
   - Saat **presensi sesi selesai & dikunci** (`complete-and-log`) → hold diselesaikan (`status: 'settled'`/`'forfeited'` dari sisi escrow), **honor final (`mentor_fee`)** dikreditkan ke saldo terpadu mentor, dan selisih margin (jika ada) dicatat sebagai pendapatan platform.
3. **Kuota Pertemuan Berbasis Komponen Schedule + Cicilan Fleksibel**:
   - Saat *enrollment* aktif pada program yang memiliki komponen `schedule`, sistem membuat ringkasan kuota sesuai `total_sessions` pada komponen tersebut (mis. **12 pertemuan**).
   - Secara *default*, sistem membagi kuota secara **proporsional** terhadap jumlah termin cicilan (mis. 12 sesi / 2 termin = 6 + 6).
   - **Admin dapat menimpa (*override*)** pembagian kuota per termin (contoh: cicilan 2x untuk 12 pertemuan → Termin 1 membuka **5 sesi**, Termin 2 membuka **7 sesi**). Total jumlah `unlocked_quota` seluruh termin harus sama dengan `total_sessions`.
   - Jika *student* melakukan *full paid* (lunas sekaligus), seluruh `total_sessions` langsung terbuka.

---

## 3. Dua Skenario Booking & *State Machine*

### Skenario A — *Student-Initiated* (Student Mengajukan Jadwal)
1. **Student** memilih program dengan sisa kuota terbuka (`unlocked - used - reserved > 0`).
2. Student memilih **hari, jam, durasi, mode (`ONLINE`/`OFFLINE`/`HYBRID`)**, preferensi mentor (opsional), dan **nilai biaya/fee yang diajukan** (sesuai saldo tersedia).
3. Sistem memvalidasi saldo & kuota → menahan saldo (*hold escrow*) + memesan 1 slot kuota sementara (`reserved`).
4. Status: **`PENDING_ADMIN_REVIEW`**.
5. **Admin** meninjau pengajuan: dapat menetapkan mentor (jika belum dipilih), menyesuaikan **honor final mentor (`mentor_fee`)** vs **biaya student (`student_fee`)**, lalu **Approve** (teruskan ke Mentor) atau **Reject** (hold & kuota kembali).
6. Status: **`PENDING_MENTOR_CONFIRMATION`** → muncul di inbox/tab Pengajuan Mentor beserta nilai **honor mentor**.
7. **Mentor** menekan **Setuju** (atau Tolak):
   - Setuju → status **`BOOKED`**, otomatis membuat record **`db.sessions`** yang tampil di kalender Student & Mentor.
   - Tolak → status **`REJECTED_BY_MENTOR`**, hold saldo & kuota dikembalikan otomatis (atau opsional kembali ke antrean Admin untuk dialihkan ke mentor lain).

### Skenario B — *Mentor-Initiated* (Mentor Membuka Slot + Rentang Fee)
1. **Mentor** membuat slot di **`Teaching Available Time`** dengan tambahan:
   - **`fee_min`** & **`fee_max`** (rentang fee/honor yang diharapkan per sesi/jam).
   - **`fee_unit`**: `PER_SESSION` | `PER_HOUR`.
   - Opsional: **mapel / program terkait** & kapasitas siswa.
2. **Student** menelusuri daftar slot tersedia (filter mapel, program, hari/jam, rentang harga) menggunakan sisa kuota terbukanya.
3. Student memilih slot mentor lalu **mengajukan biaya (`offered_fee`)** sesuai saldo wallet yang tersedia (validasi saldo ≥ `offered_fee`).
4. Sistem menahan saldo (*hold escrow*) + menahan 1 kuota sementara (`reserved`).
5. Status: **`PENDING_ADMIN_REVIEW`**.
6. **Admin** meninjau kecocokan biaya student terhadap rentang fee mentor & margin platform:
   - **Approve** (tentukan `mentor_fee` final) → masuk ke **`PENDING_MENTOR_CONFIRMATION`** (atau jika Admin & Mentor sepakat nominal dalam rentang, tetap dikonfirmasi Mentor agar slot resmi terkunci).
   - **Reject** → hold saldo & kuota dikembalikan otomatis ke student.
7. **Mentor** mengonfirmasi → status **`BOOKED`**, slot `availableTimes.slot_status` berubah menjadi `booked`, dan record **`db.sessions`** otomatis dibuat di kalender Student & Mentor.

---

## 4. Perluasan Struktur Data (Backend)

1. **`db.installmentTrackers`** (tambahan field):
   - `session_quota_unlock: number` (default proporsional, dapat di-edit Admin per termin).
2. **`db.availableTimes`** (tambahan field):
   - `fee_min: number | null`
   - `fee_max: number | null`
   - `fee_unit: 'PER_SESSION' | 'PER_HOUR'`
   - `program_id?: number | null`
   - `subject?: string`
3. **`db.bookingRequests`** *(koleksi baru)*:
   - `id`, `source_flow: 'STUDENT_REQUEST' | 'MENTOR_SLOT'`
   - `program_access_id`, `program_id`, `component_id`
   - `student_user_id`, `mentor_id`, `available_time_id | null`
   - `requested_date`, `start_time`, `end_time`, `mode`, `location`, `topic`
   - `student_offered_fee`, `admin_approved_student_fee`, `mentor_fee`, `platform_margin`
   - `wallet_hold_id` (relasi ke `db.walletHolds`)
   - `session_id` (terisi saat status `BOOKED`)
   - `status`: `'PENDING_ADMIN_REVIEW' | 'PENDING_MENTOR_CONFIRMATION' | 'BOOKED' | 'COMPLETED' | 'REJECTED_BY_ADMIN' | 'REJECTED_BY_MENTOR' | 'CANCELLED'`
   - `admin_note`, `mentor_note`, `student_note`
   - `approved_by_admin_id`, `admin_reviewed_at`, `mentor_responded_at`, `created_at`, `updated_at`
4. **`db.walletHolds`** (tambahan field relasi opsional):
   - `booking_request_id?: number | null`
   - `hold_type?: 'MANUAL' | 'BOOKING_ESCROW'`
   - Status tambahan: `'settled'` (saat dicairkan ke honor mentor).

---

## 5. Rencana Endpoint API

| Aktor | Method & Path | Fungsi |
| --- | --- | --- |
| **Student** | `GET /api/v1/workspace/schedule-quotas` | Daftar kuota pertemuan per enrollment (total, terbuka dari cicilan, terpakai, sedang diajukan, sisa). |
| **Student** | `GET /api/v1/workspace/available-mentor-slots` | Menjelajahi slot `available` milik mentor lengkap dengan filter mapel/program/hari/rentang fee. |
| **Student** | `POST /api/v1/workspace/booking-requests` | Mengajukan booking Skenario A atau Skenario B (otomatis *hold escrow* & reserve kuota). |
| **Student** | `GET /api/v1/workspace/booking-requests` | Melihat daftar & status pengajuan booking milik student. |
| **Student** | `POST /api/v1/workspace/booking-requests/:id/cancel` | Membatalkan pengajuan selama belum `BOOKED` (melepas *hold escrow* & kuota). |
| **Mentor** | `GET /api/v1/mentor/booking-requests` | Daftar pengajuan masuk (`PENDING_MENTOR_CONFIRMATION`) lengkap dengan nilai **honor mentor**. |
| **Mentor** | `POST /api/v1/mentor/booking-requests/:id/respond` | `approve` (ubah menjadi `BOOKED` & buat sesi kalender) atau `reject` (lepas hold/kuota atau kembalikan ke Admin). |
| **Admin** | `GET /api/v1/admin/booking-requests` | Antrean wajib approval Admin (Skenario A & B) dengan filter status. |
| **Admin** | `POST /api/v1/admin/booking-requests/:id/review` | `approve` (tetapkan mentor & `mentor_fee` / `student_fee` + margin) atau `reject` (lepas hold saldo & kuota). |
| **Admin** | `PATCH /api/v1/admin/enrollments/:accessId/installment-quotas` | Mengatur override jumlah pertemuan yang terbuka per termin cicilan (mis. 5 + 7 dari 12 sesi). |

---

## 6. Rencana Antarmuka & Kaitan dengan Panel Kiri Bawah `Schedule`

Desain alur ini juga langsung cocok menjadi struktur **panel navigasi kiri bawah (`Schedule`)** yang sebelumnya masih kita diskusikan:
- **Student**: `Kalender` · `Kuota & Ajukan Jadwal` (Skenario A) · `Cari Slot Mentor` (Skenario B) · `Pengajuan Saya`
- **Mentor**: `Kalender Mengajar` · `Pengajuan Masuk` (beserta nilai fee) · `Teaching Available Time` (plus rentang fee)
- **Admin**: Antrean **Approval Booking & Mediasi Fee** + editor **Kuota per Termin Cicilan** di halaman *Enrollments*.

---

## 7. Status Implementasi Front-End & Backend Referensi

Seluruh antarmuka **front-end** dan endpoint backend referensi (in-memory service layer `backend/services/bookingService.mjs`) **sudah diimplementasikan dan terhubung penuh**:

- **Student (`/workspace?tab=schedule` — seluruh bagian tampil vertikal, navigasi via panel kiri bawah mengambang)**:
  - `1. Kalender Jadwal` (`ScheduleCalendarView`)
  - `2. Kuota & Ajukan Jadwal` — *Skenario A* (`ScheduleQuotaAndRequestPanel`)
  - `3. Cari Slot Mentor` — *Skenario B* (`BrowseMentorSlotsPanel`)
  - `4. Pengajuan & Escrow` — *Riwayat Status, Escrow Hold, & Batal* (`StudentBookingRequestsPanel`)
- **Mentor (`/workspace?tab=schedule` — seluruh bagian tampil vertikal, navigasi via panel kiri bawah mengambang)**:
  - `1. Kalender Mengajar` (`ScheduleCalendarView`)
  - `2. Pengajuan Masuk` — *Inbox Persetujuan Booking dari Admin beserta Honor Final* (`MentorBookingInboxPanel`)
  - Pintasan di panel navigasi: **`Atur Teaching Available Time`** (`TeachingAvailableTimeDialog`, lengkap dengan **Honor Min, Honor Max, dan Satuan Per Sesi / Per Jam**)
- **Admin**:
  - Menu **`Mentor & Jadwal → Persetujuan Booking`** (`src/components/admin/views/BookingApprovals/view.tsx`) — antrean wajib approval, tetapkan mentor, atur biaya student vs honor mentor + preview margin platform, dan lepas escrow saat menolak.
  - Menu **`Enrollments`** (`src/components/admin/views/Enrollments/view.tsx`) — kolom `session_quota_unlock` per termin + modal **Atur Kuota Pertemuan per Termin** (contoh: 5 + 7 = 12 sesi).

---

## 8. Panduan Migrasi Backend ke Laravel (Production-Ready Spec)

Seluruh logika backend prototipe dipisahkan di **`backend/services/bookingService.mjs`** agar dapat dipindahkan **1:1 ke Laravel** (`app/Services/BookingService.php`).

### A. Rancangan Migrasi Database (PostgreSQL / MySQL)

1. **`installment_trackers` (alter table)**:
   ```php
   Schema::table('installment_trackers', function (Blueprint $table) {
       $table->unsignedInteger('session_quota_unlock')->nullable()->after('status');
   });
   ```
   > Jika `null`, service menghitung proporsional: `floor(total_sessions / term_count)` (sisa pembagian masuk ke termin terakhir).

2. **`available_times` (alter table)**:
   ```php
   Schema::table('available_times', function (Blueprint $table) {
       $table->foreignId('program_id')->nullable()->constrained()->nullOnDelete();
       $table->unsignedBigInteger('fee_min')->nullable();
       $table->unsignedBigInteger('fee_max')->nullable();
       $table->enum('fee_unit', ['PER_SESSION', 'PER_HOUR'])->default('PER_SESSION');
   });
   ```

3. **`wallet_holds` (alter table)**:
   ```php
   Schema::table('wallet_holds', function (Blueprint $table) {
       $table->enum('hold_type', ['MANUAL', 'BOOKING_ESCROW'])->default('MANUAL');
       $table->unsignedBigInteger('booking_request_id')->nullable()->index();
       // status enum tambahkan nilai: 'settled'
   });
   ```

4. **`booking_requests` (create table)**:
   ```php
   Schema::create('booking_requests', function (Blueprint $table) {
       $table->id();
       $table->enum('source_flow', ['STUDENT_REQUEST', 'MENTOR_SLOT']);
       $table->foreignId('program_access_id')->constrained()->cascadeOnDelete();
       $table->foreignId('program_id')->constrained()->cascadeOnDelete();
       $table->foreignId('student_user_id')->constrained('users')->cascadeOnDelete();
       $table->foreignId('mentor_id')->nullable()->constrained('mentors')->nullOnDelete();
       $table->foreignId('available_time_id')->nullable()->constrained('available_times')->nullOnDelete();
       $table->foreignId('wallet_hold_id')->nullable()->constrained('wallet_holds')->nullOnDelete();
       $table->foreignId('session_id')->nullable()->constrained('program_sessions')->nullOnDelete();
       $table->date('requested_date');
       $table->time('start_time');
       $table->time('end_time');
       $table->enum('mode', ['ONLINE', 'OFFLINE', 'HYBRID'])->default('ONLINE');
       $table->string('location')->nullable();
       $table->string('topic');
       $table->unsignedBigInteger('student_offered_fee');
       $table->unsignedBigInteger('admin_approved_student_fee')->nullable();
       $table->unsignedBigInteger('mentor_fee')->nullable();
       $table->bigInteger('platform_margin')->nullable();
       $table->enum('status', [
           'PENDING_ADMIN_REVIEW',
           'PENDING_MENTOR_CONFIRMATION',
           'BOOKED',
           'COMPLETED',
           'REJECTED_BY_ADMIN',
           'REJECTED_BY_MENTOR',
           'CANCELLED',
       ])->default('PENDING_ADMIN_REVIEW')->index();
       $table->text('student_note')->nullable();
       $table->text('admin_note')->nullable();
       $table->text('mentor_note')->nullable();
       $table->foreignId('approved_by_admin_id')->nullable()->constrained('users')->nullOnDelete();
       $table->timestamp('admin_reviewed_at')->nullable();
       $table->timestamp('mentor_responded_at')->nullable();
       $table->timestamps();
   });
   ```

### B. Relasi Eloquent yang Disarankan
- `BookingRequest`: `belongsTo(ProgramAccess)`, `belongsTo(Program)`, `belongsTo(User, 'student_user_id')`, `belongsTo(Mentor)`, `belongsTo(AvailableTime)`, `belongsTo(WalletHold)`, `belongsTo(ProgramSession, 'session_id')`.
- `ProgramAccess`: `hasMany(InstallmentTracker)`, `hasMany(BookingRequest)`.
- `AvailableTime`: `belongsTo(Mentor)`, `belongsTo(Program)`, `hasMany(BookingRequest)`.

### C. Aturan Transaksi Atomic (Wajib di Laravel)
1. **Saat `POST /workspace/booking-requests`** — bungkus dengan `DB::transaction()`:
   - `lockForUpdate()` pada baris `wallets` (saldo siswa & mentor terpadu) dan `available_times` (jika `MENTOR_SLOT`).
   - Cek `remaining_unlocked > 0` dari `BookingService::computeAccessScheduleQuota($access)`.
   - Cek `total_balance >= student_offered_fee`.
   - Kurangi `balance`, tambah `pending_balance`, buat `wallet_holds` (`status: 'held'`, `hold_type: 'BOOKING_ESCROW'`), buat `wallet_transactions` (`debit`, `booking_escrow_hold`), dan simpan `booking_requests` (`status: 'PENDING_ADMIN_REVIEW'`).
2. **Saat `cancel` / `reject` (Admin atau Mentor)** — bungkus dengan `DB::transaction()`:
   - Verifikasi transisi status sah (*guard* di bawah).
   - `lockForUpdate()` pada `wallet_holds` & `wallets`. Hanya jika `hold.status === 'held'`: kurangi `pending_balance`, tambah kembali `balance`, ubah `hold.status = 'released'`, catat `wallet_transactions` (`credit`, `booking_escrow_release`).
3. **Saat `POST /mentor/booking-requests/{id}/respond` (`decision: 'approve'`)**:
   - Wajib status saat ini `PENDING_MENTOR_CONFIRMATION`.
   - Jika ada `available_time_id`, tandai `slot_status = 'booked'`.
   - Buat record `program_sessions` (muncul di kalender kedua pihak) lalu simpan `session_id` dan ubah status menjadi `BOOKED`.
4. **Saat `POST /mentor/sessions/{sessionId}/complete-and-log`**:
   - Cari `booking_requests` dengan `session_id` tersebut dan `status = 'BOOKED'`.
   - Ubah `wallet_holds.status = 'settled'`, kurangi `student_wallet.pending_balance`, ubah `booking_requests.status = 'COMPLETED'`, dan kreditkan `mentor_fee` ke dompet mentor.

### D. Matriks Transisi State Machine

| Status Awal | Aksi / Aktor | Status Tujuan | Efek Escrow & Kuota |
| --- | --- | --- | --- |
| *(baru)* | Submit (Student) | `PENDING_ADMIN_REVIEW` | `hold` saldo + reserve 1 kuota |
| `PENDING_ADMIN_REVIEW` | Approve (Admin) | `PENDING_MENTOR_CONFIRMATION` | Tetap `held`, kunci `mentor_fee` & margin |
| `PENDING_ADMIN_REVIEW` | Reject (Admin) / Cancel (Student) | `REJECTED_BY_ADMIN` / `CANCELLED` | `release` saldo + kembalikan kuota |
| `PENDING_MENTOR_CONFIRMATION` | Approve (Mentor) | `BOOKED` | Tetap `held`, buat `program_sessions`, slot `booked` |
| `PENDING_MENTOR_CONFIRMATION` | Reject (Mentor) / Cancel (Student) | `REJECTED_BY_MENTOR` / `CANCELLED` | `release` saldo + kembalikan kuota |
| `BOOKED` | Kunci Presensi (Mentor) | `COMPLETED` | `settled` escrow, kredit honor mentor |

### E. Kontrak REST API (Prefix `/api/v1`)

| Endpoint | Method | Middleware | Payload Utama |
| --- | --- | --- | --- |
| `/workspace/schedule-quotas` | `GET` | `auth:sanctum` | Mengembalikan `quotas[]`, `mentors[]`, `wallet_balance`, `wallet_pending` |
| `/workspace/available-mentor-slots` | `GET` | `auth:sanctum` | Query: `search`, `program_id` |
| `/workspace/booking-requests` | `GET` | `auth:sanctum` | Daftar pengajuan milik student |
| `/workspace/booking-requests` | `POST` | `auth:sanctum` | `source_flow`, `program_access_id`, `student_offered_fee`, `topic`, *(Skenario A: `requested_date`, `start_time`, `end_time`, `mode`, `mentor_id?`; Skenario B: `available_time_id`)* |
| `/workspace/booking-requests/{id}/cancel` | `POST` | `auth:sanctum` | Tanpa body; lepas escrow |
| `/mentor/booking-requests` | `GET` | `auth:sanctum,role:mentor` | Daftar pengajuan `PENDING_MENTOR_CONFIRMATION`+ |
| `/mentor/booking-requests/{id}/respond` | `POST` | `auth:sanctum,role:mentor` | `decision` (`approve`\|`reject`), `mentor_note?` |
| `/admin/booking-requests` | `GET` | `auth:sanctum,role:admin` | Query: `status`, `search`; mengembalikan `data[]`, `summary`, `mentors[]` |
| `/admin/booking-requests/{id}/review` | `POST` | `auth:sanctum,role:admin` | `decision` (`approve`\|`reject`), `mentor_id`, `student_fee`, `mentor_fee`, `admin_note?` |
| `/admin/enrollments/{accessId}/installment-quotas` | `PATCH` | `auth:sanctum,role:admin` | `quotas: [{ tracker_id, session_quota_unlock }]` |

*(Seluruh respons mengikuti envelope standar aplikasi: `{ success: true, message: "...", data: ... }` dan HTTP `422` untuk pelanggaran aturan kuota/saldo/transisi status.)*

