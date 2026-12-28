# AI Studio Next.js 16 and Laravel API Porting Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Port the latest AI Studio Next.js frontend into `apps/web` while preserving Next.js 16 and Laravel `/api/v1` compatibility.

**Architecture:** Keep `apps/web` as the Next.js 16 baseline, overlay the AI Studio `src/` export onto it, preserve target-only files, and adapt only UI/API contract markers required by the target. The Laravel API remains the source of truth; missing UI endpoints are documented rather than silently mocked.

**Tech Stack:** Next.js 16, React 19, TypeScript, Axios, Zustand, Laravel 11, Sanctum, PHPUnit/Pest.

---

### Task 1: Establish a clean porting branch

**Files:**
- Target: `apps/web/`

**Steps:**

1. Create `ai-studio/frontend-next16-port-v2`.
2. Confirm target and source working trees are clean.
3. Do not copy `server.mjs`, Express `backend/`, or source root package/runtime files.

### Task 2: Crosscheck framework and package compatibility

**Files:**
- Read: `apps/web/package.json`
- Read: source export `package.json`

**Steps:**

1. Confirm target Next.js 16 and React 19.1 baseline.
2. Confirm source export is Next.js 15; treat as UI source, not runtime baseline.
3. Use target dependencies where versions overlap.
4. Add source imports only if target package manifest does not already provide them.

### Task 3: Overlay the latest AI Studio source

**Files:**
- Modify: `apps/web/src/**`

**Steps:**

1. Copy the AI Studio `src/` onto `apps/web/src/`.
2. Do not delete target-only files.
3. Preserve target Next config, TypeScript config, environment files, public assets, and package manifest unless an explicit compatibility change is required.

### Task 4: Preserve target program/workspace contracts

**Files:**
- Modify: `apps/web/src/components/admin/views/Programs/ProgramComponentsStep.tsx`
- Modify: `apps/web/src/app/workspace/accesses/[accessId]/page.tsx`
- Modify: `apps/web/src/components/workspace/ComponentContentRenderer.tsx`

**Steps:**

1. Keep `definition.is_available` checks.
2. Keep the target workspace `componentRoutes` contract.
3. Keep the iframe sandbox required by program-contract tests.
4. Run `npm run test:program-contract`.

### Task 5: Crosscheck Laravel routes

**Files:**
- Read: `apps/api/routes/api.php`
- Read: `apps/web/src/lib/api.ts`
- Reference: `docs/api/ai-studio-ui-api-spec.md`

**Steps:**

1. Run `php artisan route:list --path=api/v1 --json`.
2. Normalize Laravel route parameters and compare against frontend literal/dynamic paths.
3. Mark endpoints as existing, partially existing, or missing.
4. Do not claim runtime compatibility solely from a successful frontend build.

### Task 6: Verify frontend

**Files:**
- Target: `apps/web`

**Steps:**

1. Run `npm exec tsc -- --noEmit`.
2. Run `npm run test:program-contract`.
3. Run `npm run build`.
4. Record route output and failures.

### Task 7: API implementation handoff

**Files:**
- Create: `docs/api/ai-studio-ui-api-spec.md`

**Steps:**

1. Specify missing endpoint paths, authorization, request and response schemas.
2. Separate P0 features required to make core latest-UI flows usable from P1 enhancements.
3. Laravel developers implement and test each endpoint before frontend runtime sign-off.

