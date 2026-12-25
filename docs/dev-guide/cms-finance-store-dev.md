# Developer Guide — CMS Pages, Finance Views, Orders & Store Modules

Dokumen ini menjelaskan arsitektur teknis integrasi modul CMS, Finance, dan Store ke dalam shell SPA `/admin` (Paket 2A).

---

## 1. Shared Component Pattern (Minimalist Editorial UI)
Mengikuti prinsip `/ponytail` dan aturan `.agent/rules/standard-code.md` (Warm Monochrome, border `1px`, tanpa `backdrop-blur`/gradasi/shadow berat):
- **CMS Pages & Posts (`apps/web/src/components/admin/views/CMSPosts/view.tsx` & `form.tsx`)**:
  - Komponen tunggal menerima prop `resource?: 'posts' | 'pages'`.
  - View `admin://view/cms-pages` menggunakan wrapper `CMSPagesView` (`<CMSPostsView resource="pages" />`) tanpa duplikasi tabel/editor.
- **Standalone Finance Sub-Views**:
  - `FinanceTransactions` dan `FinanceInvoices` melakukan self-fetch via `useFinanceStore()` saat di-mount dengan array kosong sehingga berfungsi baik sebagai tab di `FinanceView` maupun rute mandiri (`admin://view/finance-transactions`, `admin://view/finance-invoices`, `admin://view/finance-reports`) di `AdminLayout`.
- **Store Catalog & Shipments**:
  - Logika penuh dipisah menjadi `StoreCatalogView` (`views/StoreCatalog/view.tsx`) dan `StoreShipmentsView` (`views/StoreShipments/view.tsx`).
  - Route standalone `/admin/store` (`apps/web/src/app/admin/store/page.tsx`) merender kedua komponen tersebut dalam switcher tab tipis sehingga terhindar dari duplikasi kode.

---

## 2. Backend Security & Transactional Flow
- **Admin Order Settlement (`OrderController@adminConfirmPaid`)**:
  - Menggunakan action domain `App\Actions\Access\ConfirmPaidOrder` (`DB::transaction` + `lockForUpdate()`) untuk menjamin idempotensi pengaktifan `ProgramAccess` dan cashback poin.
  - Endpoint `adminIndex` memakai query pencarian netral dialek SQL (`LOWER(...) LIKE ?`) dan paginasi terikat (`per_page <= 100`).
- **Store Admin Permission Hardening**:
  - `routes/api.php` memisahkan izin `store-catalog.*` dan `store-shipments.*` pada `/api/v1/admin/store/*`, serta `manage_cms_content | publish_cms_content | manage_global_settings` pada `/api/v1/cms/*`.
  - Pencarian produk/order menggunakan `LOWER(...) LIKE ?` agar kompatibel penuh antara PostgreSQL produksi dan SQLite test suite.

---

## 3. Pengujian Terkait
Jalankan test suite fitur pada `apps/api`:
```powershell
php artisan test tests/Feature/FinanceOrderAndStoreAdminTest.php
```
