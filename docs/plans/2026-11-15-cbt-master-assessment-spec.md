# Master Assessment & CBT Engine (Layers 1, 2, 4) Technical Specification & Implementation Plan

> **Standard Compliance**: Sesuai dengan [standard-code.md](file:///d:/Project/Arkanin_v1/.agent/rules/standard-code.md), seluruh tabel data wajib memiliki kolom audit trail (`row_status`, `created_at`, `created_by`, `updated_at`, `updated_by`) menggunakan trait `App\Traits\UserStamps`, seluruh controller menyertakan anotasi OpenAPI / Swagger, serta dokumentasi teknis lengkap di `docs/api/`, `docs/user-guide/`, dan `docs/dev-guide/`.

**Goal:** Membangun ekosistem backend end-to-end Master Assessment & CBT Engine (Layer 1, Layer 2, dan Layer 4) yang mencakup siklus review bank soal & gamifikasi poin mentor, kontrol pengiriman ujian mandiri (self-paced) vs serentak (scheduled), manajemen sesi ruang ujian (*ExamRoomSession*) dengan penugasan pengawas (*Proctor*), roster peserta hybrid dengan validasi token dinamis, ekspor pelaporan dual-format (CSV streaming & Printable HTML), serta engine psikometrik IRT dengan kebijakan anulir soal fleksibel (*exclude* vs *bonus credit*).

**Architecture:** Domain-Driven Design di bawah namespace `App\Domain\CBT`, relasi modular terpadu dengan `ProgramComponent` dan `ExamPackage`, trait `UserStamps` untuk audit trail, integrasi aman ke `PointService` untuk gamifikasi, dan response terstandarisasi.

**Tech Stack:** Laravel 11, PHP 8.2+, PostgreSQL, Redis / Database Queue, L5-Swagger (OpenApi 3.0), Spatie Laravel Permission.

---

## 1. Arsitektur Data & Skema Database

```mermaid
erDiagram
    PROGRAM ||--o{ PROGRAM_COMPONENT : has
    PROGRAM_COMPONENT ||--o{ EXAM_PACKAGE : references
    EXAM_PACKAGE ||--o{ EXAM_SECTION : contains
    EXAM_SECTION ||--o{ QUESTION : includes
    ASSESSMENT_CONTEXT ||--o{ QUESTION : contextualizes
    USER ||--o{ QUESTION : creates
    
    EXAM_PACKAGE ||--o{ EXAM_ROOM_SESSION : scheduled_for
    BRANCH ||--o{ EXAM_ROOM_SESSION : hosts
    PHYSICAL_ROOM ||--o{ EXAM_ROOM_SESSION : allocates
    EXAM_ROOM_SESSION ||--o{ SESSION_PROCTOR_ASSIGNMENT : assigns
    USER ||--o{ SESSION_PROCTOR_ASSIGNMENT : proctors
    
    EXAM_ROOM_SESSION ||--o{ EXAM_ROOM_PARTICIPANT : rosters
    USER ||--o{ EXAM_ROOM_PARTICIPANT : sits_in
    PROGRAM_ACCESS ||--o{ EXAM_ROOM_PARTICIPANT : binds
    
    EXAM_PACKAGE ||--o{ IRT_PARAMETER_LOG : logs
    QUESTION ||--o{ IRT_PARAMETER_LOG : evaluates
```

### 1.1 Enhancement Tabel `questions` (Layer 1 Review & Gamifikasi)
Menambahkan kolom untuk mendukung alur review kurikulum dan pemberian poin mentor:
- `review_notes`: `TEXT NULL` — Catatan evaluasi/umpan balik dari reviewer.
- `reviewed_by`: `BIGINT NULL REFERENCES users(id) ON DELETE SET NULL` — User ID reviewer.
- `reviewed_at`: `TIMESTAMP WITH TIME ZONE NULL` — Waktu keputusan review diambil.
- `points_rewarded`: `INTEGER DEFAULT 0` — Jumlah poin gamifikasi yang diberikan saat approval.
- `points_awarded_at`: `TIMESTAMP WITH TIME ZONE NULL` — Waktu poin dikreditkan (idempotency guard).

### 1.2 Tabel `exam_room_sessions` (Layer 4 Penjadwalan Sesi Ujian)
Mengatur sesi pelaksanaan ujian baik online maupun tatap muka (offline cabang):
- `id`: `BIGSERIAL PRIMARY KEY`
- `exam_package_id`: `BIGINT NOT NULL REFERENCES exam_packages(id) ON DELETE CASCADE`
- `program_id`: `BIGINT NULL REFERENCES programs(id) ON DELETE SET NULL`
- `batch_id`: `BIGINT NULL REFERENCES program_batches(id) ON DELETE SET NULL`
- `branch_id`: `BIGINT NULL REFERENCES branches(id) ON DELETE SET NULL`
- `physical_room_id`: `BIGINT NULL REFERENCES physical_rooms(id) ON DELETE SET NULL`
- `title`: `VARCHAR(255) NOT NULL` (contoh: "TryOut Akbar CPNS 2026 - Gelombang 1")
- `delivery_type`: `VARCHAR(50) DEFAULT 'online'` (`online`, `offline_branch`, `hybrid`)
- `session_date`: `DATE NOT NULL`
- `start_time`: `TIME NOT NULL`
- `end_time`: `TIME NOT NULL`
- `duration_minutes`: `INTEGER NOT NULL`
- `max_capacity`: `INTEGER NOT NULL DEFAULT 50`
- `current_participants_count`: `INTEGER DEFAULT 0`
- `session_token`: `VARCHAR(10) NULL` (token dinamis 6-karakter untuk check-in ruang ujian)
- `token_generated_at`: `TIMESTAMP WITH TIME ZONE NULL`
- `status`: `VARCHAR(30) DEFAULT 'scheduled'` (`scheduled`, `in_progress`, `completed`, `cancelled`)
- `allow_late_entry`: `BOOLEAN DEFAULT TRUE`
- `late_entry_limit_minutes`: `INTEGER DEFAULT 15`
- `row_status`: `SMALLINT DEFAULT 1`
- `created_at`, `created_by`, `updated_at`, `updated_by`

### 1.3 Tabel `session_proctor_assignments` (Penugasan Guru Pengawas)
- `id`: `BIGSERIAL PRIMARY KEY`
- `exam_room_session_id`: `BIGINT NOT NULL REFERENCES exam_room_sessions(id) ON DELETE CASCADE`
- `user_id`: `BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE`
- `role`: `VARCHAR(50) DEFAULT 'chief_proctor'` (`chief_proctor`, `assistant_proctor`, `technical_support`)
- `assigned_notes`: `TEXT NULL`
- `row_status`: `SMALLINT DEFAULT 1`
- `created_at`, `created_by`, `updated_at`, `updated_by`

### 1.4 Tabel `exam_room_participants` (Roster Peserta & Hybrid Check-In)
- `id`: `BIGSERIAL PRIMARY KEY`
- `exam_room_session_id`: `BIGINT NOT NULL REFERENCES exam_room_sessions(id) ON DELETE CASCADE`
- `user_id`: `BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE`
- `program_access_id`: `BIGINT NULL REFERENCES program_accesses(id) ON DELETE SET NULL`
- `seat_number`: `VARCHAR(20) NULL` (untuk ujian offline di cabang)
- `attendance_status`: `VARCHAR(30) DEFAULT 'registered'` (`registered`, `checked_in`, `in_progress`, `completed`, `absent`, `disqualified`)
- `checked_in_at`: `TIMESTAMP WITH TIME ZONE NULL`
- `row_status`: `SMALLINT DEFAULT 1`
- `created_at`, `created_by`, `updated_at`, `updated_by`
- *Unique Constraint*: `UNIQUE (exam_room_session_id, user_id)`

### 1.5 Tabel `irt_parameter_logs` (Histori Analisis Psikometrik & Drop Question)
- `id`: `BIGSERIAL PRIMARY KEY`
- `exam_package_id`: `BIGINT NOT NULL REFERENCES exam_packages(id) ON DELETE CASCADE`
- `question_id`: `BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE`
- `calculation_batch_id`: `VARCHAR(64) NOT NULL` (UUID batch kalkulasi)
- `difficulty_b`: `NUMERIC(6, 3)`
- `discrimination_a`: `NUMERIC(6, 3)`
- `pseudo_guessing_c`: `NUMERIC(6, 3)`
- `distractor_efficiency`: `JSONB NULL`
- `fit_status`: `VARCHAR(30) DEFAULT 'fit'` (`fit`, `unfit`, `dropped`)
- `drop_policy`: `VARCHAR(30) NULL` (`exclude`, `bonus_credit`)
- `affected_attempts_count`: `INTEGER DEFAULT 0`
- `notes`: `TEXT NULL`
- `row_status`: `SMALLINT DEFAULT 1`
- `created_at`, `created_by`, `updated_at`, `updated_by`

---

## 2. Spesifikasi Endpoint & Logika Bisnis

### 2.1 Workflow Review Bank Soal & Reward Poin Mentor
| Method | Endpoint | Deskripsi & Autorisasi |
| :--- | :--- | :--- |
| `POST` | `/api/v1/assessment/questions/{id}/submit-review` | Mengajukan soal dari `draft` ke `under_review`. (Mentor pembuat soal). |
| `POST` | `/api/v1/assessment/questions/{id}/approve` | Menyetujui soal (`approved`), mengisi `review_notes`, dan opsional memberikan `points_rewarded` yang langsung menambah saldo `PointWallet` mentor via `PointService::earn()`. Idempotent: poin hanya diberikan 1 kali. (Admin Akademik). |
| `POST` | `/api/v1/assessment/questions/{id}/reject` | Menolak / meminta revisi soal (`revision_needed`) disertai `review_notes`. (Admin Akademik). |
| `POST` | `/api/v1/assessment/questions/bulk-review` | Operasi massal approve / reject untuk multiple butir soal sekaligus. |

### 2.2 Ujian Mandiri (Self-Paced) vs Ujian Serentak (Scheduled)
Pada `program_components.configuration`, didukung skema konfigurasi:
```json
{
  "exam_package_ids": [10],
  "delivery_mode": "scheduled",
  "scheduled_start_at": "2026-12-01 09:00:00",
  "scheduled_end_at": "2026-12-01 10:40:00",
  "enforce_strict_window": true
}
```
- **Self-Paced Mode (`delivery_mode: "self_paced"`)**:
  - Siswa dapat membuka dan mengerjakan ujian kapan saja selama enrollment masih aktif (`ProgramAccess`).
  - Timer pengerjaan dihitung per individu sejak `ExamAttempt` dibuat.
- **Scheduled Mode (`delivery_mode: "scheduled"`)**:
  - Diperiksa oleh `AssessmentAccessAuthorizer`.
  - Jika waktu sekarang `< scheduled_start_at`, lempar exception `EXAM_NOT_STARTED` dengan metadata countdown.
  - Jika waktu sekarang `> scheduled_end_at`, lempar exception `EXAM_EXPIRED`.
  - Jika `enforce_strict_window: true`, batas waktu pengerjaan maksimum dipotong mengikuti `scheduled_end_at`.

### 2.3 Manajemen Sesi Ruang Ujian (`AssessmentSessionController`)
| Method | Endpoint | Deskripsi & Autorisasi |
| :--- | :--- | :--- |
| `GET` | `/api/v1/assessment/sessions` | List sesi ruang ujian (filter: `branch_id`, `status`, `delivery_type`, rentang tanggal). |
| `POST` | `/api/v1/assessment/sessions` | Buat jadwal sesi ujian baru (validasi kapasitas ruang fisik jika offline). |
| `GET` | `/api/v1/assessment/sessions/{id}` | Detail sesi beserta daftar proctor dan metrik peserta. |
| `PUT` | `/api/v1/assessment/sessions/{id}` | Perbarui informasi jadwal atau kuota sesi. |
| `DELETE` | `/api/v1/assessment/sessions/{id}` | Soft delete sesi ujian (hanya jika belum dimulai). |
| `POST` | `/api/v1/assessment/sessions/{id}/proctors` | Tugaskan pengawas (*assign proctor*) ke sesi. |
| `DELETE` | `/api/v1/assessment/sessions/{id}/proctors/{assignmentId}` | Hapus penugasan pengawas. |
| `POST` | `/api/v1/assessment/sessions/{id}/roster/bulk-assign` | Mendaftarkan seluruh siswa dari program/batch tertentu ke sesi ujian ini secara serentak. |
| `GET` | `/api/v1/assessment/sessions/{id}/roster` | List seluruh peserta terdaftar beserta status absensi. |
| `POST` | `/api/v1/assessment/sessions/{id}/token/generate` | Generate / refresh token 6-karakter acak oleh pengawas. |
| `POST` | `/api/v1/assessment/sessions/{id}/check-in` | Validasi token oleh peserta untuk check-in ke ruang ujian. |

### 2.4 Pelaporan Dual-Format Ujian (`AssessmentReportController`)
| Method | Endpoint | Output Format & Kegunaan |
| :--- | :--- | :--- |
| `GET` | `/api/v1/assessment/results/{packageId}/export-csv` | **Streaming CSV**: Rekapitulasi nilai seluruh peserta (Nama, Email, Program, Cabang, Skor Total, Jawaban Benar/Salah, Durasi). |
| `GET` | `/api/v1/assessment/sessions/{sessionId}/berita-acara` | **Printable HTML / Print-CSS**: Dokumen Berita Acara Pelaksanaan Ujian resmi (Kop Surat, Detail Sesi, Nama Pengawas, Jumlah Hadir/Tidak Hadir, Catatan Pelanggaran, Kolom Tanda Tangan). |
| `GET` | `/api/v1/assessment/sessions/{sessionId}/kartu-peserta/{userId}` | **Printable HTML / Print-CSS**: Kartu Peserta Ujian individual (Nomor Peserta, Foto/Avatar, Ruang/Meja Ujian, QR Verifikasi, Ketentuan Tata Tertib). |

### 2.5 Psychometric IRT Engine & Anulir Soal Fleksibel (`ItemAnalysisController`)
- Endpoint `POST /api/v1/assessment/analysis/{packageId}/drop-question`:
  - Parameter `question_id` (wajib).
  - Parameter `drop_policy` (wajib: `'exclude'` vs `'bonus_credit'`).
  - Parameter `notes` (opsional: alasan pembatalan butir).
- **Logika Rekalkulasi**:
  - `exclude`: Butir soal diabaikan dari pembagi skor maksimal; skor total seluruh peserta dihitung ulang dari butir yang tersisa.
  - `bonus_credit`: Seluruh peserta yang telah submit ujian otomatis dianggap menjawab benar butir tersebut (diberi skor penuh sesuai bobot).
  - Setiap eksekusi mencatat riwayat perubahan ke `irt_parameter_logs`.

---

## 3. Checklist Development Lengkap

### Milestone 1: Database Migrations & Eloquent Models
- [ ] Buat migration `2026_11_15_000001_enhance_questions_review_and_gamification_table.php` (menambahkan `review_notes`, `reviewed_by`, `reviewed_at`, `points_rewarded`, `points_awarded_at`).
- [ ] Buat migration `2026_11_15_000002_create_exam_room_sessions_and_roster_tables.php` (membuat tabel `exam_room_sessions`, `session_proctor_assignments`, `exam_room_participants`).
- [ ] Buat migration `2026_11_15_000003_create_irt_parameter_logs_table.php` (membuat tabel `irt_parameter_logs`).
- [ ] Jalankan `php artisan migrate` dan verifikasi integritas database PostgreSQL.
- [ ] Buat Model `App\Models\ExamRoomSession` dengan relasi `package`, `program`, `branch`, `physicalRoom`, `proctors`, `participants`, dan trait `UserStamps`.
- [ ] Buat Model `App\Models\SessionProctorAssignment` dengan relasi `session`, `user`, dan trait `UserStamps`.
- [ ] Buat Model `App\Models\ExamRoomParticipant` dengan relasi `session`, `user`, `programAccess`, dan trait `UserStamps`.
- [ ] Buat Model `App\Models\IrtParameterLog` dengan relasi `package`, `question`, dan trait `UserStamps`.
- [ ] Perbarui Model `App\Models\Question` dengan kolom fillable baru dan relasi `reviewer`.

### Milestone 2: Question Bank Review Workflow & Mentor Points
- [ ] Perbarui `App\Domain\CBT\QuestionController` dengan method:
  - `submitReview(Request $request, int $id)`
  - `approve(Request $request, int $id)` (dengan pemanggilan `PointService::earn()` jika `points_rewarded > 0`).
  - `reject(Request $request, int $id)`
  - `bulkReview(Request $request)`
- [ ] Tambahkan anotasi OpenAPI / Swagger pada masing-masing endpoint review.
- [ ] Pastikan idempotensi kredit poin (tidak dapat mengkredit poin berulang jika sudah pernah di-approve).

### Milestone 3: Dynamic Delivery Mode (Self-Paced vs Scheduled)
- [ ] Perbarui `App\Support\Access\AssessmentAccessAuthorizer`:
  - Periksa `delivery_mode` dari konfigurasi komponen program.
  - Validasi jendela waktu `scheduled_start_at` dan `scheduled_end_at`.
  - Berikan response exception yang jelas (`EXAM_NOT_STARTED` / `EXAM_EXPIRED`) dengan metadata sisa waktu.
- [ ] Perbarui `App\Domain\CBT\ExamController::start` untuk menghitung sisa durasi pengerjaan jika `enforce_strict_window` bernilai `true`.

### Milestone 4: Assessment Sessions, Proctoring & Hybrid Roster
- [ ] Buat Controller `App\Domain\CBT\AssessmentSessionController` dengan fitur:
  - List & filter sesi per cabang / tanggal / status.
  - Store & update sesi (dengan pengecekan kapasitas ruang fisik cabang jika offline).
  - Assign & remove proctors.
  - Bulk register peserta program/batch ke sesi.
  - Token generator 6-karakter acak dengan TTL terikat status sesi.
  - Check-in peserta dengan validasi token pengawas.
- [ ] Pasang anotasi OpenAPI / Swagger pada seluruh method `AssessmentSessionController`.

### Milestone 5: Dual Format Reporting (CSV & Printable HTML)
- [ ] Buat Controller `App\Domain\CBT\AssessmentReportController`:
  - `exportResultsCsv(int $packageId)`: Stream data rekapitulasi nilai dan opsi jawaban ke format CSV.
  - `beritaAcara(int $sessionId)`: Render clean printable HTML dengan CSS `@media print` untuk Berita Acara Ujian.
  - `kartuPeserta(int $sessionId, int $userId)`: Render clean printable HTML kartu peserta ujian beridentitas dan ketentuan tata tertib.
- [ ] Pasang anotasi OpenAPI / Swagger pada endpoint pelaporan.

### Milestone 6: Psychometric IRT Engine with Flexible Drop Policy
- [ ] Perbarui `App\Domain\CBT\ItemAnalysisController::dropQuestion`:
  - Terima parameter `drop_policy` (`exclude` atau `bonus_credit`).
  - Lakukan rekalkulasi nilai seluruh attempt peserta yang telah submit.
  - Simpan riwayat pembatalan ke tabel `irt_parameter_logs`.
- [ ] Pastikan transaksi database membungkus operasi drop dan rekalkulasi skor.

### Milestone 7: Routing, Swagger Generation & Dokumentasi
- [ ] Daftarkan seluruh rute baru di `apps/api/routes/api.php` di bawah prefix `assessment`.
- [ ] Jalankan `php artisan l5-swagger:generate` untuk memverifikasi kelengkapan skema OpenAPI.
- [ ] Buat dokumen API manual di `docs/api/assessment-sessions.md`.
- [ ] Perbarui dokumen API di `docs/api/master-assessment.md`.
- [ ] Buat User Guide di `docs/user-guide/assessment-sessions-guide.md`.
- [ ] Buat Developer Guide di `docs/dev-guide/assessment-sessions-dev.md`.

### Milestone 8: Pengujian & Validasi
- [ ] Uji alur review soal mentor dan verifikasi penambahan saldo `PointWallet`.
- [ ] Uji coba akses ujian self-paced vs scheduled window lock.
- [ ] Uji pembuatan `ExamRoomSession`, penugasan pengawas, dan check-in token peserta.
- [ ] Uji coba unduhan CSV streaming rekap nilai dan verifikasi tampilan print Berita Acara & Kartu Peserta.
- [ ] Uji eksekusi drop question dengan kebijakan `exclude` dan `bonus_credit`.
- [ ] Verifikasi seluruh tabel memiliki nilai `created_by`, `updated_by`, dan `row_status`.
