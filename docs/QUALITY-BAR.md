# Quality Bar

What "done" means for a change to Elenchus, and the environments we claim to
support. Recorded as part of M0 in `docs/ROADMAP-AUDIT.md` so later work has a
baseline to regress against. Numbers here were measured, not estimated; when
they change, re-measure and update this file.

Last measured: 2026-12-10, `vite@8.2.2`, `vitest@5.1.2`, `svelte@5.56.10`.

## Definition of done

A change is done when **all** of these hold:

1. `npm run check` → `svelte-check found 0 errors and 0 warnings` and `tsc`
   passes.
2. `npm test` → all tests pass. New domain behaviour (engine, catalog, storage,
   reducer) starts as a failing test; there is no "add the test later" path.
3. `npm run build` → production build succeeds.
4. User-facing text exists in **both** `id` and `en` in `src/lib/i18n.ts`.
5. The keyboard path works for anything clickable: focus order, `Enter`/`Space`
   to activate, `Delete` to remove, a visible focus indicator.
6. No new runtime dependency. Dev-only tooling is fine.
7. No personal data stored. `localStorage` holds progress only.

## Baseline

| Metric | Value |
|---|---|
| Levels | 78 (Tutorial 8, Gerbang Dasar 50, Kombinasi Logika 20) |
| Unit tests | 62 across 7 files (engine 34 = graph 16 + simulator 9 + validator 9, catalog 2, storage 11, reducer 10, i18n 5) |
| Type check | 0 errors, 0 warnings |
| JS bundle | 137 kB raw / ~32 kB gzip |
| CSS bundle | 67 kB raw / ~12 kB gzip |
| Runtime network calls | none (fully client-side; only static assets) |

Re-measure with `npm run build` — Vite prints the sizes — and `npm test`.

## Target environments

- **Desktop:** current Chrome, Edge, Firefox, Safari (last two major versions),
  viewport ≥ 1280 × 720.
- **Mobile web:** viewport 390 × 844 (iPhone-class) up to tablets, portrait and
  landscape. The board scrolls inside its own container; the page itself must
  not scroll horizontally.
- **Input:** mouse, touch, and keyboard. Gamepad is not supported.
- **Out of scope:** IE, browsers without ES2023 support.

These are claims we can verify today. If a target is added, it needs a check
that fails when it regresses.

## Accessibility

The interaction layer currently aims at WCAG 2.2 AA:

- Every board node and wire is a focusable `role="button"` with an `aria-label`,
  `aria-pressed`, a keyboard handler, and a visible focus indicator.
- The board container is labelled; status changes (progress recovered/reset)
  are announced through `role="status"` / `aria-live`.
- Colour contrast has **not** been measured and no automated audit has been run
  yet. That is M5 work; do not claim AA conformance before it exists.

## Security and privacy

- No accounts, no cookies, no analytics, no third-party requests.
- Progress is the only persisted state and is versioned and validated on read
  (`src/lib/progress-storage.ts`).
- `SECURITY.md` states the reporting channel and response expectations.

Dependency baseline on the same date: `npm audit --omit=dev` reports **0
vulnerabilities**. `npm audit` (including dev tooling) reports three high
advisories against `vite`, `devalue` and `source-map-js`; those packages are
build/dev-only and are never shipped to the browser bundle. Status is tracked in
`docs/AUDIT-STATUS.md` (S-04).
