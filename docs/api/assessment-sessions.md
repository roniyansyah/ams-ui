# Dokumentasi API: Assessment Sessions, Proctoring & Pelaporan CBT

Spesifikasi endpoint backend untuk penjadwalan sesi ruang ujian online/offline (*Assessment Sessions*), penugasan pengawas (*Proctor Assignment*), roster peserta hybrid (*Dynamic Token Check-In*), dan ekspor pelaporan dual-format (CSV Rekap Nilai, Berita Acara, dan Kartu Peserta) pada arsitektur CBT Layer 4 Arkanin Management System.

---

## 1. Question Review & Gamifikasi Mentor (`/api/v1/assessment/questions`)

### 1.1 Ajukan Review Butir Soal
Mengubah status soal dari `draft` ke `under_review`.
- **URL**: `POST /api/v1/assessment/questions/{id}/submit-review`
- **Auth**: `Bearer Token` (Sanctum)
- **Response `200 OK`**:
```json
{
  "success": true,
  "message": "Question submitted for review successfully",
  "data": { "id": 10, "status": "under_review" }
}
```

### 1.2 Setujui Soal & Berikan Poin Mentor (Approve)
Menyetujui soal, mencatat catatan reviewer, dan memberikan reward poin gamifikasi mentor dengan proteksi idempotensi (poin hanya diberikan 1x).
- **URL**: `POST /api/v1/assessment/questions/{id}/approve`
- **Auth**: `Bearer Token` (Sanctum)
- **Request Body**:
```json
{
  "points_rewarded": 15,
  "review_notes": "Soal memenuhi indikator HOTS dan kunci jawaban valid."
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "message": "Question approved successfully",
  "data": {
    "id": 10,
    "status": "approved",
    "points_rewarded": 15,
    "points_awarded_at": "2026-11-15T13:30:00Z",
    "reviewed_by": 2,
    "review_notes": "Soal memenuhi indikator HOTS dan kunci jawaban valid."
  }
}
```

### 1.3 Tolak / Minta Revisi Soal (Reject)
- **URL**: `POST /api/v1/assessment/questions/{id}/reject`
- **Request Body**:
```json
{
  "review_notes": "Pilihan opsi C dan D terlalu ambigu, mohon perjelas stimulus."
}
```

### 1.4 Bulk Review Massal
- **URL**: `POST /api/v1/assessment/questions/bulk-review`
- **Request Body**:
```json
{
  "question_ids": [10, 11, 12],
  "action": "approve",
  "points_rewarded": 10,
  "review_notes": "Disetujui secara massal oleh lead kurikulum"
}
```

---

## 2. Assessment Sessions (`/api/v1/assessment/sessions`)

### 2.1 List Sesi Ujian
Mengambil daftar sesi ujian terjadwal dengan filter cabang, tipe pengiriman, dan status.
- **URL**: `GET /api/v1/assessment/sessions`
- **Query Parameters**:
  - `search` (string): Judul sesi atau kode token.
  - `branch_id` (int): Filter cabang spesifik.
  - `status` (string): `all`, `scheduled`, `in_progress`, `completed`, `cancelled`.
  - `delivery_type` (string): `all`, `online`, `offline_branch`, `hybrid`.
  - `per_page` (int, default: 15).

### 2.2 Buat Jadwal Sesi Ujian Baru
- **URL**: `POST /api/v1/assessment/sessions`
- **Request Body**:
```json
{
  "exam_package_id": 1,
  "program_id": 5,
  "batch_id": 2,
  "branch_id": 1,
  "physical_room_id": 3,
  "title": "TryOut Akbar CPNS 2026 - Gelombang 1",
  "delivery_type": "offline_branch",
  "session_date": "2026-12-01",
  "start_time": "09:00:00",
  "end_time": "10:40:00",
  "duration_minutes": 100,
  "max_capacity": 40,
  "allow_late_entry": true,
  "late_entry_limit_minutes": 15
}
```

### 2.3 Penugasan Pengawas (Assign Proctor)
- **URL**: `POST /api/v1/assessment/sessions/{id}/proctors`
- **Request Body**:
```json
{
  "user_id": 8,
  "role": "chief_proctor",
  "assigned_notes": "Pengawas ruang CBT 1"
}
```

### 2.4 Pendaftaran Roster Peserta Massal
- **URL**: `POST /api/v1/assessment/sessions/{id}/roster/bulk-assign`
- **Request Body**:
```json
{
  "program_id": 5,
  "batch_id": 2
}
```

### 2.5 Generate / Refresh Token Ujian Dinamis
- **URL**: `POST /api/v1/assessment/sessions/{id}/token/generate`
- **Response `200 OK`**:
```json
{
  "success": true,
  "message": "Dynamic session token generated successfully",
  "token": "ARK982",
  "generated_at": "2026-11-15T13:30:00Z"
}
```

### 2.6 Check-In Peserta ke Sesi Ujian
- **URL**: `POST /api/v1/assessment/sessions/{id}/check-in`
- **Request Body**:
```json
{
  "token": "ARK982"
}
```

---

## 3. Pelaporan & Ekspor Dual-Format (`/api/v1/assessment/results` & `sessions`)

### 3.1 Streaming Unduhan CSV Rekapitulasi Nilai
Mengunduh rekapitulasi nilai dan metrik peserta secara langsung dalam format CSV kompatibel dengan Microsoft Excel dan Google Sheets.
- **URL**: `GET /api/v1/assessment/results/{packageId}/export-csv`
- **Response Headers**:
  - `Content-Type: text/csv; charset=UTF-8`
  - `Content-Disposition: attachment; filename="Rekap_Nilai_{slug}_{datetime}.csv"`

### 3.2 Berita Acara Ujian Resmi (Printable Clean HTML)
Menghasilkan dokumen Berita Acara Ujian berstandar resmi, dilengkapi rekapitulasi kehadiran, data pengawas, dan area tanda tangan.
- **URL**: `GET /api/v1/assessment/sessions/{sessionId}/berita-acara`
- **Response**: `text/html` dengan styling responsif dan CSS `@media print` untuk langsung cetak atau simpan ke file PDF via browser.

### 3.3 Kartu Tanda Peserta Ujian (Printable Clean HTML)
Menghasilkan kartu peserta ujian individual beridentitas, nomor meja/ruang, barcode referensi, dan tata tertib ujian.
- **URL**: `GET /api/v1/assessment/sessions/{sessionId}/kartu-peserta/{userId}`
- **Response**: `text/html` siap cetak.

---

## 4. Evaluasi Psikometrik IRT & Anulir Soal Fleksibel

### 4.1 Drop Question dengan Kebijakan Anulir
- **URL**: `POST /api/v1/assessment/analysis/{packageId}/drop-question`
- **Request Body**:
```json
{
  "question_id": 101,
  "drop_policy": "exclude",
  "reason": "Daya beda negatif dan distraktor membingungkan peserta"
}
```
*Catatan Parameter `drop_policy`*:
- `'exclude'` (default): Butir soal dikeluarkan dari pembagi skor total.
- `'bonus_credit'`: Seluruh peserta yang submit otomatis mendapatkan skor penuh untuk butir soal tersebut.
- Riwayat eksekusi dan jumlah peserta terdampak otomatis dicatat ke tabel `irt_parameter_logs`.
