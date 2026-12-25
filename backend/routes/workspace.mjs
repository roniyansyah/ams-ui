import express from 'express';
import {
  fail,
  hashSecret,
  ok,
  paginate,
  userIsAdmin,
  verifySecret,
} from '../auth.mjs';
import { ensurePointAccount, ensureWalletsForUser, nextId } from '../db.mjs';
import { validateCheckoutVoucher } from './public.mjs';

function hydrateAccess(db, access) {
  const program = db.programs.find((p) => p.id === access.program_id);
  const batch = access.program_batch_id
    ? db.batches.find((b) => b.id === access.program_batch_id) || null
    : null;
  const programTags = (program?.tag_ids || [])
    .map((tid) => db.tags.find((t) => t.id === tid))
    .filter(Boolean)
    .map((t) => ({ code: t.code, name: t.name }));
  const nextSession = db.sessions.find(
    (s) => s.program_id === access.program_id && s.status !== 'CANCELLED'
  ) || null;
  const cert = db.certificates.find((c) => c.program_access_id === access.id && c.status === 'issued') || null;
  const programModules = db.modules.filter((m) => m.program_id === access.program_id);
  const totalLessons = programModules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0);
  const doneLessons = db.completedLessons.filter((l) => l.program_access_id === access.id).length;
  const percent =
    access.status === 'COMPLETED'
      ? 100
      : totalLessons > 0
      ? Math.min(Math.round((doneLessons / totalLessons) * 100), 100)
      : 0;

  return {
    id: access.id,
    user_id: access.user_id,
    status: access.status,
    source_type: access.source_type,
    starts_at: access.starts_at,
    ends_at: access.ends_at,
    activated_at: access.activated_at,
    completed_at: access.completed_at,
    archived_at: access.archived_at,
    last_accessed_at: access.last_accessed_at,
    program: {
      id: program?.id || access.program_id,
      name: program?.name || 'Program',
      slug: program?.slug || 'program',
      short_description: program?.short_description || null,
      description: program?.description || null,
      thumbnail_url: program?.thumbnail_url || null,
      cover_url: program?.cover_url || null,
      tags: programTags,
    },
    batch: batch
      ? {
          id: batch.id,
          name: batch.name,
          code: batch.code,
          starts_at: batch.starts_at,
          ends_at: batch.ends_at,
          mode: batch.mode,
          timezone: batch.timezone,
          status: batch.status,
        }
      : null,
    next_session: nextSession
      ? {
          id: nextSession.id,
          title: nextSession.title,
          starts_at: nextSession.starts_at,
          ends_at: nextSession.ends_at,
          timezone: nextSession.timezone,
          mode: nextSession.mode,
          location: nextSession.location,
          status: nextSession.status,
          meeting_url: nextSession.meeting_url,
          mentor_assignment_mode: nextSession.mentor_assignment_mode,
          mentor_assignments: nextSession.mentor_assignments || [],
        }
      : null,
    primary_component: program?.components?.[0]?.code || 'material',
    progress: {
      percent,
      content_count: totalLessons,
      breakdown: { lessons: { completed: doneLessons, total: totalLessons } },
      calculated_at: new Date().toISOString(),
    },
    certificate: cert
      ? {
          certificate_number: cert.certificate_number,
          issued_at: cert.issued_at,
          revoked_at: cert.revoked_at,
        }
      : null,
    components: (program?.components || []).filter((c) => c.is_enabled).map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      label: c.label,
      handler_template: c.handler_template || 'NATIVE',
      handler_key: c.handler_key || null,
      icon: c.icon || null,
      sort_order: c.sort_order || 1,
    })),
  };
}

export function createWorkspaceRouter(db, auth) {
  const router = express.Router();

  // ---- Orders (User) ----
  router.get('/orders', auth.requireAuth, (req, res) => {
    const list = db.orders.filter((o) => o.user_id === req.user.id);
    return ok(res, list, 'Orders retrieved successfully');
  });

  router.get('/orders/:id', auth.requireAuth, (req, res) => {
    const order = db.orders.find(
      (o) => o.id === Number(req.params.id) && (o.user_id === req.user.id || userIsAdmin(req.user))
    );
    if (!order) return fail(res, 'Order tidak ditemukan', 404);
    return ok(res, order, 'Order retrieved successfully');
  });

  router.post('/orders', auth.requireAuth, (req, res) => {
    const itemsReq = req.body?.programs;
    if (!Array.isArray(itemsReq) || itemsReq.length === 0) {
      return fail(res, 'Pilih minimal satu program.', 422);
    }

    let total = 0;
    const orderItems = [];
    for (const line of itemsReq) {
      const program = db.programs.find((p) => p.id === Number(line.id) && p.status === 'PUBLISHED');
      if (!program) return fail(res, 'Program tidak ditemukan.', 404);
      const batch = line.batch_id ? db.batches.find((b) => b.id === Number(line.batch_id)) : null;
      const unitPrice = batch?.price_override ?? program.base_price;
      total += Number(unitPrice);
      orderItems.push({
        id: orderItems.length + 1,
        program_id: program.id,
        program_batch_id: batch?.id || null,
        program_name: program.name,
        program_slug: program.slug,
        batch_name: batch?.name || null,
        batch_code: batch?.code || null,
        unit_price: String(unitPrice),
        currency: 'IDR',
        quantity: 1,
        snapshot: null,
      });
    }

    const subtotal = total;
    let discountAmount = 0;
    let appliedPromo = null;
    if (req.body?.promo_code) {
      const resPromo = validateCheckoutVoucher(db, {
        code: req.body.promo_code,
        type: 'promo',
        scope: 'program',
        subtotal,
      });
      if (!resPromo.valid) return fail(res, resPromo.error, 422);
      discountAmount = resPromo.voucher.discount_amount;
      appliedPromo = resPromo.voucher.code;
    }

    const chosenChannel = req.body?.payment_channel
      ? (db.paymentMethods || []).find((m) => m.code === req.body.payment_channel)
      : null;
    const paymentFee = chosenChannel ? Number(chosenChannel.fee || 0) : 0;
    const finalTotal = Math.max(0, subtotal - discountAmount + paymentFee);
    const orderNotes = typeof req.body?.notes === 'string' && req.body.notes.trim() ? req.body.notes.trim() : null;

    const now = new Date().toISOString();
    const id = nextId(db.orders);
    const order = {
      id,
      user_id: req.user.id,
      branch_id: req.user.branch_id || 1,
      status: 'pending',
      subtotal: String(subtotal),
      discount_amount: String(discountAmount),
      promo_code: appliedPromo,
      payment_fee: String(paymentFee),
      payment_channel: chosenChannel?.code || null,
      payment_channel_name: chosenChannel?.name || null,
      notes: orderNotes,
      total: String(finalTotal),
      currency: 'IDR',
      payment_provider: chosenChannel?.provider || req.body?.payment_provider || 'manual',
      payment_reference: `ORD-2026-${String(id).padStart(4, '0')}`,
      snap_token: null,
      meta: {
        note: orderNotes || 'Menunggu pembayaran (Manual Transfer, Duitku, atau Dompet Siswa)',
        payment_channel: chosenChannel?.name || req.body?.payment_provider || 'Manual Transfer',
        promo_code: appliedPromo,
        discount_amount: discountAmount,
        payment_fee: paymentFee,
      },
      paid_at: null,
      items: orderItems,
      created_at: now,
      updated_at: now,
    };
    db.orders.unshift(order);

    db.invoices.unshift({
      id: nextId(db.invoices),
      invoice_number: `INV-ARK-2026-${String(id).padStart(3, '0')}`,
      user_id: req.user.id,
      branch_id: req.user.branch_id || 1,
      issue_date: now,
      due_date: new Date(Date.now() + 7 * 86400000).toISOString(),
      status: 'sent',
      total_amount: finalTotal,
      items: orderItems.map((i) => ({ name: i.program_name, qty: 1, price: Number(i.unit_price) })),
    });

    return ok(res, order, 'Order berhasil dibuat', 201);
  });

  // ---- Access / Enrollments ----
  router.post('/access/free-enrollments', auth.requireAuth, (req, res) => {
    const programId = Number(req.body?.program_id);
    const batchId = req.body?.program_batch_id ? Number(req.body.program_batch_id) : null;
    const program = db.programs.find((p) => p.id === programId && p.status === 'PUBLISHED');
    if (!program) return fail(res, 'Program tidak ditemukan.', 404);
    if (Number(program.base_price) > 0) return fail(res, 'Program berbayar tidak dapat di-enroll gratis.', 422);

    const existing = db.programAccesses.find((a) => a.user_id === req.user.id && a.program_id === programId);
    if (existing) return ok(res, { id: existing.id }, 'Anda sudah terdaftar di program ini.');

    const now = new Date().toISOString();
    const access = {
      id: nextId(db.programAccesses),
      user_id: req.user.id,
      program_id: programId,
      program_batch_id: batchId,
      status: 'ACTIVE',
      source_type: 'FREE_ENROLL',
      starts_at: now,
      ends_at: new Date(Date.now() + 90 * 86400000).toISOString(),
      activated_at: now,
      completed_at: null,
      archived_at: null,
      last_accessed_at: now,
      overall_payment_status: 'REGULAR_ACCESS',
    };
    db.programAccesses.push(access);
    if (!req.user.roles.includes('student') && !userIsAdmin(req.user)) {
      req.user.roles.push('student');
    }
    return ok(res, { id: access.id }, 'Berhasil mendaftar program gratis', 201);
  });

  function handleRedeemCode(type) {
    return (req, res) => {
      const codeStr = String(req.body?.code || '').trim().toUpperCase();
      const codeRec = db.enrollmentCodes.find(
        (c) => c.code === codeStr && c.type === type && c.is_active && c.used_count < c.max_uses
      );
      if (!codeRec) return fail(res, 'Kode tidak valid, salah tipe, atau sudah habis kuota.', 422);

      let access = db.programAccesses.find(
        (a) => a.user_id === req.user.id && a.program_id === codeRec.program_id
      );
      if (!access) {
        const now = new Date().toISOString();
        access = {
          id: nextId(db.programAccesses),
          user_id: req.user.id,
          program_id: codeRec.program_id,
          program_batch_id: codeRec.program_batch_id,
          status: 'ACTIVE',
          source_type: type === 'voucher' ? 'VOUCHER' : 'ENROLLMENT_CODE',
          starts_at: now,
          ends_at: new Date(Date.now() + 90 * 86400000).toISOString(),
          activated_at: now,
          completed_at: null,
          archived_at: null,
          last_accessed_at: now,
          overall_payment_status: 'REGULAR_ACCESS',
        };
        db.programAccesses.push(access);
        codeRec.used_count += 1;
        if (!req.user.roles.includes('student') && !userIsAdmin(req.user)) {
          req.user.roles.push('student');
        }
      }
      return ok(res, { id: access.id }, 'Kode berhasil ditukarkan');
    };
  }

  router.post('/access/redeem-voucher', auth.requireAuth, handleRedeemCode('voucher'));
  router.post('/access/redeem-enrollment-code', auth.requireAuth, handleRedeemCode('enrollment-code'));

  // ---- Workspace ----
  router.get('/workspace', auth.requireAuth, (req, res) => {
    const archived = String(req.query.archived || '0') === '1';
    const status = req.query.status ? String(req.query.status) : undefined;
    const search = String(req.query.search || '').trim().toLowerCase();

    const mine = db.programAccesses.filter((a) => a.user_id === req.user.id);
    const summary = {
      ACTIVE: mine.filter((a) => a.status === 'ACTIVE' && !a.archived_at).length,
      WAITING: mine.filter((a) => a.status === 'WAITING' && !a.archived_at).length,
      COMPLETED: mine.filter((a) => a.status === 'COMPLETED' && !a.archived_at).length,
      EXPIRED: mine.filter((a) => a.status === 'EXPIRED').length,
      SUSPENDED: mine.filter((a) => a.status === 'SUSPENDED').length,
      REVOKED: mine.filter((a) => a.status === 'REVOKED').length,
      ARCHIVED: mine.filter((a) => Boolean(a.archived_at)).length,
    };

    let filtered = mine.filter((a) => (archived ? Boolean(a.archived_at) : !a.archived_at));
    if (status) filtered = filtered.filter((a) => a.status === status);
    let hydrated = filtered.map((a) => hydrateAccess(db, a));
    if (search) {
      hydrated = hydrated.filter((a) => a.program.name.toLowerCase().includes(search));
    }

    const pageData = paginate(hydrated, req.query);
    return ok(res, { ...pageData, summary }, 'Workspace retrieved successfully');
  });

  router.get('/workspace/session-updates', auth.requireAuth, (req, res) => {
    const myAccessIds = new Set(db.programAccesses.filter((a) => a.user_id === req.user.id).map((a) => a.id));
    const list = db.sessionUpdates.filter((u) => myAccessIds.has(u.program_access_id));
    return ok(res, list, 'Session updates retrieved');
  });

  router.post('/workspace/session-updates/:updateId/acknowledge', auth.requireAuth, (req, res) => {
    const update = db.sessionUpdates.find((u) => u.id === Number(req.params.updateId));
    if (!update) return fail(res, 'Pembaruan tidak ditemukan', 404);
    const access = db.programAccesses.find((a) => a.id === update.program_access_id && a.user_id === req.user.id);
    if (!access) return fail(res, 'Forbidden', 403);
    update.acknowledged_at = new Date().toISOString();
    return ok(res, update, 'Pembaruan ditandai sudah dibaca');
  });

  router.get('/workspace/my-certificates', auth.requireAuth, (req, res) => {
    const certs = db.certificates.filter((c) => c.user_id === req.user.id);
    return ok(res, certs, 'Daftar sertifikat berhasil dimuat');
  });

  router.get('/workspace/certificates/:accessId', auth.requireAuth, (req, res) => {
    const access = db.programAccesses.find(
      (a) => a.id === Number(req.params.accessId) && (a.user_id === req.user.id || userIsAdmin(req.user))
    );
    if (!access) return fail(res, 'Enrollment tidak ditemukan', 404);
    const cert = db.certificates.find((c) => c.program_access_id === access.id) || null;
    const attempts = db.examAttempts.filter((e) => e.program_access_id === access.id && e.submitted_at);
    const bestScore = attempts.length ? Math.max(...attempts.map((a) => Number(a.score_total || 0))) : 0;
    return ok(
      res,
      {
        is_eligible: Boolean(cert) || bestScore >= 60,
        criteria: {
          cbt_score: bestScore,
          cbt_passing_grade: 60,
          cbt_passed: bestScore >= 60,
          attendance_rate: 85,
          attendance_min_required: 75,
          attendance_passed: true,
          total_sessions: 4,
          present_sessions: 3,
        },
        certificate: cert,
      },
      'Status kelulusan sertifikat berhasil dimuat'
    );
  });

  router.get('/workspace/accesses/:accessId', auth.requireAuth, (req, res) => {
    const access = db.programAccesses.find(
      (a) => a.id === Number(req.params.accessId) && (a.user_id === req.user.id || userIsAdmin(req.user))
    );
    if (!access) return fail(res, 'Enrollment tidak ditemukan', 404);
    access.last_accessed_at = new Date().toISOString();
    return ok(res, hydrateAccess(db, access), 'Access detail retrieved');
  });

  router.post('/workspace/accesses/:accessId/archive', auth.requireAuth, (req, res) => {
    const access = db.programAccesses.find((a) => a.id === Number(req.params.accessId) && a.user_id === req.user.id);
    if (!access) return fail(res, 'Enrollment tidak ditemukan', 404);
    access.archived_at = new Date().toISOString();
    return ok(res, hydrateAccess(db, access), 'Kartu diarsipkan');
  });

  router.post('/workspace/accesses/:accessId/restore', auth.requireAuth, (req, res) => {
    const access = db.programAccesses.find((a) => a.id === Number(req.params.accessId) && a.user_id === req.user.id);
    if (!access) return fail(res, 'Enrollment tidak ditemukan', 404);
    access.archived_at = null;
    return ok(res, hydrateAccess(db, access), 'Kartu dipulihkan');
  });

  router.get('/workspace/accesses/:accessId/curriculum', auth.requireAuth, (req, res) => {
    const access = db.programAccesses.find(
      (a) => a.id === Number(req.params.accessId) && (a.user_id === req.user.id || userIsAdmin(req.user))
    );
    if (!access) return fail(res, 'Enrollment tidak ditemukan', 404);
    const list = db.modules.filter((m) => m.program_id === access.program_id && m.is_published);
    return ok(res, list, 'Curriculum retrieved');
  });

  router.post('/workspace/accesses/:accessId/lessons/:lessonId/complete', auth.requireAuth, (req, res) => {
    const accessId = Number(req.params.accessId);
    const lessonId = Number(req.params.lessonId);
    const access = db.programAccesses.find((a) => a.id === accessId && a.user_id === req.user.id);
    if (!access) return fail(res, 'Enrollment tidak ditemukan', 404);
    if (!db.completedLessons.some((c) => c.program_access_id === accessId && c.lesson_id === lessonId)) {
      db.completedLessons.push({ program_access_id: accessId, lesson_id: lessonId, completed_at: new Date().toISOString() });
    }
    return ok(res, { access_id: accessId, lesson_id: lessonId }, 'Lesson ditandai selesai');
  });

  router.get('/workspace/accesses/:accessId/components/:componentId/contents', auth.requireAuth, (req, res) => {
    const access = db.programAccesses.find(
      (a) => a.id === Number(req.params.accessId) && (a.user_id === req.user.id || userIsAdmin(req.user))
    );
    if (!access) return fail(res, 'Enrollment tidak ditemukan', 404);
    const contents = db.programContents.filter(
      (c) => c.program_component_id === Number(req.params.componentId) && c.status === 'PUBLISHED' && !c.deleted_at
    );
    return ok(res, contents, 'Contents retrieved');
  });

  router.post('/workspace/accesses/:accessId/components/:componentId/contents/:contentId/submissions', auth.requireAuth, (req, res) => {
    const access = db.programAccesses.find((a) => a.id === Number(req.params.accessId) && a.user_id === req.user.id);
    if (!access) return fail(res, 'Enrollment tidak ditemukan', 404);
    const submission = {
      id: nextId(db.componentSubmissions),
      program_component_content_id: Number(req.params.contentId),
      program_access_id: access.id,
      answers: req.body?.answers || {},
      submitted_at: new Date().toISOString(),
    };
    db.componentSubmissions.push(submission);
    return ok(res, submission, 'Form berhasil dikirim', 201);
  });

  router.post('/workspace/accesses/:accessId/sessions/:sessionId/mentor-reservations', auth.requireAuth, (req, res) => {
    const access = db.programAccesses.find((a) => a.id === Number(req.params.accessId) && a.user_id === req.user.id);
    if (!access) return fail(res, 'Enrollment tidak ditemukan', 404);
    const session = db.sessions.find((s) => s.id === Number(req.params.sessionId));
    if (!session) return fail(res, 'Sesi tidak ditemukan', 404);
    const assignment = session.mentor_assignments?.find((m) => m.id === Number(req.body?.mentor_assignment_id));
    if (!assignment) return fail(res, 'Slot mentor tidak ditemukan', 404);
    if (assignment.capacity && assignment.reserved_count >= assignment.capacity) {
      return fail(res, 'Slot mentor sudah penuh.', 422);
    }
    assignment.reserved_count += 1;
    session.reserved_count += 1;
    return ok(res, assignment, 'Slot mentor berhasil dipilih');
  });

  router.get('/workspace/media-assets/:id/download', auth.optionalAuth, (req, res) => {
    const asset = db.mediaAssets.find((m) => m.id === Number(req.params.id));
    if (!asset) return fail(res, 'Asset tidak ditemukan', 404);
    const stored = db.uploadedFiles[`media-${asset.id}`];
    if (stored) {
      res.setHeader('Content-Type', stored.mime_type);
      res.setHeader('Content-Disposition', `attachment; filename="${asset.original_name.replace(/["\r\n]/g, '')}"`);
      return res.send(stored.buffer);
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${asset.original_name.replace(/["\r\n]/g, '')}.txt"`);
    return res.send(`Arkanin Media Asset (Simulasi)\nNama File: ${asset.original_name}\nFolder: ${asset.folder}\n`);
  });

  // ---- Dual Wallet ----
  function checkAndVerifyPin(user, pin) {
    if (!user.pin_hash) {
      return { ok: false, status: 422, message: 'Anda belum mengatur PIN transaksi 6-digit.' };
    }
    if (user.pin_locked_until && new Date(user.pin_locked_until).getTime() > Date.now()) {
      return { ok: false, status: 423, message: 'PIN terkunci sementara selama 30 menit karena terlalu banyak percobaan gagal.' };
    }
    if (!verifySecret(String(pin || ''), user.pin_hash)) {
      user.pin_failed_attempts = (user.pin_failed_attempts || 0) + 1;
      if (user.pin_failed_attempts >= 3) {
        user.pin_locked_until = new Date(Date.now() + 30 * 60 * 1000).toISOString();
      }
      return { ok: false, status: 422, message: 'PIN transaksi tidak valid.' };
    }
    user.pin_failed_attempts = 0;
    user.pin_locked_until = null;
    return { ok: true };
  }

  router.get('/wallet/me', auth.requireAuth, (req, res) => {
    const { studentWallet, mentorWallet } = ensureWalletsForUser(db, req.user.id);
    const txs = db.walletTransactions
      .filter((t) => t.user_id === req.user.id)
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
      .slice(0, 20);
    return ok(
      res,
      {
        has_pin: Boolean(req.user.pin_hash),
        is_pin_locked: Boolean(req.user.pin_locked_until && new Date(req.user.pin_locked_until).getTime() > Date.now()),
        student_wallet: {
          id: studentWallet.id,
          balance: String(studentWallet.balance),
          pending_balance: String(studentWallet.pending_balance),
        },
        mentor_wallet: {
          id: mentorWallet.id,
          balance: String(mentorWallet.balance),
          pending_balance: String(mentorWallet.pending_balance),
        },
        recent_transactions: txs,
      },
      'Data dompet berhasil dimuat'
    );
  });

  router.post('/wallet/pin', auth.requireAuth, (req, res) => {
    const pin = String(req.body?.pin || '');
    if (!/^\d{6}$/.test(pin)) return fail(res, 'PIN harus berupa 6 digit angka.', 422);
    req.user.pin_hash = hashSecret(pin);
    req.user.pin_failed_attempts = 0;
    req.user.pin_locked_until = null;
    return ok(res, null, 'PIN transaksi berhasil disimpan');
  });

  router.post('/wallet/pay-order', auth.requireAuth, (req, res) => {
    const { order_id, pin } = req.body || {};
    const order = db.orders.find((o) => o.id === Number(order_id) && o.user_id === req.user.id);
    if (!order) return fail(res, 'Order tidak ditemukan.', 404);
    if (order.status === 'paid') return fail(res, 'Order sudah lunas.', 422);
    const check = checkAndVerifyPin(req.user, pin);
    if (!check.ok) return fail(res, check.message, check.status);

    const { studentWallet } = ensureWalletsForUser(db, req.user.id);
    const amount = Number(order.total);
    if (studentWallet.balance < amount) return fail(res, 'Saldo dompet siswa tidak mencukupi.', 422);

    studentWallet.balance -= amount;
    order.status = 'paid';
    order.payment_provider = 'wallet';
    order.paid_at = new Date().toISOString();
    order.updated_at = order.paid_at;

    db.walletTransactions.unshift({
      id: nextId(db.walletTransactions),
      wallet_id: studentWallet.id,
      user_id: req.user.id,
      type: 'debit',
      reference_type: 'order_payment',
      reference_id: order.id,
      amount,
      balance_after: studentWallet.balance,
      description: `Pembayaran pesanan ${order.payment_reference}`,
      created_at: new Date().toISOString(),
    });

    for (const item of order.items) {
      if (!db.programAccesses.some((a) => a.user_id === req.user.id && a.program_id === item.program_id)) {
        const now = new Date().toISOString();
        db.programAccesses.push({
          id: nextId(db.programAccesses),
          user_id: req.user.id,
          program_id: item.program_id,
          program_batch_id: item.program_batch_id || null,
          status: 'ACTIVE',
          source_type: 'ORDER',
          starts_at: now,
          ends_at: new Date(Date.now() + 90 * 86400000).toISOString(),
          activated_at: now,
          completed_at: null,
          archived_at: null,
          last_accessed_at: now,
          overall_payment_status: 'FULL_PAID',
        });
      }
    }
    if (!req.user.roles.includes('student') && !userIsAdmin(req.user)) {
      req.user.roles.push('student');
    }
    return ok(res, order, 'Pembayaran dengan dompet berhasil');
  });

  router.post('/wallet/withdraw', auth.requireAuth, (req, res) => {
    const { amount, bank_name, bank_account_number, bank_account_name, pin, notes } = req.body || {};
    const numAmount = Number(amount);
    if (!numAmount || numAmount < 10000) return fail(res, 'Nominal minimal penarikan Rp 10.000.', 422);
    if (!bank_name || !bank_account_number || !bank_account_name) return fail(res, 'Data rekening bank wajib lengkap.', 422);
    const check = checkAndVerifyPin(req.user, pin);
    if (!check.ok) return fail(res, check.message, check.status);

    const { studentWallet, mentorWallet } = ensureWalletsForUser(db, req.user.id);
    const targetWallet = mentorWallet.balance >= numAmount ? mentorWallet : studentWallet;
    if (targetWallet.balance < numAmount) return fail(res, 'Saldo dompet tidak mencukupi.', 422);

    targetWallet.balance -= numAmount;
    targetWallet.pending_balance += numAmount;

    const now = new Date().toISOString();
    const wd = {
      id: nextId(db.withdrawals),
      wallet_id: targetWallet.id,
      user_id: req.user.id,
      user_name: req.user.name,
      user_email: req.user.email,
      branch_id: req.user.branch_id || 1,
      bank_name,
      bank_account_number,
      bank_account_name,
      amount: numAmount,
      status: 'pending',
      transfer_reference: null,
      proof_url: null,
      notes: notes || null,
      approved_by: null,
      created_at: now,
      updated_at: now,
    };
    db.withdrawals.unshift(wd);

    db.walletTransactions.unshift({
      id: nextId(db.walletTransactions),
      wallet_id: targetWallet.id,
      user_id: req.user.id,
      type: 'debit',
      reference_type: 'withdrawal',
      reference_id: wd.id,
      amount: numAmount,
      balance_after: targetWallet.balance,
      description: `Pengajuan penarikan dana ke ${bank_name} ${bank_account_number}`,
      created_at: now,
    });
    return ok(res, wd, 'Pengajuan penarikan dana berhasil dikirim', 201);
  });

  // ---- Mentor Portal (A-Teams) ----
  router.get('/mentor/schedules', auth.requireAuth, (req, res) => {
    const mentor = db.mentors.find((m) => m.user_id === req.user.id);
    const sessions = db.sessions.map((s) => {
      const program = db.programs.find((p) => p.id === s.program_id);
      const batch = db.batches.find((b) => b.id === s.program_batch_id);
      return {
        ...s,
        program_name: program?.name || 'Program',
        batch_name: batch?.name || '-',
        assigned_mentor_id: mentor?.id || 1,
      };
    });
    return ok(res, sessions, 'Jadwal mengajar berhasil dimuat');
  });

  router.get('/mentor/session-logs', auth.requireAuth, (req, res) => {
    const mentor = db.mentors.find((m) => m.user_id === req.user.id);
    const logs = mentor
      ? db.mentorSessionLogs.filter((l) => l.mentor_id === mentor.id)
      : db.mentorSessionLogs;
    return ok(res, { data: logs, summary: { total_sessions: logs.length, total_honor: logs.reduce((s, l) => s + Number(l.honor_amount || 0), 0) } }, 'Log sesi mengajar berhasil dimuat');
  });

  router.get('/mentor/payslips/:id', auth.requireAuth, (req, res) => {
    const log = db.mentorSessionLogs.find((l) => l.id === Number(req.params.id));
    if (!log) return fail(res, 'Slip honor tidak ditemukan', 404);
    const mentor = db.mentors.find((m) => m.id === log.mentor_id);
    return ok(res, { ...log, mentor_name: mentor?.name || req.user.name, issued_at: log.created_at }, 'Slip honor berhasil dimuat');
  });

  router.get('/mentor/sessions/:sessionId/attendances', auth.requireAuth, (req, res) => {
    const sessionId = Number(req.params.sessionId);
    const session = db.sessions.find((s) => s.id === sessionId);
    if (!session) return fail(res, 'Sesi tidak ditemukan', 404);
    const enrollments = db.programAccesses
      .filter((a) => a.program_id === session.program_id)
      .map((a) => {
        const u = db.users.find((x) => x.id === a.user_id);
        const att = db.attendances.find((t) => t.session_id === sessionId && t.user_id === a.user_id);
        return {
          program_access_id: a.id,
          user_id: a.user_id,
          student_name: u?.name || `Siswa #${a.user_id}`,
          student_email: u?.email || '',
          status: att?.status || 'present',
          notes: att?.notes || '',
        };
      });
    return ok(res, { session, students: enrollments }, 'Daftar hadir berhasil dimuat');
  });

  router.post('/mentor/sessions/:sessionId/attendances', auth.requireAuth, (req, res) => {
    const sessionId = Number(req.params.sessionId);
    const list = Array.isArray(req.body?.attendances) ? req.body.attendances : [];
    for (const row of list) {
      const existing = db.attendances.find((a) => a.session_id === sessionId && a.user_id === Number(row.user_id));
      const u = db.users.find((x) => x.id === Number(row.user_id));
      if (existing) {
        existing.status = row.status;
        existing.notes = row.notes || '';
      } else {
        db.attendances.push({
          id: nextId(db.attendances),
          session_id: sessionId,
          program_access_id: Number(row.program_access_id),
          user_id: Number(row.user_id),
          student_name: u?.name || 'Siswa',
          status: row.status,
          check_in_at: new Date().toISOString(),
          notes: row.notes || '',
        });
      }
    }
    return ok(res, { updated: list.length }, 'Presensi siswa berhasil disimpan');
  });

  router.post('/mentor/sessions/:sessionId/complete-and-log', auth.requireAuth, (req, res) => {
    const sessionId = Number(req.params.sessionId);
    const mentor = db.mentors.find((m) => m.user_id === req.user.id) || db.mentors[0];
    const duration = Number(req.body?.duration_minutes) || 90;
    const rate = Number(req.body?.hourly_rate) || mentor?.hourly_rate || 150000;
    const honorAmount = Math.round((duration / 60) * rate);

    const log = {
      id: nextId(db.mentorSessionLogs),
      mentor_id: mentor?.id || 1,
      session_id: sessionId,
      topic: req.body?.topic || 'Sesi Kelas',
      notes: req.body?.notes || '',
      duration_minutes: duration,
      hourly_rate: rate,
      honor_amount: honorAmount,
      status: 'paid_to_wallet',
      created_at: new Date().toISOString(),
    };
    db.mentorSessionLogs.unshift(log);

    const { mentorWallet } = ensureWalletsForUser(db, req.user.id);
    mentorWallet.balance += honorAmount;
    db.walletTransactions.unshift({
      id: nextId(db.walletTransactions),
      wallet_id: mentorWallet.id,
      user_id: req.user.id,
      type: 'credit',
      reference_type: 'honor_session',
      reference_id: log.id,
      amount: honorAmount,
      balance_after: mentorWallet.balance,
      description: `Honor mengajar: ${log.topic}`,
      created_at: log.created_at,
    });
    return ok(res, log, 'Sesi selesai dan honor telah masuk ke Dompet Mentor', 201);
  });

  // ---- CBT Exams (Student) ----
  router.get('/exams/packages', auth.requireAuth, (req, res) => {
    const accessId = Number(req.query.program_access_id);
    const access = db.programAccesses.find((a) => a.id === accessId && (a.user_id === req.user.id || userIsAdmin(req.user)));
    if (!access) return ok(res, [], 'Paket ujian tidak ditemukan untuk enrollment ini');
    const pkgs = db.examPackages.filter((p) => p.program_id === access.program_id);
    return ok(res, pkgs, 'Daftar paket ujian berhasil dimuat');
  });

  router.get('/exams/packages/:id', auth.requireAuth, (req, res) => {
    const pkg = db.examPackages.find((p) => p.id === Number(req.params.id));
    if (!pkg) return fail(res, 'Paket ujian tidak ditemukan', 404);
    return ok(res, pkg, 'Detail paket ujian berhasil dimuat');
  });

  router.post('/exams/start', auth.requireAuth, (req, res) => {
    const packageId = Number(req.body?.package_id);
    const programAccessId = Number(req.body?.program_access_id);
    const pkg = db.examPackages.find((p) => p.id === packageId);
    if (!pkg) return fail(res, 'Paket ujian tidak ditemukan', 404);

    let attempt = db.examAttempts.find(
      (a) => a.user_id === req.user.id && a.package_id === packageId && !a.submitted_at
    );
    if (attempt) {
      return ok(res, { session_id: attempt.session_id, attempt_id: attempt.id, restored: true }, 'Melanjutkan sesi ujian sebelumnya');
    }

    attempt = {
      id: nextId(db.examAttempts),
      session_id: 1,
      package_id: packageId,
      program_access_id: programAccessId || null,
      user_id: req.user.id,
      started_at: new Date().toISOString(),
      submitted_at: null,
      score_total: null,
      passed: false,
      proctor_status: 'active',
      answers: pkg.question_ids.map((qid, idx) => ({
        id: idx + 1,
        question_id: qid,
        user_answer: null,
        flagged: false,
      })),
      proctor_logs: [],
    };
    db.examAttempts.unshift(attempt);
    return ok(res, { session_id: attempt.session_id, attempt_id: attempt.id, restored: false }, 'Ujian berhasil dimulai', 201);
  });

  router.get('/exams/:attemptId/questions', auth.requireAuth, (req, res) => {
    const attempt = db.examAttempts.find(
      (a) => a.id === Number(req.params.attemptId) && (a.user_id === req.user.id || userIsAdmin(req.user))
    );
    if (!attempt) return fail(res, 'Attempt ujian tidak ditemukan', 404);
    const pkg = db.examPackages.find((p) => p.id === attempt.package_id);
    const qList = (pkg?.question_ids || [])
      .map((qid, idx) => {
        const q = db.questions.find((x) => x.id === qid);
        if (!q) return null;
        const ans = attempt.answers.find((a) => a.question_id === qid);
        return {
          id: ans?.id || idx + 1,
          question_id: q.id,
          type: 'mcq',
          stem: q.stem,
          options: q.options,
          user_answer: ans?.user_answer || null,
          flagged: ans?.flagged || false,
        };
      })
      .filter(Boolean);
    return ok(res, qList, 'Questions retrieved successfully');
  });

  router.post('/exams/:attemptId/answers', auth.requireAuth, (req, res) => {
    const attempt = db.examAttempts.find((a) => a.id === Number(req.params.attemptId) && a.user_id === req.user.id);
    if (!attempt) return fail(res, 'Attempt tidak ditemukan', 404);
    if (attempt.submitted_at) return fail(res, 'Ujian sudah dikumpulkan', 422);
    const qid = Number(req.body?.question_id);
    let ans = attempt.answers.find((a) => a.question_id === qid);
    if (!ans) {
      ans = { id: nextId(attempt.answers), question_id: qid, user_answer: null, flagged: false };
      attempt.answers.push(ans);
    }
    ans.user_answer = req.body?.answer ?? null;
    return ok(res, null, 'Answer saved');
  });

  router.post('/exams/:attemptId/submit', auth.requireAuth, (req, res) => {
    const attempt = db.examAttempts.find((a) => a.id === Number(req.params.attemptId) && a.user_id === req.user.id);
    if (!attempt) return fail(res, 'Attempt tidak ditemukan', 404);
    const pkg = db.examPackages.find((p) => p.id === attempt.package_id);
    const qIds = pkg?.question_ids || [];
    let correct = 0;
    for (const qid of qIds) {
      const q = db.questions.find((x) => x.id === qid);
      const ans = attempt.answers.find((a) => a.question_id === qid);
      if (!q || !ans?.user_answer) continue;
      if (Array.isArray(q.correct_answer)) {
        if (q.correct_answer.includes(ans.user_answer)) correct += 1;
      } else if (String(q.correct_answer).toUpperCase() === String(ans.user_answer).toUpperCase()) {
        correct += 1;
      }
    }
    const score = qIds.length > 0 ? Math.round((correct / qIds.length) * 100) : 0;
    attempt.score_total = score;
    attempt.passed = score >= (pkg?.passing_grade || 60);
    attempt.proctor_status = 'completed';
    attempt.submitted_at = new Date().toISOString();

    if (attempt.passed) {
      const acc = ensurePointAccount(db, req.user.id);
      acc.balance += 50;
      acc.total_earned += 50;
      db.pointTransactions.unshift({
        id: nextId(db.pointTransactions),
        user_id: req.user.id,
        type: 'earn',
        amount: 50,
        balance_after: acc.balance,
        source_type: 'cbt_pass',
        description: `Reward kelulusan ${pkg?.name || 'Ujian CBT'}`,
        created_at: attempt.submitted_at,
      });
    }
    return ok(res, { score, submitted_at: attempt.submitted_at }, 'Exam submitted successfully');
  });

  router.get('/exams/:attemptId/result', auth.requireAuth, (req, res) => {
    const attempt = db.examAttempts.find(
      (a) => a.id === Number(req.params.attemptId) && (a.user_id === req.user.id || userIsAdmin(req.user))
    );
    if (!attempt) return fail(res, 'Attempt tidak ditemukan', 404);
    if (!attempt.submitted_at) return fail(res, 'Exam not yet submitted', 422);
    const pkg = db.examPackages.find((p) => p.id === attempt.package_id);
    return ok(
      res,
      {
        attempt_id: attempt.id,
        package_id: attempt.package_id,
        package_name: pkg?.name || 'Ujian CBT',
        score_total: attempt.score_total ?? 0,
        submitted_at: attempt.submitted_at,
      },
      'Exam result retrieved'
    );
  });

  router.post('/exams/:attemptId/log', auth.requireAuth, (req, res) => {
    const attempt = db.examAttempts.find((a) => a.id === Number(req.params.attemptId) && a.user_id === req.user.id);
    if (!attempt) return fail(res, 'Attempt tidak ditemukan', 404);
    const eventType = String(req.body?.type || 'info');
    const severity = ['visibility_hidden', 'multi_tab_detected', 'fullscreen_exit'].includes(eventType) ? 'warning' : 'info';
    const log = {
      id: nextId(attempt.proctor_logs || []),
      event_type: eventType,
      severity,
      details: req.body?.meta || {},
      created_at: new Date().toISOString(),
    };
    attempt.proctor_logs = attempt.proctor_logs || [];
    attempt.proctor_logs.unshift(log);
    if (severity === 'warning') {
      const pkg = db.examPackages.find((p) => p.id === attempt.package_id);
      attempt.proctor_status = 'warned';
      db.proctorIncidents.unshift({
        id: nextId(db.proctorIncidents),
        attempt_id: attempt.id,
        user_name: req.user.name,
        package_name: pkg?.name || 'Ujian',
        event_type: eventType,
        severity,
        details: req.body?.meta || {},
        created_at: log.created_at,
      });
    }
    return ok(res, log, 'Event logged');
  });

  router.post('/exams/:attemptId/heartbeat', auth.requireAuth, (_req, res) => {
    return ok(res, { alive: true, timestamp: new Date().toISOString() }, 'Heartbeat OK');
  });

  return router;
}
