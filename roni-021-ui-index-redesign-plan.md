# Indeks Komponen UI & Rancangan Redesign (`guest`, `member`, `student`, `mentor_utama`, `mentor_harian`) — `roni-021-ui-index-redesign-plan`

Dokumen ini memenuhi 3 aturan kerja utama:
1. **Hanya frontend**: Tahap ini bersifat **indeks & rancangan** — belum ada perubahan kode aplikasi maupun backend.
2. **Kesiapan migrasi Laravel 11**: Setiap ide UI yang membutuhkan data/logika backend baru ditandai jelas beserta spesifikasi migrasi ke **Laravel 11**.
3. **Dokumentasi terpusat**: Seluruh indeks komponen, referensi `aksicerdas.com`, rancangan perbaikan visual, dan matriks frontend vs Laravel 11 tercatat di file ini.

> **Status**: **Tahap Perencanaan & Indeks Komponen (Menunggu Persetujuan Eksekusi Bertahap)**

---

## 1. Indeks Komponen Global (Muncul di Semua Role Non-Admin)

Diatur oleh `src/app/layout.tsx` dan `src/components/layout/MainLayout.tsx` (disembunyikan di `/auth/*`, `/exams/session/*`, dan `/admin/*`):

| Komponen | Lokasi File | Fungsi Utama | Catatan Role |
| :--- | :--- | :--- | :--- |
| `ThemeProvider` & `ThemeInitializer` | `src/components/theme-provider.tsx`, `src/components/ThemeInitializer.tsx` | Light/dark mode + injeksi CSS palet warna (`localStorage` `palette-theme-css`) | Semua role |
| `AppAlertProvider` | `src/components/ui/app-alert-provider.tsx` | Notifikasi toast/alert global | Semua role |
| `IdleTimerProvider` | `src/components/auth/IdleTimerProvider.tsx` | Manajemen batas sesi idle | User login (`member` s.d. `mentor_*`) |
| `AnnouncementBar` | `src/components/landing/AnnouncementBar.tsx` | Bar pengumuman atas (dari `publicLandingLayout`) | Semua role |
| `TopBar` | `src/components/layout/TopBar.tsx` | Header navigasi atas, menu dinamis `users:topbar`, badge saldo/wallet, toggle tema, profil | Menu berbeda untuk `guest` vs login; badge inisial beda untuk `mentor` vs `student` |
| `BottomNavigation` | `src/components/layout/BottomNavigation.tsx` | Navigasi bawah mobile (`h-16 md:hidden`) dengan menu `users:bottomnavigation` | Tombol tengah `/workspace` hanya tampil saat login |
| `Footer` | `src/components/layout/Footer.tsx` | Banner CTA, info brand, kolom tautan dinamis, kontak, sosmed, custom code | **Hanya tampil di beranda (`/`)** |
| `PopupOrchestrator` | `src/components/landing/PopupOrchestrator.tsx` | Popup promo/pengumuman berbasis konfigurasi landing | Semua role |
| `ProtectedRoute` | `src/components/ProtectedRoute.tsx` | Proteksi rute login | Halaman privat |
| `ModeToggle` | `src/components/mode-toggle.tsx` | Tombol ganti tema terang/gelap | Semua role |

---

## 2. Indeks Komponen & Halaman Berdasarkan Role

### A. `guest` (Belum Login / Publik)
- **Beranda (`/`)** — `src/app/page.tsx`:
  - Section dinamis dari `apiClient.publicLandingLayout.get()` (fallback `DEFAULT_SECTIONS`): `hero`, `features`, `featured_programs`, `exam_cta`, `benefits`, `content_showcase`, `custom_code`.
  - Komponen dipakai: `ProgramCard`, `ProgramCardSkeleton`, `GlassCard`, `AnimatedButton`, `CustomCodeSection`.
- **Katalog Program (`/programs`, `/programs/[id]`)**:
  - `ProgramCard`, `ProgramCardSkeleton`, `ProgramFilterGroups`, `ProgramPreviewModal`, `EnrollmentCodeModal`, `CartDrawer`, `ProgramLearningPathView`.
- **Store (`/store`, `/store/[slug]`)**:
  - `StoreProductCard`, `StoreProductCardSkeleton`, `CartDrawer`.
- **Cabang Publik (`/branch/[id]`)**:
  - `BranchPublicPage` (hanya data publik aman: profil, lokasi/maps, kontak operasional; floating hamburger menu di kanan bawah).
- **Halaman CMS Dinamis (`/[slug]`)** — `src/app/[slug]/page.tsx`.
- **Verifikasi Sertifikat (`/certificates/verify/[serial]`)**.
- **Pendaftaran Mentor (`/become-mentor`)**.
- **Autentikasi (`/auth/login`, `/auth/register`, `/auth/google/callback`)**.

### B. `member` (Sudah Login, Belum Punya Peran Student/Mentor Khusus)
- Mendapat seluruh akses publik di atas **ditambah**:
  - **TopBar** (menu autentikasi, saldo/wallet, notifikasi) & **BottomNavigation** (ikon tengah `/workspace`).
  - **Redirect Dashboard (`/dashboard`)** → otomatis diarahkan ke `/workspace`.
  - **Workspace (`/workspace`)** — `src/app/workspace/page.tsx`:
    - `WorkspaceMaterialsView` (menampilkan daftar akses program aktif / empty state CTA ke `/programs`).
    - `ScheduleWorkspaceShell` + `ScheduleCalendarView` (`mode="student"`).
    - `BookingRequestUI` & `CertificateModal`.
  - **Checkout (`/checkout`, `/checkout/program`, `/checkout/store`)** — `StepCheckoutFlow`.
  - **Orders (`/orders`, `/orders/[id]`, `/store/orders`, `/store/orders/[id]`)** — `PayWithWalletModal`.
  - **Wallet & Points (`/wallet`, `/wallet/[id]`, `/points`, `/saldo-dan-points`)**.
  - **Profil (`/profile`)** — `IdentityForm`, `StudentProfileCard`.
  - **Pengaturan (`/settings`)** — `PasswordForm`, `HelpCenter`.
  - **Notifikasi (`/notifications`)**.
  - **Misi & Pencapaian (`/mission`, `/missions`, `/achievements`)**.

### C. `student` (Pelajar Terdaftar / Memiliki Akses Program)
- Menggunakan seluruh komponen `member` **dengan konten aktif**:
  - **Workspace (`/workspace`)**: `WorkspaceMaterialsView`, `ScheduleWorkspaceShell` (`role="student"`), `ScheduleCalendarView` (`mode="student"`), `BookingRequestUI`, `CertificateModal`, `WorkspaceForm`, `ComponentContentRenderer`.
  - **Detail Akses Belajar (`/workspace/accesses/[accessId]`)**: `ProgramLearningPathView`, `MediaContentViewer`.
  - **Ujian (`/exams`, `/exams/[packageId]`, `/exams/session/[attemptId]`, `/exams/result/[attemptId]`)**.
  - **Profil (`/profile`)**: `StudentProfileCard` + statistik (`/profil/[id]/statistik`).
  - **Keuangan**: `wallet`, `saldo-dan-points`, `orders`.

### D. `mentor_utama` & `mentor_harian`
- Menggunakan komponen publik + seluruh halaman akun (`profile`, `settings`, `notifications`, `wallet`, `orders`, `missions`, `achievements`) **ditambah modul mentor**:
  - **Workspace Mentor (`/workspace`)**: `MentorWorkspaceView` → `ScheduleWorkspaceShell` (`role="mentor"`) + `ScheduleCalendarView` (`mode="mentor"`) + `TeachingAvailableTimeDialog` + `BookingRequestUI` + `MentorSessionModal`.
  - **Komponen Dashboard Mentor** *(tersedia di codebase)*: `MentorDashboard`, `ScheduleManagerModal`.
  - **Profil Mentor (`/profile`)**: `MentorTopicSection`.
  - **Pengaturan Mentor (`/settings`)**: `MentorWithdrawalChannelSection`.
  - **Wallet Mentor (`/wallet`)**: `MentorHonorSection`.

> **Catatan keputusan produk**: Penyatuan tampilan **`mentor_utama` dan `mentor_harian` sebagai satu pengalaman UI `mentor`** adalah **disengaja** (pembedaan status kepegawaian hanya dikelola di panel Admin). `TopBar.tsx` dan komponen mentor tidak perlu dipecah berdasarkan sub-role tersebut.

---

## 3. Diagnosis: Mengapa UI Saat Ini Terasa Monoton

1. **Palet warna terlalu monokrom**: Di `src/app/globals.css`, `--primary` di mode terang adalah hitam polos (`0 0% 7%`) dan latar belakang hampir putih polos (`60 20% 98%`) dengan kartu putih datar — kontras emosional/edukatifnya terasa kaku seperti dokumen korporat, bukan platform belajar yang hangat & hidup.
2. **Hero beranda miskin elemen visual**: `src/app/page.tsx` hanya menampilkan teks di tengah + 2 tombol + 4 lingkaran abu-abu kosong untuk *social proof* (`bg-zinc-300`). Tidak ada ilustrasi/maskot, preview produk/kelas, ataupun titik fokus visual yang memancing eksplorasi.
3. **Ritme section seragam & flat**: Semua section (`features`, `featured_programs`, `exam_cta`, `benefits`) memakai jarak dan permukaan kartu yang mirip tanpa variasi latar (*alternating warm bands*), tanpa highlight kategori/jenjang, dan bagian `benefits` memakai kelas `bg-black/40` keras yang kontras janggal di light mode.
4. **Identitas antar role kurang terasa**: `member`, `student`, `mentor_utama`, dan `mentor_harian` membuka halaman `/workspace` dengan pola visual hampir sama, tanpa kartu sapaan personal, ringkasan fokus harian, atau penanda status peran yang jelas (`Mentor Utama` vs `Mentor Harian`).
5. **Pengalaman belajar multimedia belum ditonjolkan di beranda**: Tidak ada showcase interaktif (contoh: cuplikan audio edukasi/ringkasan materi, *learning path* visual, atau testimoni siswa/orang tua).
6. **Inkonsistensi visual kecil**: `TopBar` belum selalu mengenali `mentor_utama`/`mentor_harian`; `ProgramCard` & `StoreProductCard` memakai warna gradient hardcoded (`amber-50`, `sky-50`, `stone-100`) alih-alih token Color Palette terpusat.

---

## 4. Referensi Visual & Pola UX dari `aksicerdas.com`

Hal-hal kuat yang bisa diadaptasi secara elegan (tetap selaras dengan brand **Arkanin** & token Color Palette yang bisa dikustomisasi admin):

1. **Hero Interaktif Dua Kolom (Teks + Visual/Maskot)**: Sapaan ramah, highlight nilai utama yang jelas, ilustrasi/visual belajar yang hangat (bukan ruang kosong), serta *floating stat chips* kecil di sekitar visual.
2. **Bar Akses Cepat (*Quick Action Strip*)**: Akses 1-klik di bawah hero untuk aksi paling dicari pengunjung (misalnya: *Kelas Coba Gratis*, *Asesmen / Ujian*, *Konsultasi / Pilih Cabang*, *Katalog Program*).
3. **Katalog Berbasis Jalur & Kategori (*Academic vs Skills* / Tabs Filter)**: Pengunjung bisa langsung menyaring program unggulan per kategori/mode belajar (`Hybrid`, `Online`, `Privat`) di beranda tanpa harus pindah halaman dulu.
4. **Konsep Nilai / Pilar Pembelajaran Terstruktur** (inspirasi pola *3C*): Menampilkan 3 pilar metode belajar dengan kartu berwarna aksen harmonis (`chart-2`, `chart-3`, `chart-4`) dan alur belajar bertahap.
5. **Showcase Konten Edukatif Interaktif (Video / Audio Preview)**: Kartu pratinjau materi singkat (video/audio edukasi ramah pengguna) dengan kontrol play sederhana untuk menghidupkan halaman.
6. **Testimoni Siswa / Orang Tua & Bukti Sosial Nyata**: Kartu ulasan dengan rating bintang, nama/peran, dan foto/avatar nyata menggantikan 4 lingkaran abu-abu kosong.
7. **Layanan Penunjang yang Menenangkan**: CTA konsultasi / cek cabang terdekat yang ramah di bagian bawah sebelum footer.

---

## 5. Rancangan Perbaikan UI Bertahap (Frontend Only)

### Fase 1 — Fondasi Visual & Beranda (`/`) *(DILEWATI / TIDAK DILAKUKAN)*
- **Status**: **Dilewati sesuai arahan** — Beranda (`/`) sepenuhnya diatur secara dinamis melalui **Admin → Landing Layout**, dan role `mentor_utama`/`mentor_harian` tetap digabung sebagai satu UI **`mentor`** tanpa perubahan di `TopBar.tsx`.

### Fase 2 — Kartu Katalog & Komponen Publik (`ProgramCard`, `StoreProductCard`, `/programs`, `/store`, `Footer`)
- Selaraskan warna fallback `ProgramCard.tsx` dan `StoreProductCard.tsx` dengan token Color Palette (`chart-2`, `chart-3`, `chart-4`) — tanpa mengubah `TopBar.tsx` maupun kontrak API.
- Perhalus hierarki visual thumbnail, badge tipe/kategori, harga/diskon, CTA, hover state, skeleton loading, dan *empty state* yang lebih menarik & tidak monoton.
- Tingkatkan pengalaman katalog `/programs` dan `/store` (strip filter kategori/mode, variasi visual card, *quick preview* yang lebih rapi).

### Fase 3 — Pengalaman Akun & Belajar (`member`, `student`, `mentor`)
- **`member` (Onboarding)**: Banner sambutan hangat + langkah panduan 1-2-3 (*Pilih Program → Ikuti Asesmen → Mulai Belajar*) agar *empty state* di `/workspace` tidak terasa sepi.
- **`student` (Fokus Belajar)**: Strip ringkasan progres hari ini (jadwal terdekat, program aktif, poin & misi aktif) + pintasan cepat *Lanjut Belajar*.
- **`mentor` (Satu UI terpadu)**: Rapikan visual ringkasan jadwal, permintaan booking, sesi aktif, dan honor agar lebih hidup tanpa membedakan `mentor_utama` vs `mentor_harian` di UI.

### Fase 4 — Penyempurnaan Polish Responsif & Aksesibilitas Mobile
- Pastikan semua section baru di beranda, workspace, dan kartu katalog nyaman di layar 360px, tidak tertutupi `BottomNavigation`, dan tetap konsisten dengan light/dark mode.

---

## 6. Matriks Frontend Only vs Kebutuhan Migrasi Backend (Laravel 11)

| Fitur / Perubahan UI | Sifat | Data Saat Ini | Kebutuhan Migrasi Backend (Laravel 11) |
| :--- | :---: | :--- | :--- |
| Hero 2 kolom, ilustrasi, *floating chips*, ritme warna, perbaiki `bg-black/40` | **Murni Frontend** | Menggunakan `publicLandingLayout` yang sudah ada | Opsional: tambah field `hero_image_url` dan `accent_theme` pada JSON `landing_layouts.sections` (`type: 'hero'`) |
| Quick Action Strip di bawah hero | **Murni Frontend** | Statis/tautan rute yang sudah ada (`/programs`, `/exams`, `/store`, `/become-mentor`) | Opsional: tambah section type `quick_actions` di `LandingLayoutController` jika ingin diatur dari admin |
| Filter tab cepat pada `Program Unggulan` | **Murni Frontend** | Memfilter `programs` hasil `GET /api/v1/programs` di sisi client | Tidak wajib (opsional: tambah query `?category_type=`/`?delivery_mode=` untuk performa bila data besar) |
| Perbaikan deteksi `mentor_utama`/`mentor_harian` di `TopBar.tsx` | **Murni Frontend** | Memakai `user.roles` yang sudah dikirim endpoint auth `/me` | Tidak perlu perubahan backend |
| Penyelarasan warna `ProgramCard` & `StoreProductCard` ke Color Palette | **Murni Frontend** | Tidak mengubah payload API | Tidak perlu perubahan backend |
| Badge & pembeda visual `Mentor Utama` vs `Mentor Harian` di Workspace/Profil/Wallet | **Murni Frontend** | Memakai `user.roles` yang sudah ada | Opsional: bila ada aturan bisnis berbeda (kuota kelas/tarif honor), tambahkan di `MentorResource` & `WorkspaceController` |
| Section **Testimoni Siswa / Orang Tua** | **Frontend (dummy/static sementara)** | Belum ada endpoint testimoni publik | **Perlu migrasi**: buat tabel `testimonials` (`id`, `name`, `role_label`, `program_name`, `rating`, `content`, `avatar_url`, `is_featured`, `row_status`) + endpoint `GET /api/v1/testimonials` (atau section type `testimonials` pada `publicLandingLayout`) |
| Section **Preview Audio / Video Edukasi** | **Frontend (UI player sementara)** | Belum ada endpoint katalog audio publik | **Perlu migrasi**: buat tabel/model `media_samples` (`id`, `title`, `type` [`audio`/`video`], `duration_seconds`, `thumbnail_url`, `media_url`, `speaker_name`, `is_featured`, `row_status`) + `GET /api/v1/media-samples` |
| Widget **Free Trial / Asesmen Gratis / Konsultasi** | **Frontend (tautan ke `/exams` atau WA)** | Belum ada form lead trial/konsultasi khusus | **Perlu migrasi** (jika ingin form submit langsung): tabel `trial_requests` / `consultations` + `POST /api/v1/consultations` |
| Onboarding step `member` & strip ringkasan harian `student` | **Murni Frontend** | Memakai data `accesses`, `schedules`, `points`, `missions` yang sudah tersedia | Opsional: endpoint agregat `GET /api/v1/workspace/summary` untuk efisiensi query di produksi |
| Statistik beranda (`50+ Kelas`, `10k+ Member`, `4.9 Rating`) | **Tersedia di JSON `benefits.stats`** | Saat ini teks statis di `DEFAULT_SECTIONS` | Opsional: agregat real-time ter-cache (`Cache::remember`) pada `PublicLandingLayoutController` |

---

## 7. Rekomendasi Urutan Eksekusi (Diperbarui)
1. **Fase 1 dilewati** (Beranda diatur dari Admin → Landing Layout, UI mentor tetap terpadu).
2. **Mulai dari Fase 2**: penyegaran visual **`ProgramCard`**, **`StoreProductCard`**, halaman katalog **`/programs`** & **`/store`** (murni frontend, token Color Palette).
3. Lanjutkan ke **Fase 3**: peningkatan UX **`/workspace`** untuk `member`, `student`, dan `mentor` (tanpa memecah `mentor_utama`/`mentor_harian`).
4. Catat setiap perubahan final ke dokumentasi lanjutan dan jalankan verifikasi build + lint.
