# Dokumentasi Pembaruan Halaman `/achievements` & `/missions` + Blueprint Migrasi Laravel 11 — `roni-016-achievements-missions`

Dokumentasi ini mencatat penataan ulang halaman **`/achievements`** dan **`/missions`**, pemindahan fitur **Study Streak** dan **Lencana (Badges)** ke `/missions`, pencatatan otomatis setiap pencapaian ke **Log Leaderboard Siswa**, serta rancangan lengkap migrasi database dan logika bisnis ke **Laravel 11**.

> **Status**: **Sudah Diimplementasikan (Front-End & API Prototype Express)** — siap dipindahkan 1:1 ke Laravel 11.

---

## 1. Pemisahan Tanggung Jawab (`/missions` vs `/achievements`)

| Aspek | `/missions` (Aturan Main & Aksi) | `/achievements` (Rekap, Peringkat & Bukti) |
| :--- | :--- | :--- |
| **Peran utama** | Menjalankan misi, mendapatkan EXP/Poin, dan menaikkan gelar **Rank**. | Menampilkan ringkasan pencapaian, peringkat siswa, dan bukti sertifikat resmi. |
| **Study Streak** | **Aktif di sini** (`#missions-streak`): check-in harian (`+20 EXP`), indikator 7 hari, total hari belajar. | Hanya menampilkan **Study Streak Terbaik** (*best streak*) di ringkasan statistik umum. |
| **Lencana (Badges)** | **Aktif di sini** (`#missions-badges`): hadiah eksklusif dari **Quest Khusus** (`category = 'special'` / `badge_id`). | Hanya menampilkan **jumlah Lencana yang didapat** (`unlocked / total`) di statistik umum. |
| **Misi & Quest** | Daftar misi (`daily`, `weekly`, `milestone`, `special`) + tombol **Klaim Reward**. | Hanya menampilkan **jumlah Misi terselesaikan**. |
| **Rank & EXP** | Hero Rank, progress bar, dan tangga seluruh tier Rank. | Hero ringkasan Rank, EXP, posisi peringkat, dan tautan CTA ke `/missions`. |
| **Leaderboard Siswa** | — | **Fokus utama**: peringkat global/cabang berdasarkan EXP + **Log Pencapaian Terbaru**. |
| **Sertifikat & Verifikasi** | — | **Fokus utama**: daftar sertifikat resmi milik siswa + **Cek Keaslian Sertifikat Orang Lain** via nomor seri. |

> Rute `/mission` (tunggal) juga ditambahkan sebagai *redirect* otomatis menuju `/missions` agar kedua tautan bekerja mulus.

---

## 2. Alur Tampilan & Navigasi Baru

### A. Halaman `/achievements`
Mengikuti pola desain vertikal tanpa tab horizontal dengan **panel sisi melayang kiri bawah (*floating page-navigation dock*)** (`fixed bottom-[76px] left-3 z-40 md:bottom-6 md:left-6`):
1. **`1. Statistik Umum Pencapaian`** (`#achievements-stats`):
   - Kartu utama **Gelar Rank Saat Ini**, total EXP, peringkat global, dan progress bar ke Rank berikutnya.
   - 6 kartu KPI gradasi halus: **Misi Selesai**, **Lencana Quest**, **Sertifikat**, **Streak Terbaik**, **Posisi Cabang**, dan **Poin Diraih**.
2. **`2. Leaderboard Siswa & Log Pencapaian`** (`#achievements-leaderboard`):
   - Filter cakupan **Global** atau **Cabang Saya** + tombol **Segarkan**.
   - Peringkat siswa diurutkan dari `EXP` tertinggi → `points_earned` → `badges_count` (menampilkan Rank, cabang, misi, lencana, sertifikat, rekor streak, EXP, dan poin).
   - Panel **Log Pencapaian Terbaru** (*feed* real-time dari `achievement_logs`: `rank_up`, `badge_unlocked`, `certificate_issued`, `streak_milestone`, `mission_completed`).
3. **`3. Sertifikat & Cek Keaslian Sertifikat`** (`#achievements-certificates`):
   - **Cek Keaslian Sertifikat Orang Lain** — formulir pencarian nomor seri langsung ke `GET /api/v1/certificates/verify/{serial}` dengan contoh cepat `CERT-ARK-2026-091`, hasil valid/dicabut/tidak ditemukan, salin tautan, dan tombol buka dokumen resmi.
   - **Sertifikat Resmi Saya** — menampilkan seluruh sertifikat user dengan status terbit/menunggu/dicabut, tautan cetak PDF (`/certificates/verify/[serial]`), dan salin link verifikasi.
4. **`Halaman Terkait`** (`#achievements-shortcuts`):
   - Kelompok kartu gradasi halus ke `/missions`, `/missions#missions-streak`, `/missions#missions-badges`, `/saldo-dan-points`, dan `/profile`.

### B. Halaman `/missions`
Ditingkatkan dengan **panel sisi melayang kiri bawah (*floating page-navigation dock*)** yang menavigasi 5 bagian:
1. **`Ringkasan Rank & EXP`** (`#missions-overview`) — termasuk KPI *Lencana* terbuka.
2. **`Study Streak Harian`** (`#missions-streak`) — tombol **Check-in Belajar (+20 EXP)**, streak aktif, rekor terbaik, total hari belajar, dan visual 7 hari terakhir.
3. **`Tangga Gelar Rank`** (`#missions-ranks`).
4. **`Daftar Misi`** (`#missions-list`) — tambahan filter **Quest Khusus** (`special`) dan lencana hadiah (`Hadiah: <nama lencana>`).
5. **`Lencana Quest Khusus`** (`#missions-badges`) — katalog lencana terbuka/terkunci dengan *rarity*, progres quest, dan tombol lompat ke quest terkait.

---

## 3. Kontrak REST API (Express Prototype → Laravel 11 `routes/api.php`)

| Method | Endpoint | Auth | Fungsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/missions/me` | `auth:sanctum` | Ambil `exp`, `current_rank`, `next_rank`, `rank_progress_pct`, `ranks`, `streak`, `badges`, `missions`, `claimed_count`, `claimable_count`. |
| `POST` | `/api/v1/missions/streak/check-in` | `auth:sanctum` | Catat check-in belajar harian (`+20 EXP`), update `current_streak` / `best_streak`, catat log (`streak_milestone` di hari 7/14/30/60/100), dan deteksi *rank up*. |
| `POST` | `/api/v1/missions/{id}/claim` | `auth:sanctum` | Klaim reward misi (`EXP` + `Poin`), buka `badge` jika misi memiliki `badge_id`, catat `achievement_logs`, dan deteksi *rank up*. |
| `GET` | `/api/v1/achievements/summary` | Publik / opsional `auth:sanctum` | Ringkasan statistik pribadi (jika login), `platform_totals`, `my_certificates`, `leaderboard` top 20, dan `logs` terbaru. |
| `GET` | `/api/v1/achievements/leaderboard` | Publik / opsional `auth:sanctum` | Daftar leaderboard terfilter (`?scope=global\|branch&limit=20`) beserta `logs` terbaru. |
| `GET` | `/api/v1/certificates/verify/{serial}` | Publik | Verifikasi keaslian nomor seri sertifikat (`is_valid`, `status`, `student_name`, `program_name`, `batch_name`, `issued_at`, `revoked_at`). |
| `POST` | `/api/v1/admin/certificates/issue-manual` | Admin | Terbitkan sertifikat manual + otomatis catat `certificate_issued` ke `achievement_logs`. |
| `POST` | `/api/v1/admin/certificates/{id}/approve` | Admin | Setujui sertifikat + otomatis catat `certificate_issued` ke `achievement_logs`. |

---

## 4. Blueprint Migrasi Database — Laravel 11

Jalankan perintah pembuatan migration di proyek Laravel 11:
```bash
php artisan make:migration create_gamification_and_achievement_tables
```

```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // 1. Master tangga gelar Rank
        Schema::create('rank_tiers', function (Blueprint $table) {
            $table->id();
            $table->string('key', 50)->unique(); // novice, apprentice, warrior, knight, guardian, grandmaster
            $table->string('title', 80);
            $table->unsignedInteger('min_exp')->default(0)->index();
            $table->text('description')->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
        });

        // 2. Master Lencana (hadiah quest khusus di /missions)
        Schema::create('badges', function (Blueprint $table) {
            $table->id();
            $table->string('badge_key', 80)->unique();
            $table->string('title', 120);
            $table->text('description')->nullable();
            $table->enum('category', ['cbt', 'streak', 'mentor', 'special'])->default('special');
            $table->string('icon', 40)->default('medal');
            $table->string('accent_color', 100)->default('from-indigo-500 to-purple-500');
            $table->enum('rarity', ['common', 'rare', 'epic', 'legendary'])->default('rare');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // 3. Master Misi & Quest Khusus
        Schema::create('missions', function (Blueprint $table) {
            $table->id();
            $table->string('title', 150);
            $table->text('description')->nullable();
            $table->enum('category', ['daily', 'weekly', 'milestone', 'special'])->index();
            $table->unsignedInteger('exp_reward')->default(0);
            $table->unsignedInteger('point_reward')->default(0);
            $table->foreignId('badge_id')->nullable()->constrained('badges')->nullOnDelete();
            $table->unsignedInteger('target')->default(1);
            $table->string('metric_key', 80)->nullable()->index(); // cbt_attempts, modules_completed, best_streak, etc.
            $table->string('cta_label', 60)->default('Buka Halaman');
            $table->string('cta_href', 150)->default('/workspace');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // 4. Akun EXP per pengguna
        Schema::create('user_exp_accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->unsignedBigInteger('exp')->default(0)->index();
            $table->foreignId('current_rank_tier_id')->nullable()->constrained('rank_tiers')->nullOnDelete();
            $table->timestamps();
        });

        // 5. Klaim misi per pengguna (untuk daily bisa ditambah kolom period_key YYYY-MM-DD)
        Schema::create('user_mission_claims', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('mission_id')->constrained('missions')->cascadeOnDelete();
            $table->string('period_key', 20)->default('lifetime'); // lifetime | 2026-12-26 | 2026-W52
            $table->unsignedInteger('exp_awarded')->default(0);
            $table->unsignedInteger('points_awarded')->default(0);
            $table->timestamp('claimed_at')->useCurrent();
            $table->timestamps();

            $table->unique(['user_id', 'mission_id', 'period_key'], 'umc_user_mission_period_unique');
        });

        // 6. Kepemilikan lencana per pengguna
        Schema::create('user_badges', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('badge_id')->constrained('badges')->cascadeOnDelete();
            $table->foreignId('mission_id')->nullable()->constrained('missions')->nullOnDelete();
            $table->timestamp('unlocked_at')->useCurrent();
            $table->timestamps();

            $table->unique(['user_id', 'badge_id']);
        });

        // 7. Rekam Study Streak harian
        Schema::create('user_study_streaks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->unsignedInteger('current_streak')->default(0);
            $table->unsignedInteger('best_streak')->default(0)->index();
            $table->date('last_study_date')->nullable();
            $table->unsignedInteger('total_study_days')->default(0);
            $table->timestamps();
        });

        // 8. Feed Log Pencapaian (tampil di samping Leaderboard Siswa)
        Schema::create('achievement_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->enum('event_type', [
                'mission_completed',
                'rank_up',
                'badge_unlocked',
                'certificate_issued',
                'streak_milestone',
            ])->index();
            $table->string('title', 180);
            $table->text('description')->nullable();
            $table->integer('exp_delta')->default(0);
            $table->integer('point_delta')->default(0);
            $table->string('reference_type', 50)->nullable(); // mission | badge | rank | streak | certificate
            $table->unsignedBigInteger('reference_id')->nullable();
            $table->timestamp('created_at')->useCurrent()->index();

            $table->index(['reference_type', 'reference_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('achievement_logs');
        Schema::dropIfExists('user_study_streaks');
        Schema::dropIfExists('user_badges');
        Schema::dropIfExists('user_mission_claims');
        Schema::dropIfExists('user_exp_accounts');
        Schema::dropIfExists('missions');
        Schema::dropIfExists('badges');
        Schema::dropIfExists('rank_tiers');
    }
};
```

---

## 5. Blueprint Logika Bisnis — `app/Services/AchievementMissionService.php` (Laravel 11)

```php
<?php

namespace App\Services;

use App\Models\AchievementLog;
use App\Models\Badge;
use App\Models\Mission;
use App\Models\PointAccount;
use App\Models\PointTransaction;
use App\Models\RankTier;
use App\Models\User;
use App\Models\UserBadge;
use App\Models\UserExpAccount;
use App\Models\UserMissionClaim;
use App\Models\UserStudyStreak;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AchievementMissionService
{
    public const STREAK_BONUS_EXP = 20;
    public const STREAK_MILESTONES = [7, 14, 30, 60, 100];

    public function resolveRank(int $exp): array
    {
        $tiers = RankTier::query()->orderBy('min_exp')->get();
        $current = $tiers->first();
        $next = null;

        foreach ($tiers as $index => $tier) {
            if ($exp >= $tier->min_exp) {
                $current = $tier;
                $next = $tiers->get($index + 1);
            }
        }

        $progressPct = $next
            ? (int) max(0, min(100, round((($exp - $current->min_exp) / max(1, $next->min_exp - $current->min_exp)) * 100)))
            : 100;

        return [
            'current_rank' => $current,
            'next_rank' => $next,
            'rank_progress_pct' => $progressPct,
        ];
    }

    public function checkInStreak(User $user): array
    {
        return DB::transaction(function () use ($user) {
            $today = CarbonImmutable::today();
            $streak = UserStudyStreak::query()
                ->where('user_id', $user->id)
                ->lockForUpdate()
                ->first() ?? UserStudyStreak::create(['user_id' => $user->id]);

            if ($streak->last_study_date?->isSameDay($today)) {
                throw ValidationException::withMessages(['streak' => 'Check-in belajar hari ini sudah tercatat.']);
            }

            $streak->current_streak = $streak->last_study_date?->isSameDay($today->subDay())
                ? $streak->current_streak + 1
                : 1;
            $streak->best_streak = max($streak->best_streak, $streak->current_streak);
            $streak->last_study_date = $today;
            $streak->total_study_days += 1;
            $streak->save();

            $expAcc = UserExpAccount::query()
                ->where('user_id', $user->id)
                ->lockForUpdate()
                ->first() ?? UserExpAccount::create(['user_id' => $user->id, 'exp' => 0]);

            $prevRank = $this->resolveRank($expAcc->exp)['current_rank'];
            $expAcc->exp += self::STREAK_BONUS_EXP;
            $newRankInfo = $this->resolveRank($expAcc->exp);
            $expAcc->current_rank_tier_id = $newRankInfo['current_rank']?->id;
            $expAcc->save();

            $isMilestone = in_array($streak->current_streak, self::STREAK_MILESTONES, true);
            AchievementLog::create([
                'user_id' => $user->id,
                'event_type' => $isMilestone ? 'streak_milestone' : 'mission_completed',
                'title' => $isMilestone
                    ? "Mencapai Rekor {$streak->current_streak}-Day Study Streak"
                    : "Check-in Belajar Hari ke-{$streak->current_streak}",
                'description' => $isMilestone
                    ? "Konsisten belajar {$streak->current_streak} hari berturut-turut."
                    : 'Melanjutkan konsistensi belajar harian di Arkanin.',
                'exp_delta' => self::STREAK_BONUS_EXP,
                'reference_type' => 'streak',
                'reference_id' => $streak->current_streak,
            ]);

            $leveledUp = $prevRank && $newRankInfo['current_rank'] && $prevRank->id !== $newRankInfo['current_rank']->id;
            if ($leveledUp) {
                $this->logRankUp($user, $newRankInfo['current_rank'], 'bonus Study Streak');
            }

            return ['streak' => $streak, 'leveled_up' => $leveledUp, 'previous_rank' => $prevRank];
        });
    }

    public function claimMission(User $user, Mission $mission, int $liveProgress): array
    {
        return DB::transaction(function () use ($user, $mission, $liveProgress) {
            $periodKey = match ($mission->category) {
                'daily' => now()->format('Y-m-d'),
                'weekly' => now()->format('o-\WW'),
                default => 'lifetime',
            };

            $alreadyClaimed = UserMissionClaim::query()
                ->where('user_id', $user->id)
                ->where('mission_id', $mission->id)
                ->where('period_key', $periodKey)
                ->exists();

            if ($alreadyClaimed) {
                throw ValidationException::withMessages(['mission' => 'Reward misi ini sudah diklaim.']);
            }
            if ($liveProgress < $mission->target) {
                throw ValidationException::withMessages(['mission' => 'Misi belum selesai untuk diklaim.']);
            }

            $expAcc = UserExpAccount::query()
                ->where('user_id', $user->id)
                ->lockForUpdate()
                ->first() ?? UserExpAccount::create(['user_id' => $user->id, 'exp' => 0]);

            $prevRank = $this->resolveRank($expAcc->exp)['current_rank'];
            $expAcc->exp += $mission->exp_reward;
            $newRankInfo = $this->resolveRank($expAcc->exp);
            $expAcc->current_rank_tier_id = $newRankInfo['current_rank']?->id;
            $expAcc->save();

            UserMissionClaim::create([
                'user_id' => $user->id,
                'mission_id' => $mission->id,
                'period_key' => $periodKey,
                'exp_awarded' => $mission->exp_reward,
                'points_awarded' => $mission->point_reward,
                'claimed_at' => now(),
            ]);

            if ($mission->point_reward > 0) {
                $pointAcc = PointAccount::query()->where('user_id', $user->id)->lockForUpdate()->firstOrCreate(
                    ['user_id' => $user->id],
                    ['balance' => 0, 'total_earned' => 0, 'total_spent' => 0]
                );
                $pointAcc->increment('balance', $mission->point_reward);
                $pointAcc->increment('total_earned', $mission->point_reward);
                PointTransaction::create([
                    'user_id' => $user->id,
                    'type' => 'earn',
                    'amount' => $mission->point_reward,
                    'balance_after' => $pointAcc->balance,
                    'source_type' => 'mission_reward',
                    'description' => "Reward misi: {$mission->title}",
                ]);
            }

            $unlockedBadge = null;
            if ($mission->badge_id) {
                $badge = Badge::find($mission->badge_id);
                if ($badge && ! UserBadge::where('user_id', $user->id)->where('badge_id', $badge->id)->exists()) {
                    UserBadge::create([
                        'user_id' => $user->id,
                        'badge_id' => $badge->id,
                        'mission_id' => $mission->id,
                        'unlocked_at' => now(),
                    ]);
                    $unlockedBadge = $badge;
                    AchievementLog::create([
                        'user_id' => $user->id,
                        'event_type' => 'badge_unlocked',
                        'title' => "Membuka lencana {$badge->title}",
                        'description' => "Hadiah dari misi khusus: {$mission->title}.",
                        'exp_delta' => $mission->exp_reward,
                        'point_delta' => $mission->point_reward,
                        'reference_type' => 'badge',
                        'reference_id' => $badge->id,
                    ]);
                }
            }

            if (! $unlockedBadge) {
                AchievementLog::create([
                    'user_id' => $user->id,
                    'event_type' => 'mission_completed',
                    'title' => "Menyelesaikan misi {$mission->title}",
                    'description' => "Meraih +{$mission->exp_reward} EXP" . ($mission->point_reward > 0 ? " dan +{$mission->point_reward} Poin" : '') . '.',
                    'exp_delta' => $mission->exp_reward,
                    'point_delta' => $mission->point_reward,
                    'reference_type' => 'mission',
                    'reference_id' => $mission->id,
                ]);
            }

            $leveledUp = $prevRank && $newRankInfo['current_rank'] && $prevRank->id !== $newRankInfo['current_rank']->id;
            if ($leveledUp) {
                $this->logRankUp($user, $newRankInfo['current_rank'], 'klaim misi');
            }

            return ['unlocked_badge' => $unlockedBadge, 'leveled_up' => $leveledUp, 'previous_rank' => $prevRank];
        });
    }

    public function logCertificateIssued(User $user, int $certificateId, string $programName, string $serial): void
    {
        AchievementLog::create([
            'user_id' => $user->id,
            'event_type' => 'certificate_issued',
            'title' => "Meraih Sertifikat {$programName}",
            'description' => "No. Seri {$serial} telah diterbitkan dan dapat diverifikasi publik.",
            'reference_type' => 'certificate',
            'reference_id' => $certificateId,
        ]);
    }

    private function logRankUp(User $user, RankTier $newRank, string $source): void
    {
        AchievementLog::create([
            'user_id' => $user->id,
            'event_type' => 'rank_up',
            'title' => "Naik ke Gelar Rank {$newRank->title}",
            'description' => 'Melampaui ' . number_format($newRank->min_exp, 0, ',', '.') . " EXP dari {$source}.",
            'reference_type' => 'rank',
            'reference_id' => $newRank->id,
        ]);
    }
}
```

### Query Leaderboard Siswa (Optimasi Indeks)
```php
User::query()
    ->whereHas('roles', fn ($q) => $q->whereIn('name', ['student', 'member']))
    ->leftJoin('user_exp_accounts as uea', 'uea.user_id', '=', 'users.id')
    ->leftJoin('point_accounts as pa', 'pa.user_id', '=', 'users.id')
    ->leftJoin('user_study_streaks as uss', 'uss.user_id', '=', 'users.id')
    ->withCount([
        'missionClaims as missions_completed',
        'badges as badges_count',
        'certificates as certificates_count' => fn ($q) => $q->where('status', 'issued')->whereNull('revoked_at'),
    ])
    ->when($scope === 'branch' && $branchId, fn ($q) => $q->where('users.branch_id', $branchId))
    ->orderByDesc(DB::raw('COALESCE(uea.exp, 0)'))
    ->orderByDesc(DB::raw('COALESCE(pa.total_earned, 0)'))
    ->limit($limit)
    ->get();
```

---

## 6. Daftar File yang Diubah / Dibuat
- `backend/db.mjs` — menambahkan `badges`, `userBadges`, `userStudyStreaks`, `achievementLogs`, quest khusus (`badge_id`), serta helper `ensureStudyStreak` & `recordAchievementLog`.
- `backend/routes/public.mjs` — memperkaya `GET /missions/me` & `POST /missions/:id/claim`, menambah `POST /missions/streak/check-in`, `GET /achievements/summary`, dan `GET /achievements/leaderboard`.
- `backend/routes/admin.mjs` — mencatat `certificate_issued` ke `achievementLogs` saat sertifikat diterbitkan/disetujui.
- `src/lib/api.ts` — memperbarui tipe & method `missions` (`checkInStreak`, `badges`, `streak`) serta menambahkan namespace `achievements` (`summary`, `leaderboard`).
- `src/app/achievements/page.tsx` — perombakan fokus ke 3 hal: **Statistik Umum**, **Leaderboard Siswa & Log Pencapaian**, dan **Sertifikat & Cek Keaslian Sertifikat** dengan navigasi panel melayang kiri bawah.
- `src/app/missions/page.tsx` — pemindahan **Study Streak** & **Lencana Quest Khusus**, filter *Quest Khusus*, dan navigasi panel melayang kiri bawah.
- `src/app/mission/page.tsx` — *redirect* otomatis dari `/mission` ke `/missions`.
- `roni-016-achievements-missions.md` — dokumentasi ini.
