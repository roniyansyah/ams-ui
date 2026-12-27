# Dokumentasi Penataan Urutan & Kelompok Menu Admin — `roni-017-admin-menu`

Dokumentasi ini mencatat penataan ulang urutan dan pengelompokan **Sidebar Menu `/admin`** sesuai susunan 12 kelompok (`#`) + **Dashboard**, pemetaan setiap item ke `viewKey`, status modul (`Ready` vs `Roadmap/Placeholder`), serta *seeder* **Laravel 11** agar mudah dipindahkan ke database produksi.

> **Status**: **Sudah Diimplementasikan (Database Seed, Permissions & Tampilan Sidebar)**

---

## 1. Struktur Hierarki Menu Admin

```text
Dashboard

# Personal
  - Role Permission
  - Branch
  - User
  - Mentor

# Landing Page
  - Content Page
  - Layout Page

# Master Assessment
  - Context Bank
  - Question Bank

# Schedule
  - Available Time
  - Physical Room

# Component
  - Media Library
  - Assessment Blueprint
  - Certificate
  - Forum
  - Participant
  - Schedule
  - Link

# Workspace
  - Tag
  - Program
  - Enrollment

# Monitor
  - Live Proctoring
  - Assessment Sessions
  - Assessment Result
  - Assessment Analysis
  - Certificate Validation
  - Schedule Evaluation

# Materials
  - Learning Topic
  - Classification Support
  - Support for Learning Topic
  - Educational

# Finance
  - Voucher
  - Order
  - Invoice
  - Transaction
  - Hold Balances
  - Report

# Store
  - E-Catalog (Produk Fisik)
  - Point
  - Shipment

# System
  - Menu Management
  - Appearance (Color Palette)
  - Documentation
  - Telescope Monitoring

# Database
  - Data Manager
  - Backup
```

---

## 2. Tabel Pemetaan Lengkap Menu (`db.menus` ↔ `AdminLayout.tsx`)

| Kelompok | Order | ID | Label Menu | `seed_key` | URL (`admin://view/...`) | Icon (Lucide) | Permission | Status View |
| :--- | :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| *(Root)* | 1 | 1 | **Dashboard** | `admin.dashboard` | `admin://view/dashboard` | `LayoutDashboard` | `view_dashboard_global\|view_dashboard_branch\|view_dashboard_finance\|view_dashboard_learning` | Ready |
| **# Personal** | 10 | 10 | *(Group Header)* | `admin.group.personal` | `#` | `Users` | `manage_roles\|manage_branches\|manage_users_global\|manage_users_branch\|manage_students` | Group |
| # Personal | 1 | 11 | Role Permission | `admin.roles` | `admin://view/roles` | `ShieldCheck` | `manage_roles` | Ready |
| # Personal | 2 | 12 | Branch | `admin.branches` | `admin://view/branches` | `Building2` | `manage_branches\|manage_global_settings` | Ready *(ConsolidationView)* |
| # Personal | 3 | 13 | User | `admin.users` | `admin://view/users` | `Users` | `manage_users_global\|manage_users_branch` | Ready |
| # Personal | 4 | 14 | Mentor | `admin.mentors` | `admin://view/mentors` | `GraduationCap` | `manage_students` | Ready |
| **# Landing Page** | 20 | 20 | *(Group Header)* | `admin.group.landing` | `#` | `Globe` | `manage_cms_content\|manage_global_settings` | Group |
| # Landing Page | 1 | 21 | Content Page | `admin.cms-pages` | `admin://view/cms-pages` | `FileText` | `manage_cms_content` | Ready |
| # Landing Page | 2 | 22 | Layout Page | `admin.landing-layout` | `admin://view/landing-layout` | `PanelsTopLeft` | `manage_cms_content\|manage_global_settings` | Roadmap |
| **# Master Assessment** | 30 | 30 | *(Group Header)* | `admin.group.assessment` | `#` | `FileQuestion` | `manage_learning_content\|manage_global_settings` | Group |
| # Master Assessment | 1 | 31 | Context Bank | `admin.contexts` | `admin://view/assessment-contexts` | `Bookmark` | `manage_learning_content` | Ready |
| # Master Assessment | 2 | 32 | Question Bank | `admin.questions` | `admin://view/assessment-questions` | `ClipboardCheck` | `manage_learning_content` | Ready |
| **# Schedule** | 40 | 40 | *(Group Header)* | `admin.group.schedule` | `#` | `Calendar` | `schedule-available-time.view\|manage_learning_content\|manage_global_settings` | Group |
| # Schedule | 1 | 41 | Available Time | `admin.available-time` | `admin://view/schedule-available-time` | `Clock` | `schedule-available-time.view` | Ready |
| # Schedule | 2 | 42 | Physical Room | `admin.physical-room` | `admin://view/schedule-physical-room` | `Building2` | `manage_learning_content` | Ready |
| **# Component** | 50 | 50 | *(Group Header)* | `admin.group.component` | `#` | `Blocks` | `component-definition.view\|media-asset.upload\|manage_learning_content\|certificate-template.view\|component-schedule.manage\|component-link.manage` | Group |
| # Component | 1 | 51 | Media Library | `admin.media-library` | `admin://view/media-library` | `HardDrive` | `media-asset.upload` | Ready |
| # Component | 2 | 52 | Assessment Blueprint | `admin.blueprints` | `admin://view/component-assessments` | `FileSpreadsheet` | `manage_learning_content` | Ready |
| # Component | 3 | 53 | Certificate | `admin.cert-templates` | `admin://view/component-certificates` | `Award` | `certificate-template.view` | Ready |
| # Component | 4 | 54 | Forum | `admin.component-forums` | `admin://view/component-forums` | `MessageSquare` | `component-definition.view\|manage_learning_content` | Roadmap |
| # Component | 5 | 55 | Participant | `admin.component-participants` | `admin://view/component-participants` | `Users` | `component-definition.view\|manage_learning_content` | Roadmap |
| # Component | 6 | 56 | Schedule | `admin.component-schedules` | `admin://view/component-schedules` | `CalendarRange` | `component-schedule.manage` | Ready |
| # Component | 7 | 57 | Link | `admin.component-links` | `admin://view/component-links` | `ExternalLink` | `component-link.manage` | Ready |
| **# Workspace** | 60 | 60 | *(Group Header)* | `admin.group.workspace` | `#` | `Briefcase` | `program-tag.manage\|program.view\|enrollment.view` | Group |
| # Workspace | 1 | 61 | Tag | `admin.tags` | `admin://view/tags` | `Tags` | `program-tag.manage` | Ready |
| # Workspace | 2 | 62 | Program | `admin.programs` | `admin://view/programs` | `BookOpen` | `program.view` | Ready |
| # Workspace | 3 | 63 | Enrollment | `admin.enrollments` | `admin://view/enrollments` | `UserCheck` | `enrollment.view` | Ready |
| **# Monitor** | 70 | 70 | *(Group Header)* | `admin.group.monitor` | `#` | `Activity` | `manage_learning_content\|certificate-validation.view\|schedule-evaluation.view` | Group |
| # Monitor | 1 | 71 | Live Proctoring | `admin.proctoring` | `admin://view/monitor-proctoring` | `ShieldAlert` | `manage_learning_content` | Ready |
| # Monitor | 2 | 72 | Assessment Sessions | `admin.sessions` | `admin://view/monitor-sessions` | `CalendarRange` | `manage_learning_content` | Ready |
| # Monitor | 3 | 73 | Assessment Result | `admin.results` | `admin://view/monitor-assessment-results` | `PieChart` | `manage_learning_content` | Ready |
| # Monitor | 4 | 74 | Assessment Analysis | `admin.analysis` | `admin://view/monitor-analysis` | `BarChart3` | `manage_learning_content` | Ready |
| # Monitor | 5 | 75 | Certificate Validation | `admin.cert-validation` | `admin://view/monitor-certificate-validation` | `FileCheck2` | `certificate-validation.view` | Ready |
| # Monitor | 6 | 76 | Schedule Evaluation | `admin.schedule-evals` | `admin://view/monitor-schedule-evaluations` | `Star` | `schedule-evaluation.view` | Ready |
| **# Materials** | 80 | 80 | *(Group Header)* | `admin.group.materials` | `#` | `Layers` | `manage_learning_content\|manage_global_settings` | Group |
| # Materials | 1 | 81 | Learning Topic | `admin.materials-learning-topics` | `admin://view/materials-learning-topics` | `FolderTree` | `manage_learning_content` | Roadmap |
| # Materials | 2 | 82 | Classification Support | `admin.materials-classification-support` | `admin://view/materials-classification-support` | `Layers` | `manage_learning_content` | Roadmap |
| # Materials | 3 | 83 | Support for Learning Topic | `admin.materials-topic-support` | `admin://view/materials-topic-support` | `LifeBuoy` | `manage_learning_content` | Roadmap |
| # Materials | 4 | 84 | Educational | `admin.materials-educational` | `admin://view/materials-educational` | `BookOpen` | `manage_learning_content` | Roadmap |
| **# Finance** | 90 | 90 | *(Group Header)* | `admin.group.finance` | `#` | `CircleDollarSign` | `view_finance_analytics` | Group |
| # Finance | 1 | 91 | Voucher | `admin.finance-vouchers` | `admin://view/finance-vouchers` | `Ticket` | `view_finance_analytics` | Roadmap |
| # Finance | 2 | 92 | Order | `admin.finance-orders` | `admin://view/finance-orders` | `ShoppingBag` | `finance-order.view` | Ready |
| # Finance | 3 | 93 | Invoice | `admin.finance-invoices` | `admin://view/finance-invoices` | `Receipt` | `finance-invoice.view` | Ready |
| # Finance | 4 | 94 | Transaction | `admin.finance-tx` | `admin://view/finance-transactions` | `ArrowLeftRight` | `finance-transaction.view` | Ready |
| # Finance | 5 | 95 | Hold Balances | `admin.finance-holds` | `admin://view/finance-holds` | `ShieldAlert` | `view_finance_analytics` | Ready |
| # Finance | 6 | 96 | Report | `admin.finance-reports` | `admin://view/finance-reports` | `FileSpreadsheet` | `finance-report.view` | Ready |
| **# Store** | 100 | 100 | *(Group Header)* | `admin.group.store` | `#` | `ShoppingBag` | `store-catalog.view\|store-shipments.view` | Group |
| # Store | 1 | 101 | E-Catalog (Produk Fisik) | `admin.store-catalog` | `admin://view/store-catalog` | `Package` | `store-catalog.view` | Ready |
| # Store | 2 | 102 | Point | `admin.store-points` | `admin://view/store-points` | `Coins` | `store-catalog.view\|manage_global_settings` | Roadmap |
| # Store | 3 | 103 | Shipment | `admin.store-shipments` | `admin://view/store-shipments` | `Truck` | `store-shipments.view` | Ready |
| **# System** | 110 | 110 | *(Group Header)* | `admin.group.system` | `#` | `Settings` | `manage_menus\|manage_global_settings` | Group |
| # System | 1 | 111 | Menu Management | `admin.menus` | `admin://view/menus` | `Menu` | `manage_menus` | Ready |
| # System | 2 | 112 | Appearance (Color Palette) | `admin.colorpalette` | `admin://view/colorpalette` | `Palette` | `manage_global_settings` | Ready |
| # System | 3 | 113 | Documentation | `admin.documentation` | `admin://view/documentation` | `HelpCircle` | `manage_global_settings` | Roadmap |
| # System | 4 | 114 | Telescope Monitoring | `admin.telescope-monitoring` | `admin://view/telescope-monitoring` | `Activity` | `manage_global_settings` | Roadmap |
| **# Database** | 120 | 120 | *(Group Header)* | `admin.group.database` | `#` | `Database` | `manage_global_settings` | Group |
| # Database | 1 | 121 | Data Manager | `admin.db-manager` | `admin://view/database-manager` | `Database` | `manage_global_settings` | Ready |
| # Database | 2 | 122 | Backup | `admin.db-backup` | `admin://view/database-backup` | `Archive` | `manage_global_settings` | Roadmap |

> **Catatan teknis:** ID menu topbar publik (`users.*`) dipindahkan dari `100–104` ke **`200–204`** agar tidak bentrok dengan ID grup `# Store` (`100`) dan `# Database` (`120`).
> Modul yang sudah ada di `ViewMap` (`booking-approvals`, `components`, `program-content`, `curriculum-builder`, `cms-posts`, `finance`) tetap terdaftar di `AdminLayout.tsx` dan tidak dihapus sehingga dapat ditambahkan kembali kapan saja melalui **Menu Management**.

---

## 3. Blueprint Seeder Laravel 11 (`database/seeders/AdminMenuSeeder.php`)

```php
<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class AdminMenuSeeder extends Seeder
{
    public function run(): void
    {
        $upsert = function (array $item, ?int $parentId = null) {
            return DB::table('menus')->updateOrInsert(
                ['seed_key' => $item['seed_key']],
                [
                    'name' => $item['name'],
                    'icon' => $item['icon'],
                    'url' => $item['url'],
                    'layout' => 'admin',
                    'section' => 'sidebar',
                    'parent_id' => $parentId,
                    'order' => $item['order'],
                    'permission' => $item['permission'],
                    'updated_at' => now(),
                    'created_at' => now(),
                ]
            );
        };

        $upsert([
            'seed_key' => 'admin.dashboard', 'name' => 'Dashboard', 'icon' => 'LayoutDashboard',
            'url' => 'admin://view/dashboard', 'order' => 1,
            'permission' => 'view_dashboard_global|view_dashboard_branch|view_dashboard_finance|view_dashboard_learning',
        ]);

        $groups = [
            ['key' => 'admin.group.personal', 'name' => 'Personal', 'icon' => 'Users', 'order' => 10, 'perm' => 'manage_roles|manage_branches|manage_users_global|manage_users_branch|manage_students', 'items' => [
                ['admin.roles', 'Role Permission', 'ShieldCheck', 'admin://view/roles', 1, 'manage_roles'],
                ['admin.branches', 'Branch', 'Building2', 'admin://view/branches', 2, 'manage_branches|manage_global_settings'],
                ['admin.users', 'User', 'Users', 'admin://view/users', 3, 'manage_users_global|manage_users_branch'],
                ['admin.mentors', 'Mentor', 'GraduationCap', 'admin://view/mentors', 4, 'manage_students'],
            ]],
            ['key' => 'admin.group.landing', 'name' => 'Landing Page', 'icon' => 'Globe', 'order' => 20, 'perm' => 'manage_cms_content|manage_global_settings', 'items' => [
                ['admin.cms-pages', 'Content Page', 'FileText', 'admin://view/cms-pages', 1, 'manage_cms_content'],
                ['admin.landing-layout', 'Layout Page', 'PanelsTopLeft', 'admin://view/landing-layout', 2, 'manage_cms_content|manage_global_settings'],
            ]],
            ['key' => 'admin.group.assessment', 'name' => 'Master Assessment', 'icon' => 'FileQuestion', 'order' => 30, 'perm' => 'manage_learning_content|manage_global_settings', 'items' => [
                ['admin.contexts', 'Context Bank', 'Bookmark', 'admin://view/assessment-contexts', 1, 'manage_learning_content'],
                ['admin.questions', 'Question Bank', 'ClipboardCheck', 'admin://view/assessment-questions', 2, 'manage_learning_content'],
            ]],
            ['key' => 'admin.group.schedule', 'name' => 'Schedule', 'icon' => 'Calendar', 'order' => 40, 'perm' => 'schedule-available-time.view|manage_learning_content|manage_global_settings', 'items' => [
                ['admin.available-time', 'Available Time', 'Clock', 'admin://view/schedule-available-time', 1, 'schedule-available-time.view'],
                ['admin.physical-room', 'Physical Room', 'Building2', 'admin://view/schedule-physical-room', 2, 'manage_learning_content'],
            ]],
            ['key' => 'admin.group.component', 'name' => 'Component', 'icon' => 'Blocks', 'order' => 50, 'perm' => 'component-definition.view|media-asset.upload|manage_learning_content|certificate-template.view|component-schedule.manage|component-link.manage', 'items' => [
                ['admin.media-library', 'Media Library', 'HardDrive', 'admin://view/media-library', 1, 'media-asset.upload'],
                ['admin.blueprints', 'Assessment Blueprint', 'FileSpreadsheet', 'admin://view/component-assessments', 2, 'manage_learning_content'],
                ['admin.cert-templates', 'Certificate', 'Award', 'admin://view/component-certificates', 3, 'certificate-template.view'],
                ['admin.component-forums', 'Forum', 'MessageSquare', 'admin://view/component-forums', 4, 'component-definition.view|manage_learning_content'],
                ['admin.component-participants', 'Participant', 'Users', 'admin://view/component-participants', 5, 'component-definition.view|manage_learning_content'],
                ['admin.component-schedules', 'Schedule', 'CalendarRange', 'admin://view/component-schedules', 6, 'component-schedule.manage'],
                ['admin.component-links', 'Link', 'ExternalLink', 'admin://view/component-links', 7, 'component-link.manage'],
            ]],
            ['key' => 'admin.group.workspace', 'name' => 'Workspace', 'icon' => 'Briefcase', 'order' => 60, 'perm' => 'program-tag.manage|program.view|enrollment.view', 'items' => [
                ['admin.tags', 'Tag', 'Tags', 'admin://view/tags', 1, 'program-tag.manage'],
                ['admin.programs', 'Program', 'BookOpen', 'admin://view/programs', 2, 'program.view'],
                ['admin.enrollments', 'Enrollment', 'UserCheck', 'admin://view/enrollments', 3, 'enrollment.view'],
            ]],
            ['key' => 'admin.group.monitor', 'name' => 'Monitor', 'icon' => 'Activity', 'order' => 70, 'perm' => 'manage_learning_content|certificate-validation.view|schedule-evaluation.view', 'items' => [
                ['admin.proctoring', 'Live Proctoring', 'ShieldAlert', 'admin://view/monitor-proctoring', 1, 'manage_learning_content'],
                ['admin.sessions', 'Assessment Sessions', 'CalendarRange', 'admin://view/monitor-sessions', 2, 'manage_learning_content'],
                ['admin.results', 'Assessment Result', 'PieChart', 'admin://view/monitor-assessment-results', 3, 'manage_learning_content'],
                ['admin.analysis', 'Assessment Analysis', 'BarChart3', 'admin://view/monitor-analysis', 4, 'manage_learning_content'],
                ['admin.cert-validation', 'Certificate Validation', 'FileCheck2', 'admin://view/monitor-certificate-validation', 5, 'certificate-validation.view'],
                ['admin.schedule-evals', 'Schedule Evaluation', 'Star', 'admin://view/monitor-schedule-evaluations', 6, 'schedule-evaluation.view'],
            ]],
            ['key' => 'admin.group.materials', 'name' => 'Materials', 'icon' => 'Layers', 'order' => 80, 'perm' => 'manage_learning_content|manage_global_settings', 'items' => [
                ['admin.materials-learning-topics', 'Learning Topic', 'FolderTree', 'admin://view/materials-learning-topics', 1, 'manage_learning_content'],
                ['admin.materials-classification-support', 'Classification Support', 'Layers', 'admin://view/materials-classification-support', 2, 'manage_learning_content'],
                ['admin.materials-topic-support', 'Support for Learning Topic', 'LifeBuoy', 'admin://view/materials-topic-support', 3, 'manage_learning_content'],
                ['admin.materials-educational', 'Educational', 'BookOpen', 'admin://view/materials-educational', 4, 'manage_learning_content'],
            ]],
            ['key' => 'admin.group.finance', 'name' => 'Finance', 'icon' => 'CircleDollarSign', 'order' => 90, 'perm' => 'view_finance_analytics', 'items' => [
                ['admin.finance-vouchers', 'Voucher', 'Ticket', 'admin://view/finance-vouchers', 1, 'view_finance_analytics'],
                ['admin.finance-orders', 'Order', 'ShoppingBag', 'admin://view/finance-orders', 2, 'finance-order.view'],
                ['admin.finance-invoices', 'Invoice', 'Receipt', 'admin://view/finance-invoices', 3, 'finance-invoice.view'],
                ['admin.finance-tx', 'Transaction', 'ArrowLeftRight', 'admin://view/finance-transactions', 4, 'finance-transaction.view'],
                ['admin.finance-holds', 'Hold Balances', 'ShieldAlert', 'admin://view/finance-holds', 5, 'view_finance_analytics'],
                ['admin.finance-reports', 'Report', 'FileSpreadsheet', 'admin://view/finance-reports', 6, 'finance-report.view'],
            ]],
            ['key' => 'admin.group.store', 'name' => 'Store', 'icon' => 'ShoppingBag', 'order' => 100, 'perm' => 'store-catalog.view|store-shipments.view', 'items' => [
                ['admin.store-catalog', 'E-Catalog (Produk Fisik)', 'Package', 'admin://view/store-catalog', 1, 'store-catalog.view'],
                ['admin.store-points', 'Point', 'Coins', 'admin://view/store-points', 2, 'store-catalog.view|manage_global_settings'],
                ['admin.store-shipments', 'Shipment', 'Truck', 'admin://view/store-shipments', 3, 'store-shipments.view'],
            ]],
            ['key' => 'admin.group.system', 'name' => 'System', 'icon' => 'Settings', 'order' => 110, 'perm' => 'manage_menus|manage_global_settings', 'items' => [
                ['admin.menus', 'Menu Management', 'Menu', 'admin://view/menus', 1, 'manage_menus'],
                ['admin.colorpalette', 'Appearance (Color Palette)', 'Palette', 'admin://view/colorpalette', 2, 'manage_global_settings'],
                ['admin.documentation', 'Documentation', 'HelpCircle', 'admin://view/documentation', 3, 'manage_global_settings'],
                ['admin.telescope-monitoring', 'Telescope Monitoring', 'Activity', 'admin://view/telescope-monitoring', 4, 'manage_global_settings'],
            ]],
            ['key' => 'admin.group.database', 'name' => 'Database', 'icon' => 'Database', 'order' => 120, 'perm' => 'manage_global_settings', 'items' => [
                ['admin.db-manager', 'Data Manager', 'Database', 'admin://view/database-manager', 1, 'manage_global_settings'],
                ['admin.db-backup', 'Backup', 'Archive', 'admin://view/database-backup', 2, 'manage_global_settings'],
            ]],
        ];

        foreach ($groups as $group) {
            $upsert([
                'seed_key' => $group['key'], 'name' => $group['name'], 'icon' => $group['icon'],
                'url' => '#', 'order' => $group['order'], 'permission' => $group['perm'],
            ]);
            $parentId = DB::table('menus')->where('seed_key', $group['key'])->value('id');
            foreach ($group['items'] as [$seedKey, $name, $icon, $url, $order, $perm]) {
                $upsert([
                    'seed_key' => $seedKey, 'name' => $name, 'icon' => $icon,
                    'url' => $url, 'order' => $order, 'permission' => $perm,
                ], $parentId);
            }
        }
    }
}
```

---

## 4. Daftar File yang Diubah / Dibuat
- `backend/db.mjs` — menyusun ulang `menus` admin menjadi Dashboard + 12 grup sesuai urutan yang diminta dan memindahkan ID topbar publik ke `200–204`.
- `src/components/admin/layout/AdminLayout.tsx` — menambahkan `ViewPermissions` untuk 12 `viewKey` *roadmap* yang baru ditampilkan di sidebar.
- `src/components/admin/layout/AdminSidebar.tsx` — memperjelas tampilan judul kelompok level-0 (huruf kapital kecil, spasi atas, ikon proporsional).
- `roni-017-admin-menu.md` — dokumentasi ini.
