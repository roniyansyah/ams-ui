# ams-ui (Arkanin Education Platform)

Frontend Next.js (`ams-ui`) untuk katalog Program modular, Store, administrasi Program, checkout, serta Personal Workspace. Di lingkungan pengembangan ini aplikasi berjalan standalone dengan Express (`server.mjs`), dan juga disinkronkan dengan arsitektur monorepo **Edutech Platform** (Laravel 11 API + Next.js 16).

## Kontrak Utama

- `/programs` adalah katalog published; tidak ada Level/Type legacy.
- `/workspace` adalah landing student dan bersumber dari `ProgramAccess`, bukan Order.
- `/workspace/accesses/{accessId}` menampilkan komponen yang diizinkan backend untuk enrollment tersebut.
- Ujian selalu membawa `program_access_id` dari Workspace.
- Admin Program memakai wizard Basics, Tags, Components, Collection, Batches, Review dan dialog delivery untuk Session.
- UI mengikuti `docs/web/UI-style.md`: Shadcn, Lucide, static zinc/slate, satu accent, tanpa gradient/glass pada flow baru.

## Verifikasi & Development (Standalone `ams-ui`)

```bash
npm run dev
npm run test:program-contract
npm run lint
npm run build
npm run start
```

Set `NEXT_PUBLIC_API_URL` ke origin API (default `/` untuk proxy same-origin `/api/v1` pada `server.mjs`); client otomatis memakai prefix `/api/v1`.

---

## Referensi Monorepo (Edutech Platform)

Monorepo untuk platform bimbel & tryout berbasis Laravel 11 API + Next.js 16.

### Struktur Monorepo
- `/apps/api` : Backend Laravel 11
- `/apps/web` : Frontend Next.js 16 (katalog, admin, dan Personal Workspace)
- `/packages/ui` : Komponen UI shared
- `/docs` : Dokumentasi, ADR, ERD, API Spec
- `/ops` : Docker, nginx, CI/CD

Ikuti instruksi di `/docs/quickstart.md` untuk desain & high-level setup.

### Quickstart Monorepo (Docker Compose)

This repo is configured to run the full development stack with Docker Compose (recommended).

- Start the dev stack (from repository root):
  - Use the Compose files under `/ops` (they build the API image which includes required PHP extensions like `pdo_pgsql`).
- Run migrations & seeders inside the API container (recommended) so you don't depend on host PHP extensions.

For detailed operational steps, troubleshooting and common commands see: `docs/ops/README.md`.

Kontrak cutover Program dan Workspace didokumentasikan di `docs/program-workspace-api.md`. Karena implementasi memakai strategi big-bang development, jalankan `migrate:fresh --seed` hanya pada database yang aman untuk dibuat ulang.

```bash
docker compose -p ams_program_workspace -f ops/docker-compose.yml run --rm --no-deps web npm run dev
```

### Cara Menjalankan Manual (Monorepo)

```bash
# Backend Laravel 11
cd apps/api
composer install --no-dev --optimize-autoloader
php artisan optimize:clear
php artisan view:cache
php artisan serve

# Frontend Next.js 16
cd apps/web
NODE_OPTIONS="--max-old-space-size=1024" npm run dev
# atau
npm run build
npm run start
```