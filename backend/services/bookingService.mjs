/**
 * Booking, Installment Quota & Escrow Service
 * Designed to map 1:1 to Laravel `app/Services/BookingService.php` using
 * `DB::transaction(...)` + `lockForUpdate()` when migrating off the in-memory store.
 */

export function getProgramTotalSessions(db, programId) {
  const comps = (db.scheduleComponents || []).filter((c) => Number(c.program_id) === Number(programId));
  if (comps.length === 0) return 0;
  return comps.reduce((sum, c) => sum + (Number(c.total_sessions) || 0), 0);
}

/**
 * Computes meeting quota for a single `programAccess`, respecting:
 * 1) Full payment / regular access -> all total_sessions unlocked.
 * 2) Installment trackers -> sum of `session_quota_unlock` for `paid` / `bypassed` terms.
 *    If a term has no explicit `session_quota_unlock`, it falls back to proportional split.
 */
export function computeAccessScheduleQuota(db, access) {
  const program = (db.programs || []).find((p) => p.id === Number(access.program_id)) || null;
  const totalSessions = getProgramTotalSessions(db, access.program_id);
  const trackers = (db.installmentTrackers || [])
    .filter((t) => Number(t.program_access_id) === Number(access.id))
    .sort((a, b) => Number(a.term_number) - Number(b.term_number));

  const termCount = trackers.length;
  const baseShare = termCount > 0 ? Math.floor(totalSessions / termCount) : 0;
  const remainder = termCount > 0 ? totalSessions - baseShare * termCount : 0;

  const normalizedTrackers = trackers.map((t, idx) => {
    const defaultQuota = idx === termCount - 1 ? baseShare + remainder : baseShare;
    const quotaUnlock =
      t.session_quota_unlock !== undefined && t.session_quota_unlock !== null
        ? Math.max(0, Number(t.session_quota_unlock))
        : defaultQuota;
    return {
      id: t.id,
      term_number: t.term_number,
      title: t.title,
      amount: Number(t.amount || 0),
      amount_paid: Number(t.amount_paid || 0),
      due_date: t.due_date,
      paid_at: t.paid_at,
      status: t.status,
      session_quota_unlock: quotaUnlock,
      is_unlocked: t.status === 'paid' || t.status === 'bypassed',
    };
  });

  let unlockedSessions = totalSessions;
  if (
    access.overall_payment_status !== 'FULL_PAID' &&
    normalizedTrackers.length > 0
  ) {
    unlockedSessions = normalizedTrackers
      .filter((t) => t.is_unlocked)
      .reduce((sum, t) => sum + t.session_quota_unlock, 0);
    unlockedSessions = Math.min(totalSessions, unlockedSessions);
  }

  const bookingReqs = (db.bookingRequests || []).filter(
    (r) => Number(r.program_access_id) === Number(access.id)
  );
  const reservedSessions = bookingReqs.filter((r) =>
    ['PENDING_ADMIN_REVIEW', 'PENDING_MENTOR_CONFIRMATION'].includes(r.status)
  ).length;
  const bookedSessions = bookingReqs.filter((r) =>
    ['BOOKED', 'COMPLETED'].includes(r.status)
  ).length;
  const usedSessions = bookedSessions;
  const remainingUnlocked = Math.max(0, unlockedSessions - usedSessions - reservedSessions);

  return {
    program_access_id: access.id,
    program_id: access.program_id,
    program_name: program?.name || 'Program Arkanin',
    overall_payment_status: access.overall_payment_status || 'REGULAR_ACCESS',
    has_schedule_component: totalSessions > 0,
    total_sessions: totalSessions,
    unlocked_sessions: unlockedSessions,
    used_sessions: usedSessions,
    reserved_sessions: reservedSessions,
    remaining_unlocked: remainingUnlocked,
    trackers: normalizedTrackers,
  };
}

export function hydrateBookingRequest(db, reqItem) {
  const student = (db.users || []).find((u) => u.id === Number(reqItem.student_user_id)) || null;
  const mentor = reqItem.mentor_id
    ? (db.mentors || []).find((m) => m.id === Number(reqItem.mentor_id)) || null
    : null;
  const program = (db.programs || []).find((p) => p.id === Number(reqItem.program_id)) || null;
  const hold = reqItem.wallet_hold_id
    ? (db.walletHolds || []).find((h) => h.id === Number(reqItem.wallet_hold_id)) || null
    : null;
  const slot = reqItem.available_time_id
    ? (db.availableTimes || []).find((s) => s.id === Number(reqItem.available_time_id)) || null
    : null;

  return {
    ...reqItem,
    student: student
      ? { id: student.id, name: student.name, email: student.email }
      : { id: reqItem.student_user_id, name: 'Siswa', email: '' },
    mentor: mentor
      ? {
          id: mentor.id,
          name: mentor.name,
          specialization: mentor.specialization || 'Pengajar A-Teams',
          hourly_rate: Number(mentor.hourly_rate || 0),
        }
      : null,
    program: program
      ? { id: program.id, name: program.name, slug: program.slug }
      : { id: reqItem.program_id, name: 'Program Arkanin', slug: '' },
    wallet_hold: hold
      ? {
          id: hold.id,
          amount: Number(hold.amount || 0),
          status: hold.status,
          reason: hold.reason,
        }
      : null,
    available_slot: slot
      ? {
          id: slot.id,
          date: slot.date,
          start_time: slot.start_time,
          end_time: slot.end_time,
          fee_min: slot.fee_min ?? null,
          fee_max: slot.fee_max ?? null,
          fee_unit: slot.fee_unit || 'PER_SESSION',
          slot_status: slot.slot_status,
        }
      : null,
  };
}

/**
 * Releases an active booking escrow hold back to the student's available wallet balance.
 * Mirrors Laravel: DB::transaction with Wallet::lockForUpdate().
 */
export function releaseBookingEscrow(db, ensureWalletsForUser, nextId, bookingReq, note = 'Pembatalan / penolakan pengajuan jadwal') {
  if (!bookingReq?.wallet_hold_id) return null;
  const hold = (db.walletHolds || []).find((h) => h.id === Number(bookingReq.wallet_hold_id));
  if (!hold || hold.status !== 'held') return hold || null;

  const { studentWallet } = ensureWalletsForUser(db, Number(bookingReq.student_user_id));
  const releaseAmount = Number(hold.amount || 0);
  studentWallet.pending_balance = Math.max(0, Number(studentWallet.pending_balance || 0) - releaseAmount);
  studentWallet.balance = Number(studentWallet.balance || 0) + releaseAmount;
  studentWallet.updated_at = new Date().toISOString();

  hold.status = 'released';
  hold.released_at = new Date().toISOString();

  db.walletTransactions.unshift({
    id: nextId(db.walletTransactions),
    wallet_id: studentWallet.id,
    user_id: Number(bookingReq.student_user_id),
    type: 'credit',
    reference_type: 'booking_escrow_release',
    reference_id: bookingReq.id,
    amount: releaseAmount,
    balance_after: studentWallet.balance,
    description: `Escrow dilepas: ${note}`,
    created_at: new Date().toISOString(),
  });

  return hold;
}

/**
 * Settles a booking escrow hold once the mentor locks attendance (`complete-and-log`).
 * Decrements student pending_balance; caller credits mentor honor separately.
 */
export function settleBookingEscrowForSession(db, ensureWalletsForUser, sessionId) {
  const bookingReq = (db.bookingRequests || []).find(
    (r) => Number(r.session_id) === Number(sessionId) && r.status === 'BOOKED'
  );
  if (!bookingReq) return null;

  if (bookingReq.wallet_hold_id) {
    const hold = (db.walletHolds || []).find((h) => h.id === Number(bookingReq.wallet_hold_id));
    if (hold && hold.status === 'held') {
      const { studentWallet } = ensureWalletsForUser(db, Number(bookingReq.student_user_id));
      const amount = Number(hold.amount || 0);
      studentWallet.pending_balance = Math.max(0, Number(studentWallet.pending_balance || 0) - amount);
      studentWallet.updated_at = new Date().toISOString();
      hold.status = 'settled';
      hold.released_at = new Date().toISOString();
    }
  }

  bookingReq.status = 'COMPLETED';
  bookingReq.updated_at = new Date().toISOString();
  return bookingReq;
}
