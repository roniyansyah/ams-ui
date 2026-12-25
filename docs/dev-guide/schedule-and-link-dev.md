# Developer Guide: Schedule Tool, Schedule Component, External Link & Evaluation

Panduan arsitektur backend, database schema, validasi bisnis, dan implementasi UI **Minimalist Editorial** untuk paket pengembangan **Schedule, Delivery & Evaluation**.

---

## 1. Struktur Database & Audit Trail

Seluruh tabel mengikuti standar `database-standard.md` dengan kolom `id`, `row_status`, `created_at`, `created_by`, `updated_at`, `updated_by` dan menggunakan trait `App\Traits\UserStamps` pada Eloquent Model:

1. `mentor_schedules` (diperluas via `2026_12_07_000001_upgrade_mentor_schedules_for_available_time.php`):
   - Menambahkan `branch_id`, `physical_room_id`, `learning_topic`, `slot_status` (`available|booked|blocked`), `duration_minutes`, `row_status`, `created_by`, `updated_by`.
   - Model: [MentorSchedule.php](file:///d:/Project/Arkanin_v1/apps/api/app/Models/MentorSchedule.php).
2. `program_session_definitions`, `scheduled_class_sessions`, `session_attendance_records` (`2026_12_07_000002_create_schedule_components_and_evaluations_tables.php`):
   - Models: [ProgramSessionDefinition.php](file:///d:/Project/Arkanin_v1/apps/api/app/Models/ProgramSessionDefinition.php), [ScheduledClassSession.php](file:///d:/Project/Arkanin_v1/apps/api/app/Models/ScheduledClassSession.php), [SessionAttendanceRecord.php](file:///d:/Project/Arkanin_v1/apps/api/app/Models/SessionAttendanceRecord.php).
3. `program_external_links` (`2026_12_07_000003_create_program_external_links_table.php`):
   - Model: [ProgramExternalLink.php](file:///d:/Project/Arkanin_v1/apps/api/app/Models/ProgramExternalLink.php).

---

## 2. Guard & Logika Bisnis Inti

1. **Strict Same-Branch & Overlap Guard**:
   - Diimplementasikan di `ScheduleController@bulkGenerate` dan `ScheduleComponentController@createSession`.
   - Memastikan mentor dan ruangan fisik berada pada `branch_id` yang identik dan tidak terjadi irisan waktu (`start_time < end && end_time > start`).
2. **Dynamic QR & 6-Digit PIN Check-In**:
   - `ScheduleComponentController@startSession` menghasilkan `checkin_pin` 6 digit acak dan `session_token` 16 karakter yang di-cache via `Cache::put("class_session_checkin_{$id}", ..., 4h)`.
   - Di frontend (`ComponentSchedules/view.tsx`), payload QR dirender oleh komponen SVG deterministik tanpa dependensi library eksternal berat (`SessionQrSvg`).
3. **Strict Reschedule H-1 + Admin Override**:
   - `ScheduleComponentController@reschedule` menolak pengajuan siswa apabila `now()->diffInHours($session->scheduled_start, false) < $deadlineHours` (default `24` jam) atau jumlah reschedule mencapai `max_reschedule_count` (default `1`), kecuali `admin_override = true`.
4. **R2 Documentation Upload**:
   - `ScheduleComponentController@uploadDocumentation` terintegrasi langsung dengan `App\Support\Media\CloudflareMediaService::uploadPublic()` untuk unggah foto ke bucket publik Cloudflare R2 (dengan fallback disk lokal).

---

## 3. Antarmuka Admin (`apps/web`)

Seluruh view dibangun dengan standar **Minimalist Editorial UI** (Warm Monochrome, flat `1px border-border`, tipografi `Geist Sans`, `Newsreader`, `Geist Mono`, lencana spot pastel) dan didaftarkan di [AdminLayout.tsx](file:///d:/Project/Arkanin_v1/apps/web/src/components/admin/layout/AdminLayout.tsx):

- `'schedule-available-time'` -> [ScheduleAvailableTime/view.tsx](file:///d:/Project/Arkanin_v1/apps/web/src/components/admin/views/ScheduleAvailableTime/view.tsx)
- `'component-schedules'` -> [ComponentSchedules/view.tsx](file:///d:/Project/Arkanin_v1/apps/web/src/components/admin/views/ComponentSchedules/view.tsx)
- `'component-links'` -> [ComponentLinks/view.tsx](file:///d:/Project/Arkanin_v1/apps/web/src/components/admin/views/ComponentLinks/view.tsx)
- `'monitor-schedule-evaluations'` -> [MonitorScheduleEvaluations/view.tsx](file:///d:/Project/Arkanin_v1/apps/web/src/components/admin/views/MonitorScheduleEvaluations/view.tsx)
