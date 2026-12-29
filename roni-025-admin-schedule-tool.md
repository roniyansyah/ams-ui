# roni-025 — Admin Schedule Tool (Available Time & Physical Room)

Dokumentasi perubahan dan spesifikasi teknis modul **Schedule Tool** untuk memudahkan pemeliharaan dan migrasi backend ke **Laravel 11**.

---

## 1. Perubahan Menu Management

- Grup parent menu `admin.group.schedule` (`id: 40`) diubah dari **`Schedule`** menjadi **`Schedule Tool`** di seed database (`backend/db.mjs`).
- Submenu tetap menggunakan view route yang sama agar tidak memutus tab/navigasi yang sudah ada:
  - **Available Time** → `admin://view/schedule-available-time`
  - **Physical Room** → `admin://view/schedule-physical-room`

---

## 2. Available Time (`schedule-available-time`)

### 2.1 Konsep Alur Dua Arah (Otomatis di Backend)

`source_flow` **tidak lagi dimunculkan sebagai input manual** di UI Admin maupun Mentor (sesuai kode awal). Nilai ditetapkan otomatis oleh backend berdasarkan siapa pembuat slot:

1. **`admin_to_mentor` (Admin → Mentor → Student)**
   - Saat Admin membuat slot via `/learning/available-times`, `source_flow` otomatis `admin_to_mentor` dan status default `available`.
2. **`mentor_to_admin` (Mentor → Admin → Student)**
   - Saat Mentor mengajukan slot via `/mentor/available-times` (`TeachingAvailableTimeDialog.tsx`), `source_flow` otomatis `mentor_to_admin` dan status awal `pending` (menunggu persetujuan admin).
   - Pada sisi Admin, setiap slot berstatus `pending` otomatis menampilkan tombol cepat **Teruskan** (`POST /learning/available-times/:id/forward-to-student`) untuk mengubah status menjadi `available`.

### 2.2 Daftar 9 Status & Kelompok Statistik

| Status Key | Label UI | Masuk `Schedule Active`? | Keterangan |
|---|---|---|---|
| `available` | Available | Ya | Terbuka & siap dipilih student |
| `selected` | Selected | Ya | Sedang dipilih student (menunggu konfirmasi) |
| `pending` | Pending | Ya | Pengajuan mentor menunggu persetujuan admin |
| `confirmed` | Confirmed | Ya | Terkonfirmasi untuk dilaksanakan |
| `in_progress` | In Progress | Ya | Sesi sedang berlangsung |
| `reschedule` | Reschedule | Ya | Dalam proses penjadwalan ulang |
| `completed` | Completed | Tidak | Sesi selesai |
| `canceled` | Canceled | Tidak | Dibatalkan |
| `expired` | Expired | Tidak | Melewati batas waktu tanpa konfirmasi |

> Legacy mapping otomatis di backend (`normalizeSlotStatus`): `booked` → `confirmed`, `cancelled` / `blocked` → `canceled`.

### 2.3 Panel Statistik Collapsible Dropdown

- Secara default ringkas (collapsed) menampilkan **All Schedule**, **Schedule Active**, dan jumlah slot `pending` (jika ada).
- Saat dibuka (expanded), menampilkan kartu **All Schedule**, **Schedule Active**, serta 9 kartu status individual. Setiap kartu dapat diklik langsung untuk memfilter tabel (`slot_status=all | active | <status>`).

### 2.4 Kolom Data Utama, Ubah Status Langsung & Integrasi Mentor

- **Tanggal**, **Hari** (`Senin`–`Minggu`), **Jam Mulai** & **Jam Selesai** (`HH:mm`, `tabular-nums`)
- **Nama Mentor** (+ nama student bila sudah terikat)
- **Durasi** (otomatis dalam menit)
- **Learning Topic** (dropdown otomatis dari `learning_topics` pada profil mentor — di Admin maupun sisi Mentor)
- **Status** (**dapat diubah langsung inline** lewat dropdown 9 status di tabel List maupun kartu Grid; langsung menyimpan ke `PATCH /learning/available-times/:id` dan memperbarui angka statistik)
- **Cabang Asal Mentor** (`mentor_branch`), **Cabang Program** (`branch` + `physical_room` bila luring/hybrid), **Type** (`ONLINE`, `OFFLINE`, `HYBRID`)
- **Action** (quick `Teruskan` khusus status `pending`, `Edit`, `Hapus`)

### 2.5 Generate Massal Berulang (Admin & Mentor)

Menggunakan helper bersama `backend/services/scheduleRecurrence.mjs` (`expandRecurringDates`):
- **`repeat_type`**:
  - `daily` (**Berulang Harian**) — setiap `repeat_interval` hari hingga `end_date`.
  - `weekly` (**Berulang Pekanan**) — pilih hari `days_of_week` (Sen–Min), setiap `repeat_interval` pekan hingga `end_date`.
  - `monthly` (**Berulang Bulanan**) — tanggal yang sama tiap `repeat_interval` bulan hingga `end_date` (clamp otomatis ke akhir bulan bila tgl 29–31).
- Pratinjau estimasi jumlah tanggal & total slot (maks. 120 slot per proses) ditampilkan sebelum generate.
- Fitur yang sama juga aktif di sisi mentor melalui **`TeachingAvailableTimeDialog.tsx`** (`/mentor/available-times`), dengan proteksi kunci pada status `confirmed`, `in_progress`, dan `completed`.

### 2.6 Visual & UX

- Warna aksen: **`chart-4`** (Amber/Ochre) agar konsisten dengan gaya visual modul sebelumnya.
- Dilengkapi toggle **List / Grid**, **Pagination** (`6 / 12 / 15 / 24`), dan **Floating Control Panel** kanan bawah untuk pencarian, filter lengkap (Status, Type, Mentor, Cabang Asal Mentor, Cabang Program, Rentang Tanggal), reset, serta tombol `+ Tambah Slot`.

---

## 3. Physical Room (`schedule-physical-room`)

### 3.1 Aturan Domain Utama

- Kolom **Type** **tidak diinput manual**, melainkan **diturunkan otomatis dari tipe `Branch`** (`Core`, `Chapter`, atau `Partnership`) menggunakan `normalizeBranchType(branch.type)`.
- Ketika ruangan dihapus, relasi `physical_room_id` pada `available_times` terkait dilepas menjadi `null` secara aman (set null on delete).

### 3.2 Kolom Tabel & Statistik

- Statistik atas (klik untuk memfilter): **Total Ruangan**, **Total Kapasitas** (`orang`), **Core**, **Chapter**, **Partnership**.
- Kolom tabel ringkas dan terfokus: **Room Name**, **Type**, **Branch**, **Capacity**, **Action** (Edit, Hapus).
- Warna aksen: **`chart-5`** (Crimson/Terracotta), dilengkapi toggle **List / Grid**, **Pagination**, dan **Floating Control Panel** kanan bawah.

---

## 4. Kontrak Endpoint API (`/api/v1`)

### Available Time

| Method | Endpoint | Deskripsi |
|---|---|---|
| `GET` | `/learning/available-times` | Filter: `mentor_id`, `mentor_branch_id`, `branch_id`, `teaching_mode`, `source_flow`, `slot_status` (`all`/`active`/9 status), `start_date`, `end_date`, `learning_topic`, `page`, `per_page`. Mengembalikan `data[]`, `stats`, dan `meta`. |
| `POST` | `/learning/available-times` | Membuat satu slot baru (validasi `mentor_id`, `date` `YYYY-MM-DD`, `end_time > start_time`). |
| `POST` | `/learning/available-times/bulk-generate` | Generate massal berulang (`repeat_type`: `daily`/`weekly`/`monthly`, `repeat_interval`, `days_of_week[]`, `start_date`, `end_date`, `duration_minutes`, `break_minutes`; maks. 120 slot). |
| `POST` | `/learning/available-times/:id/forward-to-student` | Menyetujui slot pengajuan mentor dan mengubah status ke `available`. |
| `PATCH` | `/learning/available-times/:id` | Memperbarui detail/status slot (termasuk ubah status inline) dan menghitung ulang `duration_minutes`. |
| `DELETE` | `/learning/available-times/:id` | Menghapus slot jadwal. |
| `GET/POST/PATCH/DELETE` | `/mentor/available-times` | Endpoint sisi mentor (tersinkron 9 status, `learning_topics` profil, pengulangan harian/pekanan/bulanan, `source_flow` otomatis `mentor_to_admin`, default `pending`). |

### Physical Room

| Method | Endpoint | Deskripsi |
|---|---|---|
| `GET` | `/admin/physical-rooms` | Filter: `branch_id`, `type` (`Core`/`Chapter`/`Partnership`), `search`, `all=1`, `page`, `per_page`. Mengembalikan `data[]`, `stats`, dan `meta`. |
| `POST` | `/admin/physical-rooms` | Menambah ruangan (`branch_id`, `room_name`, `capacity`). `type` otomatis dari branch. |
| `PUT` | `/admin/physical-rooms/:id` | Memperbarui ruangan. |
| `DELETE` | `/admin/physical-rooms/:id` | Menghapus ruangan dan melepaskan `physical_room_id` pada slot terkait. |

---

## 5. Rancangan Migrasi Database Laravel 11

### Tabel `physical_rooms`

```php
Schema::create('physical_rooms', function (Blueprint $table) {
    $table->id();
    $table->foreignId('branch_id')->constrained('branches')->cascadeOnUpdate()->restrictOnDelete();
    $table->string('room_name', 120);
    $table->string('code', 32)->nullable();
    $table->unsignedInteger('capacity')->default(20);
    $table->boolean('is_active')->default(true);
    $table->timestamps();
});
```

> Catatan Eloquent: gunakan accessor `$room->type` (mengembalikan `$this->branch->type`) agar sumber kebenaran selalu berasal dari tabel `branches`.

### Tabel `mentor_available_times`

```php
Schema::create('mentor_available_times', function (Blueprint $table) {
    $table->id();
    $table->foreignId('mentor_id')->constrained('mentors')->cascadeOnDelete();
    $table->foreignId('branch_id')->nullable()->constrained('branches')->nullOnDelete();
    $table->foreignId('physical_room_id')->nullable()->constrained('physical_rooms')->nullOnDelete();
    $table->foreignId('student_id')->nullable()->constrained('users')->nullOnDelete();
    $table->string('learning_topic', 150);
    $table->date('date');
    $table->time('start_time');
    $table->time('end_time');
    $table->unsignedSmallInteger('duration_minutes');
    $table->enum('teaching_mode', ['ONLINE', 'OFFLINE', 'HYBRID'])->default('ONLINE');
    $table->enum('source_flow', ['admin_to_mentor', 'mentor_to_admin'])->default('admin_to_mentor');
    $table->enum('slot_status', [
        'available', 'selected', 'pending', 'confirmed',
        'in_progress', 'completed', 'canceled', 'reschedule', 'expired',
    ])->default('available');
    $table->string('location', 255)->nullable();
    $table->text('notes')->nullable();
    $table->foreignId('forwarded_by_admin_id')->nullable()->constrained('users')->nullOnDelete();
    $table->timestamp('forwarded_at')->nullable();
    $table->timestamps();

    $table->index(['date', 'slot_status']);
    $table->index(['mentor_id', 'date']);
    $table->index(['branch_id', 'teaching_mode']);
});
```
