# Dokumentasi API: Assessment Tools (Layer 1 CBT)

> Spesifikasi lengkap dan rancangan migrasi Laravel 11 terbaru tersedia di **`/roni-024-admin-assessment-tools.md`**.

Modul **Master Assessment** telah diganti namanya menjadi **Assessment Tools** pada database Menu Management (`admin.group.assessment`).

---

## 1. Topic Context (`/api/v1/assessment/context-topics`)
- `GET /assessment/context-topics` — daftar topic beserta `contexts_count`.
- `POST /assessment/context-topics` — tambah topic (`{ name }`).
- `PUT /assessment/context-topics/:id` — ubah nama topic (`{ name }`).
- `DELETE /assessment/context-topics/:id` — hapus topic (mengembalikan `409` jika masih digunakan oleh Context).

## 2. Context Bank (`/api/v1/assessment/contexts`)
- `GET /assessment/contexts` — parameter: `search`, `topic_id`, `media_type`, `relation` (`linked|unlinked`), `page`, `per_page`. Mengembalikan `data`, `meta`, dan `stats` (`total_contexts`, `unlinked_contexts`, `total_topics`).
- `GET /assessment/contexts/:id` — detail wacana beserta daftar `questions[]` terkait (`id`, `stem`, `type`, `difficulty`, `learning_topic`, `tags`, `status`).
- `POST /assessment/contexts` — simpan wacana baru (`title`, `topic_id`, `media_type`, `media_url`, `content_format`, `body_content`).
- `PUT /assessment/contexts/:id` — perbarui wacana (tercermin dinamis pada semua soal terkait; sisi soal/ujian hanya menampilkan `body_content` & media tanpa judul).
- `DELETE /assessment/contexts/:id` — hapus wacana dan lepas relasi soal terkait (`context_id = null`).

## 3. Tag Question (`/api/v1/assessment/question-tags`)
- `GET /assessment/question-tags` — daftar tag soal terpisah dari Topic Context beserta `questions_count`.
- `POST /assessment/question-tags` — tambah tag (`{ name }`).
- `PUT /assessment/question-tags/:id` — ubah nama tag (`{ name }`).
- `DELETE /assessment/question-tags/:id` — hapus tag (mengembalikan `409` jika masih digunakan oleh Question).

## 4. Question Bank (`/api/v1/assessment/questions`)
- `GET /assessment/questions` — parameter: `search`, `context_id`, `type`, `learning_topic_id`, `difficulty`, `tag_id`, `status`, `page`, `per_page`. Mengembalikan `data` (lengkap dengan `context_body` tanpa judul, `learning_topic`, `tags`, `total_examination`), `meta`, dan `stats` (`total_questions`, `total_tags`, `by_type`).
- `GET /assessment/questions/:id` — detail soal lengkap termasuk `payload` & `answer_key` JSON untuk 7 tipe soal (`single_choice`, `mcma`, `true_false`, `short_answer`, `matching`, `hotspot`, `essay`).
- `POST /assessment/questions` — tambah soal baru.
- `PUT /assessment/questions/:id` — perbarui soal.
- `DELETE /assessment/questions/:id` — hapus soal & bersihkan referensi di `exam_packages.question_ids`.
- `POST /assessment/questions/:id/submit-review` — ajukan ke `pending_review`.
- `POST /assessment/questions/:id/approve` — setujui soal (`approved`) beserta `points_rewarded`.
- `POST /assessment/questions/:id/reject` — kembalikan soal (`revision_needed`) beserta `review_notes`.
- `POST /assessment/questions/bulk-review` — review massal (`question_ids`, `action`, `points_rewarded`, `review_notes`).

## 5. Media Upload & Learning Topic
- `POST /api/v1/admin/media-library/upload` — unggah media gambar/audio/video untuk wacana & gambar hotspot.
- `GET /api/v1/admin/media-library` — daftar media tersimpan untuk dipakai ulang.
- `GET /api/v1/learning/topics` — referensi `Learning Topic` dari modul *Material*.
