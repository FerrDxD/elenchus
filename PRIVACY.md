# Privacy Notice & Data Inventory

Elenchus is a fully client-side game. There is no server, no account system,
no analytics and no third-party request of any kind: open the network tab and
you will see only the static HTML/CSS/JS of the app itself.

This document is the data inventory required before any future feature may
collect more. If a change would store or transmit anything not listed here,
it must update this file first.

## What is stored

Everything lives in the browser's `localStorage` on the player's own device.
Nothing leaves the device.

| Key | Contents | Purpose | Retention | Delete |
|---|---|---|---|---|
| `elenchus_progress` | `{ version: 1, levels: { [levelId]: { levelId, completed, bestComponents } } }` | Which of the 78 levels are solved and with how few components | Until the player resets or clears site data | "Reset Progress" button on the level-select screen (two-step confirm), or clearing site data in the browser |
| `elenchus_sound` | `0` / `1` | Sound-cue preference | Until toggled off or site data cleared | Toggle in SETTINGS, or clearing site data |
| `elenchus_reduce_motion` | `0` / `1` | Reduce-motion preference | Until toggled off or site data cleared | Toggle in SETTINGS, or clearing site data |

Notes:

- In-progress circuits (nodes and wires) are **never** persisted. Closing or
  reloading a level discards the board.
- No name, email, identifier, password, token or free-text input exists
  anywhere in the app, so there is nothing to export and nothing to breach.
- Progress reveals study activity to anyone with access to the same browser
  profile. It is not a secret and must never be treated as one.

## What is prohibited

Until a new privacy review (M6 gate) says otherwise, the app must not store
or transmit: credentials or tokens, personal data, the player's circuit
contents, fine-grained interaction telemetry, or any free-form payload. The
storage keys above are the complete allowlist.

## Decision: offline-only (D-09)

Elenchus stays offline-first/single-player with local-only progress. Compared
with the alternatives:

- **Local export/import** would add a data-exposure path (files leave the
  device) for a benefit no player has asked for yet; revisit if multi-device
  play becomes a real requirement.
- **Accounts/sync** would create authentication, server-side authorization,
  breach liability and retention duties, and would make client-side results
  untrustworthy inputs to any server decision. That cost is only justified by
  a proven need (classroom rosters, certificates, cross-device progress).

Revisit triggers: a concrete multi-device or classroom requirement, or a
product decision to award anything of value for completion (see below).

## Trust boundary

All validation, catalog data and progress live on the client. A determined
player can edit `localStorage` and mark any level complete. This is accepted
**because** completion currently unlocks only local content — no certificate,
ranking, reward or decision depends on it. The moment any of those exist,
client-reported results must stop being trusted and server-side validation
becomes a prerequisite (audit finding S-02). Do not bolt a leaderboard onto
this storage model.

## Deployment requirements (S-04, owner-verified)

The repository cannot prove hosting configuration. Before any public deploy,
the deployment owner should verify on the production origin (staging first,
dummy data only):

- HTTPS everywhere, HSTS.
- `Content-Security-Policy` that allows only self (the app loads no external
  resources, so `'self'` is sufficient), `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: no-referrer`.
- No third-party scripts on the published build.

Status: **needs validation** — recorded here so it is not mistaken for done.
Likewise `npm audit --omit=dev` reporting zero findings is weak evidence:
the app has **no runtime dependencies at all** (everything is dev tooling),
so the meaningful exposure is the build toolchain, where three high advisories
have been tracked in `docs/AUDIT-STATUS.md`. Applying their fixes needs
registry access (`npm audit fix`), which this environment currently refuses.
