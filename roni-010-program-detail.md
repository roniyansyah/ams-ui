# Dokumentasi Penyatuan Detail Program (`roni-010-program-detail`)

Dokumentasi ini mencatat penyelarasan tampilan **Detail Program sebelum checkout** (`/programs/[id]`) dan **Detail Program setelah checkout di Workspace** (`/workspace/accesses/[accessId]`) menggunakan satu komponen bersama **`ProgramLearningPathView`** yang menampilkan **Learning Path & komponen dalam bentuk collapsible**, **indikator gembok (`Lock` / `LockOpen`)**, serta **navigasi mengambang berupa daftar isi sticky di sisi samping** (desktop) dan **bar pill horizontal sticky** (mobile).

---

## Ringkasan Keputusan & Perubahan

1. **Satu Komponen Bersama (`ProgramLearningPathView`)**:
   - Mengekstrak logika pengelompokan `configuration.learning_path`, `configuration.learning_path_order`, dan `configuration.is_free_access` dari `ProgramPreviewModal.tsx` ke `src/components/programs/ProgramLearningPathView.tsx`.
   - Dipakai ulang oleh:
     - `src/components/programs/ProgramPreviewModal.tsx` (modal preview di katalog)
     - `src/app/programs/[id]/page.tsx` (`mode="preview"` — sebelum checkout)
     - `src/app/workspace/accesses/[accessId]/page.tsx` (`mode="workspace"` — setelah checkout)
2. **Navigasi Daftar Isi Sticky di Sisi Samping (Desktop) & Panel Mengambang Kiri Bawah (Mobile & Tablet)**:
   - **Desktop (`lg+`)**: panel daftar isi **sticky di sisi kiri** (`lg:sticky lg:top-24 lg:self-start`) menampilkan pintasan **Bagian Halaman** (`extraSections`), nomor urut, nama tiap Learning Path, jumlah komponen terbuka (`X/Y terbuka`), dan sorotan aktif yang mengikuti posisi scroll (*scroll-spy*). Mengklik item langsung melakukan *smooth scroll* dan **otomatis membuka *collapsible*** Learning Path tujuan.
   - **Mobile & Tablet (`< lg`)**: bar pill horizontal sticky **diganti menjadi panel mengambang di kiri bawah** (`fixed bottom-[76px] left-3 z-40 lg:hidden`) agar seragam dengan `/programs`, `/store`, `/orders`, `/wallet`, dan `/workspace`. Tombol pemicu menampilkan status ringkas **`LP X/Y`**, dan ketika dibuka memunculkan popover berisi:
     - **Bagian Halaman**: di `/programs/[id]` (*Tentang Program*, *Biaya & Checkout / Daftar Gratis*); di `/workspace/accesses/[accessId]` (*Ringkasan Program*).
     - **Learning Path**: daftar lengkap seluruh jalur lengkap dengan ikon gembok, hitungan terbuka/total, *smooth scroll*, auto-expand *collapsible*, dan auto-tutup panel.
     - Tombol aksi kaki panel (mis. *Lanjut ke Checkout* pada halaman sebelum checkout).
   - Dilengkapi tombol **Buka semua / Tutup semua** serta ruang bawah ekstra (`pb-36 lg:pb-20`/`pb-24`) agar konten tidak tertutup dock di layar kecil.
3. **Integrasi Konten Interaktif di dalam Learning Path Workspace**:
   - Daftar kartu datar *Komponen Program* dan bagian *Materi belajar* yang sebelumnya terpisah di `/workspace/accesses/[accessId]` **kini digabung ke dalam Learning Path masing-masing**, sehingga tidak terasa duplikatif:
     - Komponen **`material`**: menampilkan modul & *lesson* kurikulum lengkap (`INFORMATION`, `EMBEDDED_PAGE`, `EXTERNAL_LINK`, `VIDEO`, lampiran `WorkspaceMediaButton`, dan tombol **Tandai selesai**).
     - Komponen **`meeting`**: menampilkan ringkasan sesi berikutnya, tautan **Masuk sesi**, serta pemilihan **mentor sesi** (`reserveMentor`).
     - Komponen **`assessment`**: tombol langsung **Buka CBT** (`/exams?program_access_id=[id]`).
     - Komponen **`certificate`**: kartu sertifikat kelulusan resmi (jika sudah terbit) dengan tautan verifikasi/cetak.
     - Komponen generik (`handler_template !== 'NATIVE'`): tombol **Buka isi** yang membuka `ComponentContentRenderer`.
4. **Pemisahan Tab `Materials` di Workspace**:
   - Sesuai arahan, tab **`Materials`** di halaman utama `/workspace` **tidak diubah** karena memiliki kegunaan tersendiri di luar pengelompokan komponen program.

---

## Matriks Aturan Ikon Gembok (`Lock` / `LockOpen`)

| Mode / Status | Komponen | Ikon & Status | Keterangan |
| --- | --- | --- | --- |
| **Preview** (`/programs/[id]`) | Program gratis atau `configuration.is_free_access === true` | `LockOpen` — *Akses Gratis* | Dapat diakses sebagai pengenalan sebelum checkout |
| **Preview** (`/programs/[id]`) | Komponen lainnya | `Lock` — *Perlu Enroll* | Klik mengarahkan pengguna ke kartu checkout |
| **Workspace** (`WAITING`) | `is_free_access === true` | `LockOpen` — *Akses Awal* | Terbuka sambil menunggu aktivasi penuh |
| **Workspace** (`WAITING`) | Komponen berbayar | `Lock` — *Menunggu Aktivasi* | Terkunci hingga enrollment aktif |
| **Workspace** (`EXPIRED` / `SUSPENDED` / `REVOKED`) | Semua komponen | `Lock` — *Akses Tidak Aktif* | Enrollment tidak aktif |
| **Workspace** (`ACTIVE` / `COMPLETED`) | `certificate` (belum terbit) | `Lock` — *Belum Memenuhi Syarat* | Terbuka otomatis setelah syarat CBT & presensi terpenuhi |
| **Workspace** (`ACTIVE` / `COMPLETED`) | `meeting` (tanpa `next_session`) | `Lock` — *Belum Terjadwal* | Terbuka saat ada sesi live terjadwal |
| **Workspace** (`ACTIVE` / `COMPLETED`) | Komponen lainnya | `LockOpen` — *Terbuka* | Siap diakses langsung di dalam Learning Path |

---

## Daftar File yang Dibuat & Diubah

| Path File | Jenis | Ringkasan Perubahan |
| --- | --- | --- |
| `backend/routes/workspace.mjs` | Diubah | Menambahkan `configuration: c.configuration \|\| null` pada `access.components` di `hydrateAccess` agar pengelompokan Learning Path & status `is_free_access` sama antara katalog dan workspace. |
| `src/types/workspace.ts` | Diubah | Menambahkan field opsional `configuration?: Record<string, unknown> \| null` pada interface `WorkspaceComponent`. |
| `src/components/programs/ProgramLearningPathView.tsx` | Baru | Komponen bersama collapsible Learning Path, helper ikon/label/lock state, daftar isi **sticky di sisi samping** (desktop), dan **panel mengambang kiri bawah** (mobile & tablet) lengkap dengan pintasan bagian halaman (`extraSections`). |
| `src/components/programs/ProgramPreviewModal.tsx` | Diubah | Menggunakan ulang helper bersama dari `ProgramLearningPathView.tsx` (menghapus duplikasi logika pengelompokan). |
| `src/app/programs/[id]/page.tsx` | Diubah | Mengganti daftar datar *Komponen tersedia* menjadi `ProgramLearningPathView` (`mode="preview"`) dengan gembok, daftar isi sticky samping, dan tombol **Lanjut ke Checkout** pada panel navigasi. |
| `src/app/workspace/accesses/[accessId]/page.tsx` | Diubah | Menyatukan *Komponen Program* dan *Materi belajar* ke dalam `ProgramLearningPathView` (`mode="workspace"`) dengan aturan gembok dinamis, daftar isi sticky samping, dan konten interaktif inline. |
| `roni-010-program-detail.md` | Baru | Dokumentasi lengkap penyatuan halaman Detail Program sebelum dan setelah checkout. |

---

## 3. Pembaruan Navigasi Komponen di Panel Kiri Bawah (Mobile & Tablet) & Catatan Admin

- **Daftar Komponen Langsung di Dalam Panel Kiri Bawah**:
  - Setiap **Learning Path** pada panel mengambang kiri bawah (`ProgramLearningPathView.tsx`) kini berupa **accordion yang dapat dibuka langsung di dalam panel** (Learning Path aktif otomatis terbuka saat panel dibuka).
  - Tiap item komponen di dalam daftar menampilkan **ikon komponen**, **judul**, serta status gembok (**`Lock` / `LockOpen`**).
  - Mengklik komponen di panel langsung **menutup panel**, **membuka *collapsible* Learning Path induknya di konten utama**, melakukan ***smooth scroll* tepat ke komponen tujuan** (`id="lp-comp-..."`), serta memberi **sorotan singkat (`ring`)** selama ±1,8 detik agar pengguna langsung melihat detail komponen yang dipilih.
- **Catatan Penyelarasan Kartu `My Programs` (`/workspace`)**:
  - Tampilan Grid **My Programs** di mobile kembali menjadi **1 kartu per baris** (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`) dengan tombol ikon **`TrendingUp`** (*Detail Program*) dan **Arsipkan / Pulihkan** tersusun di **pojok kiri atas cover**, sedangkan bagian bawah kartu disederhanakan hanya memuat **judul program, kategori, dan tag terkait** (dicatat lengkap pada `roni-009-workspace.md`).
- **Tindak Lanjut (Versi Admin)**:
  - Pengaturan rinci komponen Learning Path (*urutan, pengelompokan, syarat kunci, dan detail isi*) akan **didetailkan pada halaman Admin** di tahap berikutnya.

