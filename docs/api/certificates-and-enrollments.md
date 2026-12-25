# API Documentation — Certificates & Enrollments Lifecycle (Paket 2B)

Seluruh endpoint admin di bawah ini memerlukan autentikasi `Bearer Token` Sanctum serta otorisasi permission Spatie (`web` guard).

---

## 1. Master Certificate Templates (`AdminCertificateController`)

Prefix: `/api/v1/admin/certificates/templates`

| Method | Path | Permission | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/certificates/templates` | `certificate-template.view \| certificate-template.manage \| component-definition.view` | Daftar master template sertifikat beserta jumlah sertifikat terbit |
| `POST` | `/api/v1/admin/certificates/templates` | `certificate-template.manage` | Buat template sertifikat `{ program_id?, name, serial_prefix, signer_name, signer_title, background_image_url?, min_cbt_score, min_attendance_percentage, requires_manual_approval, is_active }` |
| `PUT` | `/api/v1/admin/certificates/templates/{id}` | `certificate-template.manage` | Perbarui konfigurasi template |
| `DELETE` | `/api/v1/admin/certificates/templates/{id}` | `certificate-template.manage` | Soft delete template (`row_status = -1`) |

---

## 2. Certificate Validation Queue (`AdminCertificateController`)

Prefix: `/api/v1/admin/certificates`

| Method | Path | Permission | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/certificates` | `certificate-validation.view \| certificate-validation.approve` | Antrean sertifikat (`pending \| approved \| revoked`) beserta ringkasan KPI & skor CBT/presensi |
| `POST` | `/api/v1/admin/certificates/issue-manual` | `certificate-validation.approve` | Terbitkan & langsung setujui sertifikat untuk `program_access_id` tertentu |
| `POST` | `/api/v1/admin/certificates/{id}/approve` | `certificate-validation.approve` | Setujui sertifikat berstatus `pending` menjadi `approved` |
| `POST` | `/api/v1/admin/certificates/{id}/revoke` | `certificate-validation.approve` | Cabut keabsahan sertifikat (`revoked`) dengan `reason` wajib |
| `POST` | `/api/v1/admin/certificates/{id}/restore` | `certificate-validation.approve` | Pulihkan sertifikat yang dicabut kembali ke status `approved` |

---

## 3. Enrollment Manager & Program Access Lifecycle

- `GET /api/v1/admin/enrollments/installments` (`InstallmentController@index`) — Permission: `enrollment.view | enrollment.manage | program-access.view | view_finance_analytics`
- `POST /api/v1/admin/enrollments/installments/{trackerId}/bypass` — Permission: `installment.bypass | installment.manage | enrollment.manage`
- `POST /api/v1/admin/enrollments/installments/{trackerId}/mark-paid` — Permission: `installment.manage | enrollment.manage`
- `POST /api/v1/admin/program-accesses/grant` — Permission: `program-access.grant | enrollment.manage`
- `POST /api/v1/admin/program-accesses/{programAccess}/activate|suspend|restore|revoke|extend` — Permission sesuai masing-masing capability `program-access.* | enrollment.manage`
