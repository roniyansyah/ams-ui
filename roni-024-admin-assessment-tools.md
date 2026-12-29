# RONI-024 · Admin Assessment Tools (Context Bank & Question Bank)

## 1. Ringkasan Tujuan
Memperbarui grup menu **Master Assessment** menjadi **Assessment Tools** (dikonfigurasi pada database **Menu Management**, bukan di-hardcode) dengan dua child menu yang saling terintegrasi erat:
1. **Context Bank (`admin://view/assessment-contexts`)** — repositori wacana, narasi, grafik/gambar, audio, video, maupun studi kasus yang dapat digunakan ulang oleh banyak soal secara dinamis.
2. **Question Bank (`admin://view/assessment-questions`)** — bank soal **7 format** dengan alur penyusunan terpandu **3 tahap**, relasi ke **Learning Topic** (modul *Material*), **Tag Question** terpisah, perhitungan **`total_examination`** dari paket ujian (*Assessment Blueprint*), serta **alur Review & Poin Mentor** yang dipertahankan.

> **Aturan Relasi Dinamis Wacana → Soal**: Soal hanya menyimpan foreign key `context_id`. Ketika isi wacana diubah di Context Bank, seluruh soal terkait otomatis menerima versi terbaru. Di Question Bank, pratinjau, dan layar peserta ujian, **hanya isi wacana (`body_content`) dan media yang ditampilkan — tanpa judul Context**. Judul Context dipakai sebagai label identifikasi internal di dalam Context Bank.

---

## 2. Konfigurasi Database Menu Management
Pada tabel `menus` (seed `backend/db.mjs`), grup menu utama diperbarui:
- `seed_key`: `'admin.group.assessment'`
- `name`: **`'Assessment Tools'`** *(sebelumnya `'Master Assessment'`)*
- Child menu:
  - `'admin.contexts'` → **`Context Bank`** (`admin://view/assessment-contexts`)
  - `'admin.questions'` → **`Question Bank`** (`admin://view/assessment-questions`)

Pada Laravel 11, ubah label melalui migration/seeder atau langsung lewat menu **System → Menu Management**.

---

## 3. Palet Warna & Pola Antarmuka
- Mengikuti pola **floating bottom-right side panel** (Search, Filter, Grid/List Toggle, Refresh, Reset, Tambah) seperti modul Branch, User, Mentor, Content Page, dan Layout Page.
- **Context Bank**: aksen utama **`chart-2`** (Biru) pada header kartu, tab aktif, statistik sorotan, dan panel floating kanan bawah.
- **Question Bank**: aksen utama **`chart-3`** (Forest / Emerald Green) pada header kartu, langkah wizard aktif, dan panel floating kanan bawah; status review memakai warna semantik (`chart-4` Amber untuk *Pending Review*, `chart-5` Coral/Red untuk *Revision Needed*) yang selalu disertai label teks.
- **Higiene Metadata**: seluruh angka menggunakan `tabular-nums`, metadata statis ditulis bersih dengan pemisah `·`, dan kontainer memakai *single-elevation* (batas garis tipis tanpa `border-l-4` atau titik berdenyut).

---

## 4. Fitur Utama Context Bank
1. **Statistik Ringkas (di atas tabel/grid)**:
   - **Total Context**
   - **Belum Berelasi** (Context dengan `questions_count === 0`)
   - **Total Topic Context**
2. **Pengelola Topic Context (`context_topics`)**:
   - Tombol **Kelola Topic Context** di bagian atas.
   - Mendukung **Add**, **Edit (inline)**, **Save**, dan **Delete**.
   - Penghapusan otomatis **ditolak (`409 Conflict`)** jika masih ada ≥1 Context yang memakai topic tersebut.
3. **Tampilan Grid & List Responsif + Pagination**:
   - Tabel List memuat: **Judul Context**, **Jumlah Question**, **Topic Context**, dan **Action**.
   - Tampilan Grid adaptif (3 kolom desktop → 2 tablet → 1 mobile); klik kartu membuka pop-up Detail Context.
4. **Kolom Action (Ikon)**:
   - **Lihat Detail Context** (pop-up wacana lengkap + tabel soal terkait)
   - **Edit Context**
   - **Add Question** (membuka tab Question Bank langsung ke Wizard Tahap 2 dengan `context_id` terpilih)
   - **Delete Context** (dialog konfirmasi; soal terkait tetap aman dengan `context_id` dilepas menjadi `null`)
5. **Editor Context (Tambah & Ubah)**:
   - Field: **Judul**, **Topic Context**, **Type Context** (`text`, `image`, `audio`, `video`, `case_study`), **URL Media** + **Upload Media** (terhubung ke `POST /api/v1/admin/media-library/upload` dan pemilih Media Library).
   - **Isi Teks Wacana**: editor bergaya Blogger dengan dua tab (**Visual** & **Code**), dukungan **Markdown** + **LaTeX (`$...$` / `$$...$$`)**, toolbar sisip cepat, serta pratinjau aman tanpa `dangerouslySetInnerHTML`.
6. **Pop-up Detail Context**:
   - Menampilkan isi wacana lengkap + media ter-render.
   - Di bawahnya terdapat tabel **Question List** terkait dengan kolom: **Question**, **Type Question**, **Learning Topic** (dari *Material*), **Question Level**, dan **Tag** (klikable → membuka tab Question Bank dengan filter `tag_id` aktif).

---

## 5. Fitur Utama Question Bank
1. **Statistik Ringkas (di atas tabel/grid)**:
   - **Total Question**
   - **Total Tag Question**
   - **Rincian Jumlah per 7 Type Question** (klikable sebagai pintasan filter tipe soal)
2. **Pengelola Tag Question (`question_tags`) — Terpisah dari Topic Context**:
   - Tombol **Kelola Tag Question** di bagian atas.
   - Mendukung **Add**, **Edit (inline)**, **Save**, dan **Delete** hanya jika tidak ada Question yang memakai tag tersebut (`409 Conflict`).
3. **Tampilan Grid & List Responsif + Pagination**:
   - Tabel List memuat: **Context** (*isi wacana saja tanpa judul*, atau kosong jika mandiri), **Question**, **Type Question**, **Learning Topic** (*Material*), **Question Level**, **Tag Question**, **Total Examination** (jumlah blueprint/paket ujian yang memuat soal), dan **Action** (*Detail*, *Edit*, *Review & Poin*, *Hapus*).
4. **Wizard Tambah / Ubah Question (3 Tahap)**:
   - **Tahap 1 — Context & Type Question**: pilih Context (opsional / bisa dilewati, menampilkan pratinjau *isi wacana saja tanpa judul*) dan pilih 1 dari 7 tipe soal.
   - **Tahap 2 — Write Question**: pilih **Learning Topic**, **Question Level** (`easy`, `medium`, `hard`, `hots`), **Tag Question** (multi-pilih), **Question Estimate Time** (detik), **Bobot Skor** (`score_weight`), **Isi Question** (Visual/Code + Markdown/LaTeX), **Builder Kunci Jawaban** interaktif sesuai tipe soal, serta **Pembahasan / Explanation** opsional (editor Visual/Code + Markdown/LaTeX sama seperti Question).
   - **Tahap 3 — Pratinjau & Status**: simulasi tampilan peserta ujian interaktif (wacana tanpa judul + stem + interaksi jawab + pembahasan), pilih **Status** (`draft`, `pending_review`, `approved`, `revision_needed`), dan simpan.
5. **Alur Review & Poin Mentor (Dipertahankan)**:
   - Mendukung aksi *Ajukan Review* (`submit-review`), *Setujui + Poin Mentor* (`approve`), *Minta Revisi / Tolak* (`reject`), serta *Bulk Review* multi-centang.

---

## 6. Spesifikasi 7 Type Question & Payload JSON

Semua soal menggunakan kolom `type` terstandar dengan struktur `payload` dan `answer_key` JSON yang kompatibel penuh dengan **PostgreSQL JSONB / MySQL JSON** pada Laravel 11.

| Kode `type` | Label UI | `payload` JSON | `answer_key` JSON |
| :--- | :--- | :--- | :--- |
| `single_choice` | Multiple Choice (Single Choice) | `{ options: [{ key: "A", text: "...", score?: 0 }] }` | `"B"` |
| `mcma` | Multiple Choice Multiple Answer (MCMA) | `{ options: [{ key: "A", text: "..." }], scoring_mode: "exact" \| "partial" }` | `["A", "C"]` |
| `true_false` | True / False / Categorize | `{ mode: "single" \| "categorize", categories: ["Benar", "Salah"], statements: [{ id: "s1", text: "..." }] }` | `{ mode: "single", value: "FALSE" }` atau `{ mode: "categorize", map: { s1: "Benar" } }` |
| `short_answer` | Fill in the Blank / Short Answer | `{ mode: "short" \| "cloze", case_sensitive: false, blanks: [{ id: "1", placeholder: "..." }] }` | `{ accepted: ["5", "lima"] }` atau `{ blanks: { "1": ["QRIS"] } }` |
| `matching` | Matching / Drag & Drop / Reorder | `{ mode: "matching" \| "reorder", left: [{ id: "l1", text: "..." }], right: [{ id: "r1", text: "..." }], items: [{ id: "i1", text: "..." }] }` | `{ pairs: { l1: "r2" } }` atau `{ order: ["i2", "i1", "i3"] }` |
| `hotspot` | Hot Text / Hotspot | `{ mode: "hot_text" \| "hotspot", text_tokens: [{ id: "t1", text: "..." }], image_url: "...", markers: [{ id: "h1", label: "Area 1", x: 42.5, y: 31.0, radius: 8 }] }` | `{ token_ids: ["t2", "t5"] }` atau `{ marker_ids: ["h1"] }` |
| `essay` | Essay / Uraian | `{ min_words?: 50, max_words?: 500, keywords: ["..."], rubric: [{ id: "rb1", criterion: "...", max_points: 10 }] }` | `{ sample_answer: "..." }` |

> Koordinat `hotspot` disimpan dalam persentase (`0–100`) terhadap lebar & tinggi gambar agar tetap presisi di layar desktop, tablet, maupun ponsel.

---

## 7. Endpoint API (`/api/v1/assessment/*`)

Semua endpoint membutuhkan autentikasi admin (`auth.requireAuth`, `auth.requireAdmin`).

### A. Topic Context & Context Bank
| Method | Endpoint | Keterangan |
| :--- | :--- | :--- |
| `GET` | `/assessment/context-topics` | Daftar `context_topics` lengkap dengan `contexts_count`. |
| `POST` | `/assessment/context-topics` | Tambah topic baru (`name` wajib & unik). |
| `PUT` | `/assessment/context-topics/:id` | Ubah nama topic. |
| `DELETE` | `/assessment/context-topics/:id` | Hapus topic; menolak `409` bila `contexts_count > 0`. |
| `GET` | `/assessment/contexts` | Daftar context + `stats` (`total_contexts`, `unlinked_contexts`, `total_topics`) + filter (`search`, `topic_id`, `media_type`, `relation=linked\|unlinked`) + paginasi (`page`, `per_page`). |
| `GET` | `/assessment/contexts/:id` | Detail context lengkap beserta `questions[]` terkait (`id`, `stem`, `type`, `difficulty`, `learning_topic`, `tags`, `status`). |
| `POST` | `/assessment/contexts` | Buat context baru (`title`, `topic_id`, `media_type`, `media_url`, `content_format`, `body_content`). |
| `PUT` | `/assessment/contexts/:id` | Perbarui context (seluruh soal terkait otomatis melihat versi terbaru). |
| `DELETE` | `/assessment/contexts/:id` | Hapus context & set `context_id = null` pada soal yang sebelumnya terkait. |

### B. Tag Question & Question Bank
| Method | Endpoint | Keterangan |
| :--- | :--- | :--- |
| `GET` | `/assessment/question-tags` | Daftar `question_tags` lengkap dengan `questions_count`. |
| `POST` | `/assessment/question-tags` | Tambah tag baru (`name` wajib & unik). |
| `PUT` | `/assessment/question-tags/:id` | Ubah nama tag. |
| `DELETE` | `/assessment/question-tags/:id` | Hapus tag; menolak `409` bila `questions_count > 0`. |
| `GET` | `/assessment/questions` | Daftar question + `stats` (`total_questions`, `total_tags`, `by_type`) + filter (`search`, `context_id`, `type`, `learning_topic_id`, `difficulty`, `tag_id`, `status`) + paginasi. Tiap item menyertakan `context_body` (tanpa judul), `learning_topic`, `tags[]`, dan `total_examination`. |
| `GET` | `/assessment/questions/:id` | Detail satu soal lengkap beserta `payload`, `answer_key`, `context` (isi wacana saja di view soal), `learning_topic`, `tags[]`, dan `total_examination`. |
| `POST` | `/assessment/questions` | Buat soal baru (mendukung `context_id`, `learning_topic_id`, `tag_ids[]`, `type`, `difficulty`, `estimated_seconds`, `stem`, `stem_format`, `payload`, `answer_key`, `explanation`, `explanation_format`, `score_weight`, `status`). |
| `PUT` | `/assessment/questions/:id` | Perbarui soal. |
| `DELETE` | `/assessment/questions/:id` | Hapus soal & bersihkan referensi di `exam_packages.question_ids`. |
| `POST` | `/assessment/questions/:id/submit-review` | Ajukan soal ke status `pending_review`. |
| `POST` | `/assessment/questions/:id/approve` | Setujui soal (`approved`) & tetapkan `points_rewarded`. |
| `POST` | `/assessment/questions/:id/reject` | Kembalikan soal (`revision_needed`) beserta `review_notes`. |
| `POST` | `/assessment/questions/bulk-review` | Persetujuan/revisi massal (`question_ids[]`, `action`, `points_rewarded`, `review_notes`). |

### C. Media Upload & Referensi Eksternal
- `POST /api/v1/admin/media-library/upload` — unggah gambar/audio/video untuk wacana & hotspot.
- `GET /api/v1/admin/media-library` — pilih ulang aset media yang sudah pernah diunggah.
- `GET /api/v1/learning/topics` — sumber data `Learning Topic` dari modul *Material*.

---

## 8. Rancangan Skema Database Laravel 11

### Tabel `context_topics`
- `id` (BIGINT PK)
- `name` (VARCHAR 80 UNIQUE)
- `slug` (VARCHAR 96 UNIQUE)
- `created_at`, `updated_at`

### Tabel `assessment_contexts`
- `id` (BIGINT PK)
- `topic_id` (BIGINT FK → `context_topics.id` nullable, `restrictOnDelete`)
- `title` (VARCHAR 200) — *label internal di Context Bank*
- `media_type` (ENUM: `text`, `image`, `audio`, `video`, `case_study`, default `text`)
- `media_url` (VARCHAR 500 nullable)
- `content_format` (ENUM: `auto`, `html`, `markdown`, `latex`, default `auto`)
- `body_content` (LONGTEXT) — *isi wacana yang ditampilkan di Question Bank & ujian*
- `created_by`, `updated_by` (BIGINT FK → `users.id` nullable)
- `created_at`, `updated_at`

### Tabel `question_tags`
- `id` (BIGINT PK)
- `name` (VARCHAR 80 UNIQUE)
- `slug` (VARCHAR 96 UNIQUE)
- `created_at`, `updated_at`

### Tabel `questions`
- `id` (BIGINT PK)
- `context_id` (BIGINT FK → `assessment_contexts.id` nullable, `nullOnDelete`)
- `learning_topic_id` (BIGINT FK → `learning_topics.id` nullable, `nullOnDelete`)
- `type` (ENUM: `single_choice`, `mcma`, `true_false`, `short_answer`, `matching`, `hotspot`, `essay`)
- `difficulty` (ENUM: `easy`, `medium`, `hard`, `hots`, default `medium`)
- `estimated_seconds` (INT default `60`)
- `stem` (LONGTEXT)
- `stem_format` (ENUM: `auto`, `html`, `markdown`, `latex`, default `auto`)
- `payload` (JSON)
- `answer_key` (JSON)
- `explanation` (LONGTEXT nullable)
- `explanation_format` (ENUM: `auto`, `html`, `markdown`, `latex`, default `auto`)
- `score_weight` (DECIMAL(8,2) default `1`)
- `status` (ENUM: `draft`, `pending_review`, `approved`, `revision_needed`, default `draft`)
- `review_notes` (TEXT nullable)
- `reviewed_by` (BIGINT FK → `users.id` nullable)
- `reviewed_at` (TIMESTAMP nullable)
- `points_rewarded` (INT default `0`)
- `created_by` (BIGINT FK → `users.id` nullable)
- `created_at`, `updated_at`
- Indeks: `(type, status)`, `(learning_topic_id)`, `(context_id)`, `(difficulty)`.

### Tabel Pivot `question_question_tag`
- `question_id` (BIGINT FK → `questions.id`, `cascadeOnDelete`)
- `question_tag_id` (BIGINT FK → `question_tags.id`, `restrictOnDelete`)
- Primary Key: `(question_id, question_tag_id)`

### Relasi `total_examination`
- Dihitung dari pivot paket ujian (`exam_package_questions` / `exam_packages.question_ids`) dengan `withCount('examPackages')`.

---

## 9. Perlindungan Keamanan
- **Sanitasi Konten Rich Text**: seluruh `body_content`, `stem`, dan `explanation` dibersihkan dari tag/atribut berisiko di server dan dirender di klien melalui `SafeHtmlRenderer` tanpa `dangerouslySetInnerHTML`.
- **Validasi Upload Media & URL**: upload file diwajibkan terautentikasi admin, dibatasi jenis MIME (gambar/audio/video) dan ukuran file, serta URL media hanya menerima path relatif (`/`) atau `http(s)://`.
- **Integritas Foreign Key**: penghapusan `context_topics` dan `question_tags` ditolak di backend (`409 Conflict`) bila masih digunakan, mencegah kondisi *race condition* atau referensi yatim.
- **Hak Akses & Validasi Status**: seluruh endpoint CRUD & Review wajib melalui guard admin serta validasi tipe soal, level, dan status terhadap whitelist ENUM.
