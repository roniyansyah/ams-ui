import express from 'express';
import crypto from 'node:crypto';
import {
  createSessionToken,
  fail,
  hashSecret,
  hashToken,
  ok,
  sanitizeUser,
  userIsAdmin,
  verifySecret,
} from '../auth.mjs';
import { ensurePointAccount, ensureWalletsForUser, nextId } from '../db.mjs';

export function createAuthRouter(db, auth, upload) {
  const router = express.Router();

  // POST /auth/login
  router.post('/auth/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return fail(res, 'Email dan password wajib diisi.', 422, {
        email: !email ? ['Email wajib diisi.'] : [],
        password: !password ? ['Password wajib diisi.'] : [],
      });
    }

    const user = db.users.find(
      (u) => u.email.toLowerCase() === email && u.row_status !== -1
    );
    if (!user || !verifySecret(password, user.password_hash)) {
      return fail(res, 'Email atau password tidak sesuai.', 401);
    }

    const nowIso = new Date().toISOString();
    user.last_login_at = nowIso;

    const { token, tokenHash, expiresAt } = createSessionToken(user.id, 24);
    db.tokens.push({
      id: nextId(db.tokens),
      user_id: user.id,
      token_hash: tokenHash,
      expires_at: expiresAt,
      revoked_at: null,
      created_at: nowIso,
    });

    ensureWalletsForUser(db, user.id);
    ensurePointAccount(db, user.id);

    return ok(
      res,
      {
        user: sanitizeUser(user, db),
        token,
        expires_at: expiresAt,
      },
      'Login berhasil'
    );
  });

  // POST /auth/register
  router.post('/auth/register', (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const passwordConfirmation = String(req.body?.password_confirmation || '');

    const errors = {};
    if (name.length < 3) errors.name = ['Nama minimal 3 karakter.'];
    if (!email || !email.includes('@')) errors.email = ['Email tidak valid.'];
    if (password.length < 8) errors.password = ['Password minimal 8 karakter.'];
    if (password !== passwordConfirmation) {
      errors.password_confirmation = ['Konfirmasi password tidak sesuai.'];
    }
    if (db.users.some((u) => u.email.toLowerCase() === email && u.row_status !== -1)) {
      errors.email = ['Email sudah terdaftar.'];
    }
    if (Object.keys(errors).length > 0) {
      return fail(res, 'Validasi gagal.', 422, errors);
    }

    const now = new Date().toISOString();
    const newUser = {
      id: nextId(db.users),
      name,
      email,
      phone: '',
      branch_id: 1,
      roles: ['member'],
      permissions: ['view_profile', 'edit_profile'],
      status: 'active',
      is_verified: false,
      profile_verified_at: null,
      last_login_at: now,
      password_hash: hashSecret(password),
      pin_hash: null,
      pin_failed_attempts: 0,
      pin_locked_until: null,
      email_verified_at: null,
      profile_image_url: null,
      avatar_url: null,
      row_status: 1,
      deleted_at: null,
      created_at: now,
      updated_at: now,
    };
    db.users.push(newUser);
    ensureWalletsForUser(db, newUser.id);
    ensurePointAccount(db, newUser.id);

    const { token, tokenHash, expiresAt } = createSessionToken(newUser.id, 24);
    db.tokens.push({
      id: nextId(db.tokens),
      user_id: newUser.id,
      token_hash: tokenHash,
      expires_at: expiresAt,
      revoked_at: null,
      created_at: now,
    });

    return ok(
      res,
      {
        user: sanitizeUser(newUser, db),
        token,
        expires_at: expiresAt,
      },
      'Registrasi berhasil',
      201
    );
  });

  // GET /auth/google (simulated redirect notice)
  router.get('/auth/google', (_req, res) => {
    return fail(
      res,
      'Login Google OAuth belum dikonfigurasi pada mode simulasi backend lokal. Silakan login menggunakan email & password akun seeded.',
      501
    );
  });

  // POST /auth/logout (idempotent: revokes active session if present, succeeds even with stale/expired token)
  router.post('/auth/logout', auth.optionalAuth, (req, res) => {
    if (req.authSession) {
      req.authSession.revoked_at = new Date().toISOString();
    } else {
      const match = (req.headers.authorization || '').match(/^Bearer\s+(.+)$/i);
      if (match) {
        const rawToken = match[1].trim();
        if (rawToken) {
          const tHash = hashToken(rawToken);
          const s = db.tokens.find((t) => t.token_hash === tHash && !t.revoked_at);
          if (s) s.revoked_at = new Date().toISOString();
        }
      }
    }
    return ok(res, null, 'Logout berhasil');
  });

  // GET /auth/me & GET /auth/profile
  const getMe = (req, res) => ok(res, sanitizeUser(req.user, db), 'Profil pengguna berhasil dimuat');
  router.get('/auth/me', auth.requireAuth, getMe);
  router.get('/auth/profile', auth.requireAuth, getMe);

  // PUT /auth/profile
  router.put('/auth/profile', auth.requireAuth, (req, res) => {
    const user = req.user;
    const body = req.body || {};

    if (typeof body.name === 'string' && body.name.trim().length >= 2) {
      user.name = body.name.trim();
    }
    if (body.branch_id !== undefined) {
      const bid = body.branch_id ? Number(body.branch_id) : null;
      if (bid && db.branches.some((b) => b.id === bid)) {
        user.branch_id = bid;
      }
    }
    user.updated_at = new Date().toISOString();

    let profile = db.userProfiles.find((p) => p.user_id === user.id);
    if (!profile) {
      profile = {
        id: nextId(db.userProfiles),
        user_id: user.id,
        created_at: new Date().toISOString(),
      };
      db.userProfiles.push(profile);
    }

    const isLocked = Boolean(user.is_verified || user.profile_verified_at);
    const lockedProfileFields = [
      'birth_place',
      'birth_date',
      'parent_name',
      'parent_phone',
      'school_name',
      'school_level',
      'school_major',
      'address',
      'city',
      'province',
      'postal_code',
      'maps_url',
      'latitude',
      'longitude',
    ];
    const allowedProfileFields = ['phone', ...lockedProfileFields];
    for (const key of allowedProfileFields) {
      if (body[key] !== undefined) {
        if (isLocked && lockedProfileFields.includes(key)) continue;
        profile[key] = body[key];
      }
    }
    profile.updated_at = new Date().toISOString();

    return ok(
      res,
      sanitizeUser(user, db),
      isLocked
        ? 'Profil dasar diperbarui. Data tambahan terkunci karena akun sudah terverifikasi.'
        : 'Profil berhasil diperbarui'
    );
  });

  // POST /auth/change-password
  router.post('/auth/change-password', auth.requireAuth, (req, res) => {
    const { current_password, new_password, new_password_confirmation } = req.body || {};
    if (!verifySecret(String(current_password || ''), req.user.password_hash)) {
      return fail(res, 'Password saat ini tidak sesuai.', 422, {
        current_password: ['Password saat ini salah.'],
      });
    }
    if (!new_password || String(new_password).length < 8) {
      return fail(res, 'Password baru minimal 8 karakter.', 422, {
        new_password: ['Password baru minimal 8 karakter.'],
      });
    }
    if (new_password !== new_password_confirmation) {
      return fail(res, 'Konfirmasi password baru tidak sama.', 422, {
        new_password_confirmation: ['Konfirmasi password baru tidak cocok.'],
      });
    }
    req.user.password_hash = hashSecret(new_password);
    req.user.updated_at = new Date().toISOString();
    return ok(res, null, 'Password berhasil diperbarui');
  });

  // POST /auth/avatar
  router.post('/auth/avatar', auth.requireAuth, upload.single('avatar'), (req, res) => {
    if (!req.file) return fail(res, 'File avatar wajib diunggah.', 422);
    const id = crypto.randomUUID();
    db.uploadedFiles[id] = {
      buffer: req.file.buffer,
      mime_type: req.file.mimetype,
      original_name: req.file.originalname,
    };
    const url = `/api/v1/uploads/${id}`;
    req.user.avatar_url = url;
    req.user.profile_image_url = url;
    req.user.updated_at = new Date().toISOString();
    return ok(res, sanitizeUser(req.user, db), 'Foto profil berhasil diunggah');
  });

  // POST /auth/profile/upload-house-photo
  router.post('/auth/profile/upload-house-photo', auth.requireAuth, upload.single('photo'), (req, res) => {
    if (!req.file) return fail(res, 'File foto rumah wajib diunggah.', 422);
    const id = crypto.randomUUID();
    db.uploadedFiles[id] = {
      buffer: req.file.buffer,
      mime_type: req.file.mimetype,
      original_name: req.file.originalname,
    };
    const url = `/api/v1/uploads/${id}`;
    let profile = db.userProfiles.find((p) => p.user_id === req.user.id);
    if (!profile) {
      profile = { id: nextId(db.userProfiles), user_id: req.user.id, created_at: new Date().toISOString() };
      db.userProfiles.push(profile);
    }
    profile.house_photo_url = url;
    profile.updated_at = new Date().toISOString();
    return ok(res, { url }, 'Foto rumah berhasil diunggah');
  });

  // POST /auth/otp/request
  router.post('/auth/otp/request', auth.requireAuth, (req, res) => {
    const type = req.body?.type === 'whatsapp' ? 'whatsapp' : 'email';
    const value = String(req.body?.value || '').trim();
    if (!value) return fail(res, 'Nilai kontak tujuan wajib diisi.', 422);

    const code = String(crypto.randomInt(100000, 999999));
    db.otps.push({
      user_id: req.user.id,
      type,
      value,
      code,
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      used_at: null,
    });

    return ok(res, { type, value, dev_otp: code }, 'Kode OTP berhasil dikirim (mode simulasi)');
  });

  // POST /auth/otp/verify
  router.post('/auth/otp/verify', auth.requireAuth, (req, res) => {
    const type = req.body?.type === 'whatsapp' ? 'whatsapp' : 'email';
    const otp = String(req.body?.otp || '').trim();
    const record = [...db.otps]
      .reverse()
      .find(
        (o) =>
          o.user_id === req.user.id &&
          o.type === type &&
          !o.used_at &&
          new Date(o.expires_at).getTime() > Date.now()
      );
    if (!record || record.code !== otp) {
      return fail(res, 'Kode OTP tidak valid atau sudah kedaluwarsa.', 422);
    }
    record.used_at = new Date().toISOString();
    if (type === 'email') {
      req.user.email = record.value;
      req.user.email_verified_at = new Date().toISOString();
    } else {
      req.user.phone = record.value;
      let profile = db.userProfiles.find((p) => p.user_id === req.user.id);
      if (!profile) {
        profile = { id: nextId(db.userProfiles), user_id: req.user.id, created_at: new Date().toISOString() };
        db.userProfiles.push(profile);
      }
      profile.phone = record.value;
    }
    req.user.updated_at = new Date().toISOString();
    return ok(res, sanitizeUser(req.user, db), 'Verifikasi OTP berhasil');
  });

  // PUT /auth/mentor/specialization
  router.put('/auth/mentor/specialization', auth.requireAuth, (req, res) => {
    const { specialization, bio, experience_years } = req.body || {};
    let mentor = db.mentors.find((m) => m.user_id === req.user.id);
    if (!mentor) {
      mentor = {
        id: nextId(db.mentors),
        user_id: req.user.id,
        branch_id: req.user.branch_id || 1,
        name: req.user.name,
        email: req.user.email,
        specialization: '',
        learning_topic: '',
        bio: '',
        experience_years: 1,
        employment_type: 'mentor_harian',
        hourly_rate: 125000,
        row_status: 1,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      db.mentors.push(mentor);
    }
    if (specialization !== undefined) {
      mentor.specialization = Array.isArray(specialization) ? specialization.join(', ') : String(specialization);
      mentor.learning_topic = mentor.specialization.split(',')[0]?.trim() || mentor.specialization;
    }
    if (bio !== undefined) mentor.bio = String(bio);
    if (experience_years !== undefined) mentor.experience_years = Number(experience_years) || 0;
    mentor.updated_at = new Date().toISOString();
    return ok(res, sanitizeUser(req.user, db), 'Spesialisasi mentor berhasil diperbarui');
  });

  // GET /branches (public)
  router.get('/branches', (_req, res) => {
    return ok(
      res,
      db.branches.filter((b) => b.row_status === 1).map((b) => ({
        id: b.id,
        name: b.name,
        code: b.code,
        type: b.type || 'Chapter',
        province: b.province || null,
        city: b.city || null,
        address: b.address,
        phone: b.phone,
        front_photo_url: b.front_photo_url || null,
      })),
      'Daftar cabang berhasil dimuat'
    );
  });

  // GET /branches/:id (public-safe detail; private metrics/staff/history strictly excluded)
  router.get('/branches/:id', auth.optionalAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return fail(res, 'ID cabang tidak valid', 400);
    }
    const branch = db.branches.find((b) => b.id === id && b.row_status !== -1);
    if (!branch) {
      return fail(res, 'Cabang tidak ditemukan', 404);
    }
    const callerIsAdmin = Boolean(req.user && userIsAdmin(req.user));
    if (branch.row_status !== 1 && !callerIsAdmin) {
      return fail(res, 'Cabang tidak tersedia untuk publik', 404);
    }

    return ok(
      res,
      {
        id: branch.id,
        code: branch.code,
        name: branch.name,
        type: branch.type || 'Chapter',
        province: branch.province || null,
        city: branch.city || null,
        address: branch.address || null,
        maps_url: branch.maps_url || null,
        front_photo_url: branch.front_photo_url || null,
        phone: branch.phone || null,
        operational_whatsapp: branch.operational_whatsapp || branch.phone || null,
        operational_email: branch.operational_email || null,
        row_status: branch.row_status,
        is_active: branch.row_status === 1,
        created_at: branch.created_at || null,
        viewer_is_admin: false,
      },
      'Informasi publik cabang berhasil dimuat'
    );
  });

  // GET /uploads/:id (safe in-memory uploaded files)
  router.get('/uploads/:id', (req, res) => {
    const file = db.uploadedFiles[req.params.id];
    if (!file) return fail(res, 'File tidak ditemukan', 404);
    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(file.buffer);
  });

  return router;
}
