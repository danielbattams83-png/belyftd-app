# Lyft'd UI/UX Audit — Fix Pass

**Audit date:** 2026-12-08 (Australia/Brisbane)
**Target:** local Angular app at `http://localhost:3000`
**Matrix:** 1440×900 desktop and 390×844 mobile; Light, Dark, High Contrast, Extra Large Text.

## Changes applied

- Replaced the Courses overview Daily Lyft quote card's hard-coded pale surface and dark text with theme-aware surface/text values.
- Increased header/navigation and sign-in contrast, improved the active Your Key pill, and adjusted the cyan reading/listening CTAs and mentor Play lesson button.
- Added high-contrast overrides for custom surfaces, controls, links and borders; corrected other contrast pairs found in the first pass.
- Changed Courses copy to “Daily Mentor Messages” and deduplicated mentor region filters.
- Added an accessible 44×44 profile close button, made offscreen Courses overview slides inert, expanded video carousel dot hit areas while preserving their visual size, and aligned button accessible names with visible labels.
- Migrated targeted learner-facing fixed pixel typography in the requested navigation, profile, wizard, courses overview and Explore Stack files to rem units.
- Removed the home mentor carousel's mismatched explicit accessible names so button names derive from visible content.
- Kept `ui-audit-screenshots/auth-state.json` in `.gitignore`. The audit runner also now writes Reader results separately to `course-unit-reader-language-audit.json`.

## Latest verification

- `npm run build` succeeded. Existing warnings remain for optional chaining in `course-unit.component.ts`, a Tailwind generated CSS selector, component style budgets and CommonJS dependencies.
- Playwright/axe captured 88 route/state pages and 112 screenshots across the viewport/state matrix.
- 0 browser console errors, 0 failed requests, and no horizontal overflow.
- Axe no longer reports `label-content-name-mismatch` or `target-size`. It reports 13 page occurrences of `color-contrast`; see `audit-report.json` for each node and state. The computed-style heuristic also reports possible low-contrast, small-target and clipped-text samples; its background/opacity model can over-report, so use the axe node details and screenshots to triage.
- The profile wizard advanced through Steps 1–3, returned to Step 2, then closed in the tested contexts. Daily Message Library search returned 20 results.
- The tour advanced and returned, but the automated Escape close check still recorded `closed: false` across the matrix; this remains unverified and needs a focused follow-up.

## Course Unit Reader language audit

The runner loaded `auth-state.json`, but its origin does not match `http://localhost:3000` (the saved state is for the Vercel site). The local Reader route was correctly redirected to `/` by the subscription guard. All eight viewport/state attempts are recorded as gated; English, Swahili, Mandarin switching, heading cleanup, Reader contrast/clipping, and Complete Unit progress were **not verified**. No progress was written. This is an authentication/test-account setup limitation, not a Reader pass.

To create local state, run `node ui-audit-screenshots/capture-auth-state.cjs`, sign in with a local test learner who has Module 1 access, and press Enter in the terminal. Then rerun `node ui-audit-screenshots/audit.cjs`. Progress writes are opt-in with `$env:AUDIT_ALLOW_PROGRESS_WRITE='1'` and should only be used with a disposable test learner.

## Remaining findings

- Contrast: 13 axe page occurrences remain, mostly High Contrast link/card combinations and a small number of muted labels. Exact computed colors and selectors are in `audit-report.json`.
- Navigation: the tour Escape close flow did not pass the final automated check; other wizard close/back checks passed.
- Typography sweep: 121 hard-coded pixel font-size matches remain across the full 135-file `src/app` scan. The specifically requested files were converted, but other components still contain pixel sizes.
- Reader language and progress checks are pending a matching local authenticated test learner.
- Metric heuristic flags possible small targets/clipping on many pages; no horizontal overflow was found. Review captured screenshots before treating those raw counts as confirmed defects.

## Artifacts

- `audit-summary.json` — coverage, counts and interaction results.
- `audit-report.json` — detailed axe nodes, route metrics, styles and static scan.
- `course-unit-reader-language-audit.json` — all eight gated Reader attempts and auth-origin status.
- PNGs — full-page route/state screenshots in this folder.

## Follow-up remediation (not yet audited)

After the saved audit run, contrast overrides were added for the dark High Contrast Explore links, mobile meaning/profile text, the light-theme locked-module badge, and the Daily Mentor Message save label. The App Tour now listens for Escape at the document level and closes idempotently. The audit runner supports `AUDIT_BASE_URL` and `--quick`, and has explicit npm scripts. This report's JSON is still the prior run's evidence; it has not been refreshed because `audit.cjs` was not run.
