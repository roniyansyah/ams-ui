import express from 'express';
import {
  fail,
  hashSecret,
  ok,
  paginate,
  userIsAdmin,
  userIsMentor,
  verifySecret,
} from '../auth.mjs';
import { ensurePointAccount, ensureWalletsForUser, nextId } from '../db.mjs';
import { validateCheckoutVoucher } from './public.mjs';
import {
  computeAccessScheduleQuota,
  hydrateBookingRequest,
  releaseBookingEscrow,
  settleBookingEscrowForSession,
} from '../services/bookingService.mjs';
import {
  expandRecurringDates,
  getIndonesianDayName,
  normalizeSlotStatus,
} from '../services/scheduleRecurrence.mjs';
import { evaluateQuestionAnswer, scoreSingleAttempt } from '../services/irtEngine.mjs';

function hydrateAccess(db, access) {
  const program = db.programs.find((p) => p.id === access.program_id);
  const batch = access.program_batch_id
    ? db.batches.find((b) => b.id === access.program_batch_id) || null
    : null;
  const programTags = (program?.tag_ids || [])
    .map((tid) => db.tags.find((t) => t.id === tid))
    .filter(Boolean)
    .map((t) => ({ id: t.id, code: t.code, name: t.name, group: t.group || null }));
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
      category_type: program?.category_type || null,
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
      configuration: c.configuration || null,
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

  router.post('/orders/:id/cancel', auth.requireAuth, (req, res) => {
    const order = db.orders.find(
      (o) => o.id === Number(req.params.id) && (o.user_id === req.user.id || userIsAdmin(req.user))
    );
    if (!order) return fail(res, 'Order tidak ditemukan', 404);
    if (order.status !== 'pending') {
      return fail(res, 'Hanya pesanan berstatus Menunggu Pembayaran yang dapat dibatalkan.', 422);
    }
    const now = new Date().toISOString();
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'Dibatalkan oleh pengguna';
    order.status = 'cancelled';
    order.cancelled_at = now;
    order.cancel_reason = reason;
    order.meta = {
      ...(order.meta || {}),
      cancel_reason: reason,
      cancelled_at: now,
    };
    order.updated_at = now;
    return ok(res, order, 'Pesanan berhasil dibatalkan');
  });

  router.post('/orders/:id/refund', auth.requireAuth, (req, res) => {
    const order = db.orders.find(
      (o) => o.id === Number(req.params.id) && (o.user_id === req.user.id || userIsAdmin(req.user))
    );
    if (!order) return fail(res, 'Order tidak ditemukan', 404);
    if (order.status !== 'paid') {
      return fail(res, 'Hanya pesanan berstatus Lunas yang dapat diajukan pengembalian.', 422);
    }
    const now = new Date().toISOString();
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'Pengajuan pengembalian dana oleh pengguna';
    order.status = 'refunded';
    order.refunded_at = now;
    order.refund_reason = reason;
    const refundAmount = Number(order.total || 0);
    if (!order.refund_wallet_tx_id && refundAmount > 0) {
      const { studentWallet } = ensureWalletsForUser(db, order.user_id);
      studentWallet.balance += refundAmount;
      studentWallet.updated_at = now;
      const txId = nextId(db.walletTransactions);
      db.walletTransactions.unshift({
        id: txId,
        wallet_id: studentWallet.id,
        user_id: order.user_id,
        type: 'credit',
        reference_type: 'refund_program',
        reference_id: order.id,
        amount: refundAmount,
        balance_after: studentWallet.balance,
        description: `Pengembalian dana (Refund) pesanan ${order.payment_reference}`,
        created_at: now,
      });
      order.refund_wallet_tx_id = txId;
    }
    order.meta = {
      ...(order.meta || {}),
      refund_reason: reason,
      refund_status: 'Dana dikembalikan ke Saldo Wallet',
      refund_wallet_tx_id: order.refund_wallet_tx_id || null,
      refunded_at: now,
    };
    order.updated_at = now;
    return ok(res, order, 'Pengembalian dana berhasil diproses ke Saldo Wallet');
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

  // ---- Student & Personal Schedule Calendar + Preferences + Note (with 10-step Undo/Redo history) ----
  const DEFAULT_SCHEDULE_COLORS = [
    '#0041c2',
    '#059669',
    '#d97706',
    '#7c3aed',
    '#e11d48',
    '#0284c7',
    '#65a30d',
    '#ea580c',
  ];
  const MAX_NOTE_HISTORY = 10;

  function ensureSchedulePreference(userId) {
    if (!Array.isArray(db.schedulePreferences)) db.schedulePreferences = [];
    let pref = db.schedulePreferences.find((p) => p.user_id === userId);
    if (!pref) {
      pref = {
        user_id: userId,
        hidden_program_ids: [],
        program_colors: {},
        updated_at: new Date().toISOString(),
      };
      db.schedulePreferences.push(pref);
    }
    return pref;
  }

  function ensureScheduleNote(userId) {
    if (!Array.isArray(db.scheduleNotes)) db.scheduleNotes = [];
    let note = db.scheduleNotes.find((n) => n.user_id === userId);
    if (!note) {
      const now = new Date().toISOString();
      note = {
        user_id: userId,
        items: [],
        history: [{ items: [], saved_at: now }],
        history_index: 0,
        updated_at: now,
      };
      db.scheduleNotes.push(note);
    }
    return note;
  }

  function sanitizeNoteItems(rawItems) {
    if (!Array.isArray(rawItems)) return [];
    return rawItems
      .map((item, idx) => ({
        id: typeof item?.id === 'string' && item.id.trim() ? item.id.trim() : `todo-${Date.now()}-${idx}`,
        text: typeof item?.text === 'string' ? item.text.trim().slice(0, 500) : '',
        checked: Boolean(item?.checked),
      }))
      .filter((item) => item.text.length > 0)
      .slice(0, 200);
  }

  router.get('/workspace/schedules', auth.requireAuth, (req, res) => {
    const myAccesses = db.programAccesses.filter(
      (a) => a.user_id === req.user.id && !a.archived_at
    );
    const pref = ensureSchedulePreference(req.user.id);
    const accessByProgramId = new Map();
    for (const acc of myAccesses) {
      accessByProgramId.set(acc.program_id, acc);
    }

    const programs = myAccesses.map((acc, idx) => {
      const program = db.programs.find((p) => p.id === acc.program_id);
      const batch = acc.program_batch_id
        ? db.batches.find((b) => b.id === acc.program_batch_id) || null
        : null;
      const colorKey = String(acc.program_id);
      const color =
        pref.program_colors?.[colorKey] ||
        DEFAULT_SCHEDULE_COLORS[idx % DEFAULT_SCHEDULE_COLORS.length];
      return {
        program_id: acc.program_id,
        access_id: acc.id,
        name: program?.name || 'Program',
        slug: program?.slug || 'program',
        category_type: program?.category_type || null,
        batch_name: batch?.name || null,
        status: acc.status,
        color,
        visible: !pref.hidden_program_ids.includes(acc.program_id),
      };
    });

    const programIdSet = new Set(myAccesses.map((a) => a.program_id));
    const nowMs = Date.now();
    const sessions = db.sessions
      .filter((s) => programIdSet.has(s.program_id))
      .map((s) => {
        const program = db.programs.find((p) => p.id === s.program_id);
        const batch = db.batches.find((b) => b.id === s.program_batch_id);
        const access = accessByProgramId.get(s.program_id);
        const endMs = new Date(s.ends_at || s.starts_at).getTime();
        const isCancelled = String(s.status || '').toUpperCase() === 'CANCELLED';
        const isCompleted = String(s.status || '').toUpperCase() === 'COMPLETED';
        const isPast = !isCancelled && endMs < nowMs;
        return {
          ...s,
          program_name: program?.name || 'Program',
          batch_name: batch?.name || null,
          access_id: access?.id || null,
          is_past: isPast,
          is_cancelled: isCancelled,
          is_completed: isCompleted,
        };
      })
      .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());

    return ok(
      res,
      {
        programs,
        sessions,
        preferences: {
          hidden_program_ids: pref.hidden_program_ids,
          program_colors: pref.program_colors,
          updated_at: pref.updated_at,
        },
      },
      'Jadwal belajar berhasil dimuat'
    );
  });

  router.get('/workspace/schedule-preferences', auth.requireAuth, (req, res) => {
    const pref = ensureSchedulePreference(req.user.id);
    return ok(res, pref, 'Preferensi kalender berhasil dimuat');
  });

  router.put('/workspace/schedule-preferences', auth.requireAuth, (req, res) => {
    const pref = ensureSchedulePreference(req.user.id);
    if (Array.isArray(req.body?.hidden_program_ids)) {
      pref.hidden_program_ids = Array.from(
        new Set(req.body.hidden_program_ids.map((id) => Number(id)).filter((id) => Number.isFinite(id)))
      );
    }
    if (req.body?.program_colors && typeof req.body.program_colors === 'object') {
      const nextColors = { ...(pref.program_colors || {}) };
      for (const [key, val] of Object.entries(req.body.program_colors)) {
        if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
          nextColors[String(key)] = val.trim().toLowerCase();
        }
      }
      pref.program_colors = nextColors;
    }
    pref.updated_at = new Date().toISOString();
    return ok(res, pref, 'Preferensi tampilan & warna program berhasil disimpan');
  });

  router.get('/workspace/schedule-note', auth.requireAuth, (req, res) => {
    const note = ensureScheduleNote(req.user.id);
    return ok(
      res,
      {
        items: note.items,
        history_count: note.history.length,
        history_index: note.history_index,
        max_history: MAX_NOTE_HISTORY,
        can_undo: note.history_index > 0,
        can_redo: note.history_index < note.history.length - 1,
        updated_at: note.updated_at,
        history: note.history.map((h, idx) => ({
          index: idx,
          saved_at: h.saved_at,
          item_count: h.items.length,
        })),
      },
      'Catatan to-do jadwal berhasil dimuat'
    );
  });

  router.put('/workspace/schedule-note', auth.requireAuth, (req, res) => {
    const note = ensureScheduleNote(req.user.id);
    const action = typeof req.body?.action === 'string' ? req.body.action : 'save';
    const now = new Date().toISOString();

    if (action === 'undo') {
      if (note.history_index > 0) {
        note.history_index -= 1;
        note.items = structuredClone(note.history[note.history_index].items);
        note.updated_at = now;
      }
    } else if (action === 'redo') {
      if (note.history_index < note.history.length - 1) {
        note.history_index += 1;
        note.items = structuredClone(note.history[note.history_index].items);
        note.updated_at = now;
      }
    } else {
      const sanitized = sanitizeNoteItems(req.body?.items);
      // Drop any redo branch past current history_index
      const baseHistory = note.history.slice(0, note.history_index + 1);
      baseHistory.push({ items: structuredClone(sanitized), saved_at: now });
      // Keep current state + up to MAX_NOTE_HISTORY (10) states back
      const maxSlots = MAX_NOTE_HISTORY + 1;
      const trimmed = baseHistory.length > maxSlots
        ? baseHistory.slice(baseHistory.length - maxSlots)
        : baseHistory;
      note.history = trimmed;
      note.history_index = trimmed.length - 1;
      note.items = structuredClone(sanitized);
      note.updated_at = now;
    }

    return ok(
      res,
      {
        items: note.items,
        history_count: note.history.length,
        history_index: note.history_index,
        max_history: MAX_NOTE_HISTORY,
        can_undo: note.history_index > 0,
        can_redo: note.history_index < note.history.length - 1,
        updated_at: note.updated_at,
        history: note.history.map((h, idx) => ({
          index: idx,
          saved_at: h.saved_at,
          item_count: h.items.length,
        })),
      },
      action === 'undo'
        ? 'Berhasil mengembalikan riwayat catatan sebelumnya'
        : action === 'redo'
          ? 'Berhasil memajukan riwayat catatan'
          : 'Catatan to-do jadwal berhasil disimpan ke database'
    );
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

  function isUserMentorAccount(user) {
    return userIsMentor(user) || db.mentors.some((m) => m.user_id === user?.id);
  }

  function resolveWalletTxCategory(referenceType) {
    const ref = String(referenceType || '').toLowerCase();
    if (ref.includes('withdraw')) return 'withdrawal';
    if (ref.includes('refund')) return 'refund';
    if (ref.includes('honor')) return 'honor';
    if (ref.includes('order_payment') || ref.includes('payment')) return 'payment';
    return 'other';
  }

  function getWithdrawalStatusLabel(status) {
    switch (status) {
      case 'completed':
        return 'Selesai';
      case 'rejected':
        return 'Ditolak';
      default:
        return 'Diproses';
    }
  }

  function enrichWalletTransaction(tx) {
    const wallet = db.wallets.find((w) => w.id === tx.wallet_id);
    const category = resolveWalletTxCategory(tx.reference_type);
    const wd = category === 'withdrawal'
      ? db.withdrawals.find((w) => w.id === Number(tx.reference_id)) || null
      : null;
    const order = (category === 'payment' || category === 'refund')
      ? db.orders.find((o) => o.id === Number(tx.reference_id)) || null
      : null;

    let status = 'completed';
    let statusLabel = 'Selesai';
    let referenceCode = `WLT-${String(tx.id).padStart(5, '0')}`;

    if (category === 'withdrawal' && wd) {
      status = wd.status === 'completed' ? 'completed' : wd.status === 'rejected' ? 'rejected' : 'pending';
      statusLabel = getWithdrawalStatusLabel(status);
      referenceCode = wd.transfer_reference || `WD-${String(wd.id).padStart(5, '0')}`;
    } else if (category === 'refund') {
      status = 'completed';
      statusLabel = 'Selesai';
      referenceCode = order?.payment_reference
        ? `RFD-${order.payment_reference}`
        : `RFD-${String(tx.reference_id || tx.id).padStart(4, '0')}`;
    } else if (order?.payment_reference) {
      referenceCode = order.payment_reference;
    } else if (category === 'honor') {
      referenceCode = `HNR-${String(tx.reference_id || tx.id).padStart(4, '0')}`;
    }

    return {
      ...tx,
      wallet_type: wallet?.type || 'student',
      category,
      status,
      status_label: statusLabel,
      reference_code: referenceCode,
      has_proof: category === 'withdrawal' || category === 'refund' || Boolean(wd?.proof_url),
    };
  }

  router.get('/wallet/me', auth.requireAuth, (req, res) => {
    const { studentWallet, mentorWallet } = ensureWalletsForUser(db, req.user.id);
    const txs = db.walletTransactions
      .filter((t) => t.user_id === req.user.id)
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
      .slice(0, 200)
      .map((tx) => enrichWalletTransaction(tx));

    const totalBalance = Number(studentWallet.balance || 0) + Number(mentorWallet.balance || 0);
    const totalPending = Number(studentWallet.pending_balance || 0) + Number(mentorWallet.pending_balance || 0);

    if (!Array.isArray(db.withdrawalChannels)) db.withdrawalChannels = [];
    const userChannels = db.withdrawalChannels
      .filter((c) => c.user_id === req.user.id)
      .sort((a, b) => Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary)) || String(b.updated_at || '').localeCompare(String(a.updated_at || '')));

    return ok(
      res,
      {
        has_pin: Boolean(req.user.pin_hash),
        is_pin_locked: Boolean(req.user.pin_locked_until && new Date(req.user.pin_locked_until).getTime() > Date.now()),
        is_mentor: isUserMentorAccount(req.user),
        total_balance: String(totalBalance),
        total_pending_balance: String(totalPending),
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
        withdrawal_channels: userChannels,
        primary_withdrawal_channel: userChannels[0] || null,
        recent_transactions: txs,
      },
      'Data dompet berhasil dimuat'
    );
  });

  function upsertWithdrawalChannel(userId, payload, source = 'settings') {
    if (!Array.isArray(db.withdrawalChannels)) db.withdrawalChannels = [];
    const bankName = String(payload.bank_name || '').trim();
    const bankAccountNumber = String(payload.bank_account_number || '').trim();
    const bankAccountName = String(payload.bank_account_name || '').trim();
    if (!bankName || !bankAccountNumber || !bankAccountName) return null;

    const now = new Date().toISOString();
    const existing = db.withdrawalChannels.find(
      (c) =>
        c.user_id === userId &&
        c.bank_name.toLowerCase() === bankName.toLowerCase() &&
        String(c.bank_account_number).trim() === bankAccountNumber
    );

    // Mark others non-primary when setting primary
    db.withdrawalChannels.forEach((c) => {
      if (c.user_id === userId) c.is_primary = false;
    });

    if (existing) {
      existing.bank_name = bankName;
      existing.bank_account_number = bankAccountNumber;
      existing.bank_account_name = bankAccountName;
      existing.is_primary = true;
      existing.source = source;
      existing.updated_at = now;
      return existing;
    }

    const record = {
      id: nextId(db.withdrawalChannels),
      user_id: userId,
      bank_name: bankName,
      bank_account_number: bankAccountNumber,
      bank_account_name: bankAccountName,
      is_primary: true,
      source,
      created_at: now,
      updated_at: now,
    };
    db.withdrawalChannels.unshift(record);
    return record;
  }

  router.get('/wallet/withdrawal-channels', auth.requireAuth, (req, res) => {
    if (!Array.isArray(db.withdrawalChannels)) db.withdrawalChannels = [];
    const channels = db.withdrawalChannels
      .filter((c) => c.user_id === req.user.id)
      .sort((a, b) => Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary)) || String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
    return ok(res, channels, 'Daftar rekening penarikan berhasil dimuat');
  });

  router.put('/wallet/withdrawal-channel', auth.requireAuth, (req, res) => {
    if (!isUserMentorAccount(req.user)) {
      return fail(res, 'Pengaturan rekening penarikan honor hanya aktif untuk akun Mentor.', 403);
    }
    const saved = upsertWithdrawalChannel(req.user.id, req.body || {}, 'settings');
    if (!saved) {
      return fail(res, 'Nama bank, nomor rekening, dan nama pemilik rekening wajib diisi.', 422);
    }
    return ok(res, saved, 'Rekening penarikan honor berhasil disimpan');
  });

  router.get('/wallet/transactions/:id', auth.requireAuth, (req, res) => {
    const txId = Number(req.params.id);
    const rawTx = db.walletTransactions.find(
      (t) => t.id === txId && (t.user_id === req.user.id || userIsAdmin(req.user))
    );
    if (!rawTx) return fail(res, 'Detail mutasi saldo tidak ditemukan.', 404);

    const tx = enrichWalletTransaction(rawTx);
    const owner = db.users.find((u) => u.id === rawTx.user_id);

    let withdrawal = null;
    let refund = null;
    let honor = null;
    let order = null;
    let timeline = [];

    if (tx.category === 'withdrawal') {
      const wd = db.withdrawals.find((w) => w.id === Number(rawTx.reference_id)) || null;
      if (wd) {
        const approver = wd.approved_by ? db.users.find((u) => u.id === wd.approved_by) : null;
        withdrawal = {
          ...wd,
          approved_by_name: approver?.name || (wd.status === 'completed' ? 'Tim Keuangan Arkanin' : null),
        };
        const isDone = wd.status === 'completed';
        const isRejected = wd.status === 'rejected';
        timeline = [
          {
            step: 1,
            title: 'Pengajuan Dikirim',
            description: `Permintaan tarik honor ke ${wd.bank_name} (${wd.bank_account_number}) a.n. ${wd.bank_account_name}.`,
            timestamp: wd.created_at,
            state: 'done',
          },
          {
            step: 2,
            title: isRejected ? 'Penarikan Ditolak' : isDone ? 'Transfer Selesai' : 'Diproses Admin Keuangan',
            description: isRejected
              ? 'Dana telah dikembalikan penuh ke Saldo Wallet Anda.'
              : isDone
              ? `Transfer berhasil dengan nomor referensi ${wd.transfer_reference || tx.reference_code}.`
              : 'Menunggu verifikasi dan transfer ke rekening tujuan oleh tim keuangan.',
            timestamp: wd.status === 'pending' ? null : wd.updated_at,
            state: isRejected ? 'rejected' : isDone ? 'done' : 'current',
          },
        ];
      }
    } else if (tx.category === 'refund') {
      const linkedOrder = db.orders.find((o) => o.id === Number(rawTx.reference_id)) || null;
      refund = {
        order_id: linkedOrder?.id || null,
        payment_reference: linkedOrder?.payment_reference || tx.reference_code,
        program_names: linkedOrder?.items?.map((i) => i.program_name) || [],
        refund_reason: linkedOrder?.refund_reason || linkedOrder?.meta?.refund_reason || rawTx.description,
        refunded_at: linkedOrder?.refunded_at || rawTx.created_at,
        destination: 'Saldo Wallet Terpadu',
        status: 'completed',
        status_label: 'Selesai',
      };
      timeline = [
        {
          step: 1,
          title: 'Pengajuan Refund Diterima',
          description: refund.refund_reason,
          timestamp: refund.refunded_at,
          state: 'done',
        },
        {
          step: 2,
          title: 'Dana Masuk ke Saldo Wallet',
          description: `Sebesar Rp${Number(rawTx.amount).toLocaleString('id-ID')} telah dikreditkan otomatis ke Saldo Wallet Anda.`,
          timestamp: rawTx.created_at,
          state: 'done',
        },
      ];
    } else if (tx.category === 'honor') {
      const log = db.mentorSessionLogs.find((l) => l.id === Number(rawTx.reference_id)) || null;
      if (log) {
        honor = {
          id: log.id,
          topic: log.topic,
          duration_minutes: log.duration_minutes,
          hourly_rate: log.hourly_rate,
          honor_amount: log.honor_amount,
          notes: log.notes || null,
          created_at: log.created_at,
        };
      }
      timeline = [
        {
          step: 1,
          title: 'Sesi Mengajar Selesai',
          description: log?.topic || rawTx.description,
          timestamp: log?.created_at || rawTx.created_at,
          state: 'done',
        },
        {
          step: 2,
          title: 'Honor Masuk Saldo Wallet',
          description: 'Honor telah tersedia dan dapat ditarik ke rekening mentor.',
          timestamp: rawTx.created_at,
          state: 'done',
        },
      ];
    } else if (tx.category === 'payment') {
      const linkedOrder = db.orders.find((o) => o.id === Number(rawTx.reference_id)) || null;
      if (linkedOrder) {
        order = {
          id: linkedOrder.id,
          payment_reference: linkedOrder.payment_reference,
          status: linkedOrder.status,
          total: linkedOrder.total,
          items: linkedOrder.items || [],
        };
      }
      timeline = [
        {
          step: 1,
          title: 'Pembayaran Terverifikasi',
          description: rawTx.description,
          timestamp: rawTx.created_at,
          state: 'done',
        },
      ];
    } else {
      timeline = [
        {
          step: 1,
          title: 'Transaksi Tercatat',
          description: rawTx.description,
          timestamp: rawTx.created_at,
          state: 'done',
        },
      ];
    }

    const proof = {
      receipt_number: tx.reference_code,
      issued_at: withdrawal?.updated_at || rawTx.created_at,
      proof_url: withdrawal?.proof_url || null,
      sender:
        tx.category === 'withdrawal'
          ? 'Arkanin Finance (Saldo Wallet Mentor)'
          : tx.category === 'refund'
          ? 'Arkanin Finance (Pengembalian Dana Program)'
          : tx.category === 'honor'
          ? 'Arkanin Learning (Honor Mengajar)'
          : owner?.name || req.user.name,
      recipient:
        tx.category === 'withdrawal' && withdrawal
          ? `${withdrawal.bank_name} · ${withdrawal.bank_account_number} a.n. ${withdrawal.bank_account_name}`
          : `${owner?.name || req.user.name} (Saldo Wallet Terpadu)`,
      method:
        tx.category === 'withdrawal' && withdrawal
          ? `Transfer Bank (${withdrawal.bank_name})`
          : tx.category === 'refund'
          ? 'Kredit Langsung ke Saldo Wallet'
          : tx.category === 'honor'
          ? 'Kredit Honor ke Saldo Wallet'
          : 'Saldo Wallet Terpadu',
      amount: Number(rawTx.amount),
      balance_after: Number(rawTx.balance_after),
      status: tx.status,
      status_label: tx.status_label,
    };

    return ok(
      res,
      {
        transaction: tx,
        withdrawal,
        refund,
        honor,
        order,
        timeline,
        proof,
      },
      'Detail mutasi saldo berhasil dimuat'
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

    const { studentWallet, mentorWallet } = ensureWalletsForUser(db, req.user.id);
    const amount = Number(order.total);
    const totalAvailable = Number(studentWallet.balance || 0) + Number(mentorWallet.balance || 0);
    if (totalAvailable < amount) return fail(res, 'Saldo dompet tidak mencukupi.', 422);

    let usedWallet = studentWallet;
    if (studentWallet.balance >= amount) {
      studentWallet.balance -= amount;
      usedWallet = studentWallet;
    } else {
      const remaining = amount - studentWallet.balance;
      studentWallet.balance = 0;
      mentorWallet.balance -= remaining;
      usedWallet = mentorWallet;
    }
    order.status = 'paid';
    order.payment_provider = 'wallet';
    order.paid_at = new Date().toISOString();
    order.updated_at = order.paid_at;

    db.walletTransactions.unshift({
      id: nextId(db.walletTransactions),
      wallet_id: usedWallet.id,
      user_id: req.user.id,
      type: 'debit',
      reference_type: 'order_payment',
      reference_id: order.id,
      amount,
      balance_after: Number(studentWallet.balance || 0) + Number(mentorWallet.balance || 0),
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
    if (!isUserMentorAccount(req.user)) {
      return fail(res, 'Fitur tarik honor ke rekening hanya aktif untuk akun Mentor.', 403);
    }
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
    upsertWithdrawalChannel(
      req.user.id,
      { bank_name, bank_account_number, bank_account_name },
      'wallet_withdraw'
    );

    const tx = {
      id: nextId(db.walletTransactions),
      wallet_id: targetWallet.id,
      user_id: req.user.id,
      type: 'debit',
      reference_type: 'withdrawal',
      reference_id: wd.id,
      amount: numAmount,
      balance_after: targetWallet.balance,
      description: `Penarikan honor ke rekening ${bank_name} ${bank_account_number}`,
      created_at: now,
    };
    db.walletTransactions.unshift(tx);
    return ok(res, { ...wd, wallet_transaction_id: tx.id }, 'Pengajuan penarikan honor berhasil dikirim', 201);
  });

  // ---- Mentor Portal (A-Teams) ----
  router.get('/mentor/schedules', auth.requireAuth, (req, res) => {
    const mentor = db.mentors.find((m) => m.user_id === req.user.id);
    const nowMs = Date.now();
    const relevantSessions = mentor
      ? db.sessions.filter(
          (s) =>
            !Array.isArray(s.mentor_assignments) ||
            s.mentor_assignments.length === 0 ||
            s.mentor_assignments.some((ma) => ma.mentor_id === mentor.id)
        )
      : db.sessions;

    const sessions = relevantSessions
      .map((s) => {
        const program = db.programs.find((p) => p.id === s.program_id);
        const batch = db.batches.find((b) => b.id === s.program_batch_id);
        const log = db.mentorSessionLogs.find(
          (l) => l.session_id === s.id && (!mentor || l.mentor_id === mentor.id)
        );
        const endMs = new Date(s.ends_at || s.starts_at).getTime();
        const isCancelled = String(s.status || '').toUpperCase() === 'CANCELLED';
        const isCompleted = String(s.status || '').toUpperCase() === 'COMPLETED' || Boolean(log);
        const isPast = !isCancelled && endMs < nowMs;
        return {
          ...s,
          program_name: program?.name || 'Program',
          batch_name: batch?.name || '-',
          assigned_mentor_id: mentor?.id || 1,
          is_logged: Boolean(log),
          honor: log?.honor_amount ?? null,
          is_past: isPast,
          is_cancelled: isCancelled,
          is_completed: isCompleted,
        };
      })
      .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());

    return ok(
      res,
      sessions,
      'Jadwal mengajar berhasil dimuat'
    );
  });

  // ---- Mentor Teaching Available Time (self-service backed by db.availableTimes) ----
  const MENTOR_LOCKED_STATUSES = new Set(['confirmed', 'in_progress', 'completed']);

  function resolveMentorForUser(user) {
    return db.mentors.find((m) => m.user_id === user.id) || db.mentors[0] || null;
  }

  function resolveMentorProfileTopics(mentor) {
    if (!mentor) return [];
    const allTopics = Array.isArray(db.learningTopics) ? db.learningTopics : [];
    const topicIds = Array.isArray(mentor.topic_ids) ? mentor.topic_ids.map(Number) : [];
    if (topicIds.length > 0) {
      const matched = allTopics
        .filter((t) => topicIds.includes(Number(t.id)))
        .map((t) => ({ id: t.id, name: t.name, code: t.code }));
      if (matched.length > 0) return matched;
    }
    const raw = String(mentor.learning_topic || mentor.specialization || '').trim();
    if (!raw) return [];
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name, i) => ({ id: i + 1, name }));
  }

  function hydrateAvailableSlot(slot) {
    const mentor = db.mentors.find((m) => Number(m.id) === Number(slot.mentor_id)) || null;
    const mentorBranch = mentor?.branch_id
      ? db.branches.find((b) => Number(b.id) === Number(mentor.branch_id)) || null
      : null;
    const branch = slot.branch_id
      ? db.branches.find((b) => Number(b.id) === Number(slot.branch_id)) || null
      : mentorBranch;
    const room = slot.physical_room_id
      ? db.physicalRooms.find((r) => Number(r.id) === Number(slot.physical_room_id)) || null
      : null;
    const dateStr = String(slot.date || '').slice(0, 10);
    return {
      ...slot,
      date: dateStr,
      day_name: getIndonesianDayName(dateStr),
      slot_status: normalizeSlotStatus(slot.slot_status, 'available'),
      source_flow: slot.source_flow === 'mentor_to_admin' ? 'mentor_to_admin' : 'admin_to_mentor',
      mentor_branch: mentorBranch
        ? { id: mentorBranch.id, name: mentorBranch.name, code: mentorBranch.code, type: mentorBranch.type || 'Chapter' }
        : null,
      branch: branch
        ? { id: branch.id, name: branch.name, code: branch.code, type: branch.type || 'Chapter' }
        : null,
      physical_room: room
        ? { id: room.id, name: room.room_name || room.name, room_name: room.room_name || room.name, code: room.code, branch_id: room.branch_id }
        : null,
    };
  }

  function timeToMinutes(hhmm) {
    const [h, m] = String(hhmm || '00:00').split(':').map(Number);
    return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
  }

  function minutesToTime(total) {
    const clamped = Math.max(0, Math.min(23 * 60 + 59, total));
    const h = String(Math.floor(clamped / 60)).padStart(2, '0');
    const m = String(clamped % 60).padStart(2, '0');
    return `${h}:${m}`;
  }

  router.get('/mentor/available-times', auth.requireAuth, (req, res) => {
    const mentor = resolveMentorForUser(req.user);
    const list = (db.availableTimes || [])
      .filter((s) => !mentor || s.mentor_id === mentor.id)
      .map(hydrateAvailableSlot)
      .sort((a, b) => {
        const dateCmp = String(a.date || '').localeCompare(String(b.date || ''));
        if (dateCmp !== 0) return dateCmp;
        return String(a.start_time || '').localeCompare(String(b.start_time || ''));
      });

    return ok(
      res,
      {
        slots: list,
        branches: (db.branches || []).map((b) => ({ id: b.id, name: b.name, code: b.code, type: b.type || 'Chapter' })),
        rooms: (db.physicalRooms || []).map((r) => ({
          id: r.id,
          branch_id: r.branch_id,
          name: r.room_name || r.name,
          room_name: r.room_name || r.name,
          code: r.code,
          capacity: r.capacity,
        })),
        learning_topics: resolveMentorProfileTopics(mentor),
        mentor_id: mentor?.id || null,
        mentor_name: mentor?.name || req.user.name,
      },
      'Slot ketersediaan mengajar berhasil dimuat'
    );
  });

  router.post('/mentor/available-times', auth.requireAuth, (req, res) => {
    const mentor = resolveMentorForUser(req.user);
    if (!Array.isArray(db.availableTimes)) db.availableTimes = [];

    const mode = req.body?.mode === 'bulk' ? 'bulk' : 'single';
    const mentorTopics = resolveMentorProfileTopics(mentor);
    const topic = String(req.body?.learning_topic || '').trim() || mentorTopics[0]?.name || 'Konsultasi / Mengajar Umum';
    const teachingMode = ['ONLINE', 'OFFLINE', 'HYBRID'].includes(String(req.body?.teaching_mode || '').toUpperCase())
      ? String(req.body.teaching_mode).toUpperCase()
      : 'ONLINE';
    const branchId = req.body?.branch_id ? Number(req.body.branch_id) : (mentor?.branch_id || req.user.branch_id || 1);
    const roomId = req.body?.physical_room_id ? Number(req.body.physical_room_id) : null;
    const roomObj = roomId ? db.physicalRooms.find((r) => r.id === roomId) : null;
    const location =
      String(req.body?.location || '').trim() ||
      (roomObj ? (roomObj.room_name || roomObj.name) : teachingMode === 'ONLINE' ? 'Ruang Online (Zoom/Meet)' : 'Lokasi Cabang');
    const maxCapacity = Math.max(1, Number(req.body?.max_capacity) || 1);
    const notes = String(req.body?.notes || '').trim() || null;
    const feeMinRaw = req.body?.fee_min !== undefined && req.body?.fee_min !== '' ? Number(req.body.fee_min) : null;
    const feeMaxRaw = req.body?.fee_max !== undefined && req.body?.fee_max !== '' ? Number(req.body.fee_max) : null;
    const feeMin = feeMinRaw !== null && Number.isFinite(feeMinRaw) && feeMinRaw >= 0 ? feeMinRaw : null;
    const feeMax = feeMaxRaw !== null && Number.isFinite(feeMaxRaw) && feeMaxRaw >= 0 ? feeMaxRaw : feeMin;
    const feeUnit = req.body?.fee_unit === 'PER_HOUR' ? 'PER_HOUR' : 'PER_SESSION';
    const programId = req.body?.program_id ? Number(req.body.program_id) : null;
    const createdSlots = [];

    if (mode === 'bulk') {
      const startDateStr = String(req.body?.start_date || '').slice(0, 10);
      const endDateStr = String(req.body?.end_date || startDateStr).slice(0, 10);
      const repeatType = ['daily', 'weekly', 'monthly'].includes(String(req.body?.repeat_type || '').toLowerCase())
        ? String(req.body.repeat_type).toLowerCase()
        : 'weekly';
      const repeatInterval = Math.max(1, Math.min(36, Math.floor(Number(req.body?.repeat_interval) || 1)));
      const startMin = timeToMinutes(req.body?.start_time || '09:00');
      const endMin = timeToMinutes(req.body?.end_time || '15:00');
      const duration = Math.max(15, Math.min(360, Number(req.body?.duration_minutes) || 60));
      const breakMin = Math.max(0, Math.min(120, Number(req.body?.break_minutes) || 0));
      const allowedDays = Array.isArray(req.body?.days_of_week)
        ? req.body.days_of_week.map(Number)
        : [1, 2, 3, 4, 5];

      if (!startDateStr || !endDateStr || endMin < startMin + duration) {
        return fail(res, 'Pastikan rentang tanggal, durasi, dan jam mulai–selesai valid.', 422);
      }

      const dates = expandRecurringDates({
        startDate: startDateStr,
        endDate: endDateStr,
        repeatType,
        repeatInterval,
        daysOfWeek: allowedDays,
        maxDates: 120,
      });
      if (dates.length === 0) {
        return fail(res, 'Tidak ada tanggal yang cocok dengan aturan pengulangan yang dipilih.', 422);
      }

      for (const dateKey of dates) {
        if (createdSlots.length >= 120) break;
        for (let t = startMin; t + duration <= endMin && createdSlots.length < 120; t += duration + breakMin) {
          const slot = {
            id: nextId(db.availableTimes),
            mentor_id: mentor?.id || 1,
            branch_id: branchId,
            physical_room_id: roomId,
            learning_topic: topic,
            date: dateKey,
            start_time: minutesToTime(t),
            end_time: minutesToTime(t + duration),
            duration_minutes: duration,
            teaching_mode: teachingMode,
            source_flow: 'mentor_to_admin',
            repeat_type: repeatType,
            repeat_interval: repeatInterval,
            max_capacity: maxCapacity,
            program_id: programId,
            fee_min: feeMin,
            fee_max: feeMax,
            fee_unit: feeUnit,
            slot_status: 'pending',
            location,
            notes,
            created_at: new Date().toISOString(),
          };
          db.availableTimes.push(slot);
          createdSlots.push(hydrateAvailableSlot(slot));
        }
      }
      if (createdSlots.length === 0) {
        return fail(res, 'Tidak ada slot yang terbentuk dari kombinasi pengulangan dan durasi tersebut.', 422);
      }
    } else {
      const dateStr = String(req.body?.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const startTime = String(req.body?.start_time || '16:00').slice(0, 5);
      const endTime = String(req.body?.end_time || '17:30').slice(0, 5);
      const duration = timeToMinutes(endTime) - timeToMinutes(startTime);
      if (!dateStr || duration <= 0) {
        return fail(res, 'Tanggal dan rentang jam selesai harus setelah jam mulai.', 422);
      }
      const slot = {
        id: nextId(db.availableTimes),
        mentor_id: mentor?.id || 1,
        branch_id: branchId,
        physical_room_id: roomId,
        learning_topic: topic,
        date: dateStr,
        start_time: startTime,
        end_time: endTime,
        duration_minutes: duration,
        teaching_mode: teachingMode,
        source_flow: 'mentor_to_admin',
        max_capacity: maxCapacity,
        program_id: programId,
        fee_min: feeMin,
        fee_max: feeMax,
        fee_unit: feeUnit,
        slot_status: 'pending',
        location,
        notes,
        created_at: new Date().toISOString(),
      };
      db.availableTimes.push(slot);
      createdSlots.push(hydrateAvailableSlot(slot));
    }

    return ok(
      res,
      { created: createdSlots, count: createdSlots.length },
      `${createdSlots.length} slot waktu mengajar berhasil diajukan ke admin (Pending)`,
      201
    );
  });

  router.patch('/mentor/available-times/:id', auth.requireAuth, (req, res) => {
    const mentor = resolveMentorForUser(req.user);
    const slot = (db.availableTimes || []).find(
      (s) => s.id === Number(req.params.id) && (!mentor || s.mentor_id === mentor.id)
    );
    if (!slot) return fail(res, 'Slot waktu tidak ditemukan.', 404);
    const currentStatus = normalizeSlotStatus(slot.slot_status, 'available');
    if (MENTOR_LOCKED_STATUSES.has(currentStatus)) {
      return fail(res, 'Slot yang sudah dikonfirmasi / berlangsung / selesai tidak dapat diubah.', 422);
    }

    if (req.body?.slot_status !== undefined) {
      slot.slot_status = normalizeSlotStatus(req.body.slot_status, currentStatus);
    }
    if (typeof req.body?.learning_topic === 'string' && req.body.learning_topic.trim()) {
      slot.learning_topic = req.body.learning_topic.trim();
    }
    if (typeof req.body?.date === 'string' && req.body.date.slice(0, 10)) {
      slot.date = req.body.date.slice(0, 10);
    }
    if (typeof req.body?.start_time === 'string') slot.start_time = req.body.start_time.slice(0, 5);
    if (typeof req.body?.end_time === 'string') slot.end_time = req.body.end_time.slice(0, 5);
    const recalculated = timeToMinutes(slot.end_time) - timeToMinutes(slot.start_time);
    if (recalculated > 0) slot.duration_minutes = recalculated;
    if (typeof req.body?.location === 'string') slot.location = req.body.location.trim();
    if (req.body?.notes !== undefined) slot.notes = String(req.body.notes || '').trim() || null;
    if (req.body?.fee_min !== undefined) slot.fee_min = req.body.fee_min === '' ? null : Number(req.body.fee_min);
    if (req.body?.fee_max !== undefined) slot.fee_max = req.body.fee_max === '' ? null : Number(req.body.fee_max);
    if (req.body?.fee_unit === 'PER_HOUR' || req.body?.fee_unit === 'PER_SESSION') slot.fee_unit = req.body.fee_unit;
    slot.updated_at = new Date().toISOString();

    return ok(res, hydrateAvailableSlot(slot), 'Slot ketersediaan berhasil diperbarui');
  });

  router.delete('/mentor/available-times/:id', auth.requireAuth, (req, res) => {
    const mentor = resolveMentorForUser(req.user);
    const idx = (db.availableTimes || []).findIndex(
      (s) => s.id === Number(req.params.id) && (!mentor || s.mentor_id === mentor.id)
    );
    if (idx < 0) return fail(res, 'Slot waktu tidak ditemukan.', 404);
    const currentStatus = normalizeSlotStatus(db.availableTimes[idx].slot_status, 'available');
    if (MENTOR_LOCKED_STATUSES.has(currentStatus)) {
      return fail(res, 'Slot yang sudah dikonfirmasi / berlangsung / selesai tidak dapat dihapus.', 422);
    }
    db.availableTimes.splice(idx, 1);
    return ok(res, null, 'Slot ketersediaan berhasil dihapus');
  });

  router.get('/mentor/session-logs', auth.requireAuth, (req, res) => {
    const mentor = db.mentors.find((m) => m.user_id === req.user.id);
    const rawLogs = mentor
      ? db.mentorSessionLogs.filter((l) => l.mentor_id === mentor.id)
      : db.mentorSessionLogs;
    const logs = rawLogs.map((l) => {
      const session = db.sessions.find((s) => s.id === l.session_id);
      const program = session ? db.programs.find((p) => p.id === session.program_id) : null;
      const presentCount = db.attendances.filter(
        (a) => a.session_id === l.session_id && (a.status === 'present' || a.status === 'late')
      ).length;
      return {
        ...l,
        payslip_number: `SLIP-ARK-${String(l.id).padStart(4, '0')}`,
        program_name: program?.name || 'Program Arkanin',
        student_count: presentCount || l.student_count || 0,
        total_honor: Number(l.honor_amount ?? l.total_honor ?? 0),
      };
    });
    return ok(
      res,
      {
        data: logs,
        summary: {
          total_sessions: logs.length,
          total_honor: logs.reduce((s, l) => s + Number(l.honor_amount ?? l.total_honor ?? 0), 0),
        },
      },
      'Log sesi mengajar berhasil dimuat'
    );
  });

  router.get('/mentor/payslips/:id', auth.requireAuth, (req, res) => {
    const log = db.mentorSessionLogs.find((l) => l.id === Number(req.params.id));
    if (!log) return fail(res, 'Slip honor tidak ditemukan', 404);
    const mentor = db.mentors.find((m) => m.id === log.mentor_id);
    const session = db.sessions.find((s) => s.id === log.session_id);
    const program = session ? db.programs.find((p) => p.id === session.program_id) : null;
    const presentCount = db.attendances.filter(
      (a) => a.session_id === log.session_id && (a.status === 'present' || a.status === 'late')
    ).length;
    const totalHonor = Number(log.honor_amount ?? log.total_honor ?? 0);
    return ok(
      res,
      {
        ...log,
        payslip_number: `SLIP-ARK-${String(log.id).padStart(4, '0')}`,
        mentor: {
          name: mentor?.name || req.user.name,
          specialization: mentor?.specialization || 'Pengajar A-Teams',
        },
        session: {
          program: program?.name || 'Program Arkanin',
          topic: log.topic,
          duration_minutes: log.duration_minutes,
          student_count: presentCount || log.student_count || 0,
        },
        payment: {
          total_honor: totalHonor,
          hourly_rate: Number(log.hourly_rate || 0),
        },
        mentor_name: mentor?.name || req.user.name,
        issued_at: log.created_at,
      },
      'Slip honor berhasil dimuat'
    );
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
    // Settle linked booking escrow hold if this session originated from a booking request
    settleBookingEscrowForSession(db, ensureWalletsForUser, sessionId);
    return ok(res, log, 'Sesi selesai dan honor telah masuk ke Dompet Mentor', 201);
  });

  // ---- Schedule Quotas, Mentor Slot Marketplace & Dual Booking Requests ----
  router.get('/workspace/schedule-quotas', auth.requireAuth, (req, res) => {
    const accesses = (db.programAccesses || []).filter(
      (a) => a.user_id === req.user.id && ['ACTIVE', 'WAITING', 'COMPLETED'].includes(a.status)
    );
    const quotas = accesses.map((a) => computeAccessScheduleQuota(db, a));
    const { studentWallet, mentorWallet } = ensureWalletsForUser(db, req.user.id);
    const activeMentors = (db.mentors || []).filter(
      (m) => m.is_active !== false && m.row_status !== 0 && m.row_status !== -1
    );
    const resolvePublicMentorInfo = (m) => {
      const topicIds = Array.isArray(m.topic_ids) ? m.topic_ids.map(Number) : [];
      const topicNames = topicIds.length > 0
        ? topicIds
            .map((tid) => (db.learningTopics || []).find((t) => Number(t.id) === tid)?.name)
            .filter(Boolean)
        : String(m.learning_topic || m.specialization || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
      return {
        id: m.id,
        name: m.name,
        specialization: topicNames.join(', ') || m.specialization || 'Pengajar A-Teams',
        learning_topics: topicNames,
        bio: m.bio || null,
        experience_years: Number(m.experience_years || 0),
        hourly_rate: Number(m.hourly_rate || 0),
      };
    };
    const mentors = activeMentors.map((m) => resolvePublicMentorInfo(m));
    return ok(
      res,
      {
        quotas,
        mentors,
        wallet_balance: Number(studentWallet.balance || 0) + Number(mentorWallet.balance || 0),
        wallet_pending: Number(studentWallet.pending_balance || 0) + Number(mentorWallet.pending_balance || 0),
      },
      'Kuota pertemuan jadwal berhasil dimuat'
    );
  });

  router.get('/workspace/available-mentor-slots', auth.requireAuth, (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    const programId = req.query.program_id ? Number(req.query.program_id) : null;
    const activeMentorMap = new Map(
      (db.mentors || [])
        .filter((m) => m.is_active !== false && m.row_status !== 0 && m.row_status !== -1)
        .map((m) => [Number(m.id), m])
    );
    let slots = (db.availableTimes || [])
      .filter((s) => s.slot_status === 'available' && activeMentorMap.has(Number(s.mentor_id)))
      .map((s) => {
        const mentor = activeMentorMap.get(Number(s.mentor_id));
        const program = s.program_id
          ? (db.programs || []).find((p) => p.id === Number(s.program_id))
          : null;
        const topicIds = mentor && Array.isArray(mentor.topic_ids) ? mentor.topic_ids.map(Number) : [];
        const topicNames = mentor
          ? topicIds.length > 0
            ? topicIds
                .map((tid) => (db.learningTopics || []).find((t) => Number(t.id) === tid)?.name)
                .filter(Boolean)
            : String(mentor.learning_topic || mentor.specialization || '')
                .split(',')
                .map((x) => x.trim())
                .filter(Boolean)
          : [];
        return {
          ...hydrateAvailableSlot(s),
          mentor: mentor
            ? {
                id: mentor.id,
                name: mentor.name,
                specialization: topicNames.join(', ') || mentor.specialization || 'Pengajar A-Teams',
                learning_topics: topicNames,
                bio: mentor.bio || null,
                experience_years: Number(mentor.experience_years || 0),
              }
            : { id: s.mentor_id, name: 'Mentor A-Teams', specialization: 'Umum', learning_topics: [], bio: null, experience_years: 0 },
          program: program ? { id: program.id, name: program.name } : null,
        };
      });
    if (programId) {
      slots = slots.filter((s) => !s.program_id || Number(s.program_id) === programId);
    }
    if (search) {
      slots = slots.filter((s) =>
        `${s.learning_topic || ''} ${s.mentor?.name || ''} ${s.mentor?.specialization || ''} ${s.program?.name || ''} ${s.location || ''}`
          .toLowerCase()
          .includes(search)
      );
    }
    slots.sort((a, b) => `${a.date} ${a.start_time}`.localeCompare(`${b.date} ${b.start_time}`));
    return ok(res, slots, 'Daftar slot tersedia mentor berhasil dimuat');
  });

  router.get('/workspace/booking-requests', auth.requireAuth, (req, res) => {
    if (!Array.isArray(db.bookingRequests)) db.bookingRequests = [];
    const list = db.bookingRequests
      .filter((r) => Number(r.student_user_id) === Number(req.user.id))
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
      .map((r) => hydrateBookingRequest(db, r));
    return ok(res, list, 'Daftar pengajuan jadwal berhasil dimuat');
  });

  router.post('/workspace/booking-requests', auth.requireAuth, (req, res) => {
    if (!Array.isArray(db.bookingRequests)) db.bookingRequests = [];
    const sourceFlow = req.body?.source_flow === 'MENTOR_SLOT' ? 'MENTOR_SLOT' : 'STUDENT_REQUEST';
    const accessId = Number(req.body?.program_access_id);
    const access = (db.programAccesses || []).find(
      (a) => a.id === accessId && (a.user_id === req.user.id || userIsAdmin(req.user))
    );
    if (!access) return fail(res, 'Enrollment program tidak ditemukan.', 404);

    const quota = computeAccessScheduleQuota(db, access);
    if (quota.has_schedule_component && quota.remaining_unlocked <= 0) {
      return fail(res, 'Kuota pertemuan terbuka dari termin cicilan Anda sudah habis.', 422);
    }

    const offeredFee = Number(req.body?.student_offered_fee || 0);
    if (!Number.isFinite(offeredFee) || offeredFee <= 0) {
      return fail(res, 'Nominal biaya yang diajukan harus lebih dari Rp0.', 422);
    }

    const { studentWallet, mentorWallet } = ensureWalletsForUser(db, req.user.id);
    const totalAvailable = Number(studentWallet.balance || 0) + Number(mentorWallet.balance || 0);
    if (totalAvailable < offeredFee) {
      return fail(res, 'Saldo wallet Anda tidak mencukupi untuk menahan escrow biaya pengajuan ini.', 422);
    }

    let slot = null;
    if (sourceFlow === 'MENTOR_SLOT') {
      slot = (db.availableTimes || []).find(
        (s) => s.id === Number(req.body?.available_time_id) && s.slot_status === 'available'
      );
      if (!slot) return fail(res, 'Slot mentor tidak tersedia atau sudah dipesan.', 404);
    }

    // Hold escrow from student_wallet first (fallback to mentor_wallet for unified balance accounts)
    const fromStudent = Math.min(Number(studentWallet.balance || 0), offeredFee);
    const fromMentor = offeredFee - fromStudent;
    studentWallet.balance = Number(studentWallet.balance || 0) - fromStudent;
    if (fromMentor > 0) mentorWallet.balance = Number(mentorWallet.balance || 0) - fromMentor;
    studentWallet.pending_balance = Number(studentWallet.pending_balance || 0) + offeredFee;
    studentWallet.updated_at = new Date().toISOString();

    const now = new Date().toISOString();
    const requestId = nextId(db.bookingRequests);
    const holdId = nextId(db.walletHolds);
    const hold = {
      id: holdId,
      user_id: req.user.id,
      wallet_id: studentWallet.id,
      amount: offeredFee,
      reason: `Escrow pengajuan jadwal: ${String(req.body?.topic || slot?.learning_topic || 'Sesi Mentoring').trim()}`,
      release_condition: 'Dilepas saat ditolak/dibatalkan atau diselesaikan saat presensi terkunci',
      status: 'held',
      hold_type: 'BOOKING_ESCROW',
      booking_request_id: requestId,
      released_at: null,
      created_at: now,
    };
    db.walletHolds.unshift(hold);

    db.walletTransactions.unshift({
      id: nextId(db.walletTransactions),
      wallet_id: studentWallet.id,
      user_id: req.user.id,
      type: 'debit',
      reference_type: 'booking_escrow_hold',
      reference_id: requestId,
      amount: offeredFee,
      balance_after: studentWallet.balance + mentorWallet.balance,
      description: `Hold escrow pengajuan jadwal #${requestId}`,
      created_at: now,
    });

    const newReq = {
      id: requestId,
      source_flow: sourceFlow,
      program_access_id: access.id,
      program_id: access.program_id,
      student_user_id: req.user.id,
      mentor_id: slot ? Number(slot.mentor_id) : (req.body?.mentor_id ? Number(req.body.mentor_id) : null),
      available_time_id: slot ? slot.id : null,
      requested_date: String(slot?.date || req.body?.requested_date || '').slice(0, 10),
      start_time: String(slot?.start_time || req.body?.start_time || '16:00').slice(0, 5),
      end_time: String(slot?.end_time || req.body?.end_time || '17:30').slice(0, 5),
      mode: String(slot?.teaching_mode || req.body?.mode || 'ONLINE').toUpperCase(),
      location: String(slot?.location || req.body?.location || 'Ruang Online').trim(),
      topic: String(req.body?.topic || slot?.learning_topic || 'Sesi Mentoring').trim(),
      student_offered_fee: offeredFee,
      admin_approved_student_fee: null,
      mentor_fee: null,
      platform_margin: null,
      wallet_hold_id: holdId,
      session_id: null,
      status: 'PENDING_ADMIN_REVIEW',
      student_note: String(req.body?.student_note || '').trim(),
      admin_note: '',
      mentor_note: '',
      approved_by_admin_id: null,
      admin_reviewed_at: null,
      mentor_responded_at: null,
      created_at: now,
      updated_at: now,
    };
    db.bookingRequests.unshift(newReq);

    return ok(res, hydrateBookingRequest(db, newReq), 'Pengajuan jadwal dikirim ke Admin dan saldo escrow berhasil ditahan.', 201);
  });

  router.post('/workspace/booking-requests/:id/cancel', auth.requireAuth, (req, res) => {
    const reqItem = (db.bookingRequests || []).find(
      (r) => r.id === Number(req.params.id) && (Number(r.student_user_id) === Number(req.user.id) || userIsAdmin(req.user))
    );
    if (!reqItem) return fail(res, 'Pengajuan jadwal tidak ditemukan.', 404);
    if (!['PENDING_ADMIN_REVIEW', 'PENDING_MENTOR_CONFIRMATION'].includes(reqItem.status)) {
      return fail(res, 'Pengajuan ini sudah tidak dapat dibatalkan.', 422);
    }
    reqItem.status = 'CANCELLED';
    reqItem.updated_at = new Date().toISOString();
    releaseBookingEscrow(db, ensureWalletsForUser, nextId, reqItem, 'Dibatalkan oleh siswa');
    return ok(res, hydrateBookingRequest(db, reqItem), 'Pengajuan dibatalkan dan saldo escrow telah dikembalikan.');
  });

  router.get('/mentor/booking-requests', auth.requireAuth, (req, res) => {
    const mentor = resolveMentorForUser(req.user);
    if (!Array.isArray(db.bookingRequests)) db.bookingRequests = [];
    const list = db.bookingRequests
      .filter((r) => !mentor || Number(r.mentor_id) === Number(mentor.id))
      .filter((r) => ['PENDING_MENTOR_CONFIRMATION', 'BOOKED', 'COMPLETED', 'REJECTED_BY_MENTOR'].includes(r.status))
      .sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')))
      .map((r) => hydrateBookingRequest(db, r));
    return ok(res, list, 'Daftar pengajuan booking mentor berhasil dimuat');
  });

  router.post('/mentor/booking-requests/:id/respond', auth.requireAuth, (req, res) => {
    const mentor = resolveMentorForUser(req.user);
    const reqItem = (db.bookingRequests || []).find(
      (r) => r.id === Number(req.params.id) && (!mentor || Number(r.mentor_id) === Number(mentor.id) || userIsAdmin(req.user))
    );
    if (!reqItem) return fail(res, 'Pengajuan jadwal tidak ditemukan.', 404);
    if (reqItem.status !== 'PENDING_MENTOR_CONFIRMATION') {
      return fail(res, 'Pengajuan ini tidak sedang menunggu konfirmasi mentor.', 422);
    }
    const decision = req.body?.decision === 'approve' ? 'approve' : 'reject';
    const now = new Date().toISOString();
    reqItem.mentor_note = String(req.body?.mentor_note || '').trim();
    reqItem.mentor_responded_at = now;
    reqItem.updated_at = now;

    if (decision === 'reject') {
      reqItem.status = 'REJECTED_BY_MENTOR';
      releaseBookingEscrow(db, ensureWalletsForUser, nextId, reqItem, 'Ditolak oleh mentor');
      return ok(res, hydrateBookingRequest(db, reqItem), 'Pengajuan ditolak dan saldo escrow dikembalikan ke siswa.');
    }

    // Approve -> mark available slot booked & create db.sessions entry
    if (reqItem.available_time_id) {
      const slot = (db.availableTimes || []).find((s) => s.id === Number(reqItem.available_time_id));
      if (slot) slot.slot_status = 'booked';
    }
    const startsIso = new Date(`${reqItem.requested_date}T${reqItem.start_time}:00+07:00`).toISOString();
    const endsIso = new Date(`${reqItem.requested_date}T${reqItem.end_time}:00+07:00`).toISOString();
    const newSession = {
      id: nextId(db.sessions),
      program_id: reqItem.program_id,
      program_batch_id: null,
      title: reqItem.topic || 'Sesi Mentoring Terjadwal',
      description: reqItem.student_note || reqItem.admin_note || '',
      starts_at: startsIso,
      ends_at: endsIso,
      timezone: 'Asia/Jakarta',
      mode: reqItem.mode || 'ONLINE',
      location: reqItem.location || 'Ruang Online',
      meeting_url: reqItem.mode === 'OFFLINE' ? null : 'https://zoom.us/j/arkanin-booking',
      status: 'SCHEDULED',
      capacity: 1,
      reserved_count: 1,
      mentor_assignment_mode: 'HYBRID',
      mentor_assignments: [
        {
          id: nextId(db.sessions) + 100,
          role: 'PRIMARY',
          status: 'CONFIRMED',
          capacity: 1,
          reserved_count: 1,
          mentor: {
            id: mentor?.id || reqItem.mentor_id || 1,
            name: mentor?.name || req.user.name,
            specialization: mentor?.specialization || 'Pengajar A-Teams',
          },
        },
      ],
    };
    db.sessions.push(newSession);
    reqItem.session_id = newSession.id;
    reqItem.status = 'BOOKED';

    return ok(res, hydrateBookingRequest(db, reqItem), 'Booking dikonfirmasi dan jadwal telah masuk ke kalender.');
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
    const activeProg = pkg.program_id ? db.programs.find((pr) => Number(pr.id) === Number(pkg.program_id)) : null;
    const deliveryRules =
      (activeProg?.components || []).find((c) => c.configuration?.delivery_rules)?.configuration?.delivery_rules || {};
    const sections = Array.isArray(pkg.sections)
      ? pkg.sections.map((s, idx) => ({
          id: s.id ?? idx + 1,
          subject: s.subject || `Sub-Tes ${idx + 1}`,
          section_timer_minutes: s.section_timer_minutes ?? null,
          transition_mode: s.transition_mode || 'direct_continuous',
          break_duration_seconds: Number(s.break_duration_seconds || 0),
          question_count: Array.isArray(s.question_ids) ? s.question_ids.length : 0,
        }))
      : [];
    return ok(
      res,
      {
        ...pkg,
        question_count: Array.isArray(pkg.question_ids) ? pkg.question_ids.length : 0,
        sections,
        security_checklist: {
          require_token: Boolean(deliveryRules.security_checklist?.require_token),
          fullscreen_lock: Boolean(deliveryRules.security_checklist?.fullscreen_lock ?? deliveryRules.security_checklist?.fullscreen),
          block_tab_switch: deliveryRules.security_checklist?.block_tab_switch !== false,
          disable_copy_paste: Boolean(deliveryRules.security_checklist?.disable_copy_paste ?? deliveryRules.security_checklist?.block_copy_paste),
        },
        explanation_policy: deliveryRules.explanation_policy || 'immediate',
        reward_points: Number(deliveryRules.reward_points ?? 50),
      },
      'Detail paket ujian berhasil dimuat'
    );
  });

  router.post('/exams/start', auth.requireAuth, (req, res) => {
    const packageId = Number(req.body?.package_id);
    const programAccessId = Number(req.body?.program_access_id);
    const pkg = db.examPackages.find((p) => p.id === packageId);
    if (!pkg) return fail(res, 'Paket ujian tidak ditemukan', 404);

    // Optional token check when token is provided or required by program delivery rules
    const suppliedToken = String(req.body?.token_code || '').trim().toUpperCase();
    const activeProg = pkg.program_id ? db.programs.find((pr) => Number(pr.id) === Number(pkg.program_id)) : null;
    const requireToken = Boolean(req.body?.require_token) || Boolean(
      activeProg?.components?.some((c) => c.configuration?.delivery_rules?.security_checklist?.require_token)
    );
    if (requireToken && !suppliedToken) {
      return fail(res, 'Token ujian wajib dimasukkan sebelum memulai.', 422);
    }
    if (requireToken && suppliedToken) {
      const validTok = (db.proctorTokens || []).find(
        (t) => t.token_code?.toUpperCase() === suppliedToken && (!t.package_id || Number(t.package_id) === packageId)
      );
      if (!validTok) return fail(res, 'Token ujian tidak valid atau sudah kedaluwarsa.', 422);
    }

    let attempt = db.examAttempts.find(
      (a) => a.user_id === req.user.id && a.package_id === packageId && !a.submitted_at
    );
    if (attempt) {
      return ok(res, { session_id: attempt.session_id, attempt_id: attempt.id, restored: true }, 'Melanjutkan sesi ujian sebelumnya');
    }

    const qIds = Array.isArray(pkg.question_ids) ? pkg.question_ids : [];
    attempt = {
      id: nextId(db.examAttempts),
      session_id: 1,
      package_id: packageId,
      program_access_id: programAccessId || null,
      user_id: req.user.id,
      started_at: new Date().toISOString(),
      submitted_at: null,
      raw_score: 0,
      final_score: null,
      theta_estimate: null,
      score_total: null,
      passed: false,
      is_published: false,
      extra_time_seconds: 0,
      tab_switch_count: 0,
      paused_at: null,
      proctor_status: 'active',
      answers: qIds.map((qid, idx) => ({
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
    const sectionByQid = new Map();
    (Array.isArray(pkg?.sections) ? pkg.sections : []).forEach((s, sIdx) => {
      (Array.isArray(s.question_ids) ? s.question_ids : []).forEach((qid) => {
        sectionByQid.set(Number(qid), {
          section_id: s.id ?? sIdx + 1,
          section_title: s.subject || `Sub-Tes ${sIdx + 1}`,
          section_timer_minutes: s.section_timer_minutes ?? null,
          transition_mode: s.transition_mode || 'direct_continuous',
          break_duration_seconds: Number(s.break_duration_seconds || 0),
        });
      });
    });

    const qList = (pkg?.question_ids || [])
      .map((qid, idx) => {
        const q = db.questions.find((x) => x.id === qid);
        if (!q) return null;
        const ans = attempt.answers.find((a) => a.question_id === qid);
        const ctx = q.context_id ? (db.assessmentContexts || []).find((c) => Number(c.id) === Number(q.context_id)) : null;
        const secMeta = sectionByQid.get(Number(qid)) || {
          section_id: 1,
          section_title: pkg?.name || 'Utama',
          section_timer_minutes: null,
          transition_mode: 'direct_continuous',
          break_duration_seconds: 0,
        };
        return {
          id: ans?.id || idx + 1,
          question_id: q.id,
          ...secMeta,
          type: q.type || 'single_choice',
          stem: q.stem,
          stem_format: q.stem_format || 'markdown',
          // Dynamic link: expose body_content & media only (NO context title)
          context_id: ctx ? ctx.id : null,
          context_body: ctx ? ctx.body_content : null,
          context_format: ctx ? (ctx.content_format || 'markdown') : null,
          context_media_url: ctx ? (ctx.media_url || null) : null,
          context_media_type: ctx ? (ctx.media_type || 'text') : null,
          options: q.options,
          payload: q.payload || null,
          user_answer: ans?.user_answer || null,
          flagged: ans?.flagged || false,
        };
      })
      .filter(Boolean);

    const prog = pkg?.program_id ? db.programs.find((pr) => Number(pr.id) === Number(pkg.program_id)) : null;
    const deliveryComp = (prog?.components || []).find((c) => c.configuration?.delivery_rules);
    const deliveryRules = deliveryComp?.configuration?.delivery_rules || null;

    return ok(res, qList, 'Questions retrieved successfully', 200, {
      meta: {
        package_id: pkg?.id,
        package_name: pkg?.name || 'Ujian CBT',
        visual_mode: pkg?.visual_mode || 'standard',
        scoring_mode: pkg?.scoring_mode || 'same_weight',
        duration_minutes: Number(pkg?.duration_minutes || 60),
        timer_mode: pkg?.timer_mode || 'countdown',
        enforce_section_timer: Boolean(pkg?.enforce_section_timer),
        prevent_backtracking: Boolean(pkg?.prevent_backtracking),
        randomize_option_order: Boolean(pkg?.randomize_option_order),
        extra_time_seconds: Number(attempt.extra_time_seconds || 0),
        proctor_status: attempt.proctor_status,
        paused_at: attempt.paused_at || null,
        security_checklist: {
          require_token: Boolean(deliveryRules?.security_checklist?.require_token),
          fullscreen_lock: Boolean(deliveryRules?.security_checklist?.fullscreen_lock ?? deliveryRules?.security_checklist?.fullscreen),
          block_tab_switch: deliveryRules?.security_checklist?.block_tab_switch !== false,
          disable_copy_paste: Boolean(deliveryRules?.security_checklist?.disable_copy_paste ?? deliveryRules?.security_checklist?.block_copy_paste),
        },
        sections: (pkg?.sections || []).map((s, idx) => ({
          id: s.id ?? idx + 1,
          subject: s.subject || `Sub-Tes ${idx + 1}`,
          section_timer_minutes: s.section_timer_minutes ?? null,
          transition_mode: s.transition_mode || 'direct_continuous',
          break_duration_seconds: Number(s.break_duration_seconds || 0),
          question_count: Array.isArray(s.question_ids) ? s.question_ids.length : 0,
        })),
      },
    });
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
    if (req.body?.answer !== undefined) ans.user_answer = req.body.answer;
    if (req.body?.flagged !== undefined) ans.flagged = Boolean(req.body.flagged);
    return ok(res, null, 'Answer saved');
  });

  router.post('/exams/:attemptId/submit', auth.requireAuth, (req, res) => {
    const attempt = db.examAttempts.find((a) => a.id === Number(req.params.attemptId) && a.user_id === req.user.id);
    if (!attempt) return fail(res, 'Attempt tidak ditemukan', 404);
    const pkg = db.examPackages.find((p) => p.id === attempt.package_id);
    if (!pkg) return fail(res, 'Paket tidak ditemukan', 404);

    const questionsById = new Map(db.questions.map((q) => [Number(q.id), q]));
    const scored = scoreSingleAttempt({
      packageRecord: pkg,
      answers: attempt.answers,
      questionsById,
      droppedMap: db.droppedQuestions,
    });

    // Save binary/weighted matrix rows into examItemResponses for post-exam IRT/CTT
    db.examItemResponses = (db.examItemResponses || []).filter((r) => r.attempt_id !== attempt.id);
    scored.matrix_rows.forEach((mr) => {
      db.examItemResponses.push({
        id: nextId(db.examItemResponses),
        attempt_id: attempt.id,
        package_id: pkg.id,
        user_id: attempt.user_id,
        ...mr,
      });
    });

    const isIrtPending = scored.scoring_mode === 'irt_classical' && !pkg.results_published_at;
    const passingGrade = Number(pkg.passing_grade ?? 60);
    attempt.raw_score = scored.raw_score;
    attempt.final_score = isIrtPending ? null : scored.weighted_score;
    attempt.score_total = isIrtPending ? scored.raw_score : scored.percentage;
    attempt.section_breakdown = scored.section_breakdown;
    attempt.passed = scored.percentage >= passingGrade;
    attempt.is_published = !isIrtPending;
    attempt.proctor_status = 'completed';
    attempt.submitted_at = new Date().toISOString();

    const rewardPoints = attempt.passed ? 50 : 0;
    if (rewardPoints > 0) {
      const acc = ensurePointAccount(db, req.user.id);
      acc.balance += rewardPoints;
      acc.total_earned += rewardPoints;
      db.pointTransactions.unshift({
        id: nextId(db.pointTransactions),
        user_id: req.user.id,
        type: 'earn',
        amount: rewardPoints,
        balance_after: acc.balance,
        source_type: 'cbt_pass',
        description: `Reward kelulusan ${pkg?.name || 'Ujian CBT'}`,
        created_at: attempt.submitted_at,
      });
    }
    return ok(
      res,
      {
        score: attempt.score_total,
        raw_score: attempt.raw_score,
        percentage: scored.percentage,
        passed: attempt.passed,
        is_irt_pending: isIrtPending,
        reward_points: rewardPoints,
        section_breakdown: scored.section_breakdown,
        submitted_at: attempt.submitted_at,
      },
      'Exam submitted successfully'
    );
  });

  router.get('/exams/:attemptId/result', auth.requireAuth, (req, res) => {
    const attempt = db.examAttempts.find(
      (a) => a.id === Number(req.params.attemptId) && (a.user_id === req.user.id || userIsAdmin(req.user))
    );
    if (!attempt) return fail(res, 'Attempt tidak ditemukan', 404);
    if (!attempt.submitted_at) return fail(res, 'Exam not yet submitted', 422);
    const pkg = db.examPackages.find((p) => p.id === attempt.package_id);
    const prog = pkg?.program_id ? db.programs.find((pr) => Number(pr.id) === Number(pkg.program_id)) : null;
    const deliveryRules = (prog?.components || []).find((c) => c.configuration?.delivery_rules)?.configuration?.delivery_rules || {};
    const explanationPolicy = deliveryRules.explanation_policy || 'immediate';
    const isPublished = Boolean(attempt.is_published || pkg?.results_published_at || pkg?.scoring_mode !== 'irt_classical');
    const canShowReview =
      explanationPolicy === 'immediate' ||
      explanationPolicy === 'after_submit' ||
      ((explanationPolicy === 'after_window' || explanationPolicy === 'after_program_ends' || explanationPolicy === 'manual') && isPublished);

    const questionsById = new Map(db.questions.map((q) => [Number(q.id), q]));
    const computed = scoreSingleAttempt({
      packageRecord: pkg || { id: 0, question_ids: [] },
      answers: attempt.answers,
      questionsById,
      droppedMap: db.droppedQuestions,
    });

    const review = canShowReview
      ? (attempt.answers || []).map((a) => {
          const q = questionsById.get(Number(a.question_id));
          const topic = q?.learning_topic_id ? db.learningTopics.find((t) => Number(t.id) === Number(q.learning_topic_id)) : null;
          const evalRes = q ? evaluateQuestionAnswer(q, a.user_answer) : { is_correct: null, option_key: null };
          return {
            question_id: a.question_id,
            type: q?.type || 'single_choice',
            stem: q?.stem || '',
            stem_format: q?.stem_format || 'markdown',
            user_answer: a.user_answer,
            correct_answer: q?.answer_key ?? q?.correct_answer ?? null,
            is_correct: evalRes.is_correct,
            explanation: q?.explanation || q?.pembahasan || null,
            explanation_format: q?.explanation_format || 'markdown',
            learning_topic: topic?.name || null,
          };
        })
      : [];

    const pct = computed.percentage;
    const grade =
      Array.isArray(deliveryRules.grade_ranges) && deliveryRules.grade_ranges.length > 0
        ? (deliveryRules.grade_ranges.find((g) => pct >= Number(g.min) && pct <= Number(g.max))?.label ?? null)
        : null;

    return ok(
      res,
      {
        attempt_id: attempt.id,
        package_id: attempt.package_id,
        program_access_id: attempt.program_access_id ?? null,
        package_name: pkg?.name || 'Ujian CBT',
        scoring_mode: pkg?.scoring_mode || 'same_weight',
        irt_model: pkg?.irt_config?.model || null,
        output_scale: pkg?.irt_config?.output_scale || '0_100',
        raw_score: attempt.raw_score ?? computed.raw_score,
        final_score: attempt.final_score ?? attempt.score_total ?? computed.percentage,
        theta_estimate: attempt.theta_estimate ?? null,
        score_total: isPublished ? (attempt.final_score ?? attempt.score_total ?? computed.percentage) : (attempt.raw_score ?? computed.raw_score),
        percentage: pct,
        passing_grade: Number(pkg?.passing_grade ?? 60),
        grade,
        passed: Boolean(attempt.passed),
        is_published: isPublished,
        reward_points: attempt.passed ? Number(deliveryRules.reward_points ?? 50) : 0,
        tab_switch_count: Number(attempt.tab_switch_count ?? 0),
        explanation_policy: explanationPolicy,
        section_breakdown: attempt.section_breakdown || computed.section_breakdown,
        review,
        submitted_at: attempt.submitted_at,
      },
      'Exam result retrieved'
    );
  });

  router.post('/exams/:attemptId/log', auth.requireAuth, (req, res) => {
    const attempt = db.examAttempts.find((a) => a.id === Number(req.params.attemptId) && a.user_id === req.user.id);
    if (!attempt) return fail(res, 'Attempt tidak ditemukan', 404);
    const eventType = String(req.body?.type || 'info');
    const severity = ['visibility_hidden', 'window_blur', 'tab_switch', 'multi_tab_detected', 'fullscreen_exit'].includes(eventType) ? 'warning' : 'info';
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
      attempt.tab_switch_count = Number(attempt.tab_switch_count || 0) + 1;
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
    return ok(res, { ...log, tab_switch_count: attempt.tab_switch_count || 0 }, 'Event logged');
  });

  router.post('/exams/:attemptId/heartbeat', auth.requireAuth, (req, res) => {
    const attempt = db.examAttempts.find((a) => a.id === Number(req.params.attemptId) && a.user_id === req.user.id);
    return ok(
      res,
      {
        alive: true,
        proctor_status: attempt?.proctor_status || 'active',
        paused_at: attempt?.paused_at || null,
        extra_time_seconds: Number(attempt?.extra_time_seconds || 0),
        timestamp: new Date().toISOString(),
      },
      'Heartbeat OK'
    );
  });

  // ---- Student Forum (WA Group Links), Invite Code Redeem, Mentor Links & Smart Booking ----
  router.get('/workspace/forums', auth.requireAuth, (req, res) => {
    const items = (db.forumItems || [])
      .filter((f) => Number(f.student_id) === Number(req.user.id) || userIsAdmin(req.user))
      .map((f) => {
        const prog = db.programs.find((p) => Number(p.id) === Number(f.program_id));
        return { ...f, program: prog ? { id: prog.id, name: prog.name } : null };
      });
    return ok(res, items, 'Forum links retrieved');
  });

  router.post('/workspace/participants/redeem-invite', auth.requireAuth, (req, res) => {
    const code = String(req.body?.invitation_code || '').trim().toUpperCase();
    if (!code) return fail(res, 'Kode invitasi wajib diisi.', 422);
    const leader = (db.programParticipants || []).find(
      (p) => p.group_role === 'leader' && String(p.invitation_code || '').toUpperCase() === code
    );
    if (!leader) return fail(res, 'Kode invitasi tidak ditemukan.', 404);
    let myRecord = (db.programParticipants || []).find(
      (p) => Number(p.student_id) === Number(req.user.id) && Number(p.program_id) === Number(leader.program_id)
    );
    if (!myRecord) {
      myRecord = {
        id: nextId(db.programParticipants),
        enrollment_id: null,
        transaction_id: null,
        program_id: leader.program_id,
        batch_name: leader.batch_name,
        max_enrolled_limit: leader.max_enrolled_limit,
        student_id: req.user.id,
        enrollment_type: 'double',
        group_role: 'member',
        paired_with_participant_id: leader.id,
        invitation_code: code,
        invite_redeemed_at: new Date().toISOString(),
        match_method: 'invitation_code',
        access_lifetime_type: leader.access_lifetime_type,
        access_expires_at: leader.access_expires_at,
        materials_unlocked: true,
        notes: 'Otomatis terhubung via kode invitasi.',
        created_at: new Date().toISOString(),
      };
      db.programParticipants.unshift(myRecord);
    } else {
      myRecord.paired_with_participant_id = leader.id;
      myRecord.invitation_code = code;
      myRecord.invite_redeemed_at = new Date().toISOString();
      myRecord.materials_unlocked = true;
    }
    leader.paired_with_participant_id = myRecord.id;
    return ok(res, myRecord, 'Kode invitasi berhasil! Akses materi program sudah dibuka.');
  });

  router.get('/workspace/mentor/links', auth.requireAuth, (req, res) => {
    const programId = req.query.program_id ? Number(req.query.program_id) : null;
    let list = db.externalLinks || [];
    if (programId) list = list.filter((l) => !l.program_id || Number(l.program_id) === programId);
    return ok(res, list, 'Mentor links retrieved');
  });

  router.post('/workspace/mentor/links', auth.requireAuth, (req, res) => {
    if (!userIsMentor(req.user) && !userIsAdmin(req.user)) {
      return fail(res, 'Hanya mentor atau admin yang dapat menambahkan link kelas.', 403);
    }
    const title = String(req.body?.title || '').trim();
    const targetUrl = String(req.body?.target_url || req.body?.url || '').trim();
    if (!title || !targetUrl) return fail(res, 'Judul dan URL wajib diisi.', 422);
    const link = {
      id: nextId(db.externalLinks),
      program_id: req.body?.program_id ? Number(req.body.program_id) : null,
      mentor_id: req.user.id,
      title,
      target_url: targetUrl,
      url: targetUrl,
      description: String(req.body?.description || '').trim(),
      category: 'mentor_resource',
      is_open_new_tab: req.body?.is_open_new_tab !== false,
      is_locked_by_installment: Boolean(req.body?.is_locked_by_installment),
      visible_to_students: true,
      sort_order: Number(req.body?.sort_order || 1),
    };
    db.externalLinks.unshift(link);
    return ok(res, link, 'Link mentor berhasil dibagikan ke siswa', 201);
  });

  router.get('/workspace/smart-booking/slots', auth.requireAuth, (req, res) => {
    const branchId = req.query.branch_id ? Number(req.query.branch_id) : (req.user.branch_id || null);
    let slots = (db.availableTimes || []).filter((s) => normalizeSlotStatus(s.status) === 'available');
    // Smart Booking: Same Branch Filtering
    if (branchId && req.query.same_branch !== 'false') {
      slots = slots.filter((s) => Number(s.branch_id) === Number(branchId));
    }
    if (req.query.mentor_id) slots = slots.filter((s) => Number(s.mentor_id) === Number(req.query.mentor_id));
    if (req.query.learning_topic) {
      const q = String(req.query.learning_topic).toLowerCase();
      slots = slots.filter((s) => String(s.learning_topic || '').toLowerCase().includes(q));
    }
    return ok(res, slots, 'Smart booking slots retrieved');
  });

  return router;
}
