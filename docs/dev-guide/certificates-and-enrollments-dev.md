# Developer Guide — Certificates Workflow, Enrollments & Bundle Optimization

Dokumen teknis untuk perubahan **Paket 2B** (Backend & Frontend Next.js optimization).

---

## 1. Skema Sertifikat & Template (`2026_12_07_000004`)
- Tabel `certificate_templates` menyimpan `program_id` (nullable = global fallback), `serial_prefix`, `signer_name`, `signer_title`, `min_cbt_score`, `min_attendance_percentage`, `requires_manual_approval`, serta audit fields (`created_at`, `created_by`, `updated_at`, `updated_by`, `row_status`).
- Tabel `program_certificates` diperluas dengan `certificate_template_id`, `approval_status` (`pending | approved | revoked`), `approved_at`, `approved_by`, `revoked_reason`, `updated_at`, `created_by`, `updated_by`.
- Saat siswa mengakses `CertificateController@showOrClaim`:
  1. Template spesifik program diprioritaskan; jika kosong, menggunakan template global aktif.
  2. Syarat CBT dan Presensi dievaluasi terhadap ambang template.
  3. Bila memenuhi syarat dan `requires_manual_approval === true`, sertifikat dibuat berstatus `pending`. Endpoint publik `GET /api/v1/certificates/verify/{serial}` hanya mengembalikan `is_valid = true` apabila `revoked_at === null && approval_status === 'approved'`.

---

## 2. Perbaikan Enrollment & RBAC Routes
- `InstallmentController@index` sebelumnya memilih kolom non-eksisten `program:id,title,code,price` dan memakai operator `ilike`. Keduanya diperbaiki ke `program:id,name,slug,base_price` serta pencarian `LOWER(...) LIKE ?` yang portabel antara PostgreSQL dan SQLite.
- Route `admin/program-accesses/*` dan `admin/enrollments/installments*` dilindungi middleware `permission:...` agar tidak dapat diakses role non-admin.

---

## 3. Optimasi Bundle Next.js (`vercel-react-best-practices`)
- **`AdminLayout.tsx` (`bundle-dynamic-imports`)**: Seluruh 38 komponen view admin dimuat secara dinamis via `next/dynamic` (`ssr: false`) sehingga bundle awal `/admin` hanya memuat shell navigasi dan tab aktif.
- **`FinanceReports.tsx` (`bundle-conditional`)**: Impor statis `jspdf` dan `jspdf-autotable` dipindahkan ke dynamic `import()` di dalam handler `exportPDF()` agar pustaka PDF hanya diunduh ketika tombol ekspor ditekan.

---

## 4. Verifikasi Test
```powershell
php artisan test tests/Feature/CertificateAndEnrollmentLifecycleTest.php
```
