# Developer Guide: Arsitektur Assessment Sessions & CBT Reporting

Panduan teknis bagi pengembang (*software engineers*) dalam memelihara dan mengembangkan modul Sesi Ujian, Pengawas, Evaluasi Psikometrik IRT, dan Pelaporan CBT di backend Laravel Arkanin Management System.

---

## 1. Arsitektur Domain & Namespace

Seluruh logika bisnis CBT berpusat pada namespace `App\Domain\CBT`:
```
apps/api/app/Domain/CBT/
├── AssessmentContextController.php   # Layer 1: Stimulus & Wacana
├── QuestionController.php            # Layer 1: Bank Soal & Review Workflow
├── ExamBlueprintController.php       # Layer 2: Master Blueprint Package Builder
├── ExamController.php                # Layer 3: Endpoint Siswa & Engine Pengerjaan
├── LiveProctorController.php         # Layer 4: Live Monitoring & Dynamic Tokens
├── AssessmentSessionController.php   # Layer 4: Jadwal Sesi Ruang Ujian & Roster
├── AssessmentReportController.php    # Layer 4: Dual Export (CSV & Printable HTML)
└── ItemAnalysisController.php        # Layer 4: Psikometrik IRT & Anulir Soal
```

---

## 2. Standar Audit Trail & Database Conventions

Sesuai dengan `standard-code.md`, semua entitas data CBT menggunakan:
1. **Trait `App\Traits\UserStamps`**:
   Secara otomatis menginjeksi `created_by` dan `updated_by` dari ID user yang terautentikasi (`Auth::id()`) pada event model `creating` dan `updating`.
2. **Kolom Wajib & Index**:
   - `row_status`: `1` (Aktif), `0` (Non-aktif), `-1` (Dihapus/Soft deleted).
   - Index komposit pada `['row_status', 'created_at']`.
   - Foreign key audit trail pada `created_by` dan `updated_by` dengan relasi ke tabel `users`.

---

## 3. Integrasi Gamifikasi & Review Soal Idempoten

Pada `QuestionController@approve`, pemberian poin mentor memanfaatkan `PointService`:
```php
$shouldAwardPoints = $points > 0 && empty($question->points_awarded_at) && ! empty($question->created_by);

if ($shouldAwardPoints) {
    $creator = User::find($question->created_by);
    if ($creator) {
        $wallet = $this->pointService->getOrCreateWallet($creator);
        $this->pointService->earn(
            $wallet,
            $points,
            'question_approved',
            (string) $question->id,
            "Apresiasi approval butir soal #{$question->id}"
        );
    }
    $question->points_awarded_at = now();
    $question->points_rewarded = $points;
}
```
**Prinsip Idempotensi**:
Dengan memeriksa `points_awarded_at`, penekanan tombol approve berulang kali tidak akan menyebabkan penggandaan kredit poin (*double credit prevention*).

---

## 4. Mekanisme Enforcing Jadwal (Self-Paced vs Scheduled)

Validasi hak akses komponen diatur oleh `App\Support\Access\AssessmentAccessAuthorizer`:
```php
$deliveryMode = $configuration['delivery_mode'] ?? 'self_paced';
if (! $readOnly && $deliveryMode === 'scheduled') {
    $now = now();
    if (! empty($configuration['scheduled_start_at'])) {
        $start = Carbon::parse($configuration['scheduled_start_at']);
        if ($now->lt($start)) {
            throw new DomainAuthorizationException(
                'EXAM_NOT_STARTED',
                "Ujian serentak belum dibuka.",
                ['scheduled_start_at' => $start->toIso8601String(), 'seconds_until_start' => $now->diffInSeconds($start)]
            );
        }
    }

    if (! empty($configuration['scheduled_end_at'])) {
        $end = Carbon::parse($configuration['scheduled_end_at']);
        if ($now->gt($end)) {
            throw new DomainAuthorizationException(
                'EXAM_EXPIRED',
                "Waktu pelaksanaan ujian serentak telah berakhir.",
                ['scheduled_end_at' => $end->toIso8601String()]
            );
        }
    }
}
```

---

## 5. Dual-Format Reporting Architecture

Untuk menjaga performa web dan menghindari dependensi binary PDF (seperti wkhtmltopdf/Dompdf) yang membebani memori server PHP:
1. **Streaming CSV**:
   Menggunakan `Symfony\Component\HttpFoundation\StreamedResponse` dengan pemrosesan chunk (`ExamAttempt::chunk(100)`). Output langsung di-pipe ke `php://output` dengan UTF-8 BOM agar nama peserta berkarakter khusus terbuka rapi di Excel.
2. **Printable HTML (CSS Paged Media)**:
   Menyajikan template HTML mandiri dengan aturan `@media print` (`page-break`, margin, dan persembunyian elemen `.no-print`). Browser menangani proses *rasterization* dan konversi ke file PDF secara native.

---

## 6. Pemeliharaan Swagger / OpenAPI

Setiap penambahan atau modifikasi controller wajib menyertakan atribut OpenAPI PHP 8.2:
```bash
# Menghasilkan ulang file swagger OpenAPI JSON
php apps/api/artisan l5-swagger:generate
```
Akses UI dokumentasi interaktif pada browser: `http://localhost:8000/api/documentation`.
