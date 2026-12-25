# API Specification: Available Time, Schedule Component, Class Sessions & External Links

Dokumentasi spesifikasi manual API untuk modul **Schedule Tool > Available Time**, **Component Tool > Schedule Component**, **Component Tool > External Link**, dan **Monitor > Schedule Evaluation** pada platform Arkanin Management System (AMS).

Seluruh endpoint memerlukan header otentikasi `Authorization: Bearer <token>` (`auth:sanctum`). Skema OpenAPI 3.0 interaktif tersedia pada `apps/api/storage/api-docs/api-docs.json`.

---

## 1. Available Time & Bulk Slot Generator (`ScheduleController`)

### `GET /api/v1/learning/available-times`
Mengambil daftar slot ketersediaan mentor dengan paginasi dan filter.
- **Query Params**: `mentor_id`, `branch_id`, `slot_status` (`available|booked|blocked`), `learning_topic`, `start_date`, `end_date`, `page`, `per_page`.

### `POST /api/v1/learning/available-times/bulk-generate`
Menghasilkan slot jadwal mengajar secara massal untuk rentang tanggal dan hari terpilih, dilengkapi **Strict Overlap Guard** dan **Same-Branch Guard**.
- **Body JSON**:
```json
{
  "mentor_id": 1,
  "branch_id": 2,
  "physical_room_id": 4,
  "learning_topic": "Matematika UTBK",
  "start_date": "2026-12-08",
  "end_date": "2026-12-22",
  "days_of_week": [1, 3, 5],
  "start_time": "09:00",
  "end_time": "15:00",
  "duration_minutes": 60,
  "break_minutes": 15
}
```
- **Response (`201 Created`)**: Mengembalikan `created_count`, `skipped_conflicts`, dan daftar `slots` yang berhasil dibuat.
- **Response (`422`)**: Jika cabang mentor atau ruangan fisik tidak cocok.

### `PATCH /api/v1/learning/available-times/{id}`
Mengubah status slot (`available`, `booked`, `blocked`), topik, atau ruangan.

### `DELETE /api/v1/learning/available-times/{id}`
Melakukan soft delete (`row_status = -1`) pada slot ketersediaan.

---

## 2. Schedule Component Templates & Class Sessions (`ScheduleComponentController`)

### `GET /api/v1/learning/components/schedules`
Daftar master definisi template komponen jadwal (`program_session_definitions`).
- **Query Params**: `session_mode` (`online_live|offline_onsite|hybrid`), `search`, `page`, `per_page`.

### `POST /api/v1/learning/components/schedules`
Membuat template komponen jadwal baru (mengatur ambang minimal hadir default `80%`, batas reschedule H-1 `24 jam`, maks reschedule `1x`, serta toggle QR & PIN).

### `GET|PUT|DELETE /api/v1/learning/components/schedules/{id}`
Membaca detail, memperbarui, atau menghapus lunak definisi template komponen jadwal.

### `GET /api/v1/learning/class-sessions`
Mengambil daftar sesi kelas terjadwal (`scheduled_class_sessions`) beserta rekap presensi peserta.

### `POST /api/v1/learning/class-sessions`
Membuat instance sesi kelas dengan validasi **Strict Same-Branch & Schedule Conflict** (mengecek ketersediaan mentor dan ruangan fisik).

### `POST /api/v1/learning/sessions/{sessionId}/start`
Membuka sesi kelas secara langsung, menghasilkan **6-digit PIN acak** (`checkin_pin`), **session token 16 karakter**, dan payload JSON untuk **Dynamic QR Code**.

### `POST /api/v1/learning/sessions/{sessionId}/check-in`
Mencatat presensi siswa menggunakan `pin` 6-digit (`checkin_method: pin_input`) atau `token` QR (`checkin_method: qr_scan`).

### `POST /api/v1/learning/sessions/{sessionId}/reschedule`
Pengajuan pindah jadwal siswa dengan validasi otomatis:
- Wajib minimal `reschedule_deadline_hours` (default `24 jam` / H-1) sebelum `scheduled_start`.
- Maksimal `max_reschedule_count` (default `1x`).
- Apabila `admin_override: true`, Admin Cabang dapat melewati batas waktu/kuota dengan pencatatan alasan.

### `POST /api/v1/learning/sessions/{sessionId}/override-attendance`
Diskresi manual Admin/Mentor untuk mengubah status presensi (`present`, `sick`, `permitted`, `absent`, `rescheduled`) disertai `override_reason`.

### `POST /api/v1/learning/sessions/{sessionId}/documentation`
Mengunggah foto dokumentasi kelas (multipart `photo` ke **Cloudflare R2** / local storage via `CloudflareMediaService` atau URL `documentation_photo_url`), catatan mentor (`mentor_notes`), serta opsi `mark_completed`.

### `POST /api/v1/learning/sessions/{sessionId}/feedback`
Menyimpan evaluasi 2 arah:
- `feedback_rating` (Skala Likert 1–10 untuk mentor) + `feedback_criteria` (`discipline`, `delivery`, `mastery`, `communication` skala 1–5) + `feedback_notes`.
- `mentor_evaluation_notes` (umpan balik mentor untuk siswa).

---

## 3. Monitor Schedule Evaluations (`ScheduleComponentController`)

### `GET /api/v1/learning/schedule-evaluations`
Mengembalikan metrik ringkasan (`total_sessions`, `completed_sessions`, `attendance_rate`, `average_mentor_rating`) serta daftar sesi beserta seluruh baris presensi dan evaluasi 2 arah.
- **Query Params**: `branch_id`, `program_id`, `status`.

---

## 4. Free-form External Link Component (`ExternalLinkController`)

### `GET /api/v1/learning/components/links`
Daftar link eksternal (`program_external_links`) dengan filter `program_id`, `is_locked_by_installment`, dan `search`.

### `POST /api/v1/learning/components/links`
Menambahkan link eksternal bebas berprotokol `http`/`https` (`title`, `target_url`, `program_id`, `is_open_new_tab`, `is_locked_by_installment`).

### `PUT|DELETE /api/v1/learning/components/links/{id}`
Memperbarui atau menghapus lunak link eksternal.
