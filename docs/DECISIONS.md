# Architecture Decisions

Short, dated records of choices that are easy to undo by accident. Each entry
says what was decided, why, and what would have to change to revisit it.

---

## D-01 — The reference version is `package.json`

**Status:** accepted (2026-12-10), revised (2026-12-10)

`package.json` is the single source of truth for the project version.

**Revision (2026-12-10):** by owner decision the project version moved
`0.1.0` → `2.0.0` once the roadmap milestones M0–M6 were complete (engine
correctness, progress integrity, learning loop, accessibility, game feel,
privacy gate). `SECURITY.md` now supports the `2.0.x` line, and the release
is tagged `v2.0.0`. The original reasoning below is kept as history.

Originally accepted when the version was `0.1.0`: the engine, progress
storage and editing model were still moving, so a `1.x` claim would have
promised a stability the game did not have yet.

**Consequences:** `SECURITY.md`, the README badge, tags and release notes
must mirror `package.json`. Do not hard-code a version string in a document;
link to the manifest instead.

---

## D-02 — `levels.ts` is the catalog source of truth: 78 levels

**Status:** accepted (2026-12-10)

The level catalog lives only in `src/data/levels.ts`. Counted from that file:

| Group | Count | Ids |
|---|---|---|
| Tutorial | 8 | `t_*` |
| Gerbang Dasar | 50 | `gd_0` … `gd_47` (order 1–48) + `gd_extra_1` (order 49) + `gd_extra_2` (order 50) |
| Kombinasi Logika | 20 | `l3` (order 1) + `kl_0` … `kl_18` |
| **Total** | **78** | |

Every level has exactly one output. Twenty levels expose three inputs; the rest
use one or two. `src/data/catalog.test.ts` asserts the total and the per-group
split, so a drift in `levels.ts` fails CI rather than going unnoticed.

**Consequences:** any documentation that states a level count must use 78 with
this breakdown. `validateLevelCatalog` enforces the structural rules that make
`LevelSelect`'s unlock chain safe (unique ids, unique `(group, order)`,
contiguous `order` from 1).

**Do not rename level ids.** They are the keys of saved progress. A rename is a
migration, not an edit.

---

## D-03 — Gate arity is a hard contract, not a default value

**Status:** accepted (2026-12-10)

Structural validity is decided by `src/engine/graph.ts` before any bit is
evaluated:

| Component | Inputs |
|---|---|
| `INPUT` | 0 |
| `OUTPUT`, `WIRE`, `SPLITTER`, `NOT` | 1 |
| `AND`, `OR`, `XOR` | 2 |

A gate with the wrong number of incoming wires is a `port-count` issue. It is
**not** coerced to `0` (the old `AND` behaviour) or `1` (the old `NOT`
behaviour, which let an unwired NOT pass a truth table by accident).

**Why:** the previous simulator silently repaired malformed circuits, so a
half-drawn board could be graded `passed`. That is F-01/F-02 in the audit and it
is a correctness bug, not a UX nicety.

**Consequences:** fan-out (one node feeding many) stays legal — only incoming
degree is constrained. Feedback loops are rejected as `cycle`; the simulator is
combinational by design.

---

## D-04 — Validation is three-valued: `invalid | incorrect | passed`

**Status:** accepted (2026-12-10)

`SimulationResult.status` distinguishes *how* a board failed:

- `invalid` — the structure is wrong (dangling wire, wrong arity, cycle,
  component not offered by the level). `invalidReasons` lists stable codes.
- `incorrect` — the structure is sound but the truth table does not match.
  `failingCase` points at the first mismatching case.
- `passed` — every test case matches.

`passed` is true only for `passed`; the boolean is kept for simple call sites.
Structural defects take precedence over a truth-table mismatch, so a broken
board can never be reported as a lucky pass.

**Consequences:** UI copy must render all three states
(`src/components/ResultPanel.svelte`) and i18n must keep the `error.*` keys in
both languages. New issue codes are added in `graph.ts` and `i18n.ts` together.

---

## D-05 — Progress storage is versioned and fail-closed

**Status:** accepted (2026-12-10)

`localStorage['elenchus_progress']` is written as
`{ version: 1, levels: { [levelId]: { levelId, completed, bestComponents } } }`.
`src/lib/progress-storage.ts` parses it defensively:

| Payload | Result |
|---|---|
| absent / empty string | `{}`, `empty` |
| legacy unversioned id→entry map | `{}` + entries, `migrated` (rewritten on next write) |
| current schema | entries, `ok` |
| current schema with bad entries | valid entries only, `recovered` |
| unknown version, unparsable, non-object, wrong shape | `{}`, `reset` |

`parseProgress` never throws. `progressStore` wraps `setItem`/`removeItem` in
try/catch so a disabled or full storage degrades gameplay to in-memory progress
instead of crashing at startup.

**Why:** the old store called `JSON.parse` unguarded. A `"[]"` or truncated
payload threw during module init and could take the whole app down.

**Consequences:** bump `PROGRESS_SCHEMA_VERSION` and extend the migration table
whenever the stored shape changes. Never delete a user's progress on a read
failure — mark it `reset` in memory and only overwrite on an intentional write.

---

## D-06 — Editing state is a pure reducer, history is snapshots

**Status:** accepted (2026-12-10)

`src/lib/circuit-state.ts` holds a pure reducer (`reduceCircuit`) over
`{ nodes, wires, nextNodeId, nextWireId }`. `src/lib/circuit.svelte.ts` is a
thin rune wrapper that keeps `past`/`future` snapshot stacks for undo/redo.

**Why:** undo has to restore node ids exactly, otherwise wires that referenced
`n_4` would break when the id is reassigned. Snapshotting immutable states is
the simplest way to guarantee that, and it keeps the reducer testable without a
DOM.

**Consequences:** history is capped at 100 snapshots. `load(seed)` (level
change) clears history; `reset(seed)` is undoable, `load` is not. Adding a new
board action means adding it to `CircuitAction` and the reducer first, then the
store.

---

## D-07 — Learning content is derived from each level's truth table

**Status:** accepted (2026-12-10)

Objectives, principles, misconceptions, hints and reflections are not
hand-authored per level. `src/engine/learning.ts` reduces a level's test cases
to a signature (expected outputs in binary-counting order) and maps it to one
of 20 concepts (`and`, `implication`, `majority`, `parity-odd`, `mux`, …). The
*i18n* table then supplies the wording for that concept in both languages.

**Why:** 78 hand-written packets would drift from the data the moment a truth
table changed, and the drift would be silent. Deriving the concept from the
test cases makes the learning text a function of the level definition, so it
cannot describe a function the level no longer asks for.

**Consequences:** a level whose signature is not in the table falls back to
`custom` ("follow the table row by row") rather than guessing. Hint stage 2
picks the first failing case, or the output-1 row with the fewest high inputs
when no run has failed yet. `i18n.test.ts` asserts every level's packet keys
exist in both languages, so adding a concept without its strings fails CI.

---

## D-08 — `par.maxTicks` is the depth budget; seeded nodes are undeletable

**Status:** accepted (2026-12-10)

Two clarifications that were true in code but nowhere written down:

1. `par.maxTicks` was originally an unused field. It is now the **logic-depth**
   budget: the longest gate chain between input and output must not exceed it.
   It is displayed next to `depth` in the result panel and used by hint stage
   3. Because `depth ≤ componentsUsed` on every current level, the component
   budget binds first; `maxTicks` only bites on deliberately deep-and-narrow
   solutions.
2. Seeded `INPUT`/`OUTPUT` nodes are part of the level definition and cannot
   be removed. The reducer (`circuit-state.ts`) returns the state unchanged
   for those ids, and the board explains the refusal instead of letting the
   player break the circuit and discover it only at EXECUTE time.

**Consequences:** do not rename `maxTicks` in the catalog without migrating
the meaning everywhere it is read (result panel, hints, docs). Adding a
removable fixed-node concept would need a level-level flag, not just a type
check.

---

## D-09 — Offline-only: no accounts, no sync, no telemetry (for now)

**Status:** accepted (2026-12-10), gated by `PRIVACY.md`

Elenchus keeps all state in the player's browser (`localStorage`): progress
plus two preference flags. There is no backend, analytics or third-party
request, and in-progress circuits are never persisted.

**Why:** the alternatives cost more than they currently buy. Export/import
adds an exfiltration path nobody has requested; accounts/sync add
authentication, authorization, breach liability and retention duties, and
would force server-side validation before any client result could be trusted
(audit S-02). A backend built only to look like edtech is explicitly out of
scope in the roadmap (M8 prerequisite: a real multi-device/classroom need).

**Consequences:** the three storage keys in `PRIVACY.md` are an allowlist —
new persisted data requires updating that inventory first. Client-side
completion must never underwrite certificates, rankings or rewards. Revisit
when a concrete multi-device or classroom requirement exists, or when the
product owner answers the open questions in `docs/ROADMAP-AUDIT.md` §6
differently.
