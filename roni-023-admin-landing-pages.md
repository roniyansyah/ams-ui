# RONI-023 · Admin Landing Page (Content Page & Layout Page)

## 1. Ringkasan Tujuan
Menyatukan pengelolaan halaman statis publik, pita pengumuman atas, pop-up/modal promosi, grid seksi beranda adaptif bergaya Blogger, serta footer di dalam grup menu **Landing Page** pada dashboard Admin:
1. **Content Page (`admin://view/cms-pages`)** — menghasilkan laman publik statis di URL **`/{slug}`** (misal `/tentang-kami`, `/kebijakan-privasi`, `/syarat-ketentuan`, `/bantuan-faq`) sekaligus menjadi sumber daftar artikel/post bergaya Blogger di beranda, dengan dukungan **Visual (WYSIWYG)** dan **Code** berpenyorotan sintaksis otomatis (`HTML`, `Markdown`, `LaTeX`, `XML`, `SVG`, `YAML`, `JSON`, `CSS`, `JS`).
2. **Layout Page (`admin://view/landing-layout`)** — mengatur **seksi beranda adaptif** (hingga **40 blok**, pilihan lebar `1/1 Penuh`, `1/2 Lebar`, `1/3 Lebar`, termasuk blok kustom **HTML + CSS + JS** bersandbox), **Announcement Bar** tipis di bawah TopBar, **Pop-up / Modal Promosi** multi-item (hingga **10 pop-up**), serta **Footer** (kontrol visibilitas bagian & slot HTML/CSS/JS opsional).

> **Catatan Identitas Header**: `TopBar` / header utama (ikon **`A`** dan nama **`"Arkanin"`**) sengaja dipertahankan **hardcoded** di `src/components/layout/TopBar.tsx` dan tidak diubah oleh pengaturan Layout Page. Pengaturan pada Layout Page hanya mengendalikan area pengumuman di bawah TopBar, isi halaman, pop-up promosi, dan footer.

## 2. Palet Warna & Identitas Visual
- Mengikuti pola **floating bottom-right side panel** (Search, Filter/Tambah Seksi, View Toggle/Simulasi, Reset/Save) seperti menu Branch, User, dan Mentor.
- **Content Page**: palet **`chart-3`** (Forest / Emerald Green) pada header strip card, `thead`, pagination footer, badge status Published, dan panel kanan bawah.
- **Layout Page**: palet **`chart-4`** (Warm Amber / Ochre) pada header strip card, penomoran seksi, footer sinkronisasi, dan panel kanan bawah; tab/badge blok kode kustom memakai aksen **`chart-2`** (Biru).

## 3. Editor Content Page: Sorotan Sintaksis & Konversi Otomatis
- **Pilihan Mode**:
  - **Visual (WYSIWYG)** — penyuntingan langsung dengan toolbar formatting (H2, H3, Bold, Italic, Underline, List, Quote, Divider, Link, Image).
  - **Code** — editor **`SyntaxCodeEditor`** dengan pewarnaan token otomatis untuk **HTML**, **Markdown** (termasuk sorotan rumus matematika `$...$` dan `$$...$$`), **LaTeX** (`\section`, `\textbf`, `\frac`, `\sqrt`, `\sum`, `\int`, simbol Yunani, pangkat/indeks), serta bahasa terstruktur/kode: **XML**, **SVG**, **YAML**, **JSON**, **CSS**, dan **JS**.
- **Pilihan Format (`content_format`)**:
  - Format konten visual/markup: `auto` | `html` | `markdown` | `latex`
  - Format kode terstruktur (plain-code): `xml` | `svg` | `yaml` | `json` | `css` | `js`
- **Snippet Kontekstual**: tombol sisip cepat menyesuaikan format aktif (`html`, `markdown`, `latex`, `xml`, `svg`, `yaml`, `json`, `css`, `js`).
- **Konversi Otomatis & Perlindungan Sumber**:
  - Saat berpindah dari tab **Code** ke **Visual** untuk format `auto` / `html` / `markdown` / `latex`, sumber Markdown/LaTeX otomatis dikonversi menjadi tampilan visual yang rapi sambil menyimpan cadangan sumber asli. Jika admin kembali ke **Code** tanpa menyunting di **Visual**, sumber asli tetap utuh.
  - Untuk format plain-code (`xml`, `svg`, `yaml`, `json`, `css`, `js`), perpindahan ke mode **Visual** dikunci agar struktur kode mentah tidak rusak dan pratinjau langsung ditampilkan sebagai blok kode terformat (`<pre><code>`).
  - Laman publik **`/{slug}`** meneruskan `format={page.content_format || 'auto'}` ke **`SafeHtmlRenderer`**: format `html`/`auto`/`markdown`/`latex` dirender sebagai elemen React murni (tanpa `dangerouslySetInnerHTML`), sedangkan format plain-code dirender aman sebagai teks ter-escape di dalam blok `<pre><code>` gelap.

## 4. Layout Page: Grid Adaptif, Announcement Bar, Pop-up & Footer
Terdapat **6 tab** utama di dalam kartu `chart-4`:
1. **Seksi Beranda (`sections`)** — maks. **40 blok**, dapat ditambah, diduplikat, digeser naik/turun, disembunyikan, dan dihapus:
   - **Tata Letak Kolom Adaptif (`column_span`)**: setiap seksi dapat diatur ke **`full`** (`1/1 Penuh`), **`half`** (`1/2 Lebar`), atau **`third`** (`1/3 Lebar`). Seksi `half`/`third` yang berurutan otomatis dikelompokkan dalam grid responsif `md:grid-cols-6` (`md:col-span-3` / `md:col-span-2`) dan kembali menjadi 1 kolom di layar mobile.
   - **Seksi Bawaan (Preset)**: `hero`, `features`, `featured_programs`, `exam_cta`, `benefits`, `content_showcase`.
   - **Seksi `content_showcase` (Feed Content Page Bergaya Blogger)**: mendukung `source_mode` (`manual` pilihan tertentu atau `latest` otomatis terbaru dari halaman terbit), `display_style` (`cards` grid kartu atau `list` daftar artikel ringkas), dan `limit` (`1..12`, default `6`) dengan tanggal, penulis, ringkasan, dan tautan ke `/{slug}`. Halaman `draft` tidak pernah muncul.
   - **Seksi Kustom (`custom_code`)**: editor 3 tab **`SyntaxCodeEditor`** (`HTML`, `CSS`, `JS`) dengan 5 template awal (*Banner Promo & CTA*, *FAQ Accordion Interaktif*, *Kartu Testimoni Siswa*, *Counter Statistik Interaktif*, *Kanvas Kosong*), pengaturan tinggi `auto` (via `postMessage` tervalidasi) atau `fixed` (`80–2000px`), dan variabel CSS tema otomatis (`--bg`, `--fg`, `--muted`, `--border`, `--accent`, `--accent-blue`, `--accent-green`).
2. **Pengumuman (`announcement_bar`)**:
   - Pita tipis yang dipasang tepat di bawah TopBar (`fixed top-16 z-30`) pada halaman bernavigasi.
   - Mendukung sakelar **ON/OFF** (`enabled`), teks promo (maks. 220 karakter), warna aksen tema (`chart-4`, `chart-2`, `chart-3`, `chart-5`, `primary`), tombol/tautan opsional (`cta` via `LinkSourcePicker`), tombol tutup `X` (`dismissible` dengan penyimpanan `localStorage` berbasis **`revision_key`** otomatis yang berubah saat teks/aksen/CTA diperbarui), serta jadwal tayang (`starts_at` & `ends_at`).
3. **Pop-up (`popups`)** — maks. **10 pop-up** dengan orkestrator klien (menampilkan maksimal **1** pop-up prioritas tertinggi dalam satu waktu):
   - Mode isi: **`visual`** (judul, isi, URL gambar opsional, tombol CTA) atau **`custom_code`** (HTML/CSS/JS bersandbox `<iframe>`).
   - Gaya tampil (`style`): **`modal`** (dialog tengah), **`slide_in`** (kartu sudut bawah), atau **`floating_bar`** (bar mengambang bawah).
   - Pemicu (`trigger_type`): **`delay`** (detik), **`scroll`** (persen gulir halaman), atau **`exit_intent`** (kursor keluar jendela atas).
   - Frekuensi (`frequency`): **`always`**, **`once_per_session`**, **`once_per_day`**, atau **`once_forever`**.
   - Cakupan rute (`target_scope`): **`home`** (hanya `/`), **`all`** (semua rute publik bernavigasi), atau **`custom`** (daftar `target_paths[]`).
   - Jadwal tayang (`starts_at` & `ends_at`), sakelar ON/OFF per pop-up, duplikasi, urutan prioritas, dan hapus.
4. **Identitas & Ikon (`branding`)**:
   - Mengelola metadata situs & footer (`site_name`, `tagline`, `logo_url`, `favicon_url`, `show_icon_bg`) untuk tab browser dan footer. **Header `TopBar` tetap hardcoded** dan diberi catatan penjelas di dalam tab ini.
5. **Footer (`footer`)**:
   - Banner CTA di atas footer (`show_cta_banner`, judul, deskripsi, 2 tombol via `LinkSourcePicker`).
   - Sakelar visibilitas bagian footer: **`show_contact`** (blok kontak telepon/email/alamat), **`show_social`** (ikon media sosial), dan **`show_bottom_bar`** (baris hak cipta & tautan bawah).
   - Deskripsi platform, kontak (`phone`, `email`, `address`), hak cipta (`copyright_text`), `auto_include_footer_pages`, media sosial, hingga 4 kolom tautan footer, dan hingga 8 tautan baris bawah.
   - **Slot Kode Kustom Footer (`footer.custom_code`)**: opsional ON/OFF dengan HTML/CSS/JS bersandbox (`min_height`) yang dirender di bagian footer melalui `<CustomCodeSection />`.
6. **Simulasi**: pratinjau berurutan **Announcement Bar**, grid adaptif 6 kolom seluruh seksi aktif (termasuk `custom_code`), serta ringkasan visibilitas dan slot kustom Footer sebelum dipublikasikan.

## 5. Rute & Endpoint API

### A. Admin (wajib auth + admin permission)
| Method | Endpoint | Fungsi |
| :--- | :--- | :--- |
| `GET` | `/api/v1/cms/pages` | Daftar halaman (`search`, `status`, `editor_mode`, `sort`, `page`, `per_page`) beserta `content_format` & `used_in_layout_count` (mencakup pemakaian di seksi beranda, `announcement_bar`, `popups`, maupun footer). |
| `GET` | `/api/v1/cms/pages/:id` | Detail satu halaman beserta daftar lokasi pemakaian (`layout_usages`). |
| `POST` | `/api/v1/cms/pages` | Buat halaman baru dengan validasi slug unik, proteksi *reserved system slugs*, sanitasi konten markup, serta penyimpanan verbatim terbatasi panjang (`120000`) untuk format plain-code. |
| `PUT` | `/api/v1/cms/pages/:id` | Perbarui judul, slug, excerpt, konten (disanitasi bila markup atau berubah dari plain-code ke markup), `editor_mode`, `content_format`, `template`, `show_in_footer`, dan SEO metadata. |
| `POST` | `/api/v1/cms/pages/:id/status` | Ubah status cepat `published` ↔ `draft`. |
| `DELETE` | `/api/v1/cms/pages/:id` | Hapus halaman & otomatis melepas referensi yang tertaut di seksi beranda, `announcement_bar.cta.page_id`, `popups[].cta.page_id`, maupun footer. |
| `GET` | `/api/v1/cms/landing-layout` | Ambil `sections`, `announcement_bar`, `popups`, `branding`, `footer`, `available_pages`, dan `reserved_routes`. |
| `PUT` | `/api/v1/cms/landing-layout` | Simpan `sections` (maks. 40 blok dengan `column_span` & konfigurasi feed `content_showcase`), `announcement_bar` (otomatis memperbarui `revision_key` saat isi berubah), `popups` (maks. 10), `branding`, dan `footer` (termasuk toggle visibilitas & `custom_code`). |
| `POST` | `/api/v1/cms/landing-layout/reset` | Kembalikan seluruh seksi, pita pengumuman, pop-up, identitas, dan footer ke susunan default. |

### B. Publik (tanpa auth)
| Method | Endpoint | Fungsi |
| :--- | :--- | :--- |
| `GET` | `/api/v1/public/pages` | Daftar ringkas seluruh halaman `published`. |
| `GET` | `/api/v1/public/pages/:slug` | Ambil konten & `content_format` (mendukung semua format terperluas) halaman `published` untuk rute frontend **`/[slug]`**. Status `draft` mengembalikan `404`. |
| `GET` | `/api/v1/public/landing-layout` | Ambil `announcement_bar`, `popups` aktif, `branding`, `footer` (termasuk toggle visibilitas, `custom_code`, dan tautan otomatis `show_in_footer`), serta seluruh `sections` aktif beserta `column_span` dan data feed `content_showcase` (`source_mode: manual | latest`, `display_style: cards | list`, `limit`). |

## 6. Rancangan Skema Laravel 11 (Migrasi Backend)

### Tabel `cms_pages`
- `id` (BIGINT PK)
- `title` (VARCHAR 180)
- `slug` (VARCHAR 180 UNIQUE INDEX)
- `excerpt` (TEXT nullable)
- `content` (LONGTEXT)
- `status` (ENUM: `draft`, `published`, default `draft`)
- `editor_mode` (ENUM: `visual`, `code`, default `visual`)
- `content_format` (ENUM: `auto`, `html`, `markdown`, `latex`, `xml`, `svg`, `yaml`, `json`, `css`, `js`, default `auto`)
- `template` (ENUM: `default`, `centered`, `full-width`, default `centered`)
- `show_in_footer` (BOOLEAN default `false`)
- `meta_title` (VARCHAR 180 nullable)
- `meta_description` (VARCHAR 320 nullable)
- `author_id` (BIGINT FK → `users.id` nullable)
- `created_at`, `updated_at`

### Tabel `landing_sections`
- `id` (BIGINT PK)
- `section_key` (VARCHAR 80 UNIQUE)
- `type` (VARCHAR 64 — `hero`, `features`, `featured_programs`, `exam_cta`, `benefits`, `content_showcase`, `custom_code`)
- `name` (VARCHAR 120)
- `column_span` (ENUM: `full`, `half`, `third`, default `full`)
- `sort_order` (INT)
- `is_enabled` (BOOLEAN default `true`)
- `data` (JSON — untuk `custom_code`: `{ html, css, js, height_mode, min_height }`; untuk `content_showcase`: `{ heading, subheading, source_mode, display_style, limit, page_ids }`; untuk preset lain: teks & objek tautan `{ label, source_type, page_id, url }`)
- `updated_by` (BIGINT FK → `users.id` nullable)
- `created_at`, `updated_at`

### Tabel `site_settings`
- `key` (VARCHAR 64 PK — `branding`, `announcement_bar`, `popups`, `footer`)
- `value` (JSON):
  - `branding`: identitas tab browser & footer (`site_name`, `tagline`, `logo_url`, `favicon_url`, `show_icon_bg`).
  - `announcement_bar`: `{ enabled, text, accent, cta, dismissible, starts_at, ends_at, revision_key }`.
  - `popups`: array maks. 10 item `{ id, name, enabled, content_mode, style, title, body, image_url, cta, html, css, js, min_height, trigger_type, trigger_value, frequency, target_scope, target_paths, starts_at, ends_at }`.
  - `footer`: banner CTA, kontak, sosmed, kolom tautan, tautan baris bawah, `show_contact`, `show_social`, `show_bottom_bar`, dan `custom_code: { enabled, html, css, js, min_height }`.
- `updated_by` (BIGINT FK → `users.id` nullable)
- `updated_at`

## 7. Perlindungan Keamanan
- **Isolasi Blok Kustom (`custom_code`)**: seluruh kode HTML/CSS/JS yang ditulis admin (seksi beranda, pop-up `custom_code`, dan slot kustom footer) dirender di dalam `<iframe>` terisolasi (`sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"`, **tanpa** `allow-same-origin`) sehingga tidak dapat mengakses data sesi, cookie, maupun DOM halaman induk. Perubahan tinggi otomatis divalidasi berdasarkan sumber `contentWindow` bingkai tersebut.
- **Sanitasi Konten Dua Lapis & Mode Plain-Code Aman**: konten markup Content Page (`auto`, `html`, `markdown`, `latex`) dibersihkan di server dan dirender menjadi elemen React murni via `SafeHtmlRenderer` tanpa `dangerouslySetInnerHTML`. Format plain-code (`xml`, `svg`, `yaml`, `json`, `css`, `js`) tidak dieksekusi di browser dan dirender sebagai teks ter-escape di dalam `<pre><code>` (serta otomatis disanitasi kembali bila diubah menjadi format markup).
- **Validasi URL, Path Target & Slug**: seluruh URL tombol, tautan pengumuman/pop-up/footer, aset logo/favicon, dan media sosial hanya mengizinkan path relatif (`/path`), anchor (`#`), `http(s)://`, `mailto:`, atau `tel:`. Slug sistem aplikasi diblokir agar tidak menimpa rute utama.
- **Penyimpanan Lokal Aman**: pembacaan dan penulisan `localStorage`/`sessionStorage` untuk penutupan Announcement Bar dan frekuensi Pop-up dibungkus `try/catch` agar tetap stabil pada konteks iframe terbatas.
- **Isolasi Draft**: halaman berstatus `draft` tidak muncul di endpoint publik, feed `content_showcase` (`manual` maupun `latest`), footer otomatis, maupun pencarian slug publik sampai dipublikasikan.
