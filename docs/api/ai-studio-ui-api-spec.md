# AI Studio Latest UI API Specification

Status: development handoff for Laravel 11.

This specification describes API needs observed in the latest AI Studio export. The frontend prefixes requests with `/api/v1`. Unless noted, protected endpoints require Sanctum bearer authentication and Laravel response envelopes should follow:

```json
{
  "success": true,
  "message": "Optional human-readable message",
  "data": {}
}
```

Paginated collections may use Laravel paginator fields inside `data` or may use existing project conventions; an endpoint must not change shape without updating the frontend.

## Laravel route crosscheck summary

The route crosscheck used `php artisan route:list --path=api/v1 --json` and identified the following groups in Laravel today:

- Existing: authentication, programs, orders index/show/store, wallet me/PIN/pay/withdraw, workspace core, points me/leaderboard, store orders/products, certificates verify/workspace, and most modular program/admin routes.
- Missing or not found: missions, checkout config/voucher validation, program tags public endpoint, order cancel/refund actions, store order cancel/confirm/refund actions, wallet transaction detail, points PIN, workspace schedule preferences/note/quotas/mentor slots/booking requests, mentor booking requests, and admin booking requests.

Endpoint presence must be rechecked after Laravel changes; route names can exist without matching frontend payload/response shape.

## P0: Core flows used by the latest UI

### Missions and gamification

**GET `/missions/me`** - protected

Response `data` should include:

```json
{
  "exp": 0,
  "current_rank": {"id": 1, "key": "beginner", "title": "Beginner", "min_exp": 0, "description": ""},
  "next_rank": null,
  "rank_progress_pct": 0,
  "ranks": [],
  "study_streak": 0,
  "badges": [],
  "badges_unlocked_count": 0,
  "badges_total_count": 0,
  "active_mission": null,
  "missions": [],
  "claimed_count": 0,
  "claimable_count": 0
}
```

**POST `/missions/streak/check-in`** - protected

Response `data` should include updated rank, streak, badges, missions, counts, `bonus_exp`, `leveled_up`, and `previous_rank`.

**POST `/missions/{missionId}/claim`** - protected

Response `data` should include updated gamification state plus `unlocked_badge` when applicable.

Authorization: only the authenticated student's own state is returned or mutated.

### Points PIN

**POST `/points/pin`** - protected

Request:

```json
{"pin":"123456"}
```

Response:

```json
{"success":true,"data":{"has_pin":true},"message":"PIN saved"}
```

Use PIN hashing and never return plaintext PIN.

### Program tags

**GET `/programs/tags`** - public

Response `data` is an array of public program tags.

### Checkout

**GET `/checkout/config?scope=program|store|all`** - public or authenticated where required

Response `data` should include payment gateway configuration, enabled payment methods, public promo vouchers, public shipping vouchers, and shipping options used by checkout UI.

**POST `/checkout/validate-voucher`** - protected/public based on voucher visibility

Request:

```json
{
  "code": "PROMO",
  "scope": "program",
  "subtotal": 100000,
  "shipping_cost": 10000
}
```

Response `data` should include voucher identity, applicable scope, discount type/value, calculated discount amount, and validation message.

Voucher validation must be server-authoritative and must be repeated during order creation.

### Program and store order actions

**POST `/orders/{id}/cancel`** - protected

Request:

```json
{"reason":"Optional reason"}
```

Allowed only for a frontend-visible cancellable state and ownership.

**POST `/orders/{id}/refund`** - protected

Request:

```json
{"reason":"Refund reason"}
```

Allowed only for an eligible state. Return updated order.

**POST `/store/orders/{id}/cancel`** - protected

**POST `/store/orders/{id}/confirm-received`** - protected

**POST `/store/orders/{id}/refund`** - protected

These endpoints must enforce ownership, status transitions, idempotency, and refund/point/wallet side effects. The updated order should be returned.

### Wallet

**GET `/wallet/transactions/{id}`** - protected

Return the authenticated user's transaction detail. Do not expose other users' transactions.

## P1: Workspace scheduling and mentor booking

### Student workspace

**GET `/workspace/schedule-preferences`** - protected

**PUT `/workspace/schedule-preferences`** - protected

Payload used by the UI includes `week_start`, `hidden_program_ids`, `program_colors`, and `updated_at`.

**GET `/workspace/schedule-note`** - protected

**PUT `/workspace/schedule-note`** - protected

Payload supports `action: save|undo|redo` and checklist `items`.

**GET `/workspace/schedule-quotas`** - protected

Return mentor/schedule quota and remaining capacity fields used by the schedule workspace.

**GET `/workspace/available-mentor-slots?search=&program_id=`** - protected

Return available mentor slot options and relevant schedule metadata.

**GET `/workspace/booking-requests`** - protected

List the authenticated student's booking requests.

**POST `/workspace/booking-requests`** - protected

Create a booking request. Request fields are currently passed as `Record<string, unknown>`; implement a strict server request schema after agreeing on schedule/session, mentor, program, and notes fields.

**POST `/workspace/booking-requests/{id}/cancel`** - protected

Cancel only owned, cancellable requests.

### Mentor

**GET `/mentor/booking-requests`** - protected/mentor

**POST `/mentor/booking-requests/{id}/respond`** - protected/mentor

Request:

```json
{
  "decision": "approve",
  "mentor_note": "Optional note"
}
```

Only assigned mentors or authorized mentor roles may respond.

### Admin

**GET `/admin/booking-requests?status=&search=`** - protected/admin

**POST `/admin/booking-requests/{id}/review`** - protected/admin

Request is expected to include review decision, optional session/mentor fields, `mentor_fee`, and `admin_note`. Keep Laravel validation aligned with UI.

## P1: Workspace schedule/certificate additions

The latest export also calls:

- `GET /workspace/schedules`
- `GET /workspace/schedule-preferences`
- `GET /workspace/schedule-note`
- `GET /workspace/schedule-quotas`
- `GET /workspace/available-mentor-slots`
- `GET /workspace/my-certificates`
- `GET /workspace/certificates/{accessId}`

If these are already implemented under other routes or response shapes, provide backward-compatible aliases or update the frontend in one controlled change. Do not return storage keys or private paths in public content responses.

## Laravel implementation requirements

1. Sanctum authentication and ownership checks on every protected mutation.
2. Server-side state-transition validation for cancellation, refund, booking, and review actions.
3. Database transactions for financial, gamification, booking, and refund mutations.
4. Unique constraints/idempotency keys for one-time actions such as streak check-in and mission claim.
5. Authorization: user, mentor, and admin boundaries must not rely on frontend visibility.
6. Validation errors use Laravel 422 format and existing project `success/message/data/errors` conventions.
7. No secrets, PINs, private storage paths, or other-user records in responses.
8. API Resource/schema snapshots should be added for every response used by a typed frontend client.

## Frontend/Laravel contract tests expected

Laravel Feature tests should cover:

- mission state and one-time claim/check-in behavior;
- PIN save and authentication;
- voucher validation and order-voucher server authority;
- order/store cancellation/refund/confirm transitions and authorization;
- wallet transaction ownership;
- schedule preferences/note and quotas;
- student/mentor/admin booking lifecycle;
- certificates and private schedule data ownership;
- 401/403/422/404 behavior.

