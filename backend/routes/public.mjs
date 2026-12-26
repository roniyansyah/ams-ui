import express from 'express';
import { fail, hashSecret, ok, userHasPermission, userIsSuperAdmin } from '../auth.mjs';
import {
  computeRankInfo,
  ensureExpAccount,
  ensurePointAccount,
  ensureStudyStreak,
  ensureWalletsForUser,
  hydrateProgram,
  nextId,
  recordAchievementLog,
} from '../db.mjs';

function buildMenuTree(items) {
  const map = new Map();
  items.forEach((m) => map.set(m.id, { ...m, children: [] }));
  const roots = [];
  for (const node of map.values()) {
    if (node.parent_id && map.has(node.parent_id)) {
      map.get(node.parent_id).children.push(node);
    } else {
      roots.push(node);
    }
  }
  const sortRecursive = (list) => {
    list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    list.forEach((item) => sortRecursive(item.children));
  };
  sortRecursive(roots);
  return roots;
}

function calculateVoucherDiscount(voucher, baseAmount) {
  if (!voucher || baseAmount <= 0) return 0;
  let discount = 0;
  if (voucher.discount_type === 'percent') {
    discount = Math.round((baseAmount * Number(voucher.discount_value || 0)) / 100);
    if (voucher.max_discount != null && Number(voucher.max_discount) > 0) {
      discount = Math.min(discount, Number(voucher.max_discount));
    }
  } else {
    discount = Number(voucher.discount_value || 0);
  }
  return Math.max(0, Math.min(discount, baseAmount));
}

export function validateCheckoutVoucher(db, { code, type = 'promo', scope = 'all', subtotal = 0, shippingCost = 0 }) {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode) return { valid: false, error: 'Masukkan kode voucher terlebih dahulu.' };
  const voucher = (db.checkoutVouchers || []).find((v) => v.code.toUpperCase() === cleanCode && v.is_active);
  if (!voucher) return { valid: false, error: `Voucher "${cleanCode}" tidak ditemukan atau sudah tidak aktif.` };
  if (voucher.expires_at && new Date(voucher.expires_at).getTime() < Date.now()) {
    return { valid: false, error: `Voucher "${cleanCode}" sudah kedaluwarsa.` };
  }
  if (voucher.type !== type) {
    return {
      valid: false,
      error:
        voucher.type === 'shipping'
          ? `Kode "${cleanCode}" adalah voucher pengiriman. Gunakan di kolom Voucher Pengiriman.`
          : `Kode "${cleanCode}" adalah voucher promo belanja. Gunakan di kolom Kode Promo / Voucher.`,
    };
  }
  if (voucher.applies_to !== 'all' && scope !== 'all' && voucher.applies_to !== scope) {
    return {
      valid: false,
      error:
        voucher.applies_to === 'store'
          ? `Voucher "${cleanCode}" hanya berlaku untuk produk Store fisik.`
          : `Voucher "${cleanCode}" hanya berlaku untuk pembelian Program.`,
    };
  }
  const numericSubtotal = Math.max(0, Number(subtotal || 0));
  if (voucher.min_purchase && numericSubtotal < Number(voucher.min_purchase)) {
    const formatted = new Intl.NumberFormat('id-ID').format(Number(voucher.min_purchase));
    return { valid: false, error: `Minimal belanja Rp${formatted} untuk menggunakan "${cleanCode}".` };
  }
  const baseAmount = voucher.type === 'shipping' ? Math.max(0, Number(shippingCost || 0)) : numericSubtotal;
  const discountAmount = calculateVoucherDiscount(voucher, baseAmount);
  return {
    valid: true,
    voucher: {
      code: voucher.code,
      title: voucher.title,
      description: voucher.description,
      type: voucher.type,
      visibility: voucher.visibility,
      applies_to: voucher.applies_to,
      discount_type: voucher.discount_type,
      discount_value: voucher.discount_value,
      discount_amount: discountAmount,
    },
  };
}

export function createPublicRouter(db, auth) {
  const router = express.Router();

  // GET /programs/tags (public active tags indexed from database)
  router.get('/programs/tags', (_req, res) => {
    const activeTags = db.tags
      .filter((t) => t.is_active !== false && !t.archived_at)
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    return ok(res, activeTags, 'Program tags retrieved successfully');
  });

  // GET /programs
  router.get('/programs', (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim().toLowerCase();
    const mode = String(req.query.mode || '').trim().toLowerCase();
    const tag = String(req.query.tag || '').trim().toLowerCase();

    let list = db.programs
      .filter((p) => p.status === 'PUBLISHED' && !p.archived_at)
      .map((p) => hydrateProgram(db, p));

    if (search) {
      list = list.filter((p) =>
        [
          p.name,
          p.short_description || '',
          p.category_type || '',
          p.delivery_mode || '',
          ...(p.tags || []).map((t) => t.name),
        ].some((s) => s.toLowerCase().includes(search))
      );
    }
    if (category) {
      list = list.filter((p) => String(p.category_type || '').toLowerCase() === category);
    }
    if (mode) {
      list = list.filter((p) => String(p.delivery_mode || '').toLowerCase() === mode);
    }
    if (tag) {
      list = list.filter((p) => (p.tags || []).some((t) => String(t.code || '').toLowerCase() === tag));
    }

    if (req.query.page !== undefined || req.query.per_page !== undefined) {
      const perPage = Math.min(Math.max(Number(req.query.per_page || 10) || 10, 1), 100);
      const currentPage = Math.max(Number(req.query.page || 1) || 1, 1);
      const total = list.length;
      const lastPage = Math.max(Math.ceil(total / perPage), 1);
      const safePage = Math.min(currentPage, lastPage);
      const offset = (safePage - 1) * perPage;
      const items = list.slice(offset, offset + perPage);
      return ok(res, items, 'Programs retrieved successfully', 200, {
        meta: {
          current_page: safePage,
          last_page: lastPage,
          per_page: perPage,
          total,
          from: total > 0 ? offset + 1 : 0,
          to: total > 0 ? Math.min(offset + perPage, total) : 0,
        },
      });
    }

    return ok(res, list, 'Programs retrieved successfully');
  });

  // GET /programs/:idOrSlug
  router.get('/programs/:idOrSlug', (req, res) => {
    const key = req.params.idOrSlug;
    const program = db.programs.find(
      (p) => (String(p.id) === key || p.slug === key) && p.status === 'PUBLISHED' && !p.archived_at
    );
    if (!program) return fail(res, 'Program tidak ditemukan', 404);
    return ok(res, hydrateProgram(db, program), 'Program retrieved successfully');
  });

  // GET /menus
  router.get('/menus', auth.optionalAuth, (req, res) => {
    const layout = req.query.layout ? String(req.query.layout) : undefined;
    const section = req.query.section ? String(req.query.section) : undefined;

    let items = db.menus.filter((m) => {
      if (layout && m.layout !== layout) return false;
      if (section && m.section !== section) return false;
      if (layout === 'admin' && req.user && !userIsSuperAdmin(req.user) && m.permission) {
        const required = m.permission.split('|').map((s) => s.trim()).filter(Boolean);
        if (required.length > 0 && !userHasPermission(req.user, required)) return false;
      }
      return true;
    });

    return ok(res, buildMenuTree(items), 'Menus retrieved successfully');
  });

  // GET /theme/palettes/active
  router.get('/theme/palettes/active', (_req, res) => {
    const active = db.colorPalettes.find((p) => p.isDefault) || db.colorPalettes[0];
    return res.json(active || null);
  });

  // GET /certificates/verify/:serial
  router.get('/certificates/verify/:serial', (req, res) => {
    const serial = String(req.params.serial || '').trim();
    const cert = db.certificates.find((c) => c.certificate_number.toLowerCase() === serial.toLowerCase());
    if (!cert) return fail(res, 'Sertifikat tidak ditemukan.', 404);
    return ok(
      res,
      {
        certificate_number: cert.certificate_number,
        is_valid: cert.status === 'issued' && !cert.revoked_at,
        status: cert.status,
        student_name: cert.student_name,
        program_name: cert.program_name,
        batch_name: cert.batch_name,
        issued_at: cert.issued_at,
        revoked_at: cert.revoked_at,
        verification_url: `/certificates/verify/${cert.certificate_number}`,
      },
      'Sertifikat berhasil diverifikasi'
    );
  });

  // POST /mentor-applications (public)
  router.post('/mentor-applications', (req, res) => {
    const { name, email, phone, specialization, ktp_number, cv_url, certificate_url, teaching_video_url } = req.body || {};
    if (!name || !email || !phone || !specialization) {
      return fail(res, 'Nama, email, nomor HP, dan spesialisasi wajib diisi.', 422);
    }
    const now = new Date().toISOString();
    const item = {
      id: nextId(db.mentorApplications),
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      phone: String(phone).trim(),
      specialization: String(specialization).trim(),
      ktp_number: ktp_number || null,
      cv_url: cv_url || null,
      certificate_url: certificate_url || null,
      teaching_video_url: teaching_video_url || null,
      status: 'applied',
      written_test_score: null,
      interview_notes: null,
      assigned_role: null,
      branch_id: 1,
      created_at: now,
      updated_at: now,
    };
    db.mentorApplications.unshift(item);
    return ok(res, item, 'Lamaran pengajar berhasil dikirim.', 201);
  });

  // GET /points/leaderboard
  router.get('/points/leaderboard', (_req, res) => {
    const board = db.pointAccounts
      .map((acc) => {
        const user = db.users.find((u) => u.id === acc.user_id);
        return {
          user_id: acc.user_id,
          name: user?.name || `User #${acc.user_id}`,
          avatar_url: user?.avatar_url || null,
          total_earned: acc.total_earned,
          balance: acc.balance,
        };
      })
      .sort((a, b) => b.total_earned - a.total_earned)
      .slice(0, 10);
    return ok(res, board, 'Leaderboard berhasil dimuat');
  });

  // GET /points/me
  router.get('/points/me', auth.requireAuth, (req, res) => {
    const acc = ensurePointAccount(db, req.user.id);
    const txs = db.pointTransactions
      .filter((t) => t.user_id === req.user.id)
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    return ok(
      res,
      {
        balance: acc.balance,
        total_earned: acc.total_earned,
        total_spent: acc.total_spent,
        has_pin: Boolean(req.user.points_pin_hash),
        transactions: txs,
      },
      'Saldo poin berhasil dimuat'
    );
  });

  // POST /points/pin
  router.post('/points/pin', auth.requireAuth, (req, res) => {
    const pin = String(req.body?.pin || '');
    if (!/^\d{6}$/.test(pin)) return fail(res, 'PIN Poin harus berupa 6 digit angka.', 422);
    req.user.points_pin_hash = hashSecret(pin);
    return ok(res, { has_pin: true }, 'PIN Poin berhasil disimpan');
  });

  // Helper to hydrate user missions with live progress, streak, badges & claim state
  const buildUserMissionsPayload = (userId) => {
    const expAcc = ensureExpAccount(db, userId);
    const streak = ensureStudyStreak(db, userId);
    const todayIso = new Date().toISOString().slice(0, 10);
    const claims = Array.isArray(db.userMissionClaims)
      ? db.userMissionClaims.filter((c) => c.user_id === userId)
      : [];
    const claimedIds = new Set(claims.map((c) => c.mission_id));
    const userBadgeRows = Array.isArray(db.userBadges)
      ? db.userBadges.filter((b) => b.user_id === userId)
      : [];
    const badgeUnlockMap = new Map(userBadgeRows.map((b) => [b.badge_id, b]));
    const badgeCatalog = Array.isArray(db.badges) ? db.badges : [];

    const userOrdersCount = (db.storeOrders || []).filter((o) => o.user_id === userId).length;
    const missionsList = (db.missions || []).map((m) => {
      let progress = Number(m.default_progress || 0);
      if (m.id === 4) {
        progress = Math.max(progress, userOrdersCount > 0 ? 1 : 0);
      }
      if (m.id === 8) {
        progress = Math.max(progress, streak.best_streak || 0);
      }
      const clampedProgress = Math.min(m.target, progress);
      const isClaimed = claimedIds.has(m.id);
      const isCompleted = clampedProgress >= m.target;
      const canClaim = isCompleted && !isClaimed;
      const linkedBadge = m.badge_id ? badgeCatalog.find((b) => b.id === m.badge_id) || null : null;
      return {
        id: m.id,
        title: m.title,
        description: m.description,
        category: m.category,
        exp_reward: m.exp_reward,
        point_reward: m.point_reward || 0,
        badge_id: m.badge_id || null,
        badge: linkedBadge
          ? {
              id: linkedBadge.id,
              badge_key: linkedBadge.badge_key,
              title: linkedBadge.title,
              icon: linkedBadge.icon,
              accent_color: linkedBadge.accent_color,
              rarity: linkedBadge.rarity,
            }
          : null,
        target: m.target,
        progress: clampedProgress,
        is_completed: isCompleted,
        is_claimed: isClaimed,
        can_claim: canClaim,
        cta_label: m.cta_label,
        cta_href: m.cta_href,
      };
    });

    const badgesList = badgeCatalog.map((b) => {
      const unlockRow = badgeUnlockMap.get(b.id) || null;
      const linkedMission = missionsList.find((m) => m.id === b.mission_id) || null;
      return {
        id: b.id,
        badge_key: b.badge_key,
        title: b.title,
        description: b.description,
        category: b.category,
        icon: b.icon,
        accent_color: b.accent_color,
        rarity: b.rarity,
        mission_id: b.mission_id || null,
        mission_title: linkedMission?.title || null,
        mission_can_claim: Boolean(linkedMission?.can_claim),
        progress: linkedMission?.progress ?? 0,
        target: linkedMission?.target ?? 1,
        unlocked: Boolean(unlockRow),
        unlocked_at: unlockRow?.unlocked_at || null,
      };
    });

    const activeMission =
      missionsList.find((m) => m.can_claim) ||
      missionsList.find((m) => !m.is_claimed) ||
      missionsList[0] ||
      null;

    const rankInfo = computeRankInfo(db, expAcc.exp);
    return {
      exp: expAcc.exp,
      current_rank: rankInfo.current_rank,
      next_rank: rankInfo.next_rank,
      rank_progress_pct: rankInfo.rank_progress_pct,
      ranks: [...(db.rankTiers || [])].sort((a, b) => a.min_exp - b.min_exp),
      streak: {
        current_streak: streak.current_streak || 0,
        best_streak: streak.best_streak || 0,
        last_study_date: streak.last_study_date || null,
        total_study_days: streak.total_study_days || 0,
        checked_in_today: streak.last_study_date === todayIso,
      },
      badges: badgesList,
      badges_unlocked_count: badgesList.filter((b) => b.unlocked).length,
      badges_total_count: badgesList.length,
      active_mission: activeMission,
      missions: missionsList,
      claimed_count: missionsList.filter((m) => m.is_claimed).length,
      claimable_count: missionsList.filter((m) => m.can_claim).length,
    };
  };

  const buildLeaderboardEntry = (user) => {
    const expAcc = ensureExpAccount(db, user.id);
    const pointAcc = ensurePointAccount(db, user.id);
    const streak = ensureStudyStreak(db, user.id);
    const rankInfo = computeRankInfo(db, expAcc.exp);
    const branch = (db.branches || []).find((b) => b.id === user.branch_id) || null;
    const missionsCompleted = (db.userMissionClaims || []).filter((c) => c.user_id === user.id).length;
    const badgesCount = (db.userBadges || []).filter((b) => b.user_id === user.id).length;
    const certificatesCount = (db.certificates || []).filter(
      (c) => c.user_id === user.id && c.status === 'issued' && !c.revoked_at
    ).length;

    return {
      user_id: user.id,
      name: user.name,
      avatar_url: user.avatar_url || null,
      branch_id: user.branch_id || null,
      branch_name: branch?.name || 'Nasional',
      exp: expAcc.exp,
      points_earned: pointAcc.total_earned,
      points_balance: pointAcc.balance,
      rank_key: rankInfo.current_rank.key,
      rank_title: rankInfo.current_rank.title,
      missions_completed: missionsCompleted,
      badges_count: badgesCount,
      certificates_count: certificatesCount,
      best_streak: streak.best_streak || 0,
      current_streak: streak.current_streak || 0,
    };
  };

  const getSortedStudentLeaderboard = () => {
    const candidateUsers = (db.users || []).filter((u) => {
      const roles = Array.isArray(u.roles) ? u.roles : [];
      return roles.includes('student') || roles.includes('member');
    });
    return candidateUsers
      .map((u) => buildLeaderboardEntry(u))
      .sort((a, b) => {
        if (b.exp !== a.exp) return b.exp - a.exp;
        if (b.points_earned !== a.points_earned) return b.points_earned - a.points_earned;
        return b.badges_count - a.badges_count;
      })
      .map((item, idx) => ({ ...item, position: idx + 1 }));
  };

  const hydrateAchievementLogs = (limit = 20, branchId = null) => {
    const list = Array.isArray(db.achievementLogs) ? db.achievementLogs : [];
    const hydrated = list
      .map((entry) => {
        const user = (db.users || []).find((u) => u.id === entry.user_id);
        const branch = user ? (db.branches || []).find((b) => b.id === user.branch_id) : null;
        const expAcc = user ? ensureExpAccount(db, user.id) : { exp: 0 };
        const rankInfo = computeRankInfo(db, expAcc.exp);
        return {
          ...entry,
          user_name: user?.name || `Siswa #${entry.user_id}`,
          avatar_url: user?.avatar_url || null,
          branch_id: user?.branch_id || null,
          branch_name: branch?.name || 'Nasional',
          rank_title: rankInfo.current_rank.title,
          rank_key: rankInfo.current_rank.key,
        };
      })
      .filter((entry) => (branchId ? entry.branch_id === Number(branchId) : true))
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    return hydrated.slice(0, limit);
  };

  // GET /missions/me
  router.get('/missions/me', auth.requireAuth, (req, res) => {
    return ok(res, buildUserMissionsPayload(req.user.id), 'Data misi, EXP, streak, lencana, dan rank berhasil dimuat');
  });

  // POST /missions/streak/check-in
  router.post('/missions/streak/check-in', auth.requireAuth, (req, res) => {
    const streak = ensureStudyStreak(db, req.user.id);
    const todayIso = new Date().toISOString().slice(0, 10);
    if (streak.last_study_date === todayIso) {
      return fail(res, 'Check-in belajar hari ini sudah tercatat.', 400);
    }

    const yesterdayDate = new Date();
    yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
    const yesterdayIso = yesterdayDate.toISOString().slice(0, 10);

    streak.current_streak = streak.last_study_date === yesterdayIso ? (streak.current_streak || 0) + 1 : 1;
    streak.best_streak = Math.max(streak.best_streak || 0, streak.current_streak);
    streak.last_study_date = todayIso;
    streak.total_study_days = (streak.total_study_days || 0) + 1;

    const prevPayload = buildUserMissionsPayload(req.user.id);
    const prevRank = prevPayload.current_rank;
    const bonusExp = 20;
    const expAcc = ensureExpAccount(db, req.user.id);
    expAcc.exp += bonusExp;

    const isMilestone = [7, 14, 30, 60, 100].includes(streak.current_streak);
    recordAchievementLog(db, {
      user_id: req.user.id,
      event_type: isMilestone ? 'streak_milestone' : 'mission_completed',
      title: isMilestone
        ? `Mencapai Rekor ${streak.current_streak}-Day Study Streak`
        : `Check-in Belajar Hari ke-${streak.current_streak}`,
      description: isMilestone
        ? `Konsisten belajar ${streak.current_streak} hari berturut-turut.`
        : 'Melanjutkan konsistensi belajar harian di Arkanin.',
      exp_delta: bonusExp,
      point_delta: 0,
      reference_type: 'streak',
      reference_id: streak.current_streak,
    });

    const updated = buildUserMissionsPayload(req.user.id);
    const leveledUp = updated.current_rank.id !== prevRank.id;
    if (leveledUp) {
      recordAchievementLog(db, {
        user_id: req.user.id,
        event_type: 'rank_up',
        title: `Naik ke Gelar Rank ${updated.current_rank.title}`,
        description: `Melampaui ${updated.current_rank.min_exp.toLocaleString('id-ID')} EXP dari bonus Study Streak.`,
        exp_delta: 0,
        point_delta: 0,
        reference_type: 'rank',
        reference_id: updated.current_rank.id,
      });
    }

    return ok(
      res,
      {
        ...updated,
        bonus_exp: bonusExp,
        leveled_up: leveledUp,
        previous_rank: prevRank,
      },
      leveledUp
        ? `Check-in berhasil (+${bonusExp} EXP) & naik ke Rank ${updated.current_rank.title}!`
        : `Check-in belajar hari ke-${streak.current_streak} tercatat (+${bonusExp} EXP)!`
    );
  });

  // POST /missions/:id/claim
  router.post('/missions/:id/claim', auth.requireAuth, (req, res) => {
    const missionId = Number(req.params.id);
    const payload = buildUserMissionsPayload(req.user.id);
    const targetMission = payload.missions.find((m) => m.id === missionId);
    if (!targetMission) return fail(res, 'Misi tidak ditemukan', 404);
    if (targetMission.is_claimed) return fail(res, 'Reward misi ini sudah diklaim', 400);
    if (!targetMission.can_claim) return fail(res, 'Misi belum selesai untuk diklaim', 400);

    const prevRank = payload.current_rank;
    const expAcc = ensureExpAccount(db, req.user.id);
    expAcc.exp += Number(targetMission.exp_reward || 0);

    const nowIso = new Date().toISOString();
    if (!Array.isArray(db.userMissionClaims)) db.userMissionClaims = [];
    db.userMissionClaims.push({
      user_id: req.user.id,
      mission_id: missionId,
      claimed_at: nowIso,
    });

    if (targetMission.point_reward > 0) {
      const pointAcc = ensurePointAccount(db, req.user.id);
      pointAcc.balance += targetMission.point_reward;
      pointAcc.total_earned += targetMission.point_reward;
      db.pointTransactions.push({
        id: nextId(db.pointTransactions),
        user_id: req.user.id,
        type: 'earn',
        amount: targetMission.point_reward,
        balance_after: pointAcc.balance,
        source_type: 'mission_reward',
        description: `Reward misi: ${targetMission.title}`,
        created_at: nowIso,
      });
    }

    let unlockedBadge = null;
    if (targetMission.badge_id) {
      if (!Array.isArray(db.userBadges)) db.userBadges = [];
      const alreadyOwned = db.userBadges.some(
        (b) => b.user_id === req.user.id && b.badge_id === targetMission.badge_id
      );
      if (!alreadyOwned) {
        const badgeMeta = (db.badges || []).find((b) => b.id === targetMission.badge_id);
        if (badgeMeta) {
          db.userBadges.push({
            id: nextId(db.userBadges),
            user_id: req.user.id,
            badge_id: badgeMeta.id,
            mission_id: missionId,
            unlocked_at: nowIso,
          });
          unlockedBadge = badgeMeta;
          recordAchievementLog(db, {
            user_id: req.user.id,
            event_type: 'badge_unlocked',
            title: `Membuka lencana ${badgeMeta.title}`,
            description: `Hadiah dari misi khusus: ${targetMission.title}.`,
            exp_delta: targetMission.exp_reward,
            point_delta: targetMission.point_reward || 0,
            reference_type: 'badge',
            reference_id: badgeMeta.id,
            created_at: nowIso,
          });
        }
      }
    }

    if (!unlockedBadge) {
      recordAchievementLog(db, {
        user_id: req.user.id,
        event_type: 'mission_completed',
        title: `Menyelesaikan misi ${targetMission.title}`,
        description: `Meraih +${targetMission.exp_reward} EXP${targetMission.point_reward > 0 ? ` dan +${targetMission.point_reward} Poin` : ''}.`,
        exp_delta: targetMission.exp_reward,
        point_delta: targetMission.point_reward || 0,
        reference_type: 'mission',
        reference_id: missionId,
        created_at: nowIso,
      });
    }

    const updated = buildUserMissionsPayload(req.user.id);
    const leveledUp = updated.current_rank.id !== prevRank.id;
    if (leveledUp) {
      recordAchievementLog(db, {
        user_id: req.user.id,
        event_type: 'rank_up',
        title: `Naik ke Gelar Rank ${updated.current_rank.title}`,
        description: `Melampaui ${updated.current_rank.min_exp.toLocaleString('id-ID')} EXP setelah klaim misi.`,
        exp_delta: 0,
        point_delta: 0,
        reference_type: 'rank',
        reference_id: updated.current_rank.id,
      });
    }

    return ok(
      res,
      {
        ...updated,
        claimed_mission: updated.missions.find((m) => m.id === missionId),
        unlocked_badge: unlockedBadge,
        leveled_up: leveledUp,
        previous_rank: prevRank,
      },
      leveledUp
        ? `Selamat! Anda naik ke Rank ${updated.current_rank.title}!`
        : unlockedBadge
          ? `Lencana "${unlockedBadge.title}" terbuka (+${targetMission.exp_reward} EXP)!`
          : `Reward +${targetMission.exp_reward} EXP berhasil diklaim`
    );
  });

  // GET /achievements/leaderboard (public leaderboard + achievement logs)
  router.get('/achievements/leaderboard', auth.optionalAuth, (req, res) => {
    const scope = String(req.query.scope || 'global');
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));
    const allSorted = getSortedStudentLeaderboard();
    const userBranchId = req.user?.branch_id || null;
    const filtered =
      scope === 'branch' && userBranchId
        ? allSorted
            .filter((item) => item.branch_id === userBranchId)
            .map((item, idx) => ({ ...item, position: idx + 1 }))
        : allSorted;

    return ok(
      res,
      {
        scope: scope === 'branch' && userBranchId ? 'branch' : 'global',
        branch_id: userBranchId,
        leaderboard: filtered.slice(0, limit),
        logs: hydrateAchievementLogs(15, scope === 'branch' && userBranchId ? userBranchId : null),
      },
      'Leaderboard & log pencapaian siswa berhasil dimuat'
    );
  });

  // GET /achievements/summary (unified stats, ranks, certificates & leaderboard position)
  router.get('/achievements/summary', auth.optionalAuth, (req, res) => {
    const globalBoard = getSortedStudentLeaderboard();
    const recentLogs = hydrateAchievementLogs(15, null);
    const totalMissions = (db.missions || []).length;
    const totalBadges = (db.badges || []).length;
    const totalIssuedCertificates = (db.certificates || []).filter(
      (c) => c.status === 'issued' && !c.revoked_at
    ).length;

    if (!req.user) {
      return ok(
        res,
        {
          authenticated: false,
          stats: null,
          platform_totals: {
            total_students: globalBoard.length,
            total_missions: totalMissions,
            total_badges: totalBadges,
            total_issued_certificates: totalIssuedCertificates,
          },
          ranks: [...(db.rankTiers || [])].sort((a, b) => a.min_exp - b.min_exp),
          my_certificates: [],
          leaderboard: globalBoard.slice(0, 20),
          logs: recentLogs,
        },
        'Ringkasan pencapaian publik berhasil dimuat'
      );
    }

    const expAcc = ensureExpAccount(db, req.user.id);
    const pointAcc = ensurePointAccount(db, req.user.id);
    const streak = ensureStudyStreak(db, req.user.id);
    const rankInfo = computeRankInfo(db, expAcc.exp);
    const missionsCompleted = (db.userMissionClaims || []).filter((c) => c.user_id === req.user.id).length;
    const badgesUnlocked = (db.userBadges || []).filter((b) => b.user_id === req.user.id).length;
    const myCerts = (db.certificates || []).filter((c) => c.user_id === req.user.id);
    const issuedCertCount = myCerts.filter((c) => c.status === 'issued' && !c.revoked_at).length;

    const globalEntry = globalBoard.find((item) => item.user_id === req.user.id) || null;
    const branchBoard = req.user.branch_id
      ? globalBoard.filter((item) => item.branch_id === req.user.branch_id)
      : globalBoard;
    const branchIdx = branchBoard.findIndex((item) => item.user_id === req.user.id);
    const branch = (db.branches || []).find((b) => b.id === req.user.branch_id) || null;

    return ok(
      res,
      {
        authenticated: true,
        stats: {
          exp: expAcc.exp,
          current_rank: rankInfo.current_rank,
          next_rank: rankInfo.next_rank,
          rank_progress_pct: rankInfo.rank_progress_pct,
          missions_completed: missionsCompleted,
          missions_total: totalMissions,
          badges_unlocked: badgesUnlocked,
          badges_total: totalBadges,
          certificates_count: issuedCertCount,
          certificates_total: myCerts.length,
          current_streak: streak.current_streak || 0,
          best_streak: streak.best_streak || 0,
          total_study_days: streak.total_study_days || 0,
          points_earned: pointAcc.total_earned,
          points_balance: pointAcc.balance,
          leaderboard_rank_global: globalEntry?.position || null,
          leaderboard_rank_branch: branchIdx >= 0 ? branchIdx + 1 : null,
          total_students_global: globalBoard.length,
          total_students_branch: branchBoard.length,
          branch_name: branch?.name || 'Nasional',
        },
        platform_totals: {
          total_students: globalBoard.length,
          total_missions: totalMissions,
          total_badges: totalBadges,
          total_issued_certificates: totalIssuedCertificates,
        },
        ranks: [...(db.rankTiers || [])].sort((a, b) => a.min_exp - b.min_exp),
        my_certificates: myCerts,
        leaderboard: globalBoard.slice(0, 20),
        logs: recentLogs,
      },
      'Ringkasan pencapaian berhasil dimuat'
    );
  });

  // GET /store/products
  router.get('/store/products', (req, res) => {
    const category = req.query.category ? String(req.query.category) : '';
    const search = String(req.query.search || '').trim().toLowerCase();
    let list = db.storeProducts.filter((p) => p.is_active);
    if (category && category !== 'all') {
      list = list.filter((p) => p.category === category);
    }
    if (search) {
      list = list.filter(
        (p) => p.name.toLowerCase().includes(search) || (p.description || '').toLowerCase().includes(search)
      );
    }
    return ok(res, list, 'Katalog store berhasil dimuat');
  });

  // GET /store/products/:slug
  router.get('/store/products/:slug', (req, res) => {
    const product = db.storeProducts.find((p) => p.slug === req.params.slug && p.is_active);
    if (!product) return fail(res, 'Produk tidak ditemukan', 404);
    return ok(res, product, 'Detail produk berhasil dimuat');
  });

  // GET /checkout/config (enabled payment methods respecting admin toggles, public vouchers, shipping options)
  router.get('/checkout/config', (req, res) => {
    const scope = String(req.query.scope || 'all').toLowerCase();
    const gw = db.paymentGatewaySettings || { manual_enabled: true, duitku_enabled: true, duitku_mode: 'sandbox' };

    const activePaymentMethods = (db.paymentMethods || [])
      .filter((pm) => {
        if (!pm.enabled) return false;
        if (pm.group === 'manual' && gw.manual_enabled === false) return false;
        if (pm.group === 'duitku' && gw.duitku_enabled === false) return false;
        return true;
      })
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

    // Only expose PUBLIC vouchers here (private vouchers remain hidden & must be entered manually)
    const publicPromoVouchers = (db.checkoutVouchers || []).filter(
      (v) =>
        v.is_active &&
        v.visibility === 'public' &&
        v.type === 'promo' &&
        (v.applies_to === 'all' || scope === 'all' || v.applies_to === scope)
    );
    const publicShippingVouchers = (db.checkoutVouchers || []).filter(
      (v) => v.is_active && v.visibility === 'public' && v.type === 'shipping'
    );

    return ok(
      res,
      {
        payment_gateway: gw,
        payment_methods: activePaymentMethods,
        public_promo_vouchers: publicPromoVouchers,
        public_shipping_vouchers: scope === 'program' ? [] : publicShippingVouchers,
        shipping_options: db.shippingOptions || [],
      },
      'Konfigurasi checkout berhasil dimuat'
    );
  });

  // POST /checkout/validate-voucher (supports both public & private vouchers)
  router.post('/checkout/validate-voucher', (req, res) => {
    const result = validateCheckoutVoucher(db, {
      code: req.body?.code,
      type: req.body?.type === 'shipping' ? 'shipping' : 'promo',
      scope: req.body?.scope || 'all',
      subtotal: Number(req.body?.subtotal || 0),
      shippingCost: Number(req.body?.shipping_cost || 0),
    });
    if (!result.valid) {
      return fail(res, result.error, 422);
    }
    return ok(res, result.voucher, `Voucher ${result.voucher.code} berhasil diterapkan.`);
  });

  // POST /store/orders
  router.post('/store/orders', auth.requireAuth, (req, res) => {
    const {
      items,
      payment_method,
      payment_channel,
      shipping_method,
      shipping_name,
      shipping_phone,
      shipping_address,
      shipping_city,
      shipping_postal_code,
      promo_code,
      shipping_voucher_code,
      notes,
    } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) return fail(res, 'Keranjang pesanan kosong.', 422);
    if (!shipping_name || !shipping_phone || !shipping_address) {
      return fail(res, 'Nama penerima, telepon, dan alamat pengiriman wajib diisi.', 422);
    }

    let totalPoints = 0;
    let totalCash = 0;
    const hydratedItems = [];
    for (const line of items) {
      const product = db.storeProducts.find((p) => p.id === Number(line.product_id) && p.is_active);
      const qty = Math.max(Number(line.quantity) || 1, 1);
      if (!product) return fail(res, 'Produk tidak ditemukan.', 404);
      if (product.stock < qty) return fail(res, `Stok ${product.name} tidak mencukupi.`, 422);
      totalPoints += product.price_points * qty;
      totalCash += Number(product.price_cash || 0) * qty;
      hydratedItems.push({ product, qty });
    }

    const subtotalCash = totalCash;
    const chosenShip = (db.shippingOptions || []).find((s) => s.code === shipping_method) || (db.shippingOptions || [])[0] || { code: 'jne_reg', name: 'JNE Reguler', cost: 0 };
    const shippingCost = payment_method === 'points' ? 0 : Number(chosenShip.cost || 0);

    let promoDiscount = 0;
    let appliedPromo = null;
    if (promo_code && payment_method !== 'points') {
      const resPromo = validateCheckoutVoucher(db, {
        code: promo_code,
        type: 'promo',
        scope: 'store',
        subtotal: subtotalCash,
        shippingCost,
      });
      if (!resPromo.valid) return fail(res, resPromo.error, 422);
      promoDiscount = resPromo.voucher.discount_amount;
      appliedPromo = resPromo.voucher.code;
    }

    let shippingDiscount = 0;
    let appliedShippingVoucher = null;
    if (shipping_voucher_code && payment_method !== 'points') {
      const resShip = validateCheckoutVoucher(db, {
        code: shipping_voucher_code,
        type: 'shipping',
        scope: 'store',
        subtotal: subtotalCash,
        shippingCost,
      });
      if (!resShip.valid) return fail(res, resShip.error, 422);
      shippingDiscount = resShip.voucher.discount_amount;
      appliedShippingVoucher = resShip.voucher.code;
    }

    let paymentFee = 0;
    let resolvedChannel = payment_channel || null;
    let orderStatus = 'confirmed';
    if (payment_method === 'points') {
      const acc = ensurePointAccount(db, req.user.id);
      if (acc.balance < totalPoints) return fail(res, 'Saldo poin Anda tidak mencukupi.', 422);
      acc.balance -= totalPoints;
      acc.total_spent += totalPoints;
      db.pointTransactions.unshift({
        id: nextId(db.pointTransactions),
        user_id: req.user.id,
        type: 'spend',
        amount: totalPoints,
        balance_after: acc.balance,
        source_type: 'store_order',
        description: `Penukaran produk Store (${hydratedItems.map((i) => i.product.name).join(', ')})`,
        created_at: new Date().toISOString(),
      });
      totalCash = 0;
    } else if (payment_method === 'cash') {
      const finalDue = Math.max(0, subtotalCash - promoDiscount + Math.max(0, shippingCost - shippingDiscount));
      const { studentWallet } = ensureWalletsForUser(db, req.user.id);
      if (studentWallet.balance < finalDue) return fail(res, 'Saldo dompet siswa tidak mencukupi untuk pembayaran tunai.', 422);
      studentWallet.balance -= finalDue;
      db.walletTransactions.unshift({
        id: nextId(db.walletTransactions),
        wallet_id: studentWallet.id,
        user_id: req.user.id,
        type: 'debit',
        reference_type: 'store_order',
        reference_id: null,
        amount: finalDue,
        balance_after: studentWallet.balance,
        description: `Pembelian Store (${hydratedItems.map((i) => i.product.name).join(', ')})`,
        created_at: new Date().toISOString(),
      });
      totalPoints = 0;
      totalCash = finalDue;
    } else {
      // Manual Payment or Duitku channel
      const pm = (db.paymentMethods || []).find((m) => m.code === payment_channel && m.enabled);
      if (pm) {
        paymentFee = Number(pm.fee || 0);
        resolvedChannel = pm.code;
      }
      totalPoints = 0;
      totalCash = Math.max(
        0,
        subtotalCash - promoDiscount + Math.max(0, shippingCost - shippingDiscount) + paymentFee
      );
      orderStatus = 'pending';
    }

    for (const { product, qty } of hydratedItems) {
      product.stock -= qty;
    }

    const now = new Date().toISOString();
    const orderId = nextId(db.storeOrders);
    const order = {
      id: orderId,
      user_id: req.user.id,
      branch_id: req.user.branch_id || 1,
      order_number: `STR-2026-${String(orderId).padStart(4, '0')}`,
      status: orderStatus,
      subtotal_cash: subtotalCash,
      shipping_method: chosenShip.code,
      shipping_name_label: chosenShip.name,
      shipping_cost: shippingCost,
      promo_code: appliedPromo,
      promo_discount: promoDiscount,
      shipping_voucher_code: appliedShippingVoucher,
      shipping_discount: shippingDiscount,
      payment_fee: paymentFee,
      payment_channel: resolvedChannel,
      total_points: totalPoints,
      total_cash: totalCash,
      payment_method: payment_method || 'points',
      shipping_name,
      shipping_phone,
      shipping_address,
      shipping_city: shipping_city || null,
      shipping_postal_code: shipping_postal_code || null,
      tracking_number: null,
      notes: notes || null,
      items: hydratedItems.map((i, idx) => ({
        id: idx + 1,
        product_id: i.product.id,
        product_name: i.product.name,
        quantity: i.qty,
        points_each: i.product.price_points,
        cash_each: i.product.price_cash || 0,
      })),
      created_at: now,
      updated_at: now,
    };
    db.storeOrders.unshift(order);
    return ok(res, order, 'Pesanan Store berhasil dibuat.', 201);
  });

  // GET /store/orders
  router.get('/store/orders', auth.requireAuth, (req, res) => {
    const list = db.storeOrders.filter((o) => o.user_id === req.user.id);
    return ok(res, list, 'Riwayat pesanan store berhasil dimuat');
  });

  // GET /store/orders/:id
  router.get('/store/orders/:id', auth.requireAuth, (req, res) => {
    const order = db.storeOrders.find(
      (o) => o.id === Number(req.params.id) && (o.user_id === req.user.id || userIsSuperAdmin(req.user))
    );
    if (!order) return fail(res, 'Pesanan tidak ditemukan', 404);
    return ok(res, order, 'Detail pesanan store berhasil dimuat');
  });

  // POST /store/orders/:id/cancel
  router.post('/store/orders/:id/cancel', auth.requireAuth, (req, res) => {
    const order = db.storeOrders.find(
      (o) => o.id === Number(req.params.id) && (o.user_id === req.user.id || userIsSuperAdmin(req.user))
    );
    if (!order) return fail(res, 'Pesanan tidak ditemukan', 404);
    if (order.status !== 'pending') {
      return fail(res, 'Hanya pesanan berstatus Belum Bayar yang dapat dibatalkan.', 422);
    }
    const now = new Date().toISOString();
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'Dibatalkan oleh pengguna';
    order.status = 'cancelled';
    order.cancel_reason = reason;
    order.cancelled_at = now;
    order.updated_at = now;
    return ok(res, order, 'Pesanan Store berhasil dibatalkan');
  });

  // POST /store/orders/:id/confirm-received
  router.post('/store/orders/:id/confirm-received', auth.requireAuth, (req, res) => {
    const order = db.storeOrders.find(
      (o) => o.id === Number(req.params.id) && (o.user_id === req.user.id || userIsSuperAdmin(req.user))
    );
    if (!order) return fail(res, 'Pesanan tidak ditemukan', 404);
    if (order.status !== 'shipped') {
      return fail(res, 'Hanya pesanan berstatus Dikirim yang dapat dikonfirmasi selesai.', 422);
    }
    const now = new Date().toISOString();
    order.status = 'completed';
    order.completed_at = now;
    order.updated_at = now;
    return ok(res, order, 'Pesanan dikonfirmasi telah diterima');
  });

  // POST /store/orders/:id/refund
  router.post('/store/orders/:id/refund', auth.requireAuth, (req, res) => {
    const order = db.storeOrders.find(
      (o) => o.id === Number(req.params.id) && (o.user_id === req.user.id || userIsSuperAdmin(req.user))
    );
    if (!order) return fail(res, 'Pesanan tidak ditemukan', 404);
    if (!['packed', 'confirmed', 'shipped', 'completed'].includes(order.status)) {
      return fail(res, 'Pesanan dengan status saat ini tidak dapat diajukan pengembalian.', 422);
    }
    const now = new Date().toISOString();
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'Pengajuan pengembalian oleh pengguna';
    order.status = 'refunded';
    order.refund_reason = reason;
    order.refunded_at = now;
    order.updated_at = now;
    return ok(res, order, 'Pengajuan pengembalian pesanan Store berhasil dikirim');
  });

  return router;
}
