# roni-027 — Workspace Program: Komposisi Komponen Layer 3 & Validasi Dependency (`FR-COMP-003`)

Dokumentasi pembaruan modul **Workspace → Program** untuk menyatukan seluruh komponen dari **Component Tools (`roni-026`)** ke dalam wizard penyusunan Program dengan skema konfigurasi tervalidasi dan pengecekan ketergantungan otomatis (`FR-COMP-003`), siap untuk migrasi backend **Laravel 11**.

---

## 1. Definisi Komponen Sistem (`backend/db.mjs`)

Selain definisi komponen yang sudah ada (`material`, `assessment`, `meeting`, `certificate`, `announcement`, `external_resource`, `feedback_form`), ditambahkan 2 definisi sistem baru agar seluruh alat di `Component Tools` dapat langsung disusun di **Workspace → Program**:

| ID | `code` | Nama | `handler_template` | `handler_key` |
|---|---|---|---|---|
| 8 | `forum` | Forum & Grup WA | `NATIVE` | `forum` |
| 9 | `participant` | Participant & Kuota | `NATIVE` | `participant` |

---

## 2. Skema Konfigurasi Tervalidasi Layer 3 (`wizard-types.ts`)

Setiap komponen pada `program.components[].configuration` menggunakan objek aturan bertipe jelas (bukan JSON bebas):

| Jenis Komponen | Key JSON | Field Utama |
|---|---|---|
| Assessment (`assessment`/`exam`/`quiz`) | `delivery_rules` | `blueprint_id`, `access_mode`, `starts_at`, `ends_at`, `max_attempts`, `attempt_reset_days`, `result_type`, `passing_score`, `grade_ranges`, `reward_points`, `required_for_certificate`, `explanation_policy`, `security_checklist` |
| Certificate (`certificate`) | `certificate_rules` | `template_id`, `min_cbt_score`, `min_attendance_percentage`, `requires_manual_approval`, `auto_issue_on_complete` |
| Forum (`forum`/`discussion`) | `forum_rules` | `group_title`, `whatsapp_group_link`, `auto_create_queue`, `notify_on_enroll` |
| Participant (`participant`) | `participant_rules` | `enrollment_type` (`single`/`double`), `default_group_role` (`leader`/`member`), `max_enrolled_limit`, `access_lifetime_type` (`30d`/`90d`/`lifetime`), `auto_generate_invite_code`, `match_method` |
| Schedule (`meeting`/`schedule`/`consultation`) | `schedule_rules` | `delivery_mode` (`ONLINE`/`OFFLINE`/`HYBRID`), `mentor_assignment_mode` (`ADMIN`/`STUDENT`/`HYBRID`), `default_duration_minutes`, `allow_fallback_mentor_transfer`, `require_doc_photo`, `attendance_required` |
| Link (`link`/`external_resource`/`download`) | `link_rules` | `is_locked_by_installment`, `visible_to_students`, `open_in_new_tab`, `mentor_id`, `sort_order` |
| Shipping (`shipping`) | `shipping_rules` | `require_shipping_address`, `fulfillment_mode` (`branch_pickup`/`courier`/`both`), `weight_grams`, `sku_code` |

> **Frontend**: Panel modular tersedia di `src/components/admin/views/Programs/ComponentDeliveryRulesPanels.tsx`, mendampingi `AssessmentDeliveryRulesPanel.tsx`.
> **Backend**: Endpoint `PUT /api/v1/admin/programs/:id/components` menormalisasi/mensanitasi seluruh key aturan di atas sebelum disimpan.

---

## 3. Validasi Ketergantungan Komponen (`FR-COMP-003`)

Implementasi terpusat di `src/components/admin/views/Programs/component-dependencies.ts` (dan peringatan non-blocking `meta.warnings` di backend `PUT /admin/programs/:id/components`):

- `qr_attendance` → memerlukan **`attendance`** aktif.
- `attendance` → memerlukan **`meeting` / `schedule`** aktif atau minimal 1 **Batch**.
- `consultation` → memerlukan **`meeting` / `schedule`** atau slot Batch aktif.
- `certificate` → memerlukan `completion_rule` (atau ambang `min_cbt_score` / `min_attendance_percentage`) dan tautan `template_id` dari *Component Tools → Certificate*.
- `shipping` → mengingatkan pengaturan `fulfillment_mode` / `sku_code`.
- `assessment` → mengingatkan penautan `blueprint_id` dari *Component Tools → Assessment Blueprint*.

### Perilaku UX di Wizard Program
- **Langkah Komponen (`ProgramComponentsStep.tsx`)**:
  - Menampilkan banner peringatan `FR-COMP-003` dengan tombol cepat **Aktifkan Prasyarat** bila komponen prasyarat tersedia.
  - Memberi notifikasi peringatan bila admin menonaktifkan komponen yang menjadi prasyarat komponen lain yang sedang aktif.
  - Menampilkan ringkasan rule (*chips*) langsung di header baris komponen tertutup.
- **Langkah Review (`ProgramReviewStep.tsx`)**:
  - Menampilkan ringkasan rule Layer 3 per komponen aktif serta daftar catatan `FR-COMP-003` yang belum terpenuhi sebelum disimpan.

---

## 4. Catatan Migrasi Laravel 11

1. Validasi payload `PUT /api/v1/admin/programs/{program}/components` menggunakan Laravel `FormRequest` per `component_definition.code` (cocokkan dengan tabel skema di Bagian 2).
2. Pastikan relasi **`ProgramAccess`** tetap menjadi satu-satunya sumber entitlement user (`grant_key` idempotent), bukan sekadar status order lunas.
3. Simpan catatan `audit_reason` pada `access_events` atau `program_events` setiap kali komposisi komponen berubah.
4. Gunakan `meta.warnings` untuk peringatan prasyarat saat status Program masih `DRAFT`, dan ubah menjadi HTTP `409 Conflict` saat transisi `POST /admin/programs/{program}/publish` bila prasyarat kritis (`qr_attendance`/`attendance`/`consultation`) belum terpenuhi.

---

## 5. Penyeragaman Tampilan Daftar (`Tag`, `Program`, `Enrollment`)

Seluruh halaman daftar di bawah menu **Workspace** diseragamkan mengikuti pola visual dan interaksi **Component Tools (`roni-026`)**:

| Menu | File View | Accent Token | Kartu Ringkasan Interaktif | Pagination |
|---|---|---|---|---|
| Tag Program | `src/components/admin/views/Tags/view.tsx` | `chart-2` | Total Tag, Active, Inactive, Archived | 10 / halaman |
| Master Program | `src/components/admin/views/Programs/view.tsx` | `chart-3` | Total Program, Published, Draft, Unpublished, Archived | 8 / halaman |
| Enrollment & Access | `src/components/admin/views/Enrollments/view.tsx` | `chart-4` | Total Akses, Active, Waiting, Suspended, Jatuh Tempo | 10 / halaman |

### Pola Standar yang Diterapkan
- **Header seragam**: label *eyebrow* kategori, judul *serif*, serta tombol `Segarkan` dan aksi utama (`Tambah Tag`, `Tambah Program` sesuai permission, `Berikan Akses`).
- **Kartu ringkasan dapat diklik**: berfungsi langsung sebagai filter cepat status/cicilan dan menampilkan state aktif yang konsisten.
- **Mode tampilan `List` (tabel) & `Grid` (kartu)**: dapat dialihkan lewat `ComponentFloatingPanel` beserta pencarian, filter status/visibilitas/cicilan, tombol reset, dan hitung filter aktif.
- **Tanpa warna hex *hardcoded* & tanpa `window.confirm`**: seluruh badge status pada `Enrollment` memakai token semantik (`chart-2`/`chart-3`/`chart-4`/`chart-5`), dan konfirmasi arsip/hapus/transisi memakai modal *in-app* `Dialog`.
- **Seluruh aksi & izin tetap utuh**: `saveComposition`, wizard `ProgramForm`, `ProgramDeliveryDialog`, permission RBAC di `Programs`, serta seluruh modal lifecycle `Enrollments` (Grant Access, Transition, Manual Bypass, Mark Paid, dan Atur Kuota) dipertahankan penuh.

