# RONI-023 · Admin Landing Page (Content Page & Layout Page)

## 1. Ringkasan Tujuan
Menyatukan pengelolaan halaman statis publik, identitas/ikon situs, footer, dan seksi halaman beranda (`/`) di dalam grup menu **Landing Page** pada dashboard Admin:
1. **Content Page (`admin://view/cms-pages`)** — menghasilkan laman publik statis di URL **`/{slug}`** (misal `/tentang-kami`, `/kebijakan-privasi`, `/syarat-ketentuan`, `/bantuan-faq`) dengan dukungan **Visual (WYSIWYG)** dan **Code (HTML / Markdown / LaTeX)** berpenyorotan sintaksis otomatis.
2. **Layout Page (`admin://view/landing-layout`)** — mengatur **seksi beranda tanpa batas** (hingga 30 blok, termasuk blok kustom **HTML + CSS + JS** bersandbox), **Identitas & Ikon** (nama situs, tagline, logo, favicon), serta **Footer** (banner CTA, deskripsi, kontak, media sosial, kolom tautan, dan tautan baris bawah).

## 2. Palet Warna & Identitas Visual
- Mengikuti pola **floating bottom-right side panel** (Search, Filter/Tambah Seksi, View Toggle/Simulasi, Reset/Save) seperti menu Branch, User, dan Mentor.
- **Content Page**: palet **`chart-3`** (Forest / Emerald Green) pada header strip card, `thead`, pagination footer, badge status Published, dan panel kanan bawah.
- **Layout Page**: palet **`chart-4`** (Warm Amber / Ochre) pada header strip card, penomoran seksi, footer sinkronisasi, dan panel kanan bawah; tab/badge blok kode kustom memakai aksen **`chart-2`** (Biru).

## 3. Editor Content Page: Sorotan Sintaksis & Konversi Otomatis
- **Pilihan Mode**:
  - **Visual (WYSIWYG)** — penyuntingan langsung dengan toolbar formatting (H2, H3, Bold, Italic, Underline, List, Quote, Divider, Link, Image).
  - **Code** — editor **`SyntaxCodeEditor`** dengan pewarnaan token otomatis untuk **HTML**, **Markdown** (termasuk sorotan rumus matematika `$...$` dan `$$...$$`), dan **LaTeX** (`\section`, `\textbf`, `\frac`, `\sqrt`, `\sum`, `\int`, simbol Yunani, pangkat/indeks).
- **Pilihan Format (`content_format`)**: `auto` | `html` | `markdown` | `latex`.
- **Snippet Kontekstual**: tombol sisip cepat menyesuaikan format aktif (tag HTML, heading/rumus Markdown, atau perintah LaTeX).
- **Konversi Otomatis Code → Visual**:
  - Saat berpindah dari tab **Code** ke **Visual**, sumber Markdown/LaTeX otomatis dikonversi menjadi tampilan visual yang rapi sambil menyimpan cadangan sumber asli.
  - Jika admin hanya meninjau di tab **Visual** tanpa menyunting lalu kembali ke **Code** atau menyimpan, sumber Markdown/LaTeX asli tetap utuh.
  - Panel **Pratinjau** berdampingan dan laman publik **`/{slug}`** otomatis merender Markdown + rumus LaTeX melalui `SafeHtmlRenderer` tanpa `dangerouslySetInnerHTML`.

## 4. Layout Page: Seksi Kustom Tak Terbatas, Ikon & Footer
Terdapat **4 tab** utama di dalam kartu `chart-4`:
1. **Seksi Beranda** (maks. 30 blok, dapat ditambah, diduplikat, digeser naik/turun, disembunyikan, dan dihapus):
   - **Seksi Bawaan (Preset)**: `hero`, `features`, `featured_programs`, `exam_cta`, `benefits`, `content_showcase`.
   - **Seksi Kustom (`custom_code`)**: editor 3 tab **`SyntaxCodeEditor`** (`HTML`, `CSS`, `JS`) dengan 5 template awal (*Banner Promo & CTA*, *FAQ Accordion Interaktif*, *Kartu Testimoni Siswa*, *Counter Statistik Interaktif*, *Kanvas Kosong*).
   - Pengaturan tinggi seksi: `auto` (menyesuaikan isi via `postMessage` tervalidasi) atau `fixed` (`80–2000px`).
   - Variabel CSS tema otomatis tersedia di dalam seksi kustom: `--bg`, `--fg`, `--muted`, `--border`, `--accent`, `--accent-blue`, `--accent-green`.
   - Pratinjau langsung bersandbox tersedia tepat di bawah editor dan pada tab **Simulasi**.
2. **Identitas & Ikon (`branding`)**:
   - `site_name`, `tagline`, `logo_url`, `favicon_url`, `show_icon_bg` (latar kotak lembut di belakang logo).
   - Dilengkapi pratinjau langsung tab browser & brand header; otomatis menyinkronkan judul tab, favicon, dan logo di beranda serta footer.
3. **Footer (`footer`)**:
   - Banner CTA di atas footer (`show_cta_banner`, judul, deskripsi, 2 tombol via `LinkSourcePicker`).
   - Deskripsi platform, kontak (`phone`, `email`, `address`), dan teks hak cipta (`copyright_text`).
   - Opsi `auto_include_footer_pages` untuk otomatis menampilkan Content Page terbit bertanda **Tampilkan di Footer**.
   - Tautan media sosial (Facebook, Instagram, Twitter/X, LinkedIn, YouTube, WhatsApp — otomatis disembunyikan bila kosong).
   - Hingga 4 kolom tautan footer dan hingga 8 tautan baris bawah, semuanya dapat mengambil sumber dari **Content Page**, **Rute Sistem**, atau **URL Eksternal**.
4. **Simulasi**: pratinjau berurutan seluruh seksi aktif (termasuk `custom_code` hidup) beserta ringkasan footer sebelum dipublikasikan.

## 5. Rute & Endpoint API

### A. Admin (wajib auth + admin permission)
| Method | Endpoint | Fungsi |
| :--- | :--- | :--- |
| `GET` | `/api/v1/cms/pages` | Daftar halaman (`search`, `status`, `editor_mode`, `sort`, `page`, `per_page`) beserta `content_format` & `used_in_layout_count` (mencakup pemakaian di seksi beranda maupun footer). |
| `GET` | `/api/v1/cms/pages/:id` | Detail satu halaman beserta daftar lokasi pemakaian (`layout_usages`). |
| `POST` | `/api/v1/cms/pages` | Buat halaman baru dengan validasi slug unik, proteksi *reserved system slugs*, serta penyimpanan `content_format`. |
| `PUT` | `/api/v1/cms/pages/:id` | Perbarui judul, slug, excerpt, konten (disanitasi), `editor_mode`, `content_format`, `template`, `show_in_footer`, dan SEO metadata. |
| `POST` | `/api/v1/cms/pages/:id/status` | Ubah status cepat `published` ↔ `draft`. |
| `DELETE` | `/api/v1/cms/pages/:id` | Hapus halaman & otomatis melepas referensi yang tertaut di `landing_layout` (seksi maupun footer). |
| `GET` | `/api/v1/cms/landing-layout` | Ambil `sections`, `branding`, `footer`, `available_pages`, dan `reserved_routes`. |
| `PUT` | `/api/v1/cms/landing-layout` | Simpan `sections` (maks. 30 blok, termasuk `custom_code`), `branding`, dan `footer`. |
| `POST` | `/api/v1/cms/landing-layout/reset` | Kembalikan seluruh seksi, identitas, dan footer ke susunan default. |

### B. Publik (tanpa auth)
| Method | Endpoint | Fungsi |
| :--- | :--- | :--- |
| `GET` | `/api/v1/public/pages` | Daftar ringkas seluruh halaman `published`. |
| `GET` | `/api/v1/public/pages/:slug` | Ambil konten & `content_format` halaman `published` untuk rute frontend **`/[slug]`** (yang turut menampilkan Footer dinamis). Status `draft` mengembalikan `404`. |
| `GET` | `/api/v1/public/landing-layout` | Ambil `branding`, `footer` (termasuk tautan otomatis `show_in_footer`), dan seluruh `sections` aktif (termasuk `custom_code`) dengan tautan `content_page` ter-resolve ke `/{slug}` terbaru. |

## 6. Rancangan Skema Laravel 11 (Migrasi Backend)

### Tabel `cms_pages`
- `id` (BIGINT PK)
- `title` (VARCHAR 180)
- `slug` (VARCHAR 180 UNIQUE INDEX)
- `excerpt` (TEXT nullable)
- `content` (LONGTEXT)
- `status` (ENUM: `draft`, `published`, default `draft`)
- `editor_mode` (ENUM: `visual`, `code`, default `visual`)
- `content_format` (ENUM: `auto`, `html`, `markdown`, `latex`, default `auto`)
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
- `sort_order` (INT)
- `is_enabled` (BOOLEAN default `true`)
- `data` (JSON — untuk `custom_code`: `{ html, css, js, height_mode, min_height }`; untuk preset: teks & objek tautan `{ label, source_type, page_id, url }`)
- `updated_by` (BIGINT FK → `users.id` nullable)
- `created_at`, `updated_at`

### Tabel `site_settings`
- `key` (VARCHAR 64 PK — contoh: `branding`, `footer`)
- `value` (JSON — menyimpan konfigurasi ikon/nama situs atau struktur banner, kontak, sosmed, kolom, dan tautan bawah footer)
- `updated_by` (BIGINT FK → `users.id` nullable)
- `updated_at`

## 7. Perlindungan Keamanan
- **Isolasi Blok Kustom (`custom_code`)**: seluruh kode HTML/CSS/JS yang ditulis admin dirender di dalam `<iframe>` terisolasi (`sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"`, **tanpa** `allow-same-origin`) sehingga tidak dapat mengakses data sesi, cookie, maupun DOM halaman induk. Perubahan tinggi otomatis divalidasi berdasarkan sumber `contentWindow` bingkai tersebut.
- **Sanitasi Konten Dua Lapis**: konten dari Content Page (HTML, Markdown, maupun LaTeX) dibersihkan dari tag/atribut berisiko di server dan dirender menjadi elemen React murni via `SafeHtmlRenderer` tanpa `dangerouslySetInnerHTML`.
- **Validasi URL & Slug**: seluruh URL tombol, aset logo/favicon, tautan footer, dan media sosial hanya mengizinkan path relatif (`/path`), anchor (`#`), `http(s)://`, `mailto:`, atau `tel:`. Slug sistem aplikasi diblokir agar tidak menimpa rute utama.
- **Isolasi Draft**: halaman berstatus `draft` tidak muncul di endpoint publik, footer otomatis, maupun kartu beranda sampai dipublikasikan.
