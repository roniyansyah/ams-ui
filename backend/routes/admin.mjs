import express from 'express';
import crypto from 'node:crypto';
import {
  csvCell,
  fail,
  getBranchFilter,
  hashSecret,
  ok,
  paginate,
  safePatch,
  sanitizeAdminUser,
  sanitizeUser,
  slugify,
  userIsSuperAdmin,
} from '../auth.mjs';
import {
  computeAccessScheduleQuota,
  hydrateBookingRequest,
  releaseBookingEscrow,
} from '../services/bookingService.mjs';
import { ALL_PERMISSIONS, ensureWalletsForUser, hydrateProgram, nextId, recordAchievementLog } from '../db.mjs';

export function createAdminRouter(db, auth, upload) {
  const router = express.Router();

  // ---- Branches (Admin CRUD + Metrics Hydration) ----
  const BRANCH_TYPES = ['Core', 'Chapter', 'Partnership'];
  const BRANCH_STAFF_ROLES = [
    { role: 'manajer_cabang', label: 'Manajer Cabang' },
    { role: 'admin_operasional', label: 'Admin Operasional' },
    { role: 'admin_keuangan', label: 'Admin Keuangan' },
    { role: 'admin_kemitraan', label: 'Admin Kemitraan' },
    { role: 'admin_teknologi', label: 'Admin Teknologi' },
    { role: 'admin_pemasaran', label: 'Admin Pemasaran' },
  ];

  const sanitizeSafeUrl = (value) => {
    const raw = String(value || '').trim();
    if (!raw) return null;
    if (raw.startsWith('/')) return raw;
    if (/^https?:\/\//i.test(raw)) return raw;
    return null;
  };

  const normalizeBranchType = (value) => {
    const raw = String(value || '').trim().toLowerCase();
    if (raw === 'core') return 'Core';
    if (raw === 'chapter') return 'Chapter';
    if (raw === 'partnership') return 'Partnership';
    return 'Chapter';
  };

  const computeExpiryMeta = (expiresAt) => {
    if (!expiresAt) return { days_remaining: null, is_expired: false };
    const expiryTime = new Date(expiresAt).getTime();
    if (Number.isNaN(expiryTime)) return { days_remaining: null, is_expired: false };
    const diffDays = Math.ceil((expiryTime - Date.now()) / (1000 * 60 * 60 * 24));
    return { days_remaining: diffDays, is_expired: diffDays < 0 };
  };

  const hydrateBranch = (branch) => {
    const manager = branch.manager_id
      ? db.users.find((u) => u.id === Number(branch.manager_id) && u.row_status !== -1) || null
      : null;
    const branchUsers = db.users.filter((u) => u.row_status !== -1 && u.branch_id === branch.id);
    const branchUserIds = new Set(branchUsers.map((u) => u.id));
    const totalStudents = branchUsers.filter((u) => (u.roles || []).includes('student')).length;
    const totalMentorUtama = branchUsers.filter((u) => (u.roles || []).includes('mentor_utama')).length;
    const totalMentorHarian = branchUsers.filter((u) => (u.roles || []).includes('mentor_harian')).length;
    const totalMentors = branchUsers.filter((u) =>
      (u.roles || []).some((r) => ['mentor', 'mentor_utama', 'mentor_harian'].includes(r))
    ).length;
    const totalWalletBalance = (db.wallets || [])
      .filter((w) => branchUserIds.has(w.user_id))
      .reduce((sum, w) => sum + Number(w.balance || 0), 0);
    const totalPointsBalance = (db.pointAccounts || [])
      .filter((p) => branchUserIds.has(p.user_id))
      .reduce((sum, p) => sum + Number(p.balance || 0), 0);

    const paidOrders = db.orders.filter((o) => o.branch_id === branch.id && o.status === 'paid');
    const totalRevenue = paidOrders.reduce((s, o) => s + Number(o.total || 0), 0);
    const totalCertificates = db.certificates.filter(
      (c) => c.branch_id === branch.id && c.status === 'issued'
    ).length;

    const expiryMeta = computeExpiryMeta(branch.expires_at);

    return {
      ...branch,
      type: normalizeBranchType(branch.type),
      province: branch.province || null,
      city: branch.city || null,
      maps_url: branch.maps_url || null,
      front_photo_url: branch.front_photo_url || null,
      operational_whatsapp: branch.operational_whatsapp || branch.phone || null,
      operational_email: branch.operational_email || null,
      pj_name: branch.pj_name || null,
      pj_phone: branch.pj_phone || null,
      pj_email: branch.pj_email || null,
      expires_at: branch.expires_at || null,
      days_remaining: expiryMeta.days_remaining,
      is_expired: expiryMeta.is_expired,
      is_active: branch.row_status === 1,
      manager_name: manager?.name || null,
      manager_email: manager?.email || null,
      manager_phone: manager?.phone || null,
      total_users: branchUsers.length,
      total_students: totalStudents,
      total_mentor_utama: totalMentorUtama,
      total_mentor_harian: totalMentorHarian,
      total_mentors: totalMentors,
      total_wallet_balance: totalWalletBalance,
      total_points_balance: totalPointsBalance,
      total_orders: paidOrders.length,
      total_revenue: totalRevenue,
      total_certificates: totalCertificates,
    };
  };

  const buildBranchDetail = (branch) => {
    const base = hydrateBranch(branch);
    const branchUsers = db.users.filter((u) => u.row_status !== -1 && u.branch_id === branch.id);
    const branchUserIds = new Set(branchUsers.map((u) => u.id));
    const userMap = new Map(db.users.map((u) => [u.id, u]));

    const staff = BRANCH_STAFF_ROLES.map(({ role, label }) => {
      const matched = branchUsers.filter((u) => (u.roles || []).includes(role));
      if (role === 'manajer_cabang' && branch.manager_id) {
        const assignedManager = userMap.get(Number(branch.manager_id));
        if (
          assignedManager &&
          assignedManager.row_status !== -1 &&
          !matched.some((m) => m.id === assignedManager.id)
        ) {
          matched.unshift(assignedManager);
        }
      }
      return {
        role,
        label,
        members: matched.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          phone: u.phone || null,
        })),
      };
    });

    const activities = [];

    // Orders (payments)
    db.orders
      .filter((o) => o.branch_id === branch.id)
      .forEach((o) => {
        const buyer = userMap.get(o.user_id);
        const itemLabel = o.items?.[0]?.program_name || 'Pembelian Program';
        activities.push({
          id: `order-${o.id}`,
          category: 'payment',
          type: 'order',
          title: `${o.payment_reference || `ORD-#${o.id}`} — ${itemLabel}`,
          description: buyer ? `Oleh ${buyer.name} via ${String(o.payment_provider || 'manual').toUpperCase()}` : `Metode: ${o.payment_provider || 'manual'}`,
          amount: Number(o.total || 0),
          unit: 'IDR',
          direction: 'in',
          status: o.status || 'pending',
          actor_name: buyer?.name || null,
          created_at: o.paid_at || o.created_at,
        });
      });

    // Withdrawals
    (db.withdrawals || [])
      .filter((w) => w.branch_id === branch.id || branchUserIds.has(w.user_id))
      .forEach((w) => {
        activities.push({
          id: `withdrawal-${w.id}`,
          category: 'payment',
          type: 'withdrawal',
          title: `Penarikan Dana (${w.bank_name || 'Bank'})`,
          description: `${w.user_name || 'Pengguna'} · ${w.notes || 'Pencairan honor'}`,
          amount: Number(w.amount || 0),
          unit: 'IDR',
          direction: 'out',
          status: w.status || 'pending',
          actor_name: w.user_name || null,
          created_at: w.updated_at || w.created_at,
        });
      });

    // Branch finance transactions
    (db.financeTransactions || [])
      .filter((t) => t.branch_id === branch.id)
      .forEach((t) => {
        const actor = userMap.get(t.user_id);
        activities.push({
          id: `finance-${t.id}`,
          category: 'payment',
          type: 'finance',
          title: `${t.category || 'Transaksi Keuangan'} (${t.reference_number || `#${t.id}`})`,
          description: t.description || '',
          amount: Number(t.amount || 0),
          unit: 'IDR',
          direction: t.type === 'expense' ? 'out' : 'in',
          status: t.status || 'completed',
          actor_name: actor?.name || null,
          created_at: t.transaction_date || t.created_at,
        });
      });

    // Wallet transactions for users in this branch
    (db.walletTransactions || [])
      .filter((wt) => branchUserIds.has(wt.user_id))
      .forEach((wt) => {
        const actor = userMap.get(wt.user_id);
        activities.push({
          id: `wallet-${wt.id}`,
          category: 'wallet_point',
          type: 'wallet',
          title: wt.type === 'credit' ? 'Wallet Masuk' : 'Wallet Keluar',
          description: `${actor ? `${actor.name} · ` : ''}${wt.description || wt.reference_type || 'Mutasi wallet'}`,
          amount: Number(wt.amount || 0),
          unit: 'IDR',
          direction: wt.type === 'credit' ? 'in' : 'out',
          status: 'completed',
          actor_name: actor?.name || null,
          created_at: wt.created_at,
        });
      });

    // Point transactions for users in this branch
    (db.pointTransactions || [])
      .filter((pt) => branchUserIds.has(pt.user_id))
      .forEach((pt) => {
        const actor = userMap.get(pt.user_id);
        activities.push({
          id: `point-${pt.id}`,
          category: 'wallet_point',
          type: 'point',
          title: pt.type === 'earn' ? 'Point Diperoleh' : 'Point Digunakan',
          description: `${actor ? `${actor.name} · ` : ''}${pt.description || pt.source_type || 'Mutasi point'}`,
          amount: Number(pt.amount || 0),
          unit: 'PTS',
          direction: pt.type === 'earn' ? 'in' : 'out',
          status: 'completed',
          actor_name: actor?.name || null,
          created_at: pt.created_at,
        });
      });

    // Branch lifecycle activities
    if (branch.created_at) {
      activities.push({
        id: `branch-created-${branch.id}`,
        category: 'activity',
        type: 'branch_event',
        title: 'Cabang didaftarkan',
        description: `${branch.name} (${branch.code}) tipe ${base.type} mulai terdaftar di sistem.`,
        amount: null,
        unit: null,
        direction: 'neutral',
        status: 'info',
        actor_name: base.pj_name || base.manager_name || 'System',
        created_at: branch.created_at,
      });
    }
    if (branch.updated_at && branch.updated_at !== branch.created_at) {
      activities.push({
        id: `branch-updated-${branch.id}`,
        category: 'activity',
        type: 'branch_event',
        title: base.is_active ? 'Data operasional diperbarui' : 'Cabang berstatus Nonaktif',
        description: base.is_expired
          ? `Masa berlaku cabang telah berakhir pada ${new Date(branch.expires_at).toLocaleDateString('id-ID')}.`
          : `Status cabang saat ini: ${base.is_active ? 'Aktif' : 'Nonaktif'}.`,
        amount: null,
        unit: null,
        direction: 'neutral',
        status: base.is_expired ? 'overdue' : base.is_active ? 'active' : 'pending',
        actor_name: base.manager_name || base.pj_name || 'Admin Pusat',
        created_at: branch.updated_at,
      });
    }

    activities.sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );

    return {
      ...base,
      staff,
      activities,
    };
  };

  router.get('/admin/branches', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    const status = String(req.query.status || 'all').trim().toLowerCase();
    const typeFilter = String(req.query.type || 'all').trim().toLowerCase();
    const sort = String(req.query.sort || 'id_asc').trim().toLowerCase();

    let list = db.branches.filter((b) => b.row_status !== -1).map(hydrateBranch);

    if (status === 'active') list = list.filter((b) => b.row_status === 1);
    else if (status === 'inactive') list = list.filter((b) => b.row_status === 0);

    if (typeFilter !== 'all' && BRANCH_TYPES.map((t) => t.toLowerCase()).includes(typeFilter)) {
      list = list.filter((b) => String(b.type || '').toLowerCase() === typeFilter);
    }

    if (search) {
      list = list.filter((b) =>
        [
          b.name,
          b.code,
          b.type,
          b.province,
          b.city,
          b.address,
          b.phone,
          b.operational_whatsapp,
          b.operational_email,
          b.manager_name,
          b.manager_email,
          b.manager_phone,
          b.pj_name,
        ]
          .filter(Boolean)
          .some((val) => String(val).toLowerCase().includes(search))
      );
    }

    list.sort((a, b) => {
      switch (sort) {
        case 'name_asc':
          return a.name.localeCompare(b.name, 'id-ID');
        case 'name_desc':
          return b.name.localeCompare(a.name, 'id-ID');
        case 'code_asc':
          return a.code.localeCompare(b.code, 'id-ID');
        case 'students_desc':
          return b.total_students - a.total_students;
        case 'wallet_desc':
          return b.total_wallet_balance - a.total_wallet_balance;
        case 'points_desc':
          return b.total_points_balance - a.total_points_balance;
        case 'expires_asc':
          return (a.days_remaining ?? 99999) - (b.days_remaining ?? 99999);
        case 'revenue_desc':
          return b.total_revenue - a.total_revenue;
        case 'newest':
          return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
        default:
          return a.id - b.id;
      }
    });

    return ok(res, list, 'Daftar cabang berhasil dimuat');
  });

  router.get('/admin/branches/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const branch = db.branches.find((b) => b.id === Number(req.params.id) && b.row_status !== -1);
    if (!branch) return fail(res, 'Cabang tidak ditemukan', 404);
    return ok(res, buildBranchDetail(branch), 'Detail cabang berhasil dimuat');
  });

  router.post('/admin/branches', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const body = req.body || {};
    const code = String(body.code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '');
    const name = String(body.name || '').trim();
    const type = normalizeBranchType(body.type);
    const province = String(body.province || '').trim();
    const city = String(body.city || '').trim();
    const address = String(body.address || '').trim();
    const mapsUrl = sanitizeSafeUrl(body.maps_url);
    const frontPhotoUrl = sanitizeSafeUrl(body.front_photo_url);
    const phone = String(body.phone || '').trim();
    const operationalWhatsapp = String(body.operational_whatsapp || '').trim();
    const operationalEmail = String(body.operational_email || '').trim();
    const pjName = String(body.pj_name || '').trim();
    const pjPhone = String(body.pj_phone || '').trim();
    const pjEmail = String(body.pj_email || '').trim();
    const expiresAt = body.expires_at ? String(body.expires_at).trim() : null;
    const managerId = body.manager_id ? Number(body.manager_id) : null;
    const rowStatus =
      body.is_active === false || Number(body.row_status) === 0 ? 0 : 1;

    if (!code || code.length < 2) {
      return fail(res, 'Kode cabang wajib diisi (minimal 2 karakter huruf/angka).', 422);
    }
    if (!name || name.length < 3) {
      return fail(res, 'Nama cabang wajib diisi (minimal 3 karakter).', 422);
    }
    if (db.branches.some((b) => b.row_status !== -1 && b.code.toUpperCase() === code)) {
      return fail(res, `Kode cabang ${code} sudah digunakan.`, 422);
    }
    if (managerId && !db.users.some((u) => u.id === managerId && u.row_status !== -1)) {
      return fail(res, 'Manajer cabang yang dipilih tidak ditemukan.', 422);
    }

    const now = new Date().toISOString();
    const newBranch = {
      id: nextId(db.branches),
      code,
      name,
      type,
      province: province || null,
      city: city || null,
      address: address || null,
      maps_url: mapsUrl,
      front_photo_url: frontPhotoUrl,
      phone: phone || operationalWhatsapp || null,
      operational_whatsapp: operationalWhatsapp || phone || null,
      operational_email: operationalEmail || null,
      pj_name: pjName || null,
      pj_phone: pjPhone || null,
      pj_email: pjEmail || null,
      expires_at: expiresAt && !Number.isNaN(new Date(expiresAt).getTime()) ? new Date(expiresAt).toISOString() : null,
      manager_id: managerId,
      row_status: rowStatus,
      created_at: now,
      updated_at: now,
    };
    db.branches.push(newBranch);

    return ok(res, hydrateBranch(newBranch), 'Cabang baru berhasil ditambahkan', 201);
  });

  const handleUpdateBranch = (req, res) => {
    const branch = db.branches.find((b) => b.id === Number(req.params.id) && b.row_status !== -1);
    if (!branch) return fail(res, 'Cabang tidak ditemukan', 404);

    const body = req.body || {};

    if (body.code !== undefined) {
      const code = String(body.code || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, '');
      if (!code || code.length < 2) {
        return fail(res, 'Kode cabang minimal 2 karakter huruf/angka.', 422);
      }
      if (
        db.branches.some(
          (b) => b.id !== branch.id && b.row_status !== -1 && b.code.toUpperCase() === code
        )
      ) {
        return fail(res, `Kode cabang ${code} sudah digunakan cabang lain.`, 422);
      }
      branch.code = code;
    }

    if (body.name !== undefined) {
      const name = String(body.name || '').trim();
      if (!name || name.length < 3) {
        return fail(res, 'Nama cabang minimal 3 karakter.', 422);
      }
      branch.name = name;
    }

    if (body.type !== undefined) branch.type = normalizeBranchType(body.type);
    if (body.province !== undefined) branch.province = String(body.province || '').trim() || null;
    if (body.city !== undefined) branch.city = String(body.city || '').trim() || null;
    if (body.address !== undefined) branch.address = String(body.address || '').trim() || null;
    if (body.maps_url !== undefined) branch.maps_url = sanitizeSafeUrl(body.maps_url);
    if (body.front_photo_url !== undefined) branch.front_photo_url = sanitizeSafeUrl(body.front_photo_url);
    if (body.phone !== undefined) branch.phone = String(body.phone || '').trim() || null;
    if (body.operational_whatsapp !== undefined) {
      branch.operational_whatsapp = String(body.operational_whatsapp || '').trim() || null;
    }
    if (body.operational_email !== undefined) {
      branch.operational_email = String(body.operational_email || '').trim() || null;
    }
    if (body.pj_name !== undefined) branch.pj_name = String(body.pj_name || '').trim() || null;
    if (body.pj_phone !== undefined) branch.pj_phone = String(body.pj_phone || '').trim() || null;
    if (body.pj_email !== undefined) branch.pj_email = String(body.pj_email || '').trim() || null;
    if (body.expires_at !== undefined) {
      const raw = String(body.expires_at || '').trim();
      branch.expires_at =
        raw && !Number.isNaN(new Date(raw).getTime()) ? new Date(raw).toISOString() : null;
    }
    if (body.manager_id !== undefined) {
      const managerId = body.manager_id ? Number(body.manager_id) : null;
      if (managerId && !db.users.some((u) => u.id === managerId && u.row_status !== -1)) {
        return fail(res, 'Manajer cabang yang dipilih tidak ditemukan.', 422);
      }
      branch.manager_id = managerId;
    }
    if (body.is_active !== undefined) {
      branch.row_status = body.is_active ? 1 : 0;
    } else if (body.row_status !== undefined) {
      branch.row_status = Number(body.row_status) === 0 ? 0 : 1;
    }

    branch.updated_at = new Date().toISOString();
    return ok(res, hydrateBranch(branch), 'Data cabang berhasil diperbarui');
  };

  router.put('/admin/branches/:id', auth.requireAuth, auth.requireAdmin, handleUpdateBranch);
  router.patch('/admin/branches/:id', auth.requireAuth, auth.requireAdmin, handleUpdateBranch);

  router.delete('/admin/branches/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const branch = db.branches.find((b) => b.id === Number(req.params.id) && b.row_status !== -1);
    if (!branch) return fail(res, 'Cabang tidak ditemukan', 404);

    branch.row_status = -1;
    branch.updated_at = new Date().toISOString();

    return ok(res, { id: branch.id, deleted: true }, `Cabang ${branch.name} berhasil dihapus`);
  });

  // Upload front photo for branch (from local folder)
  router.post(
    '/admin/branches/upload-photo',
    auth.requireAuth,
    auth.requireAdmin,
    upload.single('photo'),
    (req, res) => {
      if (!req.file) return fail(res, 'File foto cabang wajib dipilih.', 422);
      const allowedMime = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
      if (!allowedMime.includes(req.file.mimetype)) {
        return fail(res, 'Format foto harus JPG, PNG, WebP, atau GIF.', 422);
      }
      if (req.file.size > 5 * 1024 * 1024) {
        return fail(res, 'Ukuran foto maksimal 5 MB.', 422);
      }
      const id = `branch-${crypto.randomUUID()}`;
      db.uploadedFiles[id] = {
        buffer: req.file.buffer,
        mime_type: req.file.mimetype,
        original_name: req.file.originalname,
      };
      const url = `/api/v1/uploads/${id}`;
      return ok(
        res,
        { url, original_name: req.file.originalname, mime_type: req.file.mimetype },
        'Foto tampilan depan cabang berhasil diunggah',
        201
      );
    }
  );

  // Assign existing user OR create new staff user for a branch role
  router.post('/admin/branches/:id/staff', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const branch = db.branches.find((b) => b.id === Number(req.params.id) && b.row_status !== -1);
    if (!branch) return fail(res, 'Cabang tidak ditemukan', 404);

    const body = req.body || {};
    const role = String(body.role || '').trim();
    if (!BRANCH_STAFF_ROLES.some((r) => r.role === role)) {
      return fail(res, 'Peran pengelola cabang tidak valid.', 422);
    }

    let targetUser = null;
    if (body.user_id) {
      targetUser = db.users.find((u) => u.id === Number(body.user_id) && u.row_status !== -1);
      if (!targetUser) return fail(res, 'Pengguna yang dipilih tidak ditemukan.', 404);
      targetUser.branch_id = branch.id;
      if (!Array.isArray(targetUser.roles)) targetUser.roles = [];
      if (!targetUser.roles.includes(role)) targetUser.roles.push(role);
      if (body.phone !== undefined) targetUser.phone = String(body.phone || '').trim() || targetUser.phone;
      if (body.name !== undefined && String(body.name || '').trim()) {
        targetUser.name = String(body.name).trim();
      }
      targetUser.updated_at = new Date().toISOString();
    } else {
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const phone = String(body.phone || '').trim();
      if (!name || name.length < 3) {
        return fail(res, 'Nama personel wajib diisi (minimal 3 karakter).', 422);
      }
      if (!email || !email.includes('@')) {
        return fail(res, 'Email personel yang valid wajib diisi.', 422);
      }
      if (db.users.some((u) => u.row_status !== -1 && u.email.toLowerCase() === email)) {
        return fail(res, 'Email tersebut sudah terdaftar. Pilih dari daftar pengguna.', 422);
      }
      const now = new Date().toISOString();
      targetUser = {
        id: nextId(db.users),
        name,
        email,
        phone: phone || null,
        branch_id: branch.id,
        roles: [role],
        permissions: ['view_dashboard_branch', 'view_profile', 'edit_profile'],
        status: 'active',
        password_hash: hashSecret('password'),
        pin_hash: hashSecret('123456'),
        pin_failed_attempts: 0,
        pin_locked_until: null,
        email_verified_at: now,
        profile_image_url: null,
        avatar_url: null,
        row_status: 1,
        created_at: now,
        updated_at: now,
      };
      db.users.push(targetUser);
      ensureWalletsForUser(db, targetUser.id);
    }

    if (role === 'manajer_cabang') {
      branch.manager_id = targetUser.id;
    }
    branch.updated_at = new Date().toISOString();

    return ok(res, buildBranchDetail(branch), 'Personel pengelola cabang berhasil diperbarui', 201);
  });

  // Remove a staff member from a specific branch role
  router.delete(
    '/admin/branches/:id/staff/:userId',
    auth.requireAuth,
    auth.requireAdmin,
    (req, res) => {
      const branch = db.branches.find((b) => b.id === Number(req.params.id) && b.row_status !== -1);
      if (!branch) return fail(res, 'Cabang tidak ditemukan', 404);

      const userId = Number(req.params.userId);
      const role = String(req.query.role || req.body?.role || '').trim();
      const targetUser = db.users.find((u) => u.id === userId && u.row_status !== -1);
      if (!targetUser) return fail(res, 'Personel tidak ditemukan', 404);

      if (role && Array.isArray(targetUser.roles)) {
        targetUser.roles = targetUser.roles.filter((r) => r !== role);
      }
      if (role === 'manajer_cabang' && Number(branch.manager_id) === userId) {
        branch.manager_id = null;
      }

      const staffRoleSet = new Set(BRANCH_STAFF_ROLES.map((r) => r.role));
      const stillHasBranchRole = (targetUser.roles || []).some((r) => staffRoleSet.has(r));
      if (!stillHasBranchRole && targetUser.branch_id === branch.id) {
        targetUser.branch_id = null;
      }
      targetUser.updated_at = new Date().toISOString();
      branch.updated_at = new Date().toISOString();

      return ok(res, buildBranchDetail(branch), 'Personel berhasil dilepas dari posisi cabang');
    }
  );

  // ---- AMS Global Consolidation ----
  router.get('/admin/ams/consolidation', auth.requireAuth, auth.requireAdmin, (_req, res) => {
    const activeBranches = db.branches.filter((b) => b.row_status !== -1);
    const branchMetrics = activeBranches.map((b) => {
      const students = db.users.filter((u) => u.branch_id === b.id && u.roles.includes('student')).length;
      const bOrders = db.orders.filter((o) => o.branch_id === b.id && o.status === 'paid');
      const revenue = bOrders.reduce((s, o) => s + Number(o.total || 0), 0);
      const certs = db.certificates.filter((c) => c.branch_id === b.id && c.status === 'issued').length;
      return {
        id: b.id,
        name: b.name,
        code: b.code,
        total_students: students,
        total_revenue: revenue,
        total_orders: bOrders.length,
        total_certificates: certs,
      };
    });

    const totalRevenue = branchMetrics.reduce((s, b) => s + b.total_revenue, 0);
    const totalOrders = branchMetrics.reduce((s, b) => s + b.total_orders, 0);
    const totalStudents = db.users.filter((u) => u.roles.includes('student')).length;
    const totalCertificates = db.certificates.filter((c) => c.status === 'issued').length;

    return ok(
      res,
      {
        global: {
          total_revenue: totalRevenue,
          total_orders: totalOrders,
          total_students: totalStudents,
          total_branches: activeBranches.length,
          total_certificates: totalCertificates,
          retention_rate: 92.4,
        },
        branches: branchMetrics,
        monthly_trend: [
          { month: 'Jul', revenue: 4200000, orders_count: 8 },
          { month: 'Agu', revenue: 5850000, orders_count: 11 },
          { month: 'Sep', revenue: 7100000, orders_count: 14 },
          { month: 'Okt', revenue: 8450000, orders_count: 17 },
          { month: 'Nov', revenue: 9200000, orders_count: 19 },
          { month: 'Des', revenue: Math.max(totalRevenue, 1500000), orders_count: Math.max(totalOrders, 3) },
        ],
      },
      'Konsolidasi multi-cabang berhasil dimuat'
    );
  });

  // ---- Database Manager ----
  router.get('/admin/database/metrics', auth.requireAuth, auth.requireAdmin, (_req, res) => {
    const tables = [
      { table_name: 'users', row_count: db.users.length, status: 'healthy' },
      { table_name: 'branches', row_count: db.branches.filter((b) => b.row_status !== -1).length, status: 'healthy' },
      { table_name: 'programs', row_count: db.programs.length, status: 'healthy' },
      { table_name: 'program_batches', row_count: db.batches.length, status: 'healthy' },
      { table_name: 'program_accesses', row_count: db.programAccesses.length, status: 'healthy' },
      { table_name: 'orders', row_count: db.orders.length, status: 'healthy' },
      { table_name: 'wallets', row_count: db.wallets.length, status: 'healthy' },
      { table_name: 'wallet_transactions', row_count: db.walletTransactions.length, status: 'healthy' },
      { table_name: 'questions', row_count: db.questions.length, status: 'healthy' },
      { table_name: 'exam_packages', row_count: db.examPackages.length, status: 'healthy' },
      { table_name: 'exam_attempts', row_count: db.examAttempts.length, status: 'healthy' },
      { table_name: 'certificates', row_count: db.certificates.length, status: 'healthy' },
      { table_name: 'store_products', row_count: db.storeProducts.length, status: 'healthy' },
      { table_name: 'cms_posts', row_count: db.cmsPosts.length, status: 'healthy' },
    ];
    return ok(
      res,
      {
        engine: 'Node.js Seeded Store (Simulasi PostgreSQL)',
        tables,
        recent_logs: db.maintenanceLogs.slice(0, 10),
      },
      'Metrik database berhasil dimuat'
    );
  });

  router.post('/admin/database/execute', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const action = String(req.body?.action || 'health_check');
    const log = {
      id: nextId(db.maintenanceLogs),
      action,
      execution_time_ms: Math.floor(Math.random() * 80) + 15,
      status: 'success',
      output_details: { note: `Aksi ${action} selesai disimulasikan` },
      triggered_user: { id: req.user.id, name: req.user.name },
      created_at: new Date().toISOString(),
    };
    db.maintenanceLogs.unshift(log);
    return ok(res, log, `Aksi pemeliharaan "${action}" berhasil dijalankan`);
  });

  // ---- Users Management ----
  router.get('/admin/users', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const branchId = getBranchFilter(req.user);
    const search = String(req.query.search || '').trim().toLowerCase();
    const roleFilter = req.query.role ? String(req.query.role) : '';
    const qBranch = req.query.branch_id ? Number(req.query.branch_id) : null;

    let list = db.users.filter((u) => u.row_status !== -1);
    if (branchId) list = list.filter((u) => u.branch_id === branchId);
    else if (qBranch) list = list.filter((u) => u.branch_id === qBranch);
    if (roleFilter) list = list.filter((u) => u.roles.includes(roleFilter));
    if (search) {
      list = list.filter(
        (u) => u.name.toLowerCase().includes(search) || u.email.toLowerCase().includes(search)
      );
    }

    const sanitized = list.map((u) => sanitizeAdminUser(u, db));
    const pageData = paginate(sanitized, req.query);
    return ok(res, pageData, 'Users retrieved successfully');
  });

  router.get('/admin/users/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const user = db.users.find((u) => u.id === Number(req.params.id) && u.row_status !== -1);
    if (!user) return fail(res, 'User tidak ditemukan', 404);
    return ok(res, sanitizeAdminUser(user, db), 'User retrieved');
  });

  function resolveRoleNames(role, roles) {
    if (Array.isArray(roles) && roles.length) {
      return roles
        .map((r) => (typeof r === 'string' ? r : r?.name))
        .filter((name) => typeof name === 'string' && name.trim().length > 0)
        .map((name) => name.trim());
    }
    if (typeof role === 'string' && role.trim().length > 0) {
      return [role.trim()];
    }
    return null;
  }

  function permissionsForRoles(roleNames) {
    if (roleNames.includes('superadmin')) return ALL_PERMISSIONS;
    const perms = new Set();
    roleNames.forEach((rn) => {
      const r = db.roles.find((x) => x.name === rn);
      (r?.permissions || []).forEach((p) => perms.add(p));
    });
    return perms.size > 0 ? Array.from(perms) : ['view_profile', 'edit_profile'];
  }

  router.post('/admin/users', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const { name, email, password, role, roles, branch_id, phone } = req.body || {};
    if (!name || !email) return fail(res, 'Nama dan email wajib diisi.', 422);
    if (db.users.some((u) => u.email.toLowerCase() === String(email).toLowerCase())) {
      return fail(res, 'Email sudah terdaftar.', 422);
    }
    const roleList = resolveRoleNames(role, roles) || ['member'];
    const now = new Date().toISOString();
    const user = {
      id: nextId(db.users),
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      phone: phone || '',
      branch_id: branch_id ? Number(branch_id) : null,
      roles: roleList,
      permissions: permissionsForRoles(roleList),
      status: 'active',
      password_hash: hashSecret(password || 'password'),
      pin_hash: null,
      pin_failed_attempts: 0,
      pin_locked_until: null,
      email_verified_at: now,
      profile_image_url: null,
      avatar_url: null,
      row_status: 1,
      created_at: now,
      updated_at: now,
    };
    db.users.push(user);
    ensureWalletsForUser(db, user.id);
    return ok(res, sanitizeAdminUser(user, db), 'User berhasil dibuat', 201);
  });

  router.put('/admin/users/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const user = db.users.find((u) => u.id === Number(req.params.id));
    if (!user) return fail(res, 'User tidak ditemukan', 404);
    const { name, email, password, role, roles, branch_id, phone, status } = req.body || {};
    if (name !== undefined) user.name = String(name).trim();
    if (email !== undefined) user.email = String(email).trim().toLowerCase();
    if (phone !== undefined) user.phone = String(phone);
    if (status !== undefined) user.status = String(status);
    if (branch_id !== undefined) user.branch_id = branch_id ? Number(branch_id) : null;
    const roleList = resolveRoleNames(role, roles);
    if (roleList) {
      user.roles = roleList;
      user.permissions = permissionsForRoles(roleList);
    }
    if (password && String(password).length >= 8) {
      user.password_hash = hashSecret(password);
    }
    user.updated_at = new Date().toISOString();
    return ok(res, sanitizeAdminUser(user, db), 'User berhasil diperbarui');
  });

  router.delete('/admin/users/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const user = db.users.find((u) => u.id === Number(req.params.id));
    if (!user) return fail(res, 'User tidak ditemukan', 404);
    user.row_status = -1;
    return ok(res, null, 'User berhasil dihapus');
  });

  // ---- Roles & Permissions ----
  router.get('/admin/roles', auth.requireAuth, auth.requireAdmin, (_req, res) => {
    const data = db.roles.map((r) => ({
      ...r,
      permissions: r.permissions.map((name, i) => ({ id: i + 1, name, guard_name: r.guard_name })),
    }));
    return ok(res, data, 'Roles retrieved successfully');
  });

  router.post('/admin/roles', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const name = String(req.body?.name || '').trim();
    if (!name) return fail(res, 'Nama role wajib diisi.', 422);
    const now = new Date().toISOString();
    const role = {
      id: nextId(db.roles),
      name,
      guard_name: 'web',
      permissions: Array.isArray(req.body?.permissions) ? req.body.permissions : [],
      created_at: now,
      updated_at: now,
    };
    db.roles.push(role);
    return ok(res, role, 'Role berhasil dibuat', 201);
  });

  router.put('/admin/roles/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const role = db.roles.find((r) => r.id === Number(req.params.id));
    if (!role) return fail(res, 'Role tidak ditemukan', 404);
    if (req.body?.name) role.name = String(req.body.name).trim();
    if (Array.isArray(req.body?.permissions)) role.permissions = req.body.permissions;
    role.updated_at = new Date().toISOString();
    return ok(res, role, 'Role berhasil diperbarui');
  });

  router.delete('/admin/roles/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const idx = db.roles.findIndex((r) => r.id === Number(req.params.id));
    if (idx === -1) return fail(res, 'Role tidak ditemukan', 404);
    db.roles.splice(idx, 1);
    return ok(res, null, 'Role berhasil dihapus');
  });

  router.get('/admin/permissions', auth.requireAuth, auth.requireAdmin, (_req, res) => {
    return ok(res, db.permissions, 'Permissions retrieved successfully');
  });

  // ---- Menus (with auto-permission sync) ----
  function syncMenuPermissions(permString) {
    if (!permString) return;
    const names = String(permString).split('|').map((s) => s.trim()).filter(Boolean);
    for (const name of names) {
      if (!db.permissions.some((p) => p.name === name)) {
        const now = new Date().toISOString();
        db.permissions.push({ id: nextId(db.permissions), name, guard_name: 'web', created_at: now, updated_at: now });
      }
      for (const r of db.roles.filter((x) => x.name === 'superadmin' || x.name === 'direktur')) {
        if (!r.permissions.includes(name)) r.permissions.push(name);
      }
    }
  }

  router.get('/admin/menus', auth.requireAuth, auth.requireAdmin, (req, res) => {
    let list = [...db.menus];
    if (req.query.layout) list = list.filter((m) => m.layout === req.query.layout);
    if (req.query.section) list = list.filter((m) => m.section === req.query.section);
    list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    return ok(res, list, 'Menus retrieved successfully');
  });

  router.post('/admin/menus', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const payload = req.body || {};
    syncMenuPermissions(payload.permission || payload.required_permission);
    const menu = {
      id: nextId(db.menus),
      seed_key: payload.seed_key || null,
      name: payload.name || 'Menu Baru',
      icon: payload.icon || 'LayoutDashboard',
      url: payload.url || '#',
      layout: payload.layout || 'admin',
      section: payload.section || 'sidebar',
      parent_id: payload.parent_id ? Number(payload.parent_id) : null,
      order: Number(payload.order) || db.menus.length + 1,
      permission: payload.permission || payload.required_permission || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    db.menus.push(menu);
    return ok(res, menu, 'Menu berhasil dibuat', 201);
  });

  router.put('/admin/menus/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const menu = db.menus.find((m) => m.id === Number(req.params.id));
    if (!menu) return fail(res, 'Menu tidak ditemukan', 404);
    syncMenuPermissions(req.body?.permission || req.body?.required_permission);
    safePatch(menu, req.body, { id: menu.id, updated_at: new Date().toISOString() });
    return ok(res, menu, 'Menu berhasil diperbarui');
  });

  router.delete('/admin/menus/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const idx = db.menus.findIndex((m) => m.id === Number(req.params.id));
    if (idx === -1) return fail(res, 'Menu tidak ditemukan', 404);
    db.menus.splice(idx, 1);
    return ok(res, null, 'Menu berhasil dihapus');
  });

  // ---- Color Palettes ----
  router.get('/admin/theme/palettes', auth.requireAuth, auth.requireAdmin, (_req, res) => {
    return res.json(db.colorPalettes);
  });
  router.post('/admin/theme/palettes', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const now = new Date().toISOString();
    const pal = { id: nextId(db.colorPalettes), ...req.body, isDefault: false, createdAt: now, updatedAt: now };
    db.colorPalettes.push(pal);
    return res.status(201).json(pal);
  });
  router.put('/admin/theme/palettes/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const pal = db.colorPalettes.find((p) => p.id === Number(req.params.id));
    if (!pal) return fail(res, 'Palette tidak ditemukan', 404);
    safePatch(pal, req.body, { id: pal.id, updatedAt: new Date().toISOString() });
    return res.json(pal);
  });
  router.post('/admin/theme/palettes/:id/default', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const pal = db.colorPalettes.find((p) => p.id === Number(req.params.id));
    if (!pal) return fail(res, 'Palette tidak ditemukan', 404);
    db.colorPalettes.forEach((p) => { p.isDefault = p.id === pal.id; });
    return res.json(pal);
  });
  router.delete('/admin/theme/palettes/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const idx = db.colorPalettes.findIndex((p) => p.id === Number(req.params.id));
    if (idx === -1) return fail(res, 'Palette tidak ditemukan', 404);
    db.colorPalettes.splice(idx, 1);
    return ok(res, null, 'Palette dihapus');
  });

  // ---- Programs Admin CRUD ----
  router.get('/admin/mentor-options', auth.requireAuth, auth.requireAdmin, (_req, res) => {
    return ok(res, db.mentors.map((m) => ({ id: m.id, name: m.name, specialization: m.specialization })), 'Mentor options');
  });

  router.get('/admin/programs', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    let list = db.programs.map((p) => hydrateProgram(db, p));
    if (search) list = list.filter((p) => p.name.toLowerCase().includes(search));
    return ok(res, paginate(list, req.query), 'Programs retrieved');
  });

  router.get('/admin/programs/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const program = db.programs.find((p) => p.id === Number(req.params.id));
    if (!program) return fail(res, 'Program tidak ditemukan', 404);
    return ok(res, hydrateProgram(db, program), 'Program retrieved');
  });

  router.post('/admin/programs', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const b = req.body || {};
    const now = new Date().toISOString();
    const prog = {
      id: nextId(db.programs),
      name: b.name || 'Program Baru',
      slug: b.slug || slugify(b.name || `program-${Date.now()}`),
      short_description: b.short_description || null,
      description: b.description || null,
      thumbnail_url: b.thumbnail_url || null,
      cover_url: b.cover_url || null,
      base_price: String(b.base_price ?? '0'),
      currency: 'IDR',
      visibility: b.visibility || 'PUBLIC',
      status: 'DRAFT',
      branch_id: req.user.branch_id || 1,
      completion_rule: b.completion_rule || null,
      published_at: null,
      archived_at: null,
      tag_ids: [],
      components: [],
      children: [],
      created_at: now,
      updated_at: now,
    };
    db.programs.push(prog);
    return ok(res, hydrateProgram(db, prog), 'Program berhasil dibuat', 201);
  });

  router.put('/admin/programs/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const prog = db.programs.find((p) => p.id === Number(req.params.id));
    if (!prog) return fail(res, 'Program tidak ditemukan', 404);
    safePatch(prog, req.body, { id: prog.id, updated_at: new Date().toISOString() });
    return ok(res, hydrateProgram(db, prog), 'Program berhasil diperbarui');
  });

  router.delete('/admin/programs/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const idx = db.programs.findIndex((p) => p.id === Number(req.params.id));
    if (idx === -1) return fail(res, 'Program tidak ditemukan', 404);
    db.programs.splice(idx, 1);
    return ok(res, null, 'Program berhasil dihapus');
  });

  router.post('/admin/programs/:id/:action', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const prog = db.programs.find((p) => p.id === Number(req.params.id));
    if (!prog) return fail(res, 'Program tidak ditemukan', 404);
    const action = req.params.action;
    if (action === 'publish') { prog.status = 'PUBLISHED'; prog.published_at = new Date().toISOString(); prog.archived_at = null; }
    else if (action === 'unpublish') prog.status = 'UNPUBLISHED';
    else if (action === 'archive') { prog.status = 'ARCHIVED'; prog.archived_at = new Date().toISOString(); }
    else if (action === 'restore') { prog.status = 'DRAFT'; prog.archived_at = null; }
    prog.updated_at = new Date().toISOString();
    return ok(res, hydrateProgram(db, prog), `Program berhasil di-${action}`);
  });

  router.put('/admin/programs/:id/tags', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const prog = db.programs.find((p) => p.id === Number(req.params.id));
    if (!prog) return fail(res, 'Program tidak ditemukan', 404);
    prog.tag_ids = Array.isArray(req.body?.tag_ids) ? req.body.tag_ids.map(Number) : [];
    const tags = prog.tag_ids.map((id) => db.tags.find((t) => t.id === id)).filter(Boolean);
    return ok(res, tags, 'Tag program diperbarui');
  });

  router.put('/admin/programs/:id/components', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const prog = db.programs.find((p) => p.id === Number(req.params.id));
    if (!prog) return fail(res, 'Program tidak ditemukan', 404);
    const comps = Array.isArray(req.body?.components) ? req.body.components : [];
    prog.components = comps.map((c, idx) => {
      const def = db.componentDefinitions.find((d) => d.id === Number(c.component_definition_id));
      return {
        id: c.id || prog.id * 100 + idx + 1,
        definition_id: def?.id || c.component_definition_id,
        component_definition_id: def?.id || c.component_definition_id,
        code: def?.code || 'custom',
        name: def?.name || 'Komponen',
        handler_template: def?.handler_template || 'INFORMATION',
        icon: def?.icon || 'Layers',
        is_enabled: Boolean(c.is_enabled),
        label: c.label || def?.name || 'Komponen',
        sort_order: Number(c.sort_order ?? idx + 1),
        configuration: c.configuration || {},
      };
    });
    return ok(res, prog.components, 'Komponen program diperbarui');
  });

  router.put('/admin/programs/:id/relations', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const prog = db.programs.find((p) => p.id === Number(req.params.id));
    if (!prog) return fail(res, 'Program tidak ditemukan', 404);
    prog.children = Array.isArray(req.body?.children) ? req.body.children : [];
    return ok(res, prog.children, 'Relasi program diperbarui');
  });

  // Batches & Sessions
  router.get('/admin/programs/:programId/batches', auth.requireAuth, auth.requireAdmin, (req, res) => {
    return ok(res, db.batches.filter((b) => b.program_id === Number(req.params.programId)), 'Batches retrieved');
  });
  router.post('/admin/programs/:programId/batches', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const batch = { id: nextId(db.batches), program_id: Number(req.params.programId), enrolled_count: 0, status: 'OPEN', ...req.body };
    db.batches.push(batch);
    return ok(res, batch, 'Batch berhasil dibuat', 201);
  });
  router.put('/admin/programs/:programId/batches/:batchId', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const batch = db.batches.find((b) => b.id === Number(req.params.batchId));
    if (!batch) return fail(res, 'Batch tidak ditemukan', 404);
    safePatch(batch, req.body, { id: batch.id });
    return ok(res, batch, 'Batch berhasil diperbarui');
  });
  router.delete('/admin/programs/:programId/batches/:batchId', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const idx = db.batches.findIndex((b) => b.id === Number(req.params.batchId));
    if (idx >= 0) db.batches.splice(idx, 1);
    return ok(res, null, 'Batch dihapus');
  });

  router.get('/admin/programs/:programId/batches/:batchId/sessions', auth.requireAuth, auth.requireAdmin, (req, res) => {
    return ok(res, db.sessions.filter((s) => s.program_batch_id === Number(req.params.batchId)), 'Sessions retrieved');
  });
  router.post('/admin/programs/:programId/batches/:batchId/sessions', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const s = {
      id: nextId(db.sessions),
      program_id: Number(req.params.programId),
      program_batch_id: Number(req.params.batchId),
      branch_id: req.user.branch_id || 1,
      reserved_count: 0,
      status: 'SCHEDULED',
      mentor_assignment_mode: 'ADMIN',
      mentor_assignments: [],
      ...req.body,
    };
    db.sessions.push(s);
    return ok(res, s, 'Sesi berhasil dibuat', 201);
  });
  router.put('/admin/programs/:programId/batches/:batchId/sessions/:sessionId', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const s = db.sessions.find((x) => x.id === Number(req.params.sessionId));
    if (!s) return fail(res, 'Sesi tidak ditemukan', 404);
    safePatch(s, req.body, { id: s.id });
    return ok(res, s, 'Sesi diperbarui');
  });
  router.delete('/admin/programs/:programId/batches/:batchId/sessions/:sessionId', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const idx = db.sessions.findIndex((x) => x.id === Number(req.params.sessionId));
    if (idx >= 0) db.sessions.splice(idx, 1);
    return ok(res, null, 'Sesi dihapus');
  });
  router.post('/admin/programs/:programId/batches/:batchId/sessions/:sessionId/transition', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const s = db.sessions.find((x) => x.id === Number(req.params.sessionId));
    if (!s) return fail(res, 'Sesi tidak ditemukan', 404);
    if (req.body?.status) s.status = req.body.status;
    return ok(res, s, 'Status sesi diperbarui');
  });
  router.post('/admin/programs/:programId/batches/:batchId/sessions/:sessionId/mentor-assignments', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const s = db.sessions.find((x) => x.id === Number(req.params.sessionId));
    if (!s) return fail(res, 'Sesi tidak ditemukan', 404);
    const mentor = db.mentors.find((m) => m.id === Number(req.body?.mentor_id));
    if (!mentor) return fail(res, 'Mentor tidak ditemukan', 404);
    s.mentor_assignments = s.mentor_assignments || [];
    const assignment = {
      id: nextId(s.mentor_assignments),
      mentor_id: mentor.id,
      role: req.body?.role || 'lead',
      status: 'ACTIVE',
      capacity: req.body?.capacity ?? null,
      reserved_count: 0,
      mentor: { id: mentor.id, name: mentor.name, specialization: mentor.specialization },
    };
    s.mentor_assignments.push(assignment);
    return ok(res, assignment, 'Mentor ditugaskan', 201);
  });
  router.delete('/admin/programs/:programId/batches/:batchId/sessions/:sessionId/mentor-assignments/:assignmentId', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const s = db.sessions.find((x) => x.id === Number(req.params.sessionId));
    if (s?.mentor_assignments) {
      s.mentor_assignments = s.mentor_assignments.filter((a) => a.id !== Number(req.params.assignmentId));
    }
    return ok(res, null, 'Assignment mentor diakhiri');
  });

  // ---- Tags ----
  router.get('/admin/tags', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    let list = db.tags.filter((t) => req.query.include_archived === 'true' || !t.archived_at);
    if (search) list = list.filter((t) => t.name.toLowerCase().includes(search) || t.code.toLowerCase().includes(search));
    return ok(res, list, 'Tags retrieved');
  });
  router.post('/admin/tags', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const tag = { id: nextId(db.tags), code: req.body?.code || slugify(req.body?.name), name: req.body?.name || 'Tag', description: req.body?.description || null, sort_order: db.tags.length + 1, is_active: true, archived_at: null };
    db.tags.push(tag);
    return ok(res, tag, 'Tag dibuat', 201);
  });
  router.put('/admin/tags/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const tag = db.tags.find((t) => t.id === Number(req.params.id));
    if (!tag) return fail(res, 'Tag tidak ditemukan', 404);
    safePatch(tag, req.body, { id: tag.id });
    return ok(res, tag, 'Tag diperbarui');
  });
  router.delete('/admin/tags/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const tag = db.tags.find((t) => t.id === Number(req.params.id));
    if (tag) tag.archived_at = new Date().toISOString();
    return ok(res, null, 'Tag diarsipkan');
  });

  // ---- Component Definitions & Program Contents ----
  router.get('/admin/component-definitions', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const list = db.componentDefinitions.filter((c) => req.query.include_archived === 'true' || !c.deleted_at);
    return ok(res, list, 'Component definitions retrieved');
  });
  router.post('/admin/component-definitions', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const item = { id: nextId(db.componentDefinitions), code: req.body?.code || slugify(req.body?.name), is_system: false, is_available: true, sort_order: db.componentDefinitions.length + 1, usage_count: 0, deleted_at: null, ...req.body };
    db.componentDefinitions.push(item);
    return ok(res, item, 'Komponen dibuat', 201);
  });
  router.put('/admin/component-definitions/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const item = db.componentDefinitions.find((c) => c.id === Number(req.params.id));
    if (!item) return fail(res, 'Komponen tidak ditemukan', 404);
    safePatch(item, req.body, { id: item.id });
    return ok(res, item, 'Komponen diperbarui');
  });
  router.delete('/admin/component-definitions/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const item = db.componentDefinitions.find((c) => c.id === Number(req.params.id));
    if (item) item.deleted_at = new Date().toISOString();
    return ok(res, null, 'Komponen diarsipkan');
  });
  router.post('/admin/component-definitions/:id/restore', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const item = db.componentDefinitions.find((c) => c.id === Number(req.params.id));
    if (item) item.deleted_at = null;
    return ok(res, item, 'Komponen dipulihkan');
  });
  router.delete('/admin/component-definitions/:id/force', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const idx = db.componentDefinitions.findIndex((c) => c.id === Number(req.params.id));
    if (idx >= 0) db.componentDefinitions.splice(idx, 1);
    return ok(res, null, 'Komponen dihapus permanen');
  });

  router.get('/admin/programs/:programId/components/:componentId/contents', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const list = db.programContents.filter(
      (c) => c.program_component_id === Number(req.params.componentId) && (req.query.include_archived === 'true' || !c.deleted_at)
    );
    return ok(res, list, 'Contents retrieved');
  });
  router.post('/admin/programs/:programId/components/:componentId/contents', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const item = {
      id: nextId(db.programContents),
      program_id: Number(req.params.programId),
      program_component_id: Number(req.params.componentId),
      slug: req.body?.slug || slugify(req.body?.title),
      status: req.body?.status || 'DRAFT',
      published_at: req.body?.status === 'PUBLISHED' ? new Date().toISOString() : null,
      sort_order: Number(req.body?.sort_order) || 1,
      deleted_at: null,
      ...req.body,
    };
    db.programContents.push(item);
    return ok(res, item, 'Konten dibuat', 201);
  });
  router.put('/admin/programs/:programId/components/:componentId/contents/:contentId', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const item = db.programContents.find((c) => c.id === Number(req.params.contentId));
    if (!item) return fail(res, 'Konten tidak ditemukan', 404);
    safePatch(item, req.body, { id: item.id });
    return ok(res, item, 'Konten diperbarui');
  });
  router.delete('/admin/programs/:programId/components/:componentId/contents/:contentId', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const item = db.programContents.find((c) => c.id === Number(req.params.contentId));
    if (item) item.deleted_at = new Date().toISOString();
    return ok(res, null, 'Konten diarsipkan');
  });
  router.post('/admin/programs/:programId/components/:componentId/contents/:contentId/restore', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const item = db.programContents.find((c) => c.id === Number(req.params.contentId));
    if (item) item.deleted_at = null;
    return ok(res, item, 'Konten dipulihkan');
  });

  // ---- Media Assets & Library ----
  router.get('/admin/programs/:programId/media-assets', auth.requireAuth, auth.requireAdmin, (req, res) => {
    return ok(res, db.mediaAssets.filter((m) => m.program_id === Number(req.params.programId) && !m.deleted_at), 'Media assets retrieved');
  });
  router.post('/admin/programs/:programId/media-assets', auth.requireAuth, auth.requireAdmin, upload.single('file'), (req, res) => {
    if (!req.file) return fail(res, 'File wajib diunggah.', 422);
    const id = nextId(db.mediaAssets);
    const ext = req.file.originalname.split('.').pop() || 'bin';
    db.uploadedFiles[`media-${id}`] = { buffer: req.file.buffer, mime_type: req.file.mimetype, original_name: req.file.originalname };
    const asset = {
      id,
      program_id: Number(req.params.programId),
      folder: 'programs',
      original_name: req.file.originalname,
      mime_type: req.file.mimetype,
      extension: ext,
      size_bytes: req.file.size,
      url: `/api/v1/workspace/media-assets/${id}/download`,
      download_url: `/api/v1/workspace/media-assets/${id}/download`,
      view_url: `/api/v1/workspace/media-assets/${id}/download`,
      uploader_name: req.user.name,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      deleted_at: null,
    };
    db.mediaAssets.unshift(asset);
    return ok(res, asset, 'Media berhasil diunggah', 201);
  });
  router.delete('/admin/programs/:programId/media-assets/:mediaAssetId', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const asset = db.mediaAssets.find((m) => m.id === Number(req.params.mediaAssetId));
    if (asset) asset.deleted_at = new Date().toISOString();
    return ok(res, null, 'Media dihapus');
  });

  router.get('/admin/media-library', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    let list = db.mediaAssets.filter((m) => !m.deleted_at);
    if (req.query.program_id) list = list.filter((m) => m.program_id === Number(req.query.program_id));
    if (search) list = list.filter((m) => m.original_name.toLowerCase().includes(search));
    const totalBytes = list.reduce((s, m) => s + (m.size_bytes || 0), 0);
    return ok(res, list, 'Media library retrieved', 200, {
      meta: { total_storage_bytes: totalBytes, total_storage_mb: Number((totalBytes / 1048576).toFixed(2)) },
    });
  });
  router.post('/admin/media-library/upload', auth.requireAuth, auth.requireAdmin, upload.single('file'), (req, res) => {
    if (!req.file) return fail(res, 'File wajib diunggah.', 422);
    const id = nextId(db.mediaAssets);
    const ext = req.file.originalname.split('.').pop() || 'bin';
    db.uploadedFiles[`media-${id}`] = { buffer: req.file.buffer, mime_type: req.file.mimetype, original_name: req.file.originalname };
    const asset = {
      id,
      program_id: req.body?.program_id ? Number(req.body.program_id) : null,
      folder: req.body?.folder || 'general',
      original_name: req.file.originalname,
      mime_type: req.file.mimetype,
      extension: ext,
      size_bytes: req.file.size,
      url: `/api/v1/workspace/media-assets/${id}/download`,
      download_url: `/api/v1/workspace/media-assets/${id}/download`,
      view_url: `/api/v1/workspace/media-assets/${id}/download`,
      uploader_name: req.user.name,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      deleted_at: null,
    };
    db.mediaAssets.unshift(asset);
    return ok(res, asset, 'Media library upload berhasil', 201);
  });
  router.delete('/admin/media-library/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const asset = db.mediaAssets.find((m) => m.id === Number(req.params.id));
    if (asset) asset.deleted_at = new Date().toISOString();
    return ok(res, null, 'Asset dihapus');
  });

  // ---- Finance ----
  router.get('/finance/transactions/stats/summary', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const branchId = getBranchFilter(req.user);
    const txs = branchId ? db.financeTransactions.filter((t) => t.branch_id === branchId) : db.financeTransactions;
    const totalIncome = txs.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
    const totalExpense = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
    return res.json({
      total_income: totalIncome,
      total_expense: totalExpense,
      net_profit: totalIncome - totalExpense,
      recent_transactions: txs.slice(0, 5),
    });
  });
  router.get('/finance/transactions', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const branchId = getBranchFilter(req.user);
    let list = branchId ? db.financeTransactions.filter((t) => t.branch_id === branchId) : db.financeTransactions;
    const enriched = list.map((t) => {
      const u = db.users.find((x) => x.id === t.user_id);
      return { ...t, user: u ? { id: u.id, name: u.name, email: u.email } : undefined };
    });
    return ok(res, enriched, 'Transaksi keuangan berhasil dimuat');
  });
  router.post('/finance/transactions', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const item = {
      id: nextId(db.financeTransactions),
      reference_number: req.body?.reference_number || `TRX-2026-${String(nextId(db.financeTransactions)).padStart(4, '0')}`,
      type: req.body?.type || 'income',
      category: req.body?.category || 'Operasional',
      amount: Number(req.body?.amount) || 0,
      description: req.body?.description || '',
      transaction_date: req.body?.transaction_date || new Date().toISOString(),
      status: req.body?.status || 'completed',
      user_id: req.user.id,
      branch_id: req.user.branch_id || 1,
      created_at: new Date().toISOString(),
    };
    db.financeTransactions.unshift(item);
    return res.status(201).json(item);
  });
  router.put('/finance/transactions/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const item = db.financeTransactions.find((t) => t.id === Number(req.params.id));
    if (!item) return fail(res, 'Transaksi tidak ditemukan', 404);
    safePatch(item, req.body, { id: item.id, amount: Number(req.body?.amount ?? item.amount) });
    return res.json(item);
  });
  router.delete('/finance/transactions/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const idx = db.financeTransactions.findIndex((t) => t.id === Number(req.params.id));
    if (idx >= 0) db.financeTransactions.splice(idx, 1);
    return ok(res, null, 'Transaksi dihapus');
  });

  router.get('/finance/invoices', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const branchId = getBranchFilter(req.user);
    const list = (branchId ? db.invoices.filter((i) => i.branch_id === branchId) : db.invoices).map((inv) => {
      const u = db.users.find((x) => x.id === inv.user_id);
      return { ...inv, user: u ? { id: u.id, name: u.name, email: u.email } : undefined };
    });
    return ok(res, list, 'Invoice berhasil dimuat');
  });
  router.post('/finance/invoices', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const item = {
      id: nextId(db.invoices),
      invoice_number: req.body?.invoice_number || `INV-ARK-2026-${String(nextId(db.invoices)).padStart(3, '0')}`,
      user_id: Number(req.body?.user_id || req.user.id),
      branch_id: req.user.branch_id || 1,
      issue_date: req.body?.issue_date || new Date().toISOString(),
      due_date: req.body?.due_date || new Date(Date.now() + 7 * 86400000).toISOString(),
      status: req.body?.status || 'draft',
      total_amount: Number(req.body?.total_amount) || 0,
      items: req.body?.items || [],
    };
    db.invoices.unshift(item);
    return res.status(201).json(item);
  });
  router.put('/finance/invoices/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const item = db.invoices.find((i) => i.id === Number(req.params.id));
    if (!item) return fail(res, 'Invoice tidak ditemukan', 404);
    safePatch(item, req.body, { id: item.id });
    return res.json(item);
  });
  router.delete('/finance/invoices/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const idx = db.invoices.findIndex((i) => i.id === Number(req.params.id));
    if (idx >= 0) db.invoices.splice(idx, 1);
    return ok(res, null, 'Invoice dihapus');
  });

  router.get('/finance/orders', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const branchId = getBranchFilter(req.user);
    let list = branchId ? db.orders.filter((o) => o.branch_id === branchId) : [...db.orders];
    if (req.query.status && req.query.status !== 'all') list = list.filter((o) => o.status === req.query.status);
    const enriched = list.map((o) => {
      const u = db.users.find((x) => x.id === o.user_id);
      return { ...o, user: u ? { id: u.id, name: u.name, email: u.email } : null };
    });
    const paged = paginate(enriched, req.query);
    return ok(res, paged.data, 'Orders loaded', 200, { meta: paged.meta });
  });
  router.post('/finance/orders/:id/confirm', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const order = db.orders.find((o) => o.id === Number(req.params.id));
    if (!order) return fail(res, 'Order tidak ditemukan', 404);
    order.status = 'paid';
    order.paid_at = new Date().toISOString();
    order.updated_at = order.paid_at;
    for (const item of order.items) {
      if (!db.programAccesses.some((a) => a.user_id === order.user_id && a.program_id === item.program_id)) {
        db.programAccesses.push({
          id: nextId(db.programAccesses),
          user_id: order.user_id,
          program_id: item.program_id,
          program_batch_id: item.program_batch_id || null,
          status: 'ACTIVE',
          source_type: 'ORDER',
          starts_at: order.paid_at,
          ends_at: new Date(Date.now() + 90 * 86400000).toISOString(),
          activated_at: order.paid_at,
          completed_at: null,
          archived_at: null,
          last_accessed_at: order.paid_at,
          overall_payment_status: 'FULL_PAID',
        });
      }
    }
    return ok(res, order, 'Order dikonfirmasi lunas dan akses diaktifkan');
  });
  router.patch('/finance/orders/:id/status', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const order = db.orders.find((o) => o.id === Number(req.params.id));
    if (!order) return fail(res, 'Order tidak ditemukan', 404);
    order.status = req.body?.status || order.status;
    order.updated_at = new Date().toISOString();
    return ok(res, order, 'Status order diperbarui');
  });

  // Wallet Holds
  router.get('/finance/holds', auth.requireAuth, auth.requireAdmin, (_req, res) => {
    return ok(res, db.walletHolds, 'Wallet holds retrieved');
  });
  router.post('/finance/holds', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const user = db.users.find((u) => u.id === Number(req.body?.user_id));
    const item = {
      id: nextId(db.walletHolds),
      user_id: Number(req.body?.user_id),
      user_name: user?.name || 'User',
      user_email: user?.email || '',
      amount: Number(req.body?.amount) || 0,
      reason: req.body?.reason || '',
      release_condition: req.body?.release_condition || '',
      status: 'held',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    db.walletHolds.unshift(item);
    return ok(res, item, 'Hold saldo dibuat', 201);
  });
  router.post('/finance/holds/:id/release', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const item = db.walletHolds.find((h) => h.id === Number(req.params.id));
    if (!item) return fail(res, 'Hold tidak ditemukan', 404);
    item.status = 'released';
    item.updated_at = new Date().toISOString();
    return ok(res, item, 'Hold saldo dilepaskan');
  });
  router.post('/finance/holds/:id/forfeit', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const item = db.walletHolds.find((h) => h.id === Number(req.params.id));
    if (!item) return fail(res, 'Hold tidak ditemukan', 404);
    item.status = 'forfeited';
    item.updated_at = new Date().toISOString();
    return ok(res, item, 'Hold saldo disita');
  });

  // Admin Transactions Approve / Reject (rollback to Student Wallet)
  router.post('/admin/transactions/:id/approve', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const tx = db.financeTransactions.find((t) => t.id === Number(req.params.id));
    if (!tx) return fail(res, 'Transaksi tidak ditemukan', 404);
    tx.status = 'completed';
    return ok(res, tx, 'Transaksi disetujui');
  });
  router.post('/admin/transactions/:id/reject', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const tx = db.financeTransactions.find((t) => t.id === Number(req.params.id));
    if (!tx) return fail(res, 'Transaksi tidak ditemukan', 404);
    tx.status = 'cancelled';
    if (req.body?.refund_to_wallet !== false && tx.user_id) {
      const { studentWallet } = ensureWalletsForUser(db, tx.user_id);
      studentWallet.balance += Number(tx.amount);
      db.walletTransactions.unshift({
        id: nextId(db.walletTransactions),
        wallet_id: studentWallet.id,
        user_id: tx.user_id,
        type: 'credit',
        reference_type: 'refund_rollback',
        reference_id: tx.id,
        amount: Number(tx.amount),
        balance_after: studentWallet.balance,
        description: `Refund pembatalan transaksi ${tx.reference_number}`,
        created_at: new Date().toISOString(),
      });
    }
    return ok(res, tx, 'Transaksi ditolak dan dana dikembalikan ke dompet siswa');
  });

  // Withdrawals
  router.get('/admin/withdrawals', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const branchId = getBranchFilter(req.user);
    const list = branchId ? db.withdrawals.filter((w) => w.branch_id === branchId) : db.withdrawals;
    return ok(res, list, 'Withdrawals retrieved');
  });
  router.post('/admin/withdrawals/:id/approve', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const wd = db.withdrawals.find((w) => w.id === Number(req.params.id));
    if (!wd) return fail(res, 'Withdrawal tidak ditemukan', 404);
    wd.status = 'completed';
    wd.transfer_reference = req.body?.transfer_reference || `TRF-${Date.now()}`;
    wd.proof_url = req.body?.proof_url || null;
    wd.approved_by = req.user.id;
    wd.updated_at = new Date().toISOString();
    const wallet = db.wallets.find((w) => w.id === wd.wallet_id);
    if (wallet) wallet.pending_balance = Math.max(0, wallet.pending_balance - wd.amount);
    return ok(res, wd, 'Penarikan dana disetujui');
  });
  router.post('/admin/withdrawals/:id/reject', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const wd = db.withdrawals.find((w) => w.id === Number(req.params.id));
    if (!wd) return fail(res, 'Withdrawal tidak ditemukan', 404);
    wd.status = 'rejected';
    wd.updated_at = new Date().toISOString();
    const wallet = db.wallets.find((w) => w.id === wd.wallet_id);
    if (wallet) {
      wallet.pending_balance = Math.max(0, wallet.pending_balance - wd.amount);
      wallet.balance += wd.amount;
    }
    return ok(res, wd, 'Penarikan dana ditolak dan dikembalikan ke saldo');
  });

  // ---- Mentor Applications ----
  router.get('/admin/mentor-applications', auth.requireAuth, auth.requireAdmin, (req, res) => {
    let list = [...db.mentorApplications];
    if (req.query.status) list = list.filter((a) => a.status === req.query.status);
    if (req.query.search) {
      const s = String(req.query.search).toLowerCase();
      list = list.filter((a) => a.name.toLowerCase().includes(s) || a.email.toLowerCase().includes(s));
    }
    return ok(res, list, 'Mentor applications retrieved');
  });
  router.get('/admin/mentor-applications/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const app = db.mentorApplications.find((a) => a.id === Number(req.params.id));
    if (!app) return fail(res, 'Lamaran tidak ditemukan', 404);
    return ok(res, app, 'Detail lamaran dimuat');
  });
  router.patch('/admin/mentor-applications/:id/status', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const app = db.mentorApplications.find((a) => a.id === Number(req.params.id));
    if (!app) return fail(res, 'Lamaran tidak ditemukan', 404);
    if (req.body?.status) app.status = req.body.status;
    if (req.body?.written_test_score !== undefined) app.written_test_score = req.body.written_test_score;
    if (req.body?.interview_notes !== undefined) app.interview_notes = req.body.interview_notes;
    if (req.body?.assigned_role) app.assigned_role = req.body.assigned_role;
    app.updated_at = new Date().toISOString();
    return ok(res, app, 'Status pelamar diperbarui');
  });

  // ---- Admin Store ----
  router.get('/admin/store/products', auth.requireAuth, auth.requireAdmin, (_req, res) => {
    return ok(res, db.storeProducts, 'Store products retrieved');
  });
  router.post('/admin/store/products', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const prod = { id: nextId(db.storeProducts), slug: req.body?.slug || slugify(req.body?.name), is_active: true, created_at: new Date().toISOString(), ...req.body };
    db.storeProducts.unshift(prod);
    return ok(res, prod, 'Produk store dibuat', 201);
  });
  router.put('/admin/store/products/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const prod = db.storeProducts.find((p) => p.id === Number(req.params.id));
    if (!prod) return fail(res, 'Produk tidak ditemukan', 404);
    safePatch(prod, req.body, { id: prod.id });
    return ok(res, prod, 'Produk diperbarui');
  });
  router.delete('/admin/store/products/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const idx = db.storeProducts.findIndex((p) => p.id === Number(req.params.id));
    if (idx >= 0) db.storeProducts.splice(idx, 1);
    return ok(res, null, 'Produk dihapus');
  });

  router.get('/admin/store/orders', auth.requireAuth, auth.requireAdmin, (_req, res) => {
    return ok(res, db.storeOrders, 'Store orders retrieved');
  });
  router.patch('/admin/store/orders/:id/status', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const order = db.storeOrders.find((o) => o.id === Number(req.params.id));
    if (!order) return fail(res, 'Pesanan tidak ditemukan', 404);
    if (req.body?.status) order.status = req.body.status;
    if (req.body?.tracking_number !== undefined) order.tracking_number = req.body.tracking_number;
    order.updated_at = new Date().toISOString();
    return ok(res, order, 'Status pengiriman diperbarui');
  });

  // ---- Enrollments & Installments ----
  router.get('/admin/enrollments/installments', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    let list = db.programAccesses.map((a) => {
      const u = db.users.find((x) => x.id === a.user_id);
      const p = db.programs.find((x) => x.id === a.program_id);
      const quota = computeAccessScheduleQuota(db, a);
      return {
        access_id: a.id,
        user_id: a.user_id,
        user_name: u?.name || 'Siswa',
        user_email: u?.email || '',
        program_id: a.program_id,
        program_title: p?.name || 'Program',
        program_price: Number(p?.base_price || 0),
        overall_payment_status: a.overall_payment_status || 'REGULAR_ACCESS',
        access_status: a.status,
        starts_at: a.starts_at,
        ends_at: a.ends_at,
        total_sessions: quota.total_sessions,
        unlocked_sessions: quota.unlocked_sessions,
        trackers: quota.trackers,
      };
    });
    if (req.query.status && req.query.status !== 'all') {
      list = list.filter((e) => e.overall_payment_status === req.query.status);
    }
    if (search) {
      list = list.filter((e) => e.user_name.toLowerCase().includes(search) || e.program_title.toLowerCase().includes(search));
    }
    return ok(res, list, 'Enrollments & installments loaded');
  });
  router.post('/admin/enrollments/installments/:id/bypass', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const tr = db.installmentTrackers.find((t) => t.id === Number(req.params.id));
    if (!tr) return fail(res, 'Tracker tidak ditemukan', 404);
    tr.status = 'bypassed';
    tr.bypassed_by = req.user.name;
    tr.bypass_reason = req.body?.reason || '';
    return ok(res, tr, 'Cicilan di-bypass sementara');
  });
  router.post('/admin/enrollments/installments/:id/mark-paid', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const tr = db.installmentTrackers.find((t) => t.id === Number(req.params.id));
    if (!tr) return fail(res, 'Tracker tidak ditemukan', 404);
    tr.status = 'paid';
    tr.amount_paid = Number(req.body?.amount_paid ?? tr.amount);
    tr.paid_at = new Date().toISOString();
    return ok(res, tr, 'Cicilan ditandai lunas');
  });

  // Override unlocked session quota per installment term (e.g. 5 + 7 for 12 sessions)
  router.patch('/admin/enrollments/:accessId/installment-quotas', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const accessId = Number(req.params.accessId);
    const access = (db.programAccesses || []).find((a) => a.id === accessId);
    if (!access) return fail(res, 'Enrollment tidak ditemukan', 404);
    const updates = Array.isArray(req.body?.quotas) ? req.body.quotas : [];
    for (const row of updates) {
      const tr = (db.installmentTrackers || []).find(
        (t) => Number(t.id) === Number(row.tracker_id) && Number(t.program_access_id) === accessId
      );
      if (tr) {
        tr.session_quota_unlock = Math.max(0, Number(row.session_quota_unlock) || 0);
      }
    }
    return ok(res, computeAccessScheduleQuota(db, access), 'Kuota pertemuan per termin cicilan berhasil diperbarui');
  });

  // ---- Admin Booking Request Approvals (Mandatory Gate for Scenarios A & B) ----
  router.get('/admin/booking-requests', auth.requireAuth, auth.requireAdmin, (req, res) => {
    if (!Array.isArray(db.bookingRequests)) db.bookingRequests = [];
    const status = String(req.query.status || 'all');
    const search = String(req.query.search || '').trim().toLowerCase();
    let list = db.bookingRequests.map((r) => hydrateBookingRequest(db, r));
    if (status && status !== 'all') {
      list = list.filter((r) => r.status === status);
    }
    if (search) {
      list = list.filter((r) =>
        `${r.topic || ''} ${r.student?.name || ''} ${r.mentor?.name || ''} ${r.program?.name || ''}`
          .toLowerCase()
          .includes(search)
      );
    }
    list.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));

    const summary = {
      pending_admin: db.bookingRequests.filter((r) => r.status === 'PENDING_ADMIN_REVIEW').length,
      pending_mentor: db.bookingRequests.filter((r) => r.status === 'PENDING_MENTOR_CONFIRMATION').length,
      booked: db.bookingRequests.filter((r) => r.status === 'BOOKED').length,
      total_escrow_held: db.bookingRequests
        .filter((r) => ['PENDING_ADMIN_REVIEW', 'PENDING_MENTOR_CONFIRMATION', 'BOOKED'].includes(r.status))
        .reduce((sum, r) => sum + Number(r.student_offered_fee || 0), 0),
    };
    const mentors = (db.mentors || []).map((m) => ({
      id: m.id,
      name: m.name,
      specialization: m.specialization || 'Pengajar A-Teams',
      hourly_rate: Number(m.hourly_rate || 0),
    }));
    return ok(res, { data: list, summary, mentors }, 'Antrean persetujuan booking berhasil dimuat');
  });

  router.post('/admin/booking-requests/:id/review', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const reqItem = (db.bookingRequests || []).find((r) => r.id === Number(req.params.id));
    if (!reqItem) return fail(res, 'Pengajuan booking tidak ditemukan', 404);
    if (reqItem.status !== 'PENDING_ADMIN_REVIEW') {
      return fail(res, 'Pengajuan ini sudah ditinjau sebelumnya.', 422);
    }
    const decision = req.body?.decision === 'approve' ? 'approve' : 'reject';
    const now = new Date().toISOString();
    reqItem.admin_note = String(req.body?.admin_note || '').trim();
    reqItem.approved_by_admin_id = req.user.id;
    reqItem.admin_reviewed_at = now;
    reqItem.updated_at = now;

    if (decision === 'reject') {
      reqItem.status = 'REJECTED_BY_ADMIN';
      releaseBookingEscrow(db, ensureWalletsForUser, nextId, reqItem, 'Ditolak oleh Admin');
      return ok(res, hydrateBookingRequest(db, reqItem), 'Pengajuan ditolak dan saldo escrow dikembalikan ke siswa.');
    }

    const mentorId = Number(req.body?.mentor_id || reqItem.mentor_id);
    if (!mentorId) return fail(res, 'Pilih mentor terlebih dahulu sebelum menyetujui.', 422);
    const approvedStudentFee = Number(req.body?.student_fee ?? reqItem.student_offered_fee);
    const mentorFee = Number(req.body?.mentor_fee ?? Math.round(approvedStudentFee * 0.85));

    reqItem.mentor_id = mentorId;
    reqItem.admin_approved_student_fee = approvedStudentFee;
    reqItem.mentor_fee = mentorFee;
    reqItem.platform_margin = approvedStudentFee - mentorFee;
    reqItem.status = 'PENDING_MENTOR_CONFIRMATION';

    return ok(res, hydrateBookingRequest(db, reqItem), 'Pengajuan disetujui Admin dan diteruskan ke Mentor.');
  });

  router.post('/admin/program-accesses/grant', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const now = new Date().toISOString();
    const access = {
      id: nextId(db.programAccesses),
      user_id: Number(req.body?.user_id),
      program_id: Number(req.body?.program_id),
      program_batch_id: req.body?.program_batch_id ? Number(req.body.program_batch_id) : null,
      status: 'ACTIVE',
      source_type: 'ADMIN_GRANT',
      starts_at: req.body?.starts_at || now,
      ends_at: req.body?.ends_at || new Date(Date.now() + 90 * 86400000).toISOString(),
      activated_at: now,
      completed_at: null,
      archived_at: null,
      last_accessed_at: null,
      overall_payment_status: 'REGULAR_ACCESS',
    };
    db.programAccesses.unshift(access);
    return ok(res, access, 'Akses program diberikan', 201);
  });
  router.post('/admin/program-accesses/:id/:action', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const a = db.programAccesses.find((x) => x.id === Number(req.params.id));
    if (!a) return fail(res, 'Akses tidak ditemukan', 404);
    const act = req.params.action;
    if (act === 'activate' || act === 'restore') a.status = 'ACTIVE';
    else if (act === 'suspend') a.status = 'SUSPENDED';
    else if (act === 'revoke') a.status = 'REVOKED';
    else if (act === 'extend' && req.body?.ends_at) a.ends_at = req.body.ends_at;
    return ok(res, a, `Status akses diperbarui (${act})`);
  });

  // ---- Certificates ----
  router.get('/admin/certificates/templates', auth.requireAuth, auth.requireAdmin, (_req, res) => {
    return ok(res, db.certificateTemplates, 'Certificate templates retrieved');
  });
  router.post('/admin/certificates/templates', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const tpl = { id: nextId(db.certificateTemplates), is_active: true, created_at: new Date().toISOString(), ...req.body };
    db.certificateTemplates.unshift(tpl);
    return ok(res, tpl, 'Template dibuat', 201);
  });
  router.put('/admin/certificates/templates/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const tpl = db.certificateTemplates.find((t) => t.id === Number(req.params.id));
    if (!tpl) return fail(res, 'Template tidak ditemukan', 404);
    safePatch(tpl, req.body, { id: tpl.id });
    return ok(res, tpl, 'Template diperbarui');
  });
  router.delete('/admin/certificates/templates/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const idx = db.certificateTemplates.findIndex((t) => t.id === Number(req.params.id));
    if (idx >= 0) db.certificateTemplates.splice(idx, 1);
    return ok(res, null, 'Template dihapus');
  });
  router.get('/admin/certificates', auth.requireAuth, auth.requireAdmin, (_req, res) => {
    return ok(res, db.certificates, 'Certificates retrieved');
  });
  router.post('/admin/certificates/issue-manual', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const access = db.programAccesses.find((a) => a.id === Number(req.body?.program_access_id));
    const u = db.users.find((x) => x.id === access?.user_id);
    const p = db.programs.find((x) => x.id === access?.program_id);
    const id = nextId(db.certificates);
    const cert = {
      id,
      certificate_number: `CERT-ARK-2026-${String(id + 90).padStart(3, '0')}`,
      program_access_id: access?.id || 0,
      certificate_template_id: Number(req.body?.certificate_template_id || 1),
      user_id: u?.id || 0,
      program_id: p?.id || 0,
      branch_id: u?.branch_id || 1,
      student_name: u?.name || 'Siswa',
      program_name: p?.name || 'Program',
      batch_name: 'Reguler',
      approval_status: 'approved',
      status: 'issued',
      issued_at: new Date().toISOString(),
      revoked_at: null,
      notes: req.body?.notes || 'Diterbitkan manual oleh admin.',
    };
    db.certificates.unshift(cert);
    if (cert.user_id) {
      recordAchievementLog(db, {
        user_id: cert.user_id,
        event_type: 'certificate_issued',
        title: `Meraih Sertifikat ${cert.program_name}`,
        description: `No. Seri ${cert.certificate_number} telah diterbitkan dan terverifikasi resmi.`,
        exp_delta: 0,
        point_delta: 0,
        reference_type: 'certificate',
        reference_id: cert.id,
      });
    }
    return ok(res, cert, 'Sertifikat berhasil diterbitkan', 201);
  });
  router.post('/admin/certificates/:id/approve', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const c = db.certificates.find((x) => x.id === Number(req.params.id));
    if (!c) return fail(res, 'Sertifikat tidak ditemukan', 404);
    c.approval_status = 'approved'; c.status = 'issued'; c.revoked_at = null;
    if (c.user_id) {
      recordAchievementLog(db, {
        user_id: c.user_id,
        event_type: 'certificate_issued',
        title: `Meraih Sertifikat ${c.program_name}`,
        description: `No. Seri ${c.certificate_number} telah disetujui dan dapat diverifikasi publik.`,
        exp_delta: 0,
        point_delta: 0,
        reference_type: 'certificate',
        reference_id: c.id,
      });
    }
    return ok(res, c, 'Sertifikat disetujui');
  });
  router.post('/admin/certificates/:id/revoke', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const c = db.certificates.find((x) => x.id === Number(req.params.id));
    if (!c) return fail(res, 'Sertifikat tidak ditemukan', 404);
    c.status = 'revoked'; c.revoked_at = new Date().toISOString(); c.notes = req.body?.reason || c.notes;
    return ok(res, c, 'Sertifikat dicabut');
  });
  router.post('/admin/certificates/:id/restore', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const c = db.certificates.find((x) => x.id === Number(req.params.id));
    if (!c) return fail(res, 'Sertifikat tidak ditemukan', 404);
    c.status = 'issued'; c.revoked_at = null;
    return ok(res, c, 'Sertifikat dipulihkan');
  });

  // ---- Physical Rooms ----
  router.get('/admin/physical-rooms', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, db.physicalRooms, 'Physical rooms retrieved'));
  router.post('/admin/physical-rooms', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const r = { id: nextId(db.physicalRooms), is_active: true, created_at: new Date().toISOString(), ...req.body };
    db.physicalRooms.push(r);
    return ok(res, r, 'Ruang kelas dibuat', 201);
  });
  router.put('/admin/physical-rooms/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const r = db.physicalRooms.find((x) => x.id === Number(req.params.id));
    if (!r) return fail(res, 'Ruang tidak ditemukan', 404);
    safePatch(r, req.body, { id: r.id });
    return ok(res, r, 'Ruang kelas diperbarui');
  });
  router.delete('/admin/physical-rooms/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const idx = db.physicalRooms.findIndex((x) => x.id === Number(req.params.id));
    if (idx >= 0) db.physicalRooms.splice(idx, 1);
    return ok(res, null, 'Ruang kelas dihapus');
  });

  // ---- Learning & Curriculum ----
  router.get('/learning/mentors', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, db.mentors, 'Mentors retrieved'));
  router.get('/learning/mentor-candidates', auth.requireAuth, auth.requireAdmin, (_req, res) => {
    return ok(res, db.users.filter((u) => u.row_status !== -1).map((u) => sanitizeAdminUser(u, db)), 'Candidates');
  });
  router.delete('/learning/mentors/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const idx = db.mentors.findIndex((m) => m.id === Number(req.params.id));
    if (idx >= 0) db.mentors.splice(idx, 1);
    return ok(res, null, 'Mentor dihapus');
  });

  router.get('/learning/available-times', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, db.availableTimes, 'Available times retrieved'));
  router.post('/learning/available-times/bulk-generate', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const slot = { id: nextId(db.availableTimes), mentor_id: req.body?.mentor_id || 1, branch_id: req.body?.branch_id || 1, learning_topic: req.body?.learning_topic || 'Umum', date: req.body?.start_date || new Date().toISOString().slice(0, 10), start_time: req.body?.start_time || '16:00', end_time: req.body?.end_time || '17:30', slot_status: req.body?.slot_status || 'available', location: req.body?.location || 'Ruang Online' };
    db.availableTimes.push(slot);
    return ok(res, [slot], 'Jadwal ketersediaan berhasil digenerate', 201);
  });
  router.patch('/learning/available-times/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const s = db.availableTimes.find((x) => x.id === Number(req.params.id));
    if (!s) return fail(res, 'Slot tidak ditemukan', 404);
    safePatch(s, req.body, { id: s.id });
    return ok(res, s, 'Slot diperbarui');
  });
  router.delete('/learning/available-times/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const idx = db.availableTimes.findIndex((x) => x.id === Number(req.params.id));
    if (idx >= 0) db.availableTimes.splice(idx, 1);
    return ok(res, null, 'Slot dihapus');
  });

  router.get('/learning/components/schedules', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, db.scheduleComponents, 'Schedules retrieved'));
  router.get('/learning/components/schedules/:id', auth.requireAuth, auth.requireAdmin, (req, res) => ok(res, db.scheduleComponents.find((x) => x.id === Number(req.params.id)) || null, 'Schedule'));
  router.post('/learning/components/schedules', auth.requireAuth, auth.requireAdmin, (req, res) => { const s = { id: nextId(db.scheduleComponents), ...req.body }; db.scheduleComponents.push(s); return ok(res, s, 'Schedule created', 201); });
  router.put('/learning/components/schedules/:id', auth.requireAuth, auth.requireAdmin, (req, res) => { const s = db.scheduleComponents.find((x) => x.id === Number(req.params.id)); if (s) safePatch(s, req.body, { id: s.id }); return ok(res, s, 'Schedule updated'); });
  router.delete('/learning/components/schedules/:id', auth.requireAuth, auth.requireAdmin, (req, res) => { const i = db.scheduleComponents.findIndex((x) => x.id === Number(req.params.id)); if (i >= 0) db.scheduleComponents.splice(i, 1); return ok(res, null, 'Schedule deleted'); });

  router.get('/learning/class-sessions', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, db.sessions, 'Class sessions retrieved'));
  router.post('/learning/class-sessions', auth.requireAuth, auth.requireAdmin, (req, res) => { const s = { id: nextId(db.sessions), status: 'SCHEDULED', ...req.body }; db.sessions.push(s); return ok(res, s, 'Class session created', 201); });
  router.post('/learning/sessions/:id/start', auth.requireAuth, auth.requireAdmin, (req, res) => { const s = db.sessions.find((x) => x.id === Number(req.params.id)); if (s) s.status = 'ONGOING'; return ok(res, s, 'Sesi dimulai'); });
  router.post('/learning/sessions/:id/check-in', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, { checked_in: true }, 'Check-in berhasil'));
  router.post('/learning/sessions/:id/reschedule', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, { rescheduled: true }, 'Sesi dijadwalkan ulang'));
  router.post('/learning/sessions/:id/override-attendance', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, { overridden: true }, 'Kehadiran diperbarui'));
  router.post('/learning/sessions/:id/documentation', auth.requireAuth, auth.requireAdmin, upload.any(), (_req, res) => ok(res, { uploaded: true }, 'Dokumentasi diunggah'));
  router.post('/learning/sessions/:id/feedback', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const ev = { id: nextId(db.scheduleEvaluations), session_id: Number(req.params.id), ...req.body, status: 'reviewed', created_at: new Date().toISOString() };
    db.scheduleEvaluations.unshift(ev);
    return ok(res, ev, 'Feedback disimpan');
  });

  router.get('/learning/schedule-evaluations', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, db.scheduleEvaluations, 'Evaluations retrieved'));

  router.get('/learning/components/links', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, db.externalLinks, 'External links retrieved'));
  router.post('/learning/components/links', auth.requireAuth, auth.requireAdmin, (req, res) => { const l = { id: nextId(db.externalLinks), ...req.body }; db.externalLinks.push(l); return ok(res, l, 'Link dibuat', 201); });
  router.put('/learning/components/links/:id', auth.requireAuth, auth.requireAdmin, (req, res) => { const l = db.externalLinks.find((x) => x.id === Number(req.params.id)); if (l) safePatch(l, req.body, { id: l.id }); return ok(res, l, 'Link diperbarui'); });
  router.delete('/learning/components/links/:id', auth.requireAuth, auth.requireAdmin, (req, res) => { const i = db.externalLinks.findIndex((x) => x.id === Number(req.params.id)); if (i >= 0) db.externalLinks.splice(i, 1); return ok(res, null, 'Link dihapus'); });

  router.delete('/learning/mentors/:mentorId/schedules/:scheduleId', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, null, 'Jadwal mentor dihapus'));

  router.get('/learning/programs/:programId/curriculum', auth.requireAuth, auth.requireAdmin, (req, res) => {
    return ok(res, db.modules.filter((m) => m.program_id === Number(req.params.programId)), 'Curriculum retrieved');
  });
  router.post('/learning/programs/:programId/modules', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const mod = { id: nextId(db.modules), program_id: Number(req.params.programId), title: req.body?.title || 'Modul Baru', description: req.body?.description || null, order: Number(req.body?.order) || 1, is_published: Boolean(req.body?.is_published), lessons: [] };
    db.modules.push(mod);
    return ok(res, mod, 'Modul dibuat', 201);
  });
  router.put('/learning/modules/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const mod = db.modules.find((m) => m.id === Number(req.params.id));
    if (!mod) return fail(res, 'Modul tidak ditemukan', 404);
    safePatch(mod, req.body, { id: mod.id });
    return ok(res, mod, 'Modul diperbarui');
  });
  router.delete('/learning/modules/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const idx = db.modules.findIndex((m) => m.id === Number(req.params.id));
    if (idx >= 0) db.modules.splice(idx, 1);
    return ok(res, null, 'Modul dihapus');
  });
  router.post('/learning/modules/:moduleId/lessons', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const mod = db.modules.find((m) => m.id === Number(req.params.moduleId));
    if (!mod) return fail(res, 'Modul tidak ditemukan', 404);
    const lesson = { id: Math.floor(Date.now() / 1000) + mod.lessons.length, slug: slugify(req.body?.title), content_kind: 'INFORMATION', duration_minutes: 20, order: mod.lessons.length + 1, is_published: true, is_preview: false, media_asset: null, ...req.body };
    mod.lessons.push(lesson);
    return ok(res, lesson, 'Lesson dibuat', 201);
  });
  router.put('/learning/lessons/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    for (const m of db.modules) {
      const l = m.lessons.find((x) => x.id === Number(req.params.id));
      if (l) { safePatch(l, req.body, { id: l.id }); return ok(res, l, 'Lesson diperbarui'); }
    }
    return fail(res, 'Lesson tidak ditemukan', 404);
  });
  router.delete('/learning/lessons/:id', auth.requireAuth, auth.requireAdmin, (req, res) => {
    for (const m of db.modules) {
      const idx = m.lessons.findIndex((x) => x.id === Number(req.params.id));
      if (idx >= 0) { m.lessons.splice(idx, 1); break; }
    }
    return ok(res, null, 'Lesson dihapus');
  });

  // ---- CMS ----
  router.get('/cms/posts', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, db.cmsPosts, 'Posts retrieved'));
  router.post('/cms/posts', auth.requireAuth, auth.requireAdmin, (req, res) => { const p = { id: nextId(db.cmsPosts), slug: slugify(req.body?.title), author_id: req.user.id, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...req.body }; db.cmsPosts.unshift(p); return ok(res, p, 'Post dibuat', 201); });
  router.put('/cms/posts/:id', auth.requireAuth, auth.requireAdmin, (req, res) => { const p = db.cmsPosts.find((x) => x.id === Number(req.params.id)); if (!p) return fail(res, 'Post tidak ditemukan', 404); safePatch(p, req.body, { id: p.id, updated_at: new Date().toISOString() }); return ok(res, p, 'Post diperbarui'); });
  router.delete('/cms/posts/:id', auth.requireAuth, auth.requireAdmin, (req, res) => { const i = db.cmsPosts.findIndex((x) => x.id === Number(req.params.id)); if (i >= 0) db.cmsPosts.splice(i, 1); return ok(res, null, 'Post dihapus'); });

  router.get('/cms/pages', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, db.cmsPages, 'Pages retrieved'));
  router.post('/cms/pages', auth.requireAuth, auth.requireAdmin, (req, res) => { const p = { id: nextId(db.cmsPages), slug: slugify(req.body?.title), created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...req.body }; db.cmsPages.unshift(p); return ok(res, p, 'Halaman dibuat', 201); });
  router.put('/cms/pages/:id', auth.requireAuth, auth.requireAdmin, (req, res) => { const p = db.cmsPages.find((x) => x.id === Number(req.params.id)); if (!p) return fail(res, 'Halaman tidak ditemukan', 404); safePatch(p, req.body, { id: p.id, updated_at: new Date().toISOString() }); return ok(res, p, 'Halaman diperbarui'); });
  router.delete('/cms/pages/:id', auth.requireAuth, auth.requireAdmin, (req, res) => { const i = db.cmsPages.findIndex((x) => x.id === Number(req.params.id)); if (i >= 0) db.cmsPages.splice(i, 1); return ok(res, null, 'Halaman dihapus'); });

  // ---- CBT Assessment Admin ----
  router.get('/assessment/contexts', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, db.assessmentContexts, 'Contexts retrieved'));
  router.get('/assessment/contexts/:id', auth.requireAuth, auth.requireAdmin, (req, res) => ok(res, db.assessmentContexts.find((c) => c.id === Number(req.params.id)) || null, 'Context'));
  router.post('/assessment/contexts', auth.requireAuth, auth.requireAdmin, (req, res) => { const c = { id: nextId(db.assessmentContexts), created_at: new Date().toISOString(), ...req.body }; db.assessmentContexts.unshift(c); return ok(res, c, 'Context dibuat', 201); });
  router.put('/assessment/contexts/:id', auth.requireAuth, auth.requireAdmin, (req, res) => { const c = db.assessmentContexts.find((x) => x.id === Number(req.params.id)); if (c) safePatch(c, req.body, { id: c.id }); return ok(res, c, 'Context diperbarui'); });
  router.delete('/assessment/contexts/:id', auth.requireAuth, auth.requireAdmin, (req, res) => { const i = db.assessmentContexts.findIndex((x) => x.id === Number(req.params.id)); if (i >= 0) db.assessmentContexts.splice(i, 1); return ok(res, null, 'Context dihapus'); });

  router.get('/assessment/questions', auth.requireAuth, auth.requireAdmin, (req, res) => {
    let list = [...db.questions];
    if (req.query.type) list = list.filter((q) => q.type === req.query.type);
    if (req.query.difficulty) list = list.filter((q) => q.difficulty === req.query.difficulty);
    if (req.query.status) list = list.filter((q) => q.status === req.query.status);
    if (req.query.search) {
      const s = String(req.query.search).toLowerCase();
      list = list.filter((q) => q.stem.toLowerCase().includes(s));
    }
    return ok(res, list, 'Questions retrieved');
  });
  router.get('/assessment/questions/:id', auth.requireAuth, auth.requireAdmin, (req, res) => ok(res, db.questions.find((q) => q.id === Number(req.params.id)) || null, 'Question'));
  router.post('/assessment/questions', auth.requireAuth, auth.requireAdmin, (req, res) => { const q = { id: nextId(db.questions), status: 'draft', points_rewarded: 0, created_by: req.user.id, created_at: new Date().toISOString(), ...req.body }; db.questions.unshift(q); return ok(res, q, 'Soal dibuat', 201); });
  router.put('/assessment/questions/:id', auth.requireAuth, auth.requireAdmin, (req, res) => { const q = db.questions.find((x) => x.id === Number(req.params.id)); if (q) safePatch(q, req.body, { id: q.id }); return ok(res, q, 'Soal diperbarui'); });
  router.delete('/assessment/questions/:id', auth.requireAuth, auth.requireAdmin, (req, res) => { const i = db.questions.findIndex((x) => x.id === Number(req.params.id)); if (i >= 0) db.questions.splice(i, 1); return ok(res, null, 'Soal dihapus'); });
  router.post('/assessment/questions/:id/submit-review', auth.requireAuth, auth.requireAdmin, (req, res) => { const q = db.questions.find((x) => x.id === Number(req.params.id)); if (q) q.status = 'pending_review'; return ok(res, q, 'Diajukan untuk review'); });
  router.post('/assessment/questions/:id/approve', auth.requireAuth, auth.requireAdmin, (req, res) => { const q = db.questions.find((x) => x.id === Number(req.params.id)); if (q) { q.status = 'approved'; q.points_rewarded = req.body?.points_rewarded ?? 10; } return ok(res, q, 'Soal disetujui'); });
  router.post('/assessment/questions/:id/reject', auth.requireAuth, auth.requireAdmin, (req, res) => { const q = db.questions.find((x) => x.id === Number(req.params.id)); if (q) { q.status = 'rejected'; q.review_notes = req.body?.review_notes; } return ok(res, q, 'Soal ditolak'); });
  router.post('/assessment/questions/bulk-review', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const ids = Array.isArray(req.body?.question_ids) ? req.body.question_ids.map(Number) : [];
    const action = req.body?.action;
    db.questions.forEach((q) => { if (ids.includes(q.id)) q.status = action === 'approve' ? 'approved' : 'rejected'; });
    return ok(res, { updated: ids.length }, 'Bulk review selesai');
  });

  router.get('/assessment/blueprints', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, db.examPackages, 'Blueprints retrieved'));
  router.get('/assessment/blueprints/:id', auth.requireAuth, auth.requireAdmin, (req, res) => ok(res, db.examPackages.find((p) => p.id === Number(req.params.id)) || null, 'Blueprint'));
  router.post('/assessment/blueprints', auth.requireAuth, auth.requireAdmin, (req, res) => { const p = { id: nextId(db.examPackages), question_ids: [], created_at: new Date().toISOString(), ...req.body }; db.examPackages.unshift(p); return ok(res, p, 'Blueprint dibuat', 201); });
  router.put('/assessment/blueprints/:id', auth.requireAuth, auth.requireAdmin, (req, res) => { const p = db.examPackages.find((x) => x.id === Number(req.params.id)); if (p) safePatch(p, req.body, { id: p.id }); return ok(res, p, 'Blueprint diperbarui'); });
  router.delete('/assessment/blueprints/:id', auth.requireAuth, auth.requireAdmin, (req, res) => { const i = db.examPackages.findIndex((x) => x.id === Number(req.params.id)); if (i >= 0) db.examPackages.splice(i, 1); return ok(res, null, 'Blueprint dihapus'); });

  // Live Proctoring
  router.get('/assessment/proctor/live', auth.requireAuth, auth.requireAdmin, (req, res) => {
    let list = db.examAttempts.map((a) => {
      const pkg = db.examPackages.find((p) => p.id === a.package_id);
      const u = db.users.find((x) => x.id === a.user_id);
      return {
        ...a,
        session: {
          package: pkg ? { id: pkg.id, name: pkg.name, visual_mode: pkg.visual_mode, duration_minutes: pkg.duration_minutes } : undefined,
          user: u ? { id: u.id, name: u.name, email: u.email } : undefined,
        },
      };
    });
    if (req.query.package_id) list = list.filter((a) => a.package_id === Number(req.query.package_id));
    if (req.query.status) list = list.filter((a) => a.proctor_status === req.query.status);
    return ok(res, list, 'Live attempts retrieved');
  });
  router.get('/assessment/proctor/tokens/active', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, db.proctorTokens, 'Active tokens'));
  router.post('/assessment/proctor/tokens/generate', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const pkg = db.examPackages.find((p) => p.id === Number(req.body?.package_id));
    const code = `ARK-${crypto.randomInt(1000, 9999)}`;
    const ttl = Number(req.body?.ttl_minutes) || 30;
    const tok = { id: nextId(db.proctorTokens), package_id: pkg?.id || 1, session_id: req.body?.session_id || null, token_code: code, expires_at: new Date(Date.now() + ttl * 60000).toISOString(), package: pkg ? { id: pkg.id, name: pkg.name } : undefined };
    db.proctorTokens.unshift(tok);
    return ok(res, tok, 'Token ujian berhasil dibuat', 201);
  });
  router.post('/assessment/proctor/attempts/:id/action', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const a = db.examAttempts.find((x) => x.id === Number(req.params.id));
    if (!a) return fail(res, 'Attempt tidak ditemukan', 404);
    const action = req.body?.action;
    if (action === 'warn') a.proctor_status = 'warned';
    else if (action === 'pause') a.proctor_status = 'paused';
    else if (action === 'resume' || action === 'reset') a.proctor_status = 'active';
    else if (action === 'disqualify') a.proctor_status = 'disqualified';
    else if (action === 'force_submit') { a.proctor_status = 'completed'; a.submitted_at = new Date().toISOString(); a.score_total = a.score_total ?? 70; }
    return ok(res, a, `Aksi ${action} diterapkan`);
  });
  router.get('/assessment/proctor/incidents', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, db.proctorIncidents, 'Incidents retrieved'));

  // Analysis & Results
  router.get('/assessment/analysis/:packageId', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const pkgId = Number(req.params.packageId);
    const pkg = db.examPackages.find((p) => p.id === pkgId);
    const items = (pkg?.question_ids || []).map((qid, idx) => {
      const q = db.questions.find((x) => x.id === qid);
      return {
        question_id: qid,
        question_number: idx + 1,
        stem: q?.stem || '',
        difficulty_index: 0.45 + (idx % 4) * 0.1,
        discrimination_index: 0.32 + (idx % 3) * 0.08,
        correct_rate: 55 + (idx % 4) * 8,
        is_dropped: Boolean(db.droppedQuestions[`${pkgId}:${qid}`]),
      };
    });
    return ok(res, { package: pkg, items, calculated_at: new Date().toISOString() }, 'Item analysis retrieved');
  });
  router.post('/assessment/analysis/:packageId/calculate', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, { recalculated: true }, 'Analisis butir soal diperbarui'));
  router.post('/assessment/analysis/:packageId/drop-question', auth.requireAuth, auth.requireAdmin, (req, res) => {
    db.droppedQuestions[`${req.params.packageId}:${req.body?.question_id}`] = true;
    return ok(res, { dropped: true }, 'Butir soal dianulir');
  });
  router.get('/assessment/results/:packageId', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const pkgId = Number(req.params.packageId);
    const rows = db.examAttempts
      .filter((a) => a.package_id === pkgId)
      .map((a) => {
        const u = db.users.find((x) => x.id === a.user_id);
        return {
          attempt_id: a.id,
          user_id: a.user_id,
          student_name: u?.name || 'Siswa',
          student_email: u?.email || '',
          score_total: a.score_total ?? 0,
          passed: a.passed,
          proctor_status: a.proctor_status,
          submitted_at: a.submitted_at,
        };
      });
    return ok(res, rows, 'Results retrieved');
  });
  router.get('/assessment/results/:packageId/export-csv', auth.optionalAuth, (req, res) => {
    const pkgId = Number(req.params.packageId);
    const header = ['Attempt ID', 'Nama Siswa', 'Email', 'Skor', 'Status', 'Waktu Submit'].map(csvCell).join(',');
    const lines = db.examAttempts
      .filter((a) => a.package_id === pkgId)
      .map((a) => {
        const u = db.users.find((x) => x.id === a.user_id);
        return [a.id, u?.name || 'Siswa', u?.email || '', a.score_total ?? 0, a.proctor_status, a.submitted_at || '-'].map(csvCell).join(',');
      });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="hasil-asesmen-${pkgId}.csv"`);
    return res.send([header, ...lines].join('\n'));
  });

  // Assessment Sessions
  router.get('/assessment/sessions', auth.requireAuth, auth.requireAdmin, (_req, res) => ok(res, db.assessmentSessions, 'Sessions retrieved'));
  router.get('/assessment/sessions/:id', auth.requireAuth, auth.requireAdmin, (req, res) => ok(res, db.assessmentSessions.find((s) => s.id === Number(req.params.id)) || null, 'Session'));
  router.post('/assessment/sessions', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const s = { id: nextId(db.assessmentSessions), proctors: [], roster: [], status: 'scheduled', token_code: `ARK-${crypto.randomInt(1000, 9999)}`, created_at: new Date().toISOString(), ...req.body };
    db.assessmentSessions.unshift(s);
    return ok(res, s, 'Sesi ujian dibuat', 201);
  });
  router.put('/assessment/sessions/:id', auth.requireAuth, auth.requireAdmin, (req, res) => { const s = db.assessmentSessions.find((x) => x.id === Number(req.params.id)); if (s) safePatch(s, req.body, { id: s.id }); return ok(res, s, 'Sesi diperbarui'); });
  router.delete('/assessment/sessions/:id', auth.requireAuth, auth.requireAdmin, (req, res) => { const i = db.assessmentSessions.findIndex((x) => x.id === Number(req.params.id)); if (i >= 0) db.assessmentSessions.splice(i, 1); return ok(res, null, 'Sesi dihapus'); });
  router.post('/assessment/sessions/:id/proctors', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const s = db.assessmentSessions.find((x) => x.id === Number(req.params.id));
    if (!s) return fail(res, 'Sesi tidak ditemukan', 404);
    const u = db.users.find((x) => x.id === Number(req.body?.user_id));
    const p = { id: nextId(s.proctors), user_id: Number(req.body?.user_id), user_name: u?.name || 'Pengawas', role: req.body?.role || 'proctor', assigned_notes: req.body?.assigned_notes || '' };
    s.proctors.push(p);
    return ok(res, p, 'Pengawas ditambahkan');
  });
  router.delete('/assessment/sessions/:id/proctors/:assignmentId', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const s = db.assessmentSessions.find((x) => x.id === Number(req.params.id));
    if (s) s.proctors = s.proctors.filter((p) => p.id !== Number(req.params.assignmentId));
    return ok(res, null, 'Pengawas dihapus');
  });
  router.post('/assessment/sessions/:id/roster/bulk-assign', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const s = db.assessmentSessions.find((x) => x.id === Number(req.params.id));
    if (!s) return fail(res, 'Sesi tidak ditemukan', 404);
    const students = db.users.filter((u) => u.roles.includes('student'));
    students.forEach((st) => {
      if (!s.roster.some((r) => r.user_id === st.id)) {
        s.roster.push({ id: nextId(s.roster), user_id: st.id, user_name: st.name, user_email: st.email, attendance_status: 'registered', checked_in_at: null });
      }
    });
    return ok(res, s.roster, 'Roster berhasil ditambahkan');
  });
  router.get('/assessment/sessions/:id/roster', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const s = db.assessmentSessions.find((x) => x.id === Number(req.params.id));
    return ok(res, s?.roster || [], 'Roster retrieved');
  });
  router.post('/assessment/sessions/:id/token/generate', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const s = db.assessmentSessions.find((x) => x.id === Number(req.params.id));
    if (!s) return fail(res, 'Sesi tidak ditemukan', 404);
    s.token_code = `ARK-${crypto.randomInt(1000, 9999)}`;
    s.token_expires_at = new Date(Date.now() + 60 * 60000).toISOString();
    return ok(res, { token_code: s.token_code, expires_at: s.token_expires_at }, 'Token sesi diperbarui');
  });
  router.post('/assessment/sessions/:id/check-in', auth.requireAuth, (req, res) => {
    const s = db.assessmentSessions.find((x) => x.id === Number(req.params.id));
    if (!s) return fail(res, 'Sesi tidak ditemukan', 404);
    if (String(req.body?.token || '').toUpperCase() !== String(s.token_code || '').toUpperCase()) {
      return fail(res, 'Token sesi tidak valid.', 422);
    }
    return ok(res, { checked_in: true }, 'Check-in sesi berhasil');
  });
  router.get('/assessment/sessions/:id/berita-acara', auth.optionalAuth, (req, res) => {
    const s = db.assessmentSessions.find((x) => x.id === Number(req.params.id));
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.send(`BERITA ACARA PELAKSANAAN UJIAN\nSesi: ${s?.title || req.params.id}\nToken: ${s?.token_code || '-'}\nPeserta Terdaftar: ${s?.roster?.length || 0}\n`);
  });
  router.get('/assessment/sessions/:id/kartu-peserta/:userId', auth.optionalAuth, (req, res) => {
    const s = db.assessmentSessions.find((x) => x.id === Number(req.params.id));
    const u = db.users.find((x) => x.id === Number(req.params.userId));
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.send(`KARTU PESERTA UJIAN ARKANIN\nNama: ${u?.name || req.params.userId}\nSesi: ${s?.title || req.params.id}\nRuang: ${s?.room_name || '-'}\n`);
  });

  // ---- Payment Methods & Duitku Gateway Toggle (Admin) ----
  router.get('/admin/payment-methods', auth.requireAuth, auth.requireAdmin, (_req, res) => {
    return ok(
      res,
      {
        settings: db.paymentGatewaySettings || { manual_enabled: true, duitku_enabled: true, duitku_mode: 'sandbox' },
        methods: db.paymentMethods || [],
      },
      'Pengaturan metode pembayaran dimuat'
    );
  });
  router.patch('/admin/payment-methods/:code', auth.requireAuth, auth.requireAdmin, (req, res) => {
    const method = (db.paymentMethods || []).find((m) => m.code === req.params.code);
    if (!method) return fail(res, 'Metode pembayaran tidak ditemukan.', 404);
    if (typeof req.body?.enabled === 'boolean') method.enabled = req.body.enabled;
    if (req.body?.fee !== undefined) method.fee = Math.max(0, Number(req.body.fee) || 0);
    return ok(res, method, `Status ${method.name} diperbarui.`);
  });
  router.patch('/admin/payment-gateway/duitku', auth.requireAuth, auth.requireAdmin, (req, res) => {
    if (!db.paymentGatewaySettings) {
      db.paymentGatewaySettings = { manual_enabled: true, duitku_enabled: true, duitku_mode: 'sandbox' };
    }
    if (typeof req.body?.duitku_enabled === 'boolean') {
      db.paymentGatewaySettings.duitku_enabled = req.body.duitku_enabled;
    }
    if (typeof req.body?.manual_enabled === 'boolean') {
      db.paymentGatewaySettings.manual_enabled = req.body.manual_enabled;
    }
    return ok(res, db.paymentGatewaySettings, 'Pengaturan payment gateway diperbarui.');
  });

  // Note: suppress unused import warning
  void userIsSuperAdmin;
  return router;
}
