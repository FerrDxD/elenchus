# Performance audit — 35-point optimization

Architecture found by audit: Vite + Svelte 5 SPA, no backend, no API, no
database, no analytics. Progress lives in `localStorage`. That makes
server/database/AI points not-applicable rather than "done" — each point
below states its status honestly.

## Measured (production build, before → after)

| Payload | Before | After |
|---|---|---|
| Initial JS (eager) | 172.1 KB (gzip 42.0 KB), one chunk | index 62.9 KB + vendor-svelte 37.4 KB (gzip 34.3 KB total) |
| Level data (78 levels) | inside initial chunk | lazy chunk 48.0 KB (gzip 2.0 KB), fetched on first level pick only |
| Editor components (Grid, palette, panels) | inside initial chunk | lazy chunks ~31 KB (gzip ~11 KB), loaded in parallel on idle |
| Fonts | Google Fonts CSS blocking render, 5 static weights | self-hosted: 2 variable woff2 files, 43.2 KB total, preloaded |
| "Execute" button | artificial 600 ms delay + modal | synchronous validation, result immediately |

Verified: `npm run check` clean, 139/139 tests pass, `npm run build` succeeds.

## The 35 points

### Feels fast (1–6)
1. **Skeleton loading — APPLIED.** Inline skeleton in `index.html` (painted
   before any JS arrives) + editor skeleton in `App.svelte` while level
   data/editor chunks load.
2. **Optimistic UI — APPLIED where it exists.** Validation is local, so it
   now runs synchronously on click instead of after a fake 600 ms delay.
   (No server round-trip to be optimistic about.)
3. **Avoid unnecessary re-renders — APPLIED.** Svelte 5 fine-grained
   reactivity already limits updates; `LevelSelect` now memoizes groups /
   completed / unlocked Sets (was: filter-per-group + find-per-button on
   every render, O(n²)).
4. **Streaming AI answers — N/A.** No AI feature in this app.
5. **Debounce search/autocomplete — N/A.** No search box exists. If one is
   added, debounce 300 ms — see the pattern in `Grid.svelte` timers.
6. **Virtualization — N/A (already cheap).** The board is one SVG with a
   `<pattern>` fill; only actual nodes/wires render (max dozens). The
   level menu renders 78 small buttons; virtualizing it would cost more
   than it saves. Revisit if level count grows into the thousands.

### Images (7–10)
7–10. **N/A — the app renders zero `<img>` elements.** The only raster
asset (`src/assets/hero.png`, plus unused `vite.svg`/`svelte.svg`
templates) was never imported and has been **deleted** (point 17).
If photos are added later: WebP/AVIF, sized to display size,
`loading="lazy"` below the fold, hero image eager with
`fetchpriority="high"`.

### JavaScript & static files (11–18)
11. **CDN — DEPLOY-LEVEL.** `_headers` in `public/` targets Cloudflare
    Pages/Netlify edge serving; pick such a host at deploy time.
12. **SSR/SSG — NOT ADOPTED (deliberate).** Content is fully static and
    the first screen is a menu; SSG would buy little over the inline
    skeleton + small initial chunk, and would add a framework migration.
    Revisit if SEO/first-paint metrics demand it.
13. **Code splitting — APPLIED.** `manualChunks` isolates the Svelte
    runtime; level data and the five editor components are `import()`ed
    lazily (levels on first pick, components in parallel on idle).
14. **Browser caching — APPLIED (deploy contract).** `public/_headers`
    sets `Cache-Control: public, max-age=31536000, immutable` for hashed
    `/assets/*` and `/fonts/*`.
15. **Third-party scripts deferred — APPLIED by removal.** The only
    third-party request was Google Fonts; it is gone (self-hosted).
16. **Self-hosted fonts, ≤2 families — APPLIED.** `public/fonts/`
    holds one variable woff2 per family (JetBrains Mono 400–700,
    Orbitron 500–900), `font-display: swap`, preloaded with
    `fetchpriority="high"`.
17. **Unused dependencies/assets — APPLIED.** No runtime dependencies
    exist; unused template assets deleted. `package.json` has only
    devDependencies, all used by build/test.
18. **Brotli/gzip — DEPLOY-LEVEL.** Vite reports gzip sizes at build;
    enable Brotli/gzip negotiation at the CDN (Cloudflare Pages/Netlify
    do this automatically for the `_headers` setup above).

### API & server (19–25)
All **N/A**: there is no server — no API calls, no backend jobs, no
regions. For the record, when a backend appears:
19. deduplicate identical requests (the levels loader already shows the
    pattern: one cached promise in `loadLevels()`).
20. paginate API results (≤20/page). 21. load-balance behind the CDN.
22. parallelize independent work — implemented locally for chunk loads
    (`Promise.all` in `App.svelte`).
23. timeout external calls (`AbortController`). 24. move slow work to
    background jobs. 25. pick the region nearest users (with a CDN,
    mostly moot).

### Database (26–31)
All **N/A**: no database; state is `localStorage` progress. If a backend
is added: 26. no N+1 (batch queries), 27. index hot columns,
28. select only needed columns, 29. connection pooling,
30. Redis for hot data, 31. app and DB in the same region.

### Measure first (32–35)
32. **Tracing — partial.** No OpenTelemetry (no server to trace). Local
    equivalent: production build output via `vite build` chunk report.
33. **RUM — APPLIED (local-only).** `src/lib/perf.ts` observes
    LCP/CLS/INP via PerformanceObserver; summary at
    `window.__elenchusPerf`. Deliberately sends nothing: the app's
    privacy notice promises "tanpa pelacakan". Add a consent-gated
    beacon only if real telemetry is wanted.
34. **PageSpeed / LCP < 2.5 s — MEASURE AT DEPLOY.** Checked locally by
    build size + skeleton-first paint; run PageSpeed Insights against
    the deployed URL (needs a public host) and keep LCP ≤ 2.5 s.
35. **Low-end device / slow-network test — DO AT DEPLOY.** In Chrome
    DevTools: Moto G Power + Slow 4G throttling, verify the skeleton
    appears immediately and the menu is usable before lazy chunks land.

## Adding levels later

`src/data/level-index.ts` is a generated mirror of id/group/order from
`levels.ts`; `src/data/level-index.test.ts` fails if it drifts. Regenerate
it from `levels.ts` whenever levels are added or renamed.
