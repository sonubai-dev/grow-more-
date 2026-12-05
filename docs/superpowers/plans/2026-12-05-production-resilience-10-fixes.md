# ZellonAI 10-Point Production Resilience & User-Side Error Prevention Plan

> **For agentic workers:** Implementing task-by-task cleanly with full unit test, TypeScript lint, and Vite production build verification before pushing to `main`.

**Goal:** Eliminate the 10 most common real-world user-side production failures across ZellonAI (`React + Vite + Vercel Serverless + Supabase + Razorpay + Resend`).

**Architecture:** Harden client fault tolerance (ErrorBoundary, stale-deploy chunk recovery, offline banner, safe JSON parsing, URL scheme validation, friendly Postgres/Auth error mapping, Razorpay script timeout/cleanup, mobile QR export fallback) alongside server-side safe error envelopes and explicit ESM `.js` imports.

**Tech Stack:** React 19, Vite 6, TypeScript 5.8, Vercel Serverless (`@vercel/node`), Supabase JS, Razorpay Checkout, Resend.

## Global Constraints
- Keep `api/` Serverless Function count `<= 12` (Vercel Hobby plan limit).
- All relative imports inside `api/` and `lib/` must keep explicit `.js` extensions for Node ESM (`"type": "module"`).
- Never leak server secrets (`SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, `RESEND_API_KEY`) into `src/`.
- `npm run lint` (`tsc --noEmit`) and `npm run build` (`vite build`) must exit `0`.

## The 10 User-Side Production Failure Modes & Tasks

### Task 1: Prevent White Screen Crashes & Stale Vercel Chunk Errors
- Create `src/components/common/AppErrorBoundary.tsx`
- Create `src/lib/lazyWithRetry.ts` (single sessionStorage-guarded reload on dynamic import chunk 404 after Vercel deploys)
- Wire both + a helpful `NotFoundPage` fallback + `OfflineBanner` into `src/App.tsx`

### Task 2: Safe HTTP JSON Parsing & Server Error Envelopes
- Create `src/lib/httpSafe.ts` (`safeParseJson`, `safeFetchJson`)
- Create `src/lib/urlSafety.ts` (`resolveSafeExternalUrl` ensuring valid `https://` URLs and blocking `javascript:`/`data:`)
- Update `PublicReviewPage.tsx` to use `resolveSafeExternalUrl` for Google Review redirects

### Task 3: Friendly Database, Auth & Session Expiry Errors (Zero Raw SQL Leaks)
- Expand `src/lib/apiError.ts` (`toAppError`) to map Supabase/Postgres SQLSTATE codes (`23505`, `23503`, `42501`, `PGRST301`, `PGRST116`) and `"Failed to fetch"` cleanly
- Expand `src/services/authService.ts` (`getAuthErrorMessage`) for expired OTP links, network failures, and rate limits
- Update `src/services/supabaseService.ts` and `src/services/partnerService.ts` to normalize raw Postgres errors via user-friendly mapping

### Task 4: Harden Razorpay Script Loader, Checkout State & Mobile QR Downloads
- Update `src/services/razorpayService.ts`: script load timeout (12s), duplicate `<script>` deduplication, safe JSON parsing on verify responses
- Update `src/components/dashboard/PlanUpgradeModal.tsx`: guarantee `processing` state resets even if synchronous/async initiation throws
- Update `src/lib/qrPosterGenerator.ts`: fallback from `toBlob` to `toDataURL` conversion on low-memory mobile WebViews

### Task 5: Global Unhandled Rejection Safety, Server Body Helper & Full Verification
- Guard `src/main.tsx` against unhandled rejections
- Add unit tests in `scripts/test-production-resilience.ts` covering lazy chunk guard, `resolveSafeExternalUrl`, `safeParseJson`, `toAppError` Postgres/network mapping, and `getAuthErrorMessage`
- Run all unit tests + `npm run lint` + `npm run build`, then commit & push cleanly to `origin/main`
