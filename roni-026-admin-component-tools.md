# roni-026 — Admin Component Tools, Delivery Rules, Monitor IRT & Portal Ujian Siswa

Dokumentasi perubahan dan spesifikasi teknis modul **Component Tools** (`admin.group.component`), **Assessment Delivery Rules (Layer 3: Program)**, **Monitor (Live Proctoring, IRT/CTT Analysis & Results)**, serta **Portal Ujian & Hasil Siswa** untuk memudahkan pemeliharaan dan migrasi backend ke **Laravel 11** (+ microservice psikometrik Python `pyirt`/`mirt`/`scipy` bila diperlukan).

---

## 1. Struktur Menu Management (`Component Tools`)

Parent menu `admin.group.component` (`id: 50`, `order: 50`, icon `Blocks`) di `backend/db.mjs` menaungi **7 submenu** yang seluruhnya telah terpetakan di `src/components/admin/layout/AdminLayout.tsx`:

| ID | `seed_key` | Nama Menu | Route View | Permission |
|---|---|---|---|---|
| 51 | `admin.media-library` | Media Library | `admin://view/media-library` | `media-asset.upload` |
| 52 | `admin.blueprints` | Assessment Blueprint | `admin://view/component-assessments` | `manage_learning_content` |
| 53 | `admin.cert-templates` | Certificate | `admin://view/component-certificates` | `certificate-template.view` |
| 54 | `admin.component-forums` | Forum | `admin://view/component-forums` | `component-definition.view\|manage_learning_content` |
| 55 | `admin.component-participants` | Participant | `admin://view/component-participants` | `component-definition.view\|manage_learning_content` |
| 56 | `admin.component-schedules` | Schedule | `admin://view/component-schedules` | `component-schedule.manage` |
| 57 | `admin.component-links` | Link | `admin://view/component-links` | `component-link.manage` |

> Seluruh view Component Tools menggunakan komponen bersama **`ComponentFloatingPanel`** (`src/components/admin/views/ComponentToolsShared/FloatingPanel.tsx`) untuk konsistensi navigasi aksi & filter.

---

## 2. Spesifikasi Modul Component Tools

### 2.1 Media Library (`media-library`)
Mendukung dua sumber aset sekaligus: **upload file fisik** dan **tautan eksternal/embed**.
- Field penting: `title`, `media_type` (`video_embed` | `audio` | `pdf` | `document` | `external_link`), `source_url`, `folder`, `learning_topic_id`, `program_id`, `estimated_seconds`, `is_downloadable`, `usage_count`.
- Statistik response (`meta`): `total_storage_bytes`, `total_storage_mb`, `total_estimated_seconds`.
- Saat `is_downloadable === false`, `download_url` di-set `null` di backend.

### 2.2 Assessment Blueprint & Taksonomi Terpisah (`component-assessments`)
- **Pemisahan Taksonomi**: `assessment_tags` (`/assessment/tags`) **terpisah** dari `question_tags` (Question Bank) dan `context_topics` (Context Bank).
- **Blueprint Wizard (`BlueprintWizardDialog.tsx`)**:
  - `visual_mode`: `'utbk' | 'cpns' | 'standard'`
  - `scoring_mode`: `'same_weight' | 'custom_weight' | 'scale_score' | 'irt_classical'`
  - `irt_config`: `{ engine: 'irt' | 'ctt', model: '1pl' | '2pl' | '3pl' | 'proportional', output_scale: '0_100' | '100_1000' }`
  - `duration_minutes`, `timer_mode` (`'countdown' | 'no_limit'`), `enforce_section_timer`, `prevent_backtracking`, `randomize_option_order`, `passing_grade`
  - `sections[]`: `{ id, subject, section_timer_minutes, transition_mode, break_duration_seconds, question_ids[] }`
- **Aturan Dinamis Context Bank**: Stimulus bacaan dari Context Bank yang dikirim ke peserta **hanya** mengirim `context_body`, `context_format`, `context_media_url`, dan `context_media_type` — **tidak pernah** mengirim judul context (`title`).

### 2.3 Certificate (`component-certificates`)
- Mengelola template sertifikat melalui `/admin/certificates/templates` (CRUD dengan flag `is_active`).

### 2.4 Forum (`component-forums`)
- Antrean tautan **Grup WhatsApp kelas pasca-enrollment** per siswa & program.
- Status otomatis di backend:
  - `pending_link` bila `whatsapp_group_link` kosong.
  - `active` bila `whatsapp_group_link` terisi (mengisi `notified_at` otomatis saat pertama kali aktif atau saat `notify_student: true`).
- Ringkasan `meta.summary`: `total`, `pending_link`, `active`.

### 2.5 Participant (`component-participants`)
- Mengelola pendaftaran **Single** dan **Double**, peran **Leader** / **Member**, serta masa aktif akses (`30d` | `90d` | `lifetime` → menghitung `access_expires_at` otomatis).
- Untuk `enrollment_type === 'double'` & `group_role === 'leader'`, backend otomatis membuat `invitation_code` berformat `ARK-DBL-XXXX`.
- Admin dapat membuat ulang kode via `POST /admin/component-participants/:id/regenerate-code` dan memasangkan pasangan secara dua arah (`paired_with_participant_id`).
- Siswa dapat menukar kode via `POST /workspace/participants/redeem-invite`, yang otomatis menghubungkan pasangan dan membuka `materials_unlocked = true`.

### 2.6 Schedule (`component-schedules`)
- Dilengkapi aksi **Pengalihan Mentor Pengganti** (`POST /learning/class-sessions/:id/transfer-mentor`) dengan payload `{ mentor_id, reason? }`.
  - Menyimpan jejak `transferred_from_mentor_id` dan `transfer_reason`.
- Dilengkapi unggah **Foto Dokumentasi Sesi (opsional)** (`POST /learning/class-sessions/:id/documentation-photo`) dengan payload `{ photo_url }`.
  - Menyimpan `documentation_photo_url` dan `documentation_uploaded_at`.

### 2.7 Link (`component-links`)
- Mengelola tautan eksternal kelas dengan flag **`is_locked_by_installment`** (kunci otomatis bila cicilan belum lunas), `visible_to_students`, `is_open_new_tab`, `sort_order`, `program_id`, dan `mentor_id`.
- Mentor juga dapat membagikan link sumber belajar langsung melalui `GET/POST /workspace/mentor/links`.

---

## 3. Assessment Delivery Rules (Layer 3: Program)

Diimplementasikan di `src/components/admin/views/Programs/AssessmentDeliveryRulesPanel.tsx` dan disimpan pada `program.components[].configuration.delivery_rules`:
- **`blueprint_id`**: Relasi ke Master Blueprint (`Component Tools > Assessment Blueprint`).
- **`access_mode`**: `'always_open' | 'scheduled_window'` (`starts_at`, `ends_at`).
- **`max_attempts`** & **`attempt_reset_days`**.
- **`result_type`**: `'pass_fail' | 'grade' | 'point' | 'score_only'`, `passing_score`, `reward_points`, `grade_ranges[]` (default A: 85–100, B: 70–84, C: 55–69, D: 0–54).
- **`explanation_policy`**: `'immediate' | 'after_window' | 'manual' | 'hidden'` (backend juga mendukung alias lama `'after_submit'` dan `'after_program_ends'`).
- **`required_for_certificate`**: boolean penentu syarat kelulusan sertifikat.
- **`security_checklist`**:
  - UI Program menyimpan `{ require_token, fullscreen, block_tab_switch, block_copy_paste }`.
  - Backend `GET /exams/packages/:id` dan `GET /exams/:attemptId/questions` menormalisasi otomatis kedua konvensi nama field sehingga runner ujian siswa selalu menerima `{ require_token, fullscreen_lock, block_tab_switch, disable_copy_paste }`.

---

## 4. Kontrak Engine IRT / CTT (`backend/services/irtEngine.mjs`)

Engine pure-JS berikut dirancang agar payload-nya siap dipindahkan ke microservice Python (`pyirt` / `mirt` / `scipy`) yang dipanggil dari Laravel 11 Queue Job:

- **Fungsi utama**:
  - `evaluateQuestionAnswer(question, userAnswer)` → `{ is_correct: 1 | 0 | null, option_key }`
  - `extractBlueprintItems(packageRecord)`
  - `scoreSingleAttempt({ packageRecord, answers, questionsById, droppedMap })`
  - `normalizeScoringMode(raw)`
  - `runItemAnalysisEngine({ packageRecord, attempts, questions, droppedMap })`
- **Model psikometrik**:
  - `1pl` (Rasch: difficulty `b` + person ability `theta`)
  - `2pl` (`b` + discrimination `a` + `theta`)
  - `3pl` (`b` + `a` + pseudo-guessing `c` + `theta`)
  - `proportional` (CTT inverse p-value weighting)
- **Anulir butir soal (`droppedMap`)**: mendukung kebijakan `'exclude'` (keluarkan dari pembagi) dan `'bonus_credit'` (berikan poin penuh kepada seluruh peserta).
- **Publikasi hasil**: Untuk mode `irt_classical`, saat siswa submit ujian (`POST /exams/:attemptId/submit`), `final_score` ditahan (`null`) dan `is_published = false` sampai admin menjalankan kalkulasi dan mempublikasikan hasil melalui `POST /assessment/analysis/:packageId/publish`.

---

## 5. Portal Ujian & Hasil Siswa (`src/app/exams/**`)

### 5.1 Konfirmasi Pra-Ujian (`src/app/exams/[packageId]/page.tsx`)
- Menampilkan metadata paket dari `GET /exams/packages/:id`: `scoring_mode`, `visual_mode`, `question_count`, `passing_grade`, `reward_points`, ringkasan `sections[]`, dan badge `security_checklist`.
- Apabila `security_checklist.require_token === true`, menampilkan input **Token Ujian (6 karakter)** yang divalidasi di backend `POST /exams/start`.

### 5.2 Runner Sesi Ujian (`src/app/exams/session/[attemptId]/page.tsx`)
- **Timer & Heartbeat**: Countdown `duration_minutes * 60 + extra_time_seconds` (atau count-up untuk `timer_mode === 'no_limit'`), plus heartbeat setiap 15 detik (`POST /exams/:attemptId/heartbeat`) untuk menyinkronkan `extra_time_seconds`, `paused_at`, dan force-submit (`proctor_status === 'completed'`).
- **Layout adaptif**: Split-pane bacaan (`context_body` & media, **tanpa judul context**) untuk `visual_mode === 'utbk'` menggunakan `SafeHtmlRenderer`.
- **Dukungan 7 tipe soal**: `single_choice`/`mcq`/`single`, `mcma`, `true_false` (single/categorize), `short_answer`, `matching` (pairs/reorder), `hotspot` (hot_text/markers), dan `essay`.
- **Kontrol keamanan & navigasi**: `prevent_backtracking`, `disable_copy_paste` (`select-none` + intercept copy/cut/paste), `fullscreen_lock`, `block_tab_switch` dengan counter peringatan ke `POST /exams/:attemptId/log`, jeda antar sub-tes (`break_duration_seconds`), sinkronisasi flag ragu-ragu (`flagged`), dan dialog konfirmasi submit in-app (`Dialog` shadcn, tanpa `window.confirm`).

### 5.3 Hasil & Pembahasan (`src/app/exams/result/[attemptId]/page.tsx`)
- Menampilkan banner **kalibrasi IRT masih menunggu publikasi** bila `scoring_mode === 'irt_classical' && !is_published`.
- Ringkasan status lulus/gagal, `raw_score`, `final_score`, `theta_estimate`, badge `grade`, `reward_points`, `tab_switch_count`, progress bar `section_breakdown`, serta tombol ulangi ujian yang mempertahankan `program_access_id`.
- Pembahasan soal (`review[]`) dirender melalui `SafeHtmlRenderer` dan dikontrol ketat oleh `explanation_policy` + status `is_published`.

---

## 6. Daftar Endpoint API (`/api/v1`)

### Component Tools (Admin)
| Method | Endpoint | Deskripsi |
|---|---|---|
| `GET/POST/PUT/DELETE` | `/admin/media-library` (`upload`, `link`, `/:id`) | Upload file, tambah tautan eksternal, edit metadata, soft delete |
| `GET/POST/PUT/DELETE` | `/admin/certificates/templates` (`/:id`) | CRUD template sertifikat |
| `GET/POST/PUT/DELETE` | `/admin/component-forums` (`/:id`) | Antrean & aktivasi tautan Grup WhatsApp kelas |
| `GET/POST/PUT/DELETE` | `/admin/component-participants` (`/:id`) | CRUD peserta Single/Double, Leader/Member, masa aktif |
| `POST` | `/admin/component-participants/:id/regenerate-code` | Buat ulang `invitation_code` (`ARK-DBL-XXXX`) |
| `POST` | `/learning/class-sessions/:id/transfer-mentor` | Alihkan sesi ke mentor pengganti (`{ mentor_id, reason? }`) |
| `POST` | `/learning/class-sessions/:id/documentation-photo` | Simpan URL foto dokumentasi (`{ photo_url }`) |
| `GET/POST/PUT/DELETE` | `/learning/components/links` (`/:id`) | CRUD tautan eksternal termasuk `is_locked_by_installment` |

### Blueprint, Proctoring, Analysis & Results (Admin)
| Method | Endpoint | Deskripsi |
|---|---|---|
| `GET/POST/PUT/DELETE` | `/assessment/tags` (`/:id`) | Taksonomi tag khusus Assessment Blueprint |
| `GET/POST/PUT/DELETE` | `/assessment/blueprints` (`/:id`) | CRUD Master Blueprint ujian |
| `GET` | `/assessment/proctor/live` | Pantau peserta ujian aktif secara real-time |
| `GET/POST` | `/assessment/proctor/tokens/active`, `/tokens/generate` | Daftar & generate token proktor 6 karakter |
| `POST` | `/assessment/proctor/attempts/:id/action` | Aksi: `warn`, `pause`, `resume`, `reset`, `extra_time`, `disqualify`, `force_submit` |
| `GET` | `/assessment/proctor/incidents` | Log insiden pelanggaran anti-cheat |
| `GET/POST` | `/assessment/analysis/:packageId`, `/calculate` | Ambil atau jalankan ulang engine IRT/CTT |
| `POST` | `/assessment/analysis/:packageId/drop-question` | Anulir soal (`exclude` / `bonus_credit`) & hitung ulang |
| `POST` | `/assessment/analysis/:packageId/publish` | Publikasikan skor resmi ke portal siswa |
| `GET` | `/assessment/results/:packageId`, `/export-csv` | Rekap nilai peserta & ekspor CSV |

### Student Workspace & Exams
| Method | Endpoint | Deskripsi |
|---|---|---|
| `GET` | `/workspace/forums` | Daftar tautan Grup WA milik siswa |
| `POST` | `/workspace/participants/redeem-invite` | Tukar kode invitasi pasangan Double |
| `GET/POST` | `/workspace/mentor/links` | Akses/bagikan tautan sumber belajar mentor |
| `GET` | `/exams/packages/:id` | Detail paket + `sections`, `security_checklist`, `explanation_policy`, `reward_points` |
| `POST` | `/exams/start` | Mulai/lanjutkan attempt (validasi `token_code` bila wajib) |
| `GET` | `/exams/:attemptId/questions` | Daftar soal + stimulus bacaan dinamis (tanpa judul context) + `meta` |
| `POST` | `/exams/:attemptId/answers` | Simpan `answer` dan/atau `flagged` |
| `POST` | `/exams/:attemptId/submit` | Penilaian & simpan matriks ke `exam_item_responses` |
| `GET` | `/exams/:attemptId/result` | Hasil, `theta_estimate`, `grade`, `section_breakdown`, dan `review` terfilter policy |
| `POST` | `/exams/:attemptId/log` | Catat event anti-cheat & naikkan `tab_switch_count` |
| `POST` | `/exams/:attemptId/heartbeat` | Sinkronisasi `proctor_status`, `paused_at`, `extra_time_seconds` |

---

## 7. Rancangan Migrasi Database Laravel 11

### 7.1 Penambahan Kolom `media_assets`
```php
Schema::table('media_assets', function (Blueprint $table) {
    $table->string('title')->nullable()->after('original_name');
    $table->string('media_type', 32)->default('document')->after('title'); // video_embed|audio|pdf|document|external_link
    $table->text('source_url')->nullable()->after('media_type');
    $table->foreignId('learning_topic_id')->nullable()->constrained('learning_topics')->nullOnDelete();
    $table->unsignedInteger('estimated_seconds')->default(0);
    $table->boolean('is_downloadable')->default(true);
    $table->unsignedInteger('usage_count')->default(0);
});
```

### 7.2 Tabel `assessment_tags` & Pivot `assessment_blueprint_tag`
```php
Schema::create('assessment_tags', function (Blueprint $table) {
    $table->id();
    $table->string('name');
    $table->string('slug')->unique();
    $table->timestamps();
});
```

### 7.3 Tabel `component_forums`
```php
Schema::create('component_forums', function (Blueprint $table) {
    $table->id();
    $table->foreignId('enrollment_id')->nullable()->constrained()->nullOnDelete();
    $table->foreignId('program_id')->constrained()->cascadeOnDelete();
    $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
    $table->string('title');
    $table->text('whatsapp_group_link')->nullable();
    $table->string('status', 24)->default('pending_link'); // pending_link|active
    $table->timestamp('notified_at')->nullable();
    $table->timestamps();
});
```

### 7.4 Tabel `program_participants`
```php
Schema::create('program_participants', function (Blueprint $table) {
    $table->id();
    $table->foreignId('enrollment_id')->nullable()->constrained()->nullOnDelete();
    $table->foreignId('transaction_id')->nullable()->constrained('finance_transactions')->nullOnDelete();
    $table->foreignId('program_id')->constrained()->cascadeOnDelete();
    $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
    $table->string('batch_name')->nullable();
    $table->unsignedInteger('max_enrolled_limit')->default(30);
    $table->enum('enrollment_type', ['single', 'double'])->default('single');
    $table->enum('group_role', ['leader', 'member'])->default('leader');
    $table->foreignId('paired_with_participant_id')->nullable()->constrained('program_participants')->nullOnDelete();
    $table->string('invitation_code', 32)->nullable()->index();
    $table->timestamp('invite_redeemed_at')->nullable();
    $table->string('match_method', 32)->default('auto');
    $table->enum('access_lifetime_type', ['30d', '90d', 'lifetime'])->default('90d');
    $table->timestamp('access_expires_at')->nullable();
    $table->boolean('materials_unlocked')->default(true);
    $table->text('notes')->nullable();
    $table->timestamps();
});
```

### 7.5 Tabel `exam_item_responses` & Kolom IRT di `exam_attempts`
```php
Schema::table('exam_attempts', function (Blueprint $table) {
    $table->decimal('raw_score', 8, 2)->default(0);
    $table->decimal('final_score', 8, 2)->nullable();
    $table->decimal('theta_estimate', 6, 3)->nullable();
    $table->boolean('is_published')->default(false);
    $table->unsignedInteger('extra_time_seconds')->default(0);
    $table->unsignedInteger('tab_switch_count')->default(0);
    $table->timestamp('paused_at')->nullable();
    $table->string('proctor_status', 24)->default('active');
    $table->json('section_breakdown')->nullable();
});

Schema::create('exam_item_responses', function (Blueprint $table) {
    $table->id();
    $table->foreignId('attempt_id')->constrained('exam_attempts')->cascadeOnDelete();
    $table->foreignId('package_id')->constrained('exam_packages')->cascadeOnDelete();
    $table->foreignId('user_id')->constrained()->cascadeOnDelete();
    $table->foreignId('question_id')->constrained('assessment_questions')->cascadeOnDelete();
    $table->string('option_key', 16)->nullable();
    $table->tinyInteger('is_correct')->nullable(); // 1|0|null (blank)
    $table->decimal('item_score', 8, 2)->default(0);
    $table->timestamps();
    $table->unique(['attempt_id', 'question_id']);
});
```

### 7.6 Kolom Tambahan Jadwal & Link Eksternal
- `class_sessions`: `transferred_from_mentor_id` (nullable FK `users`), `transfer_reason` (nullable text), `documentation_photo_url` (nullable text), `documentation_uploaded_at` (nullable timestamp).
- `external_links`: `is_locked_by_installment` (boolean default `false`), `visible_to_students` (boolean default `true`), `mentor_id` (nullable FK `users`).

---

## 8. Catatan Keamanan Migrasi Laravel 11

1. **Sanitasi HTML/Markdown**: Pastikan seluruh `stem`, `explanation`, dan `context_body` tetap disanitasi di server (`HTMLPurifier`) dan di client (`SafeHtmlRenderer`) sebelum dirender.
2. **Jangan bocorkan `answer_key` / `explanation` / judul Context Bank**: Endpoint `GET /exams/{attemptId}/questions` hanya boleh mengirim isi bacaan & media dari `assessment_contexts`, dan **wajib** menyembunyikan `answer_key` serta `explanation` sampai `GET /exams/{attemptId}/result` lolos pengecekan `explanation_policy` dan `is_published`.
3. **Otorisasi & Validasi Input**: Gunakan Laravel FormRequest & Policy agar siswa hanya dapat membaca/mengubah `exam_attempt` miliknya sendiri, dan validasi `token_code` dilakukan di sisi server dalam transaksi database.
4. **Ekspor CSV**: Tetap gunakan sanitasi formula injection (`csvCell`) pada kolom teks seperti nama siswa dan email.
