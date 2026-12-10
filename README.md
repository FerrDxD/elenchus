# ELENCHUS

**A cyberpunk logic-circuit puzzle game.** Wire up AND, OR, NOT and XOR gates on a neon grid, match the truth table, and breach the system — 78 levels from first signal to three-input combinations.

![version](https://img.shields.io/badge/version-2.0.0-blue) ![levels](https://img.shields.io/badge/levels-78-brightgreen) ![tests](https://img.shields.io/badge/tests-138%20passing-brightgreen) ![license](https://img.shields.io/badge/license-MIT-green)

<img src="docs/images/gameplay.png" alt="Elenchus gameplay: an AND gate wired between two inputs and an output, with the objective and reflection panels" width="100%">

<img src="docs/images/level-select.png" alt="Elenchus level select with tutorial stages" width="100%">

---

## Why Elenchus is different

Most puzzle games grade by output value. Elenchus grades the **circuit**:

- **Structure first.** Dangling wires, wrong gate arity, duplicate connections and feedback loops are reported as `invalid` with a specific reason — a half-drawn board can never pass by coincidence, and a missing input is never silently read as `0` or `1`.
- **Logic second.** A structurally sound circuit that disagrees with the truth table is `incorrect`, and the failing test case is shown row by row (expected vs actual), together with the concept's common misconception.
- **Learning, not guessing.** Every level states its objective and the concept it teaches — derived from its own truth table — with a three-stage hint ladder (principle → a case to trace → structural guidance within the par budget) and a short reflection after you pass.

## Features

**Engine & validation**
- Pure TypeScript engine: structural graph validation (`graph.ts`), deterministic combinational simulator, three-valued results (`passed | incorrect | invalid`)
- Honest metrics: components used vs par, and logic depth (longest gate chain) vs its own budget
- Catalog contract enforced by tests: 78 levels, unique ids/orders, valid components

**Learning loop**
- Per-level objective, named concept (20 concepts: basic gates, implication, exclusion, majority, parity, mux, …), expected learning evidence
- Staged hints — the full answer is never shown
- Per-case feedback table, misconception callouts, post-level reflection
- Practice mode: same validation, results are not saved

**Editing, everywhere**
- Mouse, touch and keyboard are all first-class: tap-tap, drag-to-connect (the wire follows your finger and completes on release), or full keyboard operation with a board cursor (arrow keys + Enter, Delete to remove) whose cell is announced to screen readers
- Live wire preview while drawing: valid / already full / duplicate / self-loop, in colour *and* text
- Signal-path highlight after each run, undo/redo, reset, wire deletion from board, keyboard, or the text **Circuit Outline**
- Optional synthesized sound cues and an in-app Reduce Motion switch (on top of the OS setting)

**Accessibility**
- WCAG 2.2 AA target: every node and wire is a focusable button with a descriptive label; focus rings drawn for SVG; selection is never colour-only (dashed patterns)
- Contrast is measured, not eyeballed: token pairs are gated by tests (text ≥ 4.5:1, board graphics ≥ 3:1)
- `prefers-reduced-motion` honoured; no horizontal page scroll at mobile or zoomed viewports

**Privacy**
- Fully client-side: no backend, no accounts, no analytics, no third-party requests, **zero runtime dependencies**
- The only stored data is local progress plus two preference flags — see [PRIVACY.md](PRIVACY.md)

## How to play

| Action | Mouse / touch | Keyboard |
|---|---|---|
| Place a gate | Pick it in COMPONENTS, click/tap a free cell | Focus the board, arrows to move the cursor, `Enter` |
| Connect two nodes | Click/tap both — or drag from one to the other and release | `Enter` on each node (WIRE tool selected), or board cursor |
| Delete a wire | Select it, then DELETE WIRE | `Delete` / `Backspace`, or the Circuit Outline |
| Delete a gate | Pointer tool + click it | `Delete` at the cursor cell, or the Circuit Outline |
| Undo / redo | Header buttons | `Ctrl+Z` · `Ctrl+Shift+Z` / `Ctrl+Y` |
| Run | EXECUTE | — |

Seeded INPUT/OUTPUT nodes belong to the level and cannot be removed — the board explains why instead of letting you break it silently.

## Levels

78 levels in `src/data/levels.ts` (the single source of truth), in three groups unlocked in order:

| Group | Levels | What you learn |
|---|---|---|
| Tutorial | 8 | Signals, NOT, AND, OR, XOR, NAND, NOR, XNOR |
| Gerbang Dasar | 50 | Every two-input function, then with splitters/fan-out |
| Kombinasi Logika | 20 | Three-input functions: majority, parity, multiplexers, gated logic |

## Quick start

```bash
git clone https://github.com/FerrDxD/elenchus.git
cd elenchus
npm install
npm run dev        # http://localhost:5173
```

No other services, accounts or environment variables are needed — the game runs entirely in the browser.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server (Vite + HMR) |
| `npm run build` | Production build to `dist/` (~171 kB JS / 42 kB gzip, ~69 kB CSS) |
| `npm test` | Unit test suite — 138 tests, 11 files (Vitest, dev-only dependency) |
| `npm run check` | `svelte-check` (0 errors, 0 warnings) + `tsc` for tests and tooling |
| `npm run preview` | Serve the production build locally |

CI (`.github/workflows/ci.yml`) runs `check`, `test` and `build` on every push and pull request.

## Project structure

```
src/
├── engine/      # pure logic — no DOM, no Svelte
│   ├── graph.ts        # structural validation, gate arity, topological sort
│   ├── simulator.ts    # evaluates a validated circuit
│   ├── validator.ts    # truth-table grading → passed / incorrect / invalid
│   ├── learning.ts     # concept identification + hint ladder per level
│   └── types.ts        # shared contracts
├── lib/         # reactive state & utilities
│   ├── circuit-state.ts     # pure board reducer (add/remove/reset)
│   ├── circuit.svelte.ts    # store with undo/redo snapshots
│   ├── progress-storage.ts  # versioned, defensive progress persistence
│   ├── board-cursor.ts      # keyboard cursor + fixed-node rule
│   ├── wire-preview.ts      # live connection validity
│   ├── signal-path.ts       # ancestors of the outputs
│   ├── sound.ts             # synthesized interaction cues
│   └── i18n.ts              # id + en strings (tested for parity & coverage)
├── data/
│   ├── catalog.ts  # level-catalog contract checks
│   └── levels.ts   # 78 levels — single source of truth
└── components/  # Grid, LevelSelect, ResultPanel, LearningPanel, CircuitOutline, …
```

## Documentation

| Document | Contents |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System map: engine, state, catalog, known trade-offs |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Architecture decisions D-01…D-09 with rationale |
| [docs/QUALITY-BAR.md](docs/QUALITY-BAR.md) | Definition of done, measured baseline, target environments |
| [docs/AUDIT-STATUS.md](docs/AUDIT-STATUS.md) | Every audit finding mapped to evidence or an open item |
| [docs/ROADMAP-AUDIT.md](docs/ROADMAP-AUDIT.md) | Milestones M0–M10; M0–M6 complete, later ones gated by product decisions |
| [PRIVACY.md](PRIVACY.md) | Data inventory, retention, offline-only decision, deployment checklist |
| [SECURITY.md](SECURITY.md) | Supported versions and vulnerability reporting |
| [CONTRIBUTING.md](CONTRIBUTING.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | How to contribute |

## Tech stack

Svelte 5 (runes) · TypeScript · Tailwind CSS 4 · Vite 8 · Vitest 5 (dev-only). Languages: English and Bahasa Indonesia, auto-detected.

## License

[MIT](LICENSE)
