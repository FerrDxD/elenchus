# Elenchus — Engine Correctness, Progress Integrity, Circuit Editing

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the circuit engine trustworthy (no false passes), make progress storage crash-proof, and give players undo/redo, wire deletion and reset — the first wave (M0 → M1 → M2) of `docs/ROADMAP-AUDIT.md`.

**Architecture:** Split the engine into three layers: a pure graph/contract validator (`graph.ts`) that classifies structural defects, a deterministic evaluator (`simulator.ts`) that consumes the validated graph, and an orchestrator (`validator.ts`) that returns a structured `passed | incorrect | invalid` result with per-test-case diagnostics. Split the stores into pure logic modules (`progress-storage.ts`, `circuit-state.ts`) so they can be tested without a browser, with thin Svelte rune wrappers on top.

**Tech Stack:** Svelte 5 (runes), TypeScript, Vite 8, Vitest (new), Tailwind 4.

**Spec:** `docs/ROADMAP-AUDIT.md` (findings F-01…F-06, F-08, F-09, S-03; milestones M0, M1, M2)

## Global Constraints

- Language of UI copy: Indonesian + English both must stay in sync (`src/lib/i18n.ts`).
- Do not change existing level `id` values — they are the progress keys. Migrate, never rename.
- `parseProgress` must never throw; a corrupt payload must degrade to "no progress", never break startup.
- Structural defects must be reported as `invalid`, never coerced to bit `0`/`1`.
- No new runtime dependencies. `vitest` is a dev dependency only.
- All new pure modules must be importable without a browser (`typeof window === 'undefined'` safe).

## Review Focus

- A circuit whose wire references a deleted node (dangling wire): must be `invalid`, not silently ignored.
- A gate wired with the wrong number of inputs (`NOT` with 0 inputs, `AND` with 1 or 3): must be `invalid`, not "returns 1 / bitwise 0".
- A duplicated connection (same source→same target twice) or a self-loop: must be `invalid`.
- `localStorage` containing garbage (`"[]"`, `"null"`, truncated JSON, wrong value types): must not crash and must not unlock levels.
- Undo after delete-then-add cycles: history must reproduce node ids exactly so wires stay attached.

---

## File Structure

**Create**
- `vitest.config.ts` — node-environment test config that shares the Vite plugin pipeline.
- `.github/workflows/ci.yml` — install, check, test, build.
- `src/engine/graph.ts` — circuit graph construction + structural validation (pure).
- `src/engine/graph.test.ts`
- `src/engine/simulator.test.ts`
- `src/engine/validator.test.ts`
- `src/data/catalog.ts` — level catalog contract validator (pure).
- `src/data/catalog.test.ts`
- `src/lib/progress-storage.ts` — versioned, defensive serialize/parse (pure).
- `src/lib/progress-storage.test.ts`
- `src/lib/circuit-state.ts` — pure circuit state reducer (add/remove node/wire, reset).
- `src/lib/circuit-state.test.ts`
- `docs/DECISIONS.md` — records the M0 decisions (version policy, level count source of truth, gate arity).

**Modify**
- `src/engine/types.ts` — `ValidationStatus`, `CircuitIssue`, `TestCaseResult`, new `SimulationResult`; drop misleading `ticks`.
- `src/engine/simulator.ts` — consume validated graph, deterministic order, depth metric.
- `src/engine/validator.ts` — structured orchestration.
- `src/lib/progress.svelte.ts` — use `progress-storage`, expose `resetProgress`, load status.
- `src/lib/circuit.svelte.ts` — wrap reducer, add undo/redo/selection/reset.
- `src/components/Grid.svelte` — clickable wire hit area, `onWireRemove`, keyboard activation of nodes.
- `src/components/ResultPanel.svelte` — per-test-case diagnostics, `invalid` vs `incorrect` copy, `componentsUsed`.
- `src/components/ComponentPalette.svelte` — expose selected state with `aria-pressed`.
- `src/App.svelte` — undo/redo/reset controls, wire removal wiring, progress migration notice.
- `src/lib/i18n.ts` — new keys in `id` and `en`.
- `package.json` — `version: 0.1.0`, `test`, `test:watch`, `check` scripts; `vitest` dev dep.
- `SECURITY.md` — supported version aligned to 0.1.x, response expectations.
- `README.md`, `docs/ARCHITECTURE.md` — level count reconciled to 78 (Tutorial 8 + Gerbang Dasar 50 + Kombinasi Logika 20), engine/contract summary.

---

## Task 1: Test infrastructure (M0)

**Files:** create `vitest.config.ts`, `.github/workflows/ci.yml`; modify `package.json`

**Interfaces:**
- Produces: `npm test` runs Vitest once; `npx vitest run <path>` runs one file.

- [ ] **Step 1: Install Vitest** — `npm install -D vitest`
- [ ] **Step 2: Verify it fails for the right reason** — `npm test` → fails with `Missing script: "test"`
- [ ] **Step 3: Add config + scripts**, then `npm test` → "No test files found" (exit 1)
- [ ] **Step 4: Add the CI workflow** — `npm ci`, `npm run check`, `npm test`, `npm run build`

## Task 2: Catalog contract (M0)

**Files:** create `src/data/catalog.ts`, `src/data/catalog.test.ts`

**Interfaces:**
- Produces: `validateLevelCatalog(levels: Level[]): CatalogIssue[]` where `CatalogIssue = { code: string; levelId?: string; message: string }`.

Rules: non-empty catalog; unique `id`; unique `(group, order)`; contiguous `order` per group starting at 1; non-empty inputs/outputs; input/output ids unique, not overlapping; every test case's `inputValues` keys exactly equal the level input ids; every `expectedOutputs` key exists in outputs; grid positions in bounds; `availableComponents` non-empty and contains `WIRE`; `par.maxComponents >= 0`.

- [ ] **Step 1: Failing test** asserting `validateLevelCatalog(levels)` returns `[]` and that the catalog has 78 levels split 8/50/20.
- [ ] **Step 2: Run it → FAIL** (`validateLevelCatalog` not exported).
- [ ] **Step 3: Implement** `validateLevelCatalog`.
- [ ] **Step 4: Run → PASS** (if it fails on real data, that is a genuine data bug — report it, do not weaken the rule).

## Task 3: Graph construction and structural validation (M1)

**Files:** create `src/engine/graph.ts`, `src/engine/graph.test.ts`; modify `src/engine/types.ts`

**Interfaces:**
- Produces:
  ```ts
  export const GATE_ARITY: Record<ComponentType, { min: number; max: number }>
  export interface GraphIssue { code: string; message: string; nodeId?: string; wireId?: string }
  export interface CircuitGraph { order: string[]; parents: Map<string, string[]>; nodes: Map<string, CircuitNode> }
  export function buildCircuitGraph(circuit: Circuit, level: Level): { graph: CircuitGraph | null; issues: GraphIssue[] }
  ```
Arity: `INPUT` 0/0, `OUTPUT` 1/1, `NOT` 1/1, `SPLITTER` 1/1, `WIRE` 1/1, `AND`/`OR`/`XOR` 2/2.

Issue codes (stable, used by i18n and tests): `duplicate-node-id`, `duplicate-wire-id`, `wire-unknown-node`, `wire-self-loop`, `duplicate-connection`, `unknown-io-id`, `duplicate-io-node`, `component-not-available`, `misplaced-fixed-node`, `input-has-inbound`, `port-count`, `cycle`.

- [ ] **Step 1: Failing tests** — one test per code above, each asserting `issues[0].code` and that `graph === null`; plus a valid reference circuit asserting `issues === []` and a topological order.
- [ ] **Step 2: Run → FAIL**
- [ ] **Step 3: Implement** `buildCircuitGraph` (Kahn's algorithm over validated edges; report `cycle` when order length ≠ node count).
- [ ] **Step 4: Run → PASS**

## Task 4: Deterministic simulator with depth (M1)

**Files:** modify `src/engine/simulator.ts`; create `src/engine/simulator.test.ts`

**Interfaces:**
- Produces: `class CircuitSimulator { constructor(circuit, level); simulate(inputValues): SimulateResult }` with `SimulateResult = { outputs: Record<string,0|1>; depth: number } | null` (null when the graph is invalid). Keep `simulate` pure: the same circuit with nodes/wires in a different array order must produce identical outputs and depth.

- [ ] **Step 1: Failing tests** for AND/OR/XOR/NOT/WIRE behaviour, fan-out (one output feeding two gates), order-independence (shuffled arrays), and depth (single WIRE chain = 1).
- [ ] **Step 2: Run → FAIL**
- [ ] **Step 3: Implement** using `buildCircuitGraph`; evaluate in topological order; gate arity is already guaranteed by the graph layer.
- [ ] **Step 4: Run → PASS**

## Task 5: Structured validator (M1)

**Files:** modify `src/engine/validator.ts`, `src/engine/types.ts`; create `src/engine/validator.test.ts`

**Interfaces:**
- Produces:
  ```ts
  type ValidationStatus = 'passed' | 'incorrect' | 'invalid'
  interface SimulationResult {
    status: ValidationStatus
    passed: boolean
    invalidReasons: { code: string; message: string }[]
    failingCase: { index: number; actual: Record<string,0|1>; expected: Record<string,0|1> } | null
    actualOutputs: Record<string,0|1>
    componentsUsed: number
    depth: number
    testResults: { index: number; inputValues: Record<string,0|1>; expected: Record<string,0|1>; actual: Record<string,0|1>; passed: boolean }[]
  }
  ```
- [ ] **Step 1: Failing tests** — dangling wire ⇒ `invalid`; NOT with 0 inputs ⇒ `invalid`; correct circuit ⇒ `passed`; wrong-but-well-formed ⇒ `incorrect` with `failingCase.index`; `componentsUsed` counts gates excluding INPUT/OUTPUT/WIRE.
- [ ] **Step 2: Run → FAIL**
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run → PASS**
- [ ] **Step 5: Property test** — every level: shuffle nodes/wires of the level's own expected solution is out of scope; instead assert `validateCircuit` never throws for empty, single-node, cyclic and disconnected circuits.

## Task 6: Progress storage integrity (M2)

**Files:** create `src/lib/progress-storage.ts`, `src/lib/progress-storage.test.ts`; modify `src/lib/progress.svelte.ts`

**Interfaces:**
- Produces:
  ```ts
  export const PROGRESS_SCHEMA_VERSION = 1
  export const PROGRESS_STORAGE_KEY = 'elenchus_progress'
  export interface LevelProgress { levelId: string; completed: boolean; bestComponents: number }
  export type LoadStatus = 'empty' | 'ok' | 'migrated' | 'recovered' | 'reset'
  export function parseProgress(raw: string | null, validLevelIds: ReadonlySet<string>): { progress: Record<string, LevelProgress>; status: LoadStatus }
  export function serializeProgress(progress: Record<string, LevelProgress>): string
  ```
Rules: `null`/`''` ⇒ `empty`; legacy unversioned map ⇒ `migrated`; versioned `{ version: 1, levels }` ⇒ `ok`; unparsable, non-object, wrong types ⇒ `reset` with `{}`; individual invalid entries dropped (`recovered`) — unknown level ids dropped, `completed` coerced to boolean, `bestComponents` finite ≥ 0.

- [ ] **Step 1: Failing tests** for each row above.
- [ ] **Step 2: Run → FAIL**
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run → PASS**
- [ ] **Step 5: Wire the store** — keep `completeLevel`/`isCompleted`, add `resetProgress()`, `loadStatus`, and guard `localStorage.setItem` in try/catch.

## Task 7: Circuit state reducer + undo/redo (M2)

**Files:** create `src/lib/circuit-state.ts`, `src/lib/circuit-state.test.ts`; modify `src/lib/circuit.svelte.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface CircuitState { nodes: CircuitNode[]; wires: CircuitWire[]; nextNodeId: number; nextWireId: number }
  export type CircuitAction =
    | { type: 'add-node'; component: ComponentType; position: GridPosition; ioId?: string }
    | { type: 'remove-node'; id: string }
    | { type: 'add-wire'; from: string; to: string; path: GridPosition[] }
    | { type: 'remove-wire'; id: string }
    | { type: 'reset'; seed?: { component: ComponentType; position: GridPosition; ioId?: string }[] }
  export function createCircuitState(): CircuitState
  export function reduceCircuit(state: CircuitState, action: CircuitAction): CircuitState
  ```
  `add-node`/`add-wire` return state with the new entity appended and the counter advanced. `remove-node` also drops incident wires. All reducers are immutable.

- [ ] **Step 1: Failing tests** — add/remove semantics, wire cascade on node removal, reset seeds inputs/outputs, ids stable across replay.
- [ ] **Step 2: Run → FAIL**
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run → PASS**
- [ ] **Step 5: Wrap in store** — `circuitStore` applies `reduceCircuit`, pushes previous snapshots to `past`, exposes `undo()`, `redo()`, `canUndo`, `canRedo`, `reset(seed)`, `removeWire(id)`.

## Task 8: UI wiring (M1/M2)

**Files:** modify `Grid.svelte`, `App.svelte`, `ResultPanel.svelte`, `ComponentPalette.svelte`, `i18n.ts`

- [ ] **Step 1: Grid** — invisible 12px stroke hit-line per wire with `data-wire-id`, click/Enter/Delete removes it; node `<g>` gets `onkeydown` (Enter/Space activates, Delete removes); keep `role="application"` only for the SVG container and add `aria-label`.
- [ ] **Step 2: App** — header controls for undo, redo, reset (disabled states), Ctrl/Cmd+Z / Shift+Z / Ctrl+Y handlers; pass `onWireRemove`; toast when progress was recovered/reset.
- [ ] **Step 3: ResultPanel** — render `invalid` (list reasons) vs `incorrect` (failed case index + actual/expected per output) vs `passed`; show `componentsUsed` labelled "Komponen" (drop "Siklus Waktu").
- [ ] **Step 4: i18n** — add `result.invalid`, `result.incorrect`, `result.case`, `result.expected`, `result.actual`, `ui.undo`, `ui.redo`, `ui.reset`, `ui.wire`, `progress.recovered`, `progress.reset` in both languages.
- [ ] **Step 5: Verify** — `npm run check` and `npm run build` pass.

## Task 9: Documentation, version and CI truth (M0)

- [ ] **Step 1: `docs/DECISIONS.md`** — record: reference version is `package.json`; catalog count source of truth is `levels.ts` (78); gate arity table; storage schema v1 + migration policy.
- [ ] **Step 2: `SECURITY.md`** — supported `0.1.x`, acknowledge-within-7-days expectation.
- [ ] **Step 3: `README.md` / `docs/ARCHITECTURE.md`** — reconcile every level count to 78 with the group breakdown; document `invalid | incorrect | passed`.
- [ ] **Step 4: `package.json` version → `0.1.0`** — then `npm test && npm run check && npm run build`.

---

## Self-review notes

- Catalog rule "contiguous order per group starting at 1" is stronger than the audit demanded; it catches the unlock-chain bug in `LevelSelect` where `order - 1` may not exist. If real data violates it, fix the data, not the rule.
- `WIRE` counts as a gate for arity (1 in / 1 out) but is excluded from `componentsUsed`, matching the existing par semantics.
- The audit's F-05 "delete wire" and M2 "undo/redo" are one task (Task 7/8) because the reducer and the UI share the same action vocabulary.
