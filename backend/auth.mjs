import crypto from 'node:crypto';

export function hashSecret(plain) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(plain), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifySecret(plain, stored) {
  if (!stored || typeof stored !== 'string' || !stored.includes(':')) return false;
  const [salt, originalHex] = stored.split(':');
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(String(plain), salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function createSessionToken(userId, ttlHours = 24) {
  const random = crypto.randomBytes(32).toString('hex');
  const token = `${userId}|${random}`;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000).toISOString();
  return { token, tokenHash, expiresAt };
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export const ADMIN_ROLES = [
  'superadmin',
  'super_admin',
  'admin',
  'direktur',
  'manajer_cabang',
  'admin_keuangan',
  'admin_cabang',
  'admin_kemitraan',
  'admin_operasional',
  'admin_teknologi',
  'admin_pemasaran',
  'finance',
  'keuangan',
];

export function userHasRole(user, roles) {
  if (!user) return false;
  const list = Array.isArray(roles) ? roles : [roles];
  return list.some((r) => user.roles?.includes(r));
}

export function userIsSuperAdmin(user) {
  return userHasRole(user, ['superadmin', 'super_admin', 'direktur']);
}

export function userIsAdmin(user) {
  return userHasRole(user, ADMIN_ROLES);
}

export function userIsMentor(user) {
  return userHasRole(user, ['mentor', 'mentor_utama', 'mentor_harian']);
}

export function userHasPermission(user, perm) {
  if (!user) return false;
  if (userIsSuperAdmin(user)) return true;
  if (!Array.isArray(user.permissions)) return false;
  if (user.permissions.includes('*')) return true;
  const list = Array.isArray(perm) ? perm : [perm];
  return list.some((p) => user.permissions.includes(p));
}

export function sanitizeUser(user, db) {
  if (!user) return null;
  const { password_hash, pin_hash, ...safe } = user;
  const branch = safe.branch_id
    ? db.branches.find((b) => b.id === safe.branch_id) || null
    : null;
  const mentor = db.mentors.find((m) => m.user_id === safe.id) || null;
  const profile = db.userProfiles.find((p) => p.user_id === safe.id) || null;
  return {
    ...safe,
    branch: branch ? { id: branch.id, name: branch.name, code: branch.code } : null,
    mentor: mentor
      ? {
          id: mentor.id,
          specialization: mentor.specialization,
          bio: mentor.bio,
          experience_years: mentor.experience_years,
        }
      : null,
    profile,
  };
}

export function sanitizeAdminUser(user, db) {
  const base = sanitizeUser(user, db);
  if (!base) return null;
  const roleObjects = (Array.isArray(base.roles) ? base.roles : []).map((roleEntry, idx) => {
    const roleName = typeof roleEntry === 'string' ? roleEntry : roleEntry?.name;
    const matched = db.roles.find((r) => r.name === roleName);
    return {
      id: matched?.id ?? idx + 1,
      name: roleName || 'member',
      guard_name: matched?.guard_name || 'web',
    };
  });
  return {
    ...base,
    roles: roleObjects,
  };
}

export function buildAuthMiddleware(db) {
  function resolveUser(req) {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) return null;
    const rawToken = match[1].trim();
    if (!rawToken) return null;
    const tHash = hashToken(rawToken);
    const session = db.tokens.find((t) => t.token_hash === tHash && !t.revoked_at);
    if (!session) return null;
    if (session.expires_at && new Date(session.expires_at).getTime() < Date.now()) {
      return null;
    }
    const user = db.users.find((u) => u.id === session.user_id && u.row_status !== -1);
    if (!user) return null;
    return { user, session };
  }

  function optionalAuth(req, _res, next) {
    const resolved = resolveUser(req);
    if (resolved) {
      req.user = resolved.user;
      req.authSession = resolved.session;
    }
    next();
  }

  function requireAuth(req, res, next) {
    const resolved = resolveUser(req);
    if (!resolved) {
      return res.status(401).json({
        success: false,
        message: 'Unauthenticated. Silakan login terlebih dahulu.',
      });
    }
    req.user = resolved.user;
    req.authSession = resolved.session;
    next();
  }

  function requireAdmin(req, res, next) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthenticated.' });
    }
    if (!userIsAdmin(req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Memerlukan hak akses manajemen/admin.',
      });
    }
    next();
  }

  function requirePermission(perm) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({ success: false, message: 'Unauthenticated.' });
      }
      if (!userHasPermission(req.user, perm)) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden. Anda tidak memiliki izin untuk aksi ini.',
        });
      }
      next();
    };
  }

  function requireRoles(roles) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({ success: false, message: 'Unauthenticated.' });
      }
      if (!userIsSuperAdmin(req.user) && !userHasRole(req.user, roles)) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden. Role Anda tidak diizinkan untuk aksi ini.',
        });
      }
      next();
    };
  }

  return { optionalAuth, requireAuth, requireAdmin, requirePermission, requireRoles };
}

export function getBranchFilter(user) {
  if (!user) return null;
  if (userIsSuperAdmin(user)) return null;
  return user.branch_id ?? null;
}

export function paginate(items, query = {}) {
  const perPage = Math.min(Math.max(Number(query.per_page || query.limit || 15) || 15, 1), 100);
  const currentPage = Math.max(Number(query.page || 1) || 1, 1);
  const total = items.length;
  const lastPage = Math.max(Math.ceil(total / perPage), 1);
  const safePage = Math.min(currentPage, lastPage);
  const offset = (safePage - 1) * perPage;
  const data = items.slice(offset, offset + perPage);
  const meta = {
    current_page: safePage,
    last_page: lastPage,
    per_page: perPage,
    total,
    from: total > 0 ? offset + 1 : null,
    to: total > 0 ? Math.min(offset + perPage, total) : null,
  };
  return {
    data,
    ...meta,
    links: {
      first: `?page=1&per_page=${perPage}`,
      last: `?page=${lastPage}&per_page=${perPage}`,
      prev: safePage > 1 ? `?page=${safePage - 1}&per_page=${perPage}` : null,
      next: safePage < lastPage ? `?page=${safePage + 1}&per_page=${perPage}` : null,
    },
    meta,
  };
}

export function csvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function ok(res, data = null, message = 'Success', status = 200, extra = {}) {
  return res.status(status).json({
    success: true,
    message,
    data,
    ...extra,
  });
}

export function fail(res, message = 'Error', status = 400, errors = undefined) {
  return res.status(status).json({
    success: false,
    message,
    ...(errors ? { errors } : {}),
  });
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

const FORBIDDEN_PATCH_KEYS = new Set(['__proto__', 'constructor', 'prototype', 'id', 'password_hash', 'pin_hash']);

export function safePatch(target, source, extras = {}) {
  if (source && typeof source === 'object' && !Array.isArray(source)) {
    for (const [key, value] of Object.entries(source)) {
      if (FORBIDDEN_PATCH_KEYS.has(key) || value === undefined) continue;
      target[key] = value;
    }
  }
  for (const [key, value] of Object.entries(extras)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    target[key] = value;
  }
  return target;
}

