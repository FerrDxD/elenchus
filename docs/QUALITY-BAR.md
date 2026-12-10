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
| Unit tests | 138 cases across 11 files (engine 65 = graph 16 + simulator 9 + validator 9 + learning 31, catalog 2, storage 11, reducer 11, cursor 10, i18n 11, gamefeel 10, theme 18 = 2 plain + 16 parameterised contrast pairs) |
| Type check | 0 errors, 0 warnings |
| JS bundle | 171 kB raw / ~42 kB gzip |
| CSS bundle | 69 kB raw / ~12 kB gzip |
| Interaction feedback | Live wire preview (valid/full/duplicate/self, colour + text + announcement), signal-path highlight after a run, one-shot completion glow, optional synthesized sound cues (off by default), in-app Reduce Motion switch on top of the OS setting, PROCEED advances to the next level |
| Learning content | Every level derives its objective, principle, misconception, hint ladder and reflection from its own truth table (`src/engine/learning.ts`); the i18n test fails if any level lacks a packet in either language |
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

The interaction layer targets WCAG 2.2 AA (M5):

- Every board node and wire is a focusable `role="button"` with a descriptive
  `aria-label` (level labels for I/O, e.g. "INPUT A (in1), fixed"), `aria-pressed`,
  a keyboard handler, and a visible focus indicator.
- The whole board is operable without a pointer: the board container takes
  focus, arrow keys move a dashed cursor cell, `Enter`/`Space` places the
  selected component or starts/continues a wire, `Delete` removes at the
  cursor. The cursor cell (column, row, occupant) is announced via
  `aria-live`. Verified in-browser by solving `t_and` with keyboard only.
- A text **Circuit Outline** lists every component (type, level label,
  column/row, fixed badge) and every wire, with select/delete controls, so the
  circuit can be inspected and edited without tracing the canvas.
- Seeded INPUT/OUTPUT nodes cannot be removed (reducer-level guard); trying
  shows an explanation instead of silently breaking the board.
- Selection and status are never colour-only: selected wires are widened and
  dashed, the cursor is dashed, result rows carry ✓/✗ plus screen-reader text.
- Status changes (progress recovered/reset, cursor moves, refusals) are
  announced through `role="status"` / `aria-live`.
- Every animation honours `prefers-reduced-motion`: one block in `src/app.css`
  collapses infinite loops (`animate-scanline`, `animate-pulse-fast`,
  `animate-pulse`, `animate-spin`) and transitions to near-instant. State
  changes still happen, they just no longer move.
- Colour contrast is measured for the pairs gated by `src/theme.test.ts`
  (text pairs ≥ 4.5:1, board graphics ≥ 3:1). Verified against the
  accessibility tree and a keyboard-only playthrough in Chrome; a dedicated
  NVDA/VoiceOver pass is still recommended before claiming certified AA.

### Measured contrast (WCAG 2.x relative luminance)

Floor for normal-size text is 4.5:1. Every pair below is asserted in
`src/theme.test.ts`, so a change to a token that drops a pair under the floor
fails `npm test` instead of reaching a player.

| Foreground token | Surface | Ratio |
|---|---|---|
| `--color-foreground` | `--color-background` | 17.07:1 |
| `--color-foreground` | `--color-card` | 16.97:1 |
| `--color-muted-foreground` | `--color-background` | 6.96:1 |
| `--color-muted-foreground` | `--color-card` | 6.92:1 |
| `--color-destructive` | `--color-background` | 6.46:1 |
| `--color-destructive` | `--color-card` | 6.41:1 |
| `--color-primary` | `--color-background` | 5.06:1 |
| `--color-primary` | `--color-card` | 5.03:1 |
| `--color-secondary` | `--color-background` | 6.55:1 |
| `--color-secondary` | `--color-card` | 6.51:1 |
| `--color-accent` | `--color-background` | 8.32:1 |
| `--color-on-accent` | `--color-accent` (par badge) | 8.00:1 |
| `--text-color` | `--node-bg` composited on `--color-card` | 17.07:1 |

Non-text graphical objects, at the 3:1 floor of WCAG 1.4.11 (a wire has to be
traceable or the player cannot read their own circuit):

| Object token | Surface | Ratio |
|---|---|---|
| `--wire-idle` | board surface | 3.42:1 |
| `--signal-on` | board surface | 5.07:1 |
| `--color-accent` (selected wire) | board surface | 8.32:1 |

`--color-secondary` was `#8B5CF6` at 4.22:1 and the idle wire was a hard-coded
`rgba(14,165,233,0.2)` at about 1.4:1; both were failing and are now fixed,
with the values carried in `src/app.css` and gated in `src/theme.test.ts`.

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
