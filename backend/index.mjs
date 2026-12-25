import express from 'express';
import multer from 'multer';
import { buildAuthMiddleware, fail, ok } from './auth.mjs';
import { getDb } from './db.mjs';
import { createAuthRouter } from './routes/auth.mjs';
import { createPublicRouter } from './routes/public.mjs';
import { createWorkspaceRouter } from './routes/workspace.mjs';
import { createAdminRouter } from './routes/admin.mjs';

const ALLOWED_UPLOAD_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'video/mp4',
  'audio/mpeg',
]);

export function createApiApp() {
  const db = getDb();
  const auth = buildAuthMiddleware(db);

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_UPLOAD_MIMES.has(file.mimetype)) cb(null, true);
      else cb(new Error('Tipe file tidak diizinkan.'));
    },
  });

  const api = express.Router();
  api.use(express.json({ limit: '2mb' }));
  api.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Same-origin header guard (no wildcard CORS on authenticated endpoints)
  api.use((req, res, next) => {
    const origin = req.headers.origin;
    const rawHost = req.headers['x-forwarded-host'] || req.headers.host;
    const host = rawHost ? String(rawHost).split(',')[0].trim() : '';
    if (origin && host) {
      try {
        const parsed = new URL(origin);
        if (parsed.host === host) {
          res.setHeader('Access-Control-Allow-Origin', origin);
          res.setHeader('Vary', 'Origin');
          res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,Accept');
        }
      } catch {
        // Ignore malformed Origin header
      }
    }
    if (req.method === 'OPTIONS') return res.status(204).end();
    next();
  });

  api.get('/health', (_req, res) => {
    return ok(res, { status: 'ok', service: 'Arkanin Backend API v1 (Node.js/Express)' }, 'API sehat');
  });

  api.use(createAuthRouter(db, auth, upload));
  api.use(createPublicRouter(db, auth));
  api.use(createWorkspaceRouter(db, auth));
  api.use(createAdminRouter(db, auth, upload));

  api.use((_req, res) => {
    return fail(res, 'Endpoint API tidak ditemukan.', 404);
  });

  api.use((err, _req, res, _next) => {
    console.error('[API Error]', err?.message || err);
    if (err instanceof multer.MulterError) {
      return fail(res, 'Ukuran file melebihi batas maksimal 10 MB.', 422);
    }
    return fail(res, err?.message || 'Terjadi kesalahan internal server.', 500);
  });

  return api;
}
