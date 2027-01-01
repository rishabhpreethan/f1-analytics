# Architecture

**Authoritative technical design.** The **senior software engineer** (`developer`) owns this document,
decides what goes in it, and implements against it — the roles that used to be split across a
`principal-engineer` who wrote it and a `reviewer` who enforced it were retired on 2026-08-06 (§10 #25).
A deviation is an amendment to this file **in the same commit as the code**, never an undocumented
exception. There is no review gate behind it, so nothing else will catch the drift.

Role names appearing in §10 entries 1–24 (`principal-engineer`, `reviewer`, `qa`, `orchestrator`) are
**historical** — they name who held the job when the decision was recorded. Read them as "whoever does
that job", which since 2026-08-06 is the senior engineer for everything non-visual and the `designer`
for the visual layer.

---

## 1. Shape of the system

```
┌──────────────────────────────────────────────────────────────────────────┐
│  Browser — React SPA                                                     │
│                                                                          │
│  routes/            pages, one per feature surface                       │
│  components/        presentational + chart primitives                    │
│  features/          feature-scoped hooks, selectors, chart configs        │
│  lib/               design tokens, formatters, colour resolution         │
│                                                                          │
│         TanStack Query  ── caches every server response                  │
└───────────────────────────┬──────────────────────────────────────────────┘
                            │  HTTP  /api/*   (JSON, read-only, GET only)
┌───────────────────────────┴──────────────────────────────────────────────┐
│  API server — Hono on Node                                               │
│                                                                          │
│  routes/            one module per resource, thin                        │
│  queries/           ALL SQL lives here. Parameterised. Named exports.    │
│  schemas/           Zod response schemas, shared with the client         │
│  cache/             in-process memoisation for aggregates                │
└───────────────────────────┬──────────────────────────────────────────────┘
                            │  better-sqlite3, opened READONLY
┌───────────────────────────┴──────────────────────────────────────────────┐
│  data/f1.db — SQLite, 70 MB, pre-seeded, gitignored, never written       │
└──────────────────────────────────────────────────────────────────────────┘
```

### Why a server at all

The database is 70 MB. Shipping it to the browser (sql.js / wa-sqlite) is not viable on mobile
data, and lap queries over 717k rows want a real query planner. The server exists solely to turn
SQL into JSON.

### Why the API is GET-only

The product is read-only (`REQUIREMENTS.md` §1.1). There is no auth, no session, no mutation, no
user data. This is a deliberate security posture, not an omission — see §7.

---

## 2. Stack — decided, not open

| Concern | Choice | Rationale |
|---|---|---|
| Language | **TypeScript**, `strict: true` | Non-negotiable. `@typescript-eslint/no-explicit-any` and `no-non-null-assertion` are `'error'`, so `any` fails `npm run lint` — mechanically, not by someone noticing. |
| Client | **React 19** + **Vite** | Required by the brief. Vite for dev speed and build output. |
| Runtime | **Node 22 LTS**, floor `>=22.22.2` | See §2.1. Set by `jsdom@31`; keeps the toolchain on current majors and the audit clean. |
| Routing | **React Router v8** (declarative mode) | URL-addressable state is a hard requirement (NV-4). v8 is the audit-clean line; declarative mode is unchanged from v7, and all APIs used are exported from `react-router` itself. |
| Server data | **TanStack Query v5** | Cache, dedupe, background refetch, loading/error states. Server data is not app state — never mirror it into a store. |
| API server | **Hono** on Node 22+, with **`@hono/node-server`** | Tiny, TS-first, fast. No framework weight needed for GET-only JSON. Hono is runtime-agnostic, so the Node adapter is a required companion, not an optional extra; it also supplies the `conninfo` helper (S-13) and `serve-static`. |
| DB driver | **better-sqlite3**, `readonly: true` | Synchronous; for a local file this beats a pool. |
| Validation | **Zod** | One schema per response, shared client/server. Types derive from schemas. |
| Charts | **No charting library.** Maths primitives — `d3-scale`, `d3-shape`, `d3-array` (all ISC, zero install scripts) — plus an in-repo SVG chart kit. **`d3-time-format` was the fourth and is uninstalled (§10 #31): two features shipped without importing it once.** **Recharts and visx are both rejected**, superseding §10 #3. | §10 #28, §4. Measured on this machine: our own Recharts import surface is **121.72 KB gz**, and even a five-component subset is **104.97 KB** against **89.75 KB** of remaining initial-JS headroom, because Recharts 3 has Redux Toolkit as a runtime dependency. visx is 29.96 KB and is `@visx/vendor` — the same d3 modules — plus React wrappers. The primitives are **16.33 KB**. Not installed until the first chart lands (F2). |
| Map data | **`world-atlas`, `topojson-client`, `topojson-simplify` — `devDependencies`, all ISC, none reaches the client.** They exist to run `scripts/generate-world-land.mjs`, which emits one string constant, `src/components/entity/worldLand.ts`. | §10 #35. The circuit atlas needs a coastline, and the alternative to generating it at build time is shipping a TopoJSON runtime and a 500 KB dataset to decode 12.9 KB of path. `npm audit` clean; no install scripts on any of the three (`prepublishOnly`/`postpublish` do not run on install); one transitive addition, `commander@2`, build-time only. Verified after the build that no shipped chunk contains `topojson`, `presimplify` or `world-atlas`. |
| Motion | **GSAP 3** (`gsap`) + **`@gsap/react`** for the `useGSAP()` hook. **`framer-motion` is removed.** | §10 #21 (CR-007). One animation library — shipping two would be an architectural defect. Every tween is created inside `src/lib/motion/`, never in a component; durations and eases come from `src/lib/motion/tokens.ts` and are **GSAP named eases only**, so no cubic-bézier literal exists in this product. |
| Looping / ambient motion | **CSS `@keyframes`**, never GSAP | §10 #22. A `requestAnimationFrame` loop that never ends competes with the chart-interaction budget (§8) on the main thread; a composited CSS animation on `transform`/`opacity` does not. This is a mechanism split, not a second library. |
| Styling | **Tailwind CSS** + CSS custom properties for tokens | Tokens in CSS vars so both Tailwind and chart libraries read the same values. |
| Fonts | **Vendored `woff2` in `public/fonts/`** — Archivo, Inter, Chivo Mono. **No npm font package, and a font CDN is forbidden.** | §10 #17. Stable preload URLs and `@font-face` family names that match the design tokens. Self-hosted is a hard requirement (DL-2, S-9) — `font-src 'self'` enforces it in the browser. |
| Icons | **Eleven inline SVGs** in `src/components/ui/icons.tsx`, Lucide geometry under ISC. **`lucide-react` is not a dependency.** | §10 #18. One icon set; a second one is a defect (`DESIGN_SYSTEM.md` §2.5). New glyphs are added to that file from the same source — never hand-drawn. |
| Client state | **URL first**, then `useState` | No Redux/Zustand. If it belongs in a link, it belongs in the URL. |
| Tests (unit) | **Vitest** | The only automated test layer in the project. |
| Tests (E2E) | **None.** No Playwright, no `e2e/`, no dependency. | §10 #25. The `qa` agent and its E2E gate were retired on 2026-08-06 and **nothing replaced them** — Rishabh reviews the running app himself. Do not add an E2E suite to fill the gap without a new §10 entry; a half-maintained browser suite is worse than a stated absence. |
| Lint/format | **ESLint** + **Prettier** | |

**Nothing else gets added without a decision recorded in §10** — by the senior engineer, who owns this
document. That includes a dependency the `designer` needs: it reports the need, the senior engineer
vets licence, install scripts, `npm audit` and measured gzipped cost, and records the outcome here.

### 2.1 Runtime floor — `node >= 22.22.2`

**One number, and it is enforced mechanically**, not by convention: `package.json` `engines` plus a
committed `.nvmrc`. The earlier per-package version-floor table is retired — on Node 22 the whole
toolchain sits on current majors, so there is nothing left to tabulate.

`22.22.2` is the highest floor any direct dependency declares (`jsdom@31.3.0`, tests
only). Recommended install: **v22.23.2** (Latest LTS "Jod").

Verified 2026-12-31 by resolving the full set: **411 packages · `npm audit` → 0 vulnerabilities · 0
of 411 packages exclude Node 22.22.2** (checked with `semver.satisfies` across every resolved
`engines.node`, not merely from `npm`'s warnings). The first such check is in
`docs/archive/PLAN-F0-archive.md` → F0 Technical Spec §0.1.

**`npm audit fix` and `npm install vitest@…` crash on npm 10.9.8** (`Cannot read properties of null
(reading 'edgesOut')`), on vitest's optional peers. Resolve with `npx npm@11 install --package-lock-only`,
then `npm ci` as usual. **Read "0 vulnerabilities" only with `vite` and `vitest` installed:** a tree
the crash left without them reports 0 too.

**One exception to "current majors": `typescript` stays `~5.9.3`.** TypeScript 7 is a hard
`ERESOLVE` failure against `typescript-eslint@8.66.0`, whose peer range is `>=4.8.4 <6.1.0`; no v9 is
published and the canary caps identically. Type-aware lint rules are not optional here — §2 makes
`any` a **lint error**, and with no reviewer left that rule is the only thing catching it — so
TypeScript follows `typescript-eslint`, not the other way round. Revisit when `typescript-eslint`
ships TypeScript 7 support.

---

## 3. Layering rules

There is no review gate (§10 #25): these are enforced by the engineer making the change, and
mechanically wherever a rule can be — `no-restricted-imports` for the `gsap` chokepoint, the
`@schemas/*` alias for the zod-only rule, `npm run validate:palette` for colour. Each rule exists
because breaking it has a specific cost.

**Who writes which layer** is in `PLAN.md` §2 and is deliberately not duplicated here. The one
consequence worth stating in this file: the `designer` owns the presentational layer but **not** the
data reaching it, so a new selector, API field or route is the senior engineer's work even when the
`designer` is the one who needs it. That boundary sits exactly where a data trap gets violated
silently.

| Rule | Why |
|---|---|
| **SQL exists only in `server/queries/`.** | One place to audit for injection, performance, and the §7 traps in `DATABASE.md`. |
| **Every query is parameterised.** No string interpolation into SQL, ever. | Injection. Non-negotiable even though input is "just" a year. |
| **Route handlers contain no business logic.** | Handlers validate input, call a named query, return. Logic lives in queries or client selectors. |
| **Components never fetch.** | Fetching lives in feature hooks (`useSeasonStandings`). Components take props. |
| **Chart components never query.** | They take shaped, chart-ready data. Shaping lives in feature selectors, which are pure and unit-testable. |
| **No derived server data in client state.** | TanStack Query owns it. Mirroring causes staleness bugs. |
| **Colour resolution goes through one module** (`lib/teamColor.ts`). | 202 of 214 teams have no brand colour, and brand colours collide. See `DESIGN_SYSTEM.md` §3. |
| **Formatters are centralised** (`lib/format.ts`). | Lap times, gaps, dates, ordinals must be identical everywhere. |
| **`server/schemas/*` may import only `zod`.** No `node:*`, no `better-sqlite3`, no query modules. | These modules are shared with the client via the `@schemas/*` alias. One server-only import breaks the browser bundle. |
| **The canonical views are created once, in `server/db.ts`.** No feature re-derives a join path. | `DATABASE.md` §6.1 is the single definition; see §10 #7 for how it is created against a read-only connection. |
| **Client fetch paths are relative and typed `/api/${string}`.** | Makes a third-party call a **compile error** rather than something a reader has to spot (DL-2). |

---

## 4. Charting strategy

**One substrate, and it is not a charting library.** Scales, path generation, tick selection and
binary search come from three ISC d3 modules; everything that renders is ours, in
`src/components/charts/`. Decided 2026-08-07 on measurement and on constraint fit — §10 #28 has
the full vetting record and the alternatives rejected. This **supersedes** the Recharts/visx split
of §10 #3.

| Layer | What | Where it comes from |
|---|---|---|
| Scales, ticks, `nice()` | `d3-scale`, `d3-array` | dependency. The tick-step algorithm (`e10`/`e5`/`e2` step selection, and time-axis tick choice across day/month/year boundaries) is subtle, and an axis reading 1950–2026 with ugly ticks is a visible defect. Not worth reimplementing. |
| Path and symbol generation | `d3-shape` | dependency. Line, area, curve interpolation, and the symbol shapes that carry the mandatory secondary encoding. |
| Date tick formatting | ✗ **not used** | `d3-time-format` was carried for this and never imported: no axis in this product is a real date scale — rounds and laps are integers on a `scalePoint`. Uninstalled in F3 and now an ESLint error, because `d3-scale` keeps it resolvable (§10 #31). Dates go through `src/lib/format.ts`. |
| Axes, grid, legend, tooltip, crosshair, hit-testing, responsive sizing, table view | **written here** | We have to author all of these anyway: `DESIGN_SYSTEM.md` §6 requires one tooltip component, tokens rather than library defaults, a table view for every chart, and dark mode designed rather than flipped. A library supplies versions of each that we would then override. |

**Why not the obvious middle ground.** visx *is* primitives — and `@visx/vendor` is a re-export of
the very same d3 modules, with the `@types/d3-*` packages as **runtime** dependencies. It costs
29.96 KB gz against the primitives' 16.33 KB for the same capability, brings `d3-geo` and
`d3-delaunay` we do not use, and reaches `reduce-css-calc@1.3.0` → `math-expression-evaluator@1.4.0`
through `@visx/axis` → `@visx/text`. The delta buys React wrappers over things we are writing
regardless. A single `@visx/*` package may still be adopted later for a specific, named need — that
is a §10 amendment, not a free choice.

**Rendering: SVG, until a browser measurement says otherwise for a specific chart.** The race
position chart is 20 drivers × ~70 laps ≈ 1,400 marks; if those are 1,400 DOM nodes with per-lap
hit-testing, SVG may not hold the §8 "< 100 ms interaction" budget. Two things follow, and the
second is the honest part: a line series renders as **one `<path>` per driver**, not one node per
point, which is what keeps the node count near 20 rather than 1,400; and **no Canvas threshold is
stated here, because paint cost is not observable in this pipeline** — jsdom performs no layout and
no compositing, so any number written here would be invented. Moving a chart to Canvas is a §10
amendment carrying the browser measurement that justified it.

**The invariants become type errors, not conventions.** This is the main reason the kit is worth
writing rather than configuring. The chart frame takes exactly **one** y-scale, so a dual-axis chart
is not expressible — where `<YAxis yAxisId="right">` is always one line away in Recharts. Series
colour is resolved from the entity's identity through `lib/teamColor.ts` and there is no
index-into-a-palette path, so colour cannot follow rank. Every series carries a required non-colour
channel (dash pattern or symbol), so an unencoded series does not compile. Each of these is a rule
in the list below that would otherwise depend on the person writing the chart remembering it, with
no review gate behind them (§10 #25).

**Ownership.** The kit in `src/components/charts/` is presentational, so the **`designer`** builds
it — with the cost stated plainly: choosing primitives moves roughly an axis, a legend, a tooltip
and a responsive wrapper from `node_modules` into this repository, and that work lands on the
`designer`, not on the senior engineer. The **selectors that shape data into chart-ready form** are
the senior engineer's (§3: chart components never query, selectors are pure and unit-testable), and
so is the dependency decision itself.

**Tokens.** The source of truth is **`src/styles/tokens.css`** (§2: tokens live in CSS custom
properties). Chart code needs JS values, so a **`src/lib/tokens.ts`** bridge that *reads* the
computed custom properties lands with the first chart — it must never carry its own copy of a hex
value, for the same reason `scripts/validate-palette.mjs` does not (§10 #19).

**Hard chart constraints** (from the visualization method; the engineer building the chart is the
only thing enforcing the ones the types cannot, so read them before starting rather than after):

- **Never a dual-axis chart.** Two measures of different scale → two charts, small multiples, or
  index both to a common base.
- **Colour follows the entity, never its rank.** Changing a filter must not repaint the survivors.
- **Categorical colours are assigned in fixed order, never cycled.**
- **Legend always present for ≥ 2 series**; ≤ 4 series are also directly labelled, so identity is
  never colour-alone.
- **Crosshair + tooltip on every line/area chart; per-mark tooltip on bar/dot/cell.**
- **A table view exists for every chart** (accessibility and the contrast-relief obligation).
- **Dark mode is designed, not flipped.**

**Hard chart constraints** (from the visualization method; the engineer building the chart is the only
thing enforcing them, so read them before starting rather than after):

- **Never a dual-axis chart.** Two measures of different scale → two charts, small multiples, or
  index both to a common base.
- **Colour follows the entity, never its rank.** Changing a filter must not repaint the survivors.
- **Categorical colours are assigned in fixed order, never cycled.**
- **Legend always present for ≥ 2 series**; ≤ 4 series are also directly labelled, so identity is
  never colour-alone.
- **Crosshair + tooltip on every line/area chart; per-mark tooltip on bar/dot/cell.**
- **A table view exists for every chart** (accessibility and the contrast-relief obligation).
- **Dark mode is designed, not flipped.**

---

## 5. Routing and URL contract

Every analytical state is addressable. Slugs, never internal ids (`DATABASE.md` §2.2).

| Route | Surface |
|---|---|
| `/` | **Landing** — the first surface a visitor sees (NV-3). Amended by CR-007, §10 #23 |
| `/seasons` | Season hub — current season by default. **Moved here from `/` by CR-007** |
| `/seasons/:year` | Season hub for a year |
| `/seasons/:year/races/:round` | Race deep dive |
| `/drivers` | Driver index |
| `/drivers/:driverRef` | Driver profile |
| `/teams` | Team index |
| `/teams/:teamRef` | Team profile |
| `/circuits` | Circuit index |
| `/circuits/:circuitRef` | Circuit profile |
| `/compare` | Comparison workspace |
| `/records` | Records & cross-era leaderboards |

**Twelve routes plus the `*` catch-all** (eleven before CR-007). There is **no redirect** from `/` to
`/seasons` and none from `/seasons` to `/`: `/` did not move, it changed meaning, and nothing outside
this repository has ever linked to it. A redirect would only hide the change from the one reader who
needs to see it. `/seasons` renders the same component as `/seasons/:year` with the year resolved from
`/api/meta`, so the two are one surface with two entry points, not two implementations.

**Comparison state lives entirely in the query string** so any comparison is shareable:

```
/compare?e=max_verstappen,lando_norris
```

| Param | Meaning | Built in F7 |
|---|---|---|
| `e` | comma-separated `driver.reference` slugs, **max 4** (§4 direct-label rule) | ✅ |
| `kind` | `driver` \| `team` | **`driver` only.** The endpoint allowlists one value; `?kind=team` is a 400 rather than a driver comparison wearing the wrong label, and the enum gains its second member when the team lens exists |
| `from`, `to` | inclusive season range | ✗ — the season lens sends **every** season the selection entered in one response, so there is no range to narrow. See §6 |
| `metric`, `view` | | ✗ — replaced by the lens switch, which is local state on the page rather than URL state. See the note below |

**Two of the five parameters were never built, and that is a decision rather than a gap.** The lens
(`career` \| `season`) and the chosen year are `ComparePage`'s own state, not the URL's, because the
component that owns them publishes no callback for either. The consequence is stated plainly in
`src/routes/Compare.tsx`: a comparison addressed by a URL always works, and changing the selection
*from inside the page* does not yet reach the fetch. Lifting `selected`/`onSelect` and `year`/`onYear`
out of `ComparePage` is what closes it, and the route is written so that nothing else has to change.

Invalid params degrade to defaults with a visible notice — never a blank page, never a crash. On
`/compare` that means a malformed element of `?e=` is **dropped and the drop is announced**, where
the endpoint refuses the whole request; the two behaviours are deliberately different, because a
400 is a blank page (`src/features/compare/selection.ts`). With no `?e=` at all the page opens on a
**derived** default — the two most-raced drivers still on the current grid — written back into the
URL with `replace`.

---

## 6. API surface

Read-only JSON. Every response Zod-validated on the way out; the client derives its types from the
same schemas.

| Endpoint | Returns |
|---|---|
| `GET /api/meta` | data vintage, latest completed round, available season range |
| `GET /api/seasons` | ✅ **F2** — all 77 seasons: numbered round count, completed, cancelled, whether a constructors' championship existed |
| `GET /api/seasons/:year` | ✅ **F2** — calendar (winners, sprint and lap-data flags per round), cancelled rounds as a separate list, current/final driver + team standings, and the season's championship-scoring rules |
| `GET /api/seasons/:year/standings` | ✅ **F2** — driver + team progression, **one point per round**, ordered by final standing |
| `GET /api/seasons/:year/races/:round` | ✅ **F3** — round + circuit metadata, the weekend's session list, the full classification, and **two availability flags**. No `lap` access beyond one short-circuiting `EXISTS`, so the reduced page is cheap |
| `GET /api/seasons/:year/races/:round/laps` | ✅ **F3** — per-driver lap traces (position + time, `isDeleted` **exposed, not filtered**) plus the session's pace summary. Fetched only when `availability.hasLapData` |
| `GET /api/seasons/:year/races/:round/stints` | ✅ **F3** — pit stops + derived stint boundaries + the duration distribution. Fetched only when `availability.hasPitData` |
| `GET /api/seasons/:year/races/:round/practice` | ✅ each practice session's results: place, best lap, laps. RD-13. **Fetched only when a reader opens the section**, and only when the race's own `weekend` list says a practice session has laps. About 1 ms and 11 KB. A session that is not in the data has no results |
| `GET /api/drivers` | ✅ **F7** — all **886** drivers: slug, name, `code` (null for 766), nationality, country code, the season span, and the **rankable career figures** — `races`, `starts`, `wins`, `podiums`, `championships`, `bestChampionshipPosition`. **No query parameters** — 22.6 KB gzipped, memoised, sorted and filtered client-side. `championships` is P1 in the **final** standing of a **complete** season, never a mid-season lead. **Gained `colorTeamRef` in F7** — most starts, ties to the most recent — because `/compare`'s picker has to make a bay recognisable before it is filled and cannot ask the comparison endpoint about a driver who is not in the comparison yet |
| `GET /api/drivers/:reference` | ✅ **F4** — profile, career totals, season-by-season with every team of a split season, and one row per **race** (not per classification row) carrying grid, finish, qualifying position, places gained and `retirementCause`. DR-1 … DR-8. `sprintDnfs` counts the sprints that ended early, which formula1.com's DNF total includes (§10 #50). ⚠ **`gridVsFinish`, `qualifyingVsRace.meanDelta`, per-race `positionsGained` and season `bestFinish` all changed value on 2026-08-23** — they were measured against `session_entry.position` on unclassified rows, which is a retirement order (`DATABASE.md` trap 27). Senna's mean places gained moved from −4.99 to −0.30 |
| `GET /api/drivers/:reference/pace/:year` | ✅ One driver's race pace in one season, race by race, against the middle of the field. DR-9. Reads a season of laps, at most 27,000 rows and about 10 ms. Empty before 1996 |
| `GET /api/teams` | ✅ **F7** — all **214** teams: slug, name, nationality, country code, the season span, and `races`, `wins`, `podiums`, `championships`, `bestChampionshipPosition`. 4.6 KB gzipped. Same conventions as the driver index; `podiums` counts **places** (a 1–2 is two) where the driver field counts races |
| `GET /api/teams/:reference` | ✅ **F5** — profile, honours, and one row per season with the constructors' standing, the lineup, the intra-team race-points split, retirements by cause, average starting place, and pit stops against the field with a rank. CN-1 … CN-7. The first request of the hour ranks every pit crew (**~110 ms**); the rest take 2–11 ms |
| `GET /api/circuits` | ✅ **F7** — all **78** circuits: slug, name, locality, country, country code, **latitude/longitude**, and **two** counts — `roundsHeld` (numbered rounds, including any not yet run) against `racesWithResults` — plus the year span and `lastScheduledYear`. 3.9 KB gzipped. Madring reads 1 and 0 with `lastScheduledYear` 2026, which is the field that says a venue is on the current calendar — `lastYear` cannot |
| `GET /api/circuits/:reference` | ✅ **F6 (data layer)** — venue profile with coordinates, every Grand Prix held there with its winners and its pole sitter, and the most successful drivers and teams. CI-1 … CI-3. **The surface is not built yet**, so the route still renders a placeholder Each race also carries its usual number of stops (CI-6), and `fromPole` sets the pole sitter's record here beside every circuit's (CI-5) |
| `GET /api/circuits/:reference/overtaking` | ✅ **CI-4** — passes per race, the season's average, and the circuit's rank. The definition is on `circuitOvertakingSchema`. It reads the laps of every race since 1996, one race at a time: **~0.6 s** on the first request of the hour, then from memory |
| `GET /api/compare` | ✅ **F7** — the career lens. 1–4 driver slugs in `?e=`: career totals, the season-by-season record with **whether each championship placing is final**, the career teammate ledger, every pairwise head-to-head, and a **lineage chain** for each pair who were not teammates. 24.6 KB raw / **2.9 KB gzipped** for four drivers, p50 **42 ms**. Gained `gridVsFinish` per entity 2026-08-23 — places made up from the grid over the career, with its denominator and its exclusions. **The identical object `GET /api/drivers/:reference` publishes, from the identical builder**, and `queries/compare.test.ts` asserts the two equal on four careers; no new statement and no new parameter |
| `GET /api/compare/seasons` | ✅ **F7** — the season lens. **Every season the selection entered, in one response**, round by round: cumulative championship points and placing, finishing position, the other seat in each principal's car with its occupant per round, and the season's best-N counting rule. 29 seasons for four drivers is 126.7 KB raw / **8.7 KB gzipped**, p50 **38 ms**. One response rather than one per year because `ComparePage` owns the chosen year and does not publish it — and because it makes the year rail cost no network at all (§8) |
| `GET /api/records` | ✅ **F8** — the record book, **discovered rather than listed** (§10 #44): the latest race's records (folded, ranked, thresholded, with the raw/distinct/shown counts), the next round's at-stake records for every driver entered in the latest race (`grid` names them; the next round can be in the next season; `race: null` when the archive holds none — a designed state), and the 15 all-time youngest/oldest/most records still standing. **No parameters.** One whole-relation read of the race classification plus one pole a race, then a pure in-process walk; memoised for the season TTL. `sharedWith` names everybody else who set the same record in the same race (§10 #49). Measured on 2026 R10: **98.5 KB raw / 7.2 KB gzipped** (6 latest, 106 at stake, 15 standing); on 2026 R23, cold **~0.5 s** on the first request of the hour (walk ~175–230 ms), warm **3 ms**. Fastest-lap claims carry a **2004+** window, as data; poles are complete from 1950 (§10 #48) |

**Conventions**
- Errors: `{ error: { code, message } }`. No stack traces, no SQL, no file paths (§7).
- `404` for unknown slug, `400` for invalid param, `500` only for genuine faults.
- Aggregate endpoints send `Cache-Control` — the dataset is immutable between refreshes.
- ~~Lap endpoints support optional `?drivers=` and `?fromLap=&toLap=` narrowing.~~ **Not
  implemented, deliberately — see convention 5 and §10 #30.** The race-lap endpoint takes no
  query parameters at all.

**Four conventions settled in F2, when the first parameterised route landed.** They are written
here rather than left in one route file, because the next resource will copy whatever it finds.

1. **A path parameter is validated as the string it arrived as, then parsed. Never
   `z.coerce.*`.** `:year` is `z.string().regex(/^\d{4}$/).transform(Number).pipe(...)`. Coercion
   accepts `''` as 0, `' 1990 '`, `'1990.0'` and `'0x7c6'` as 1990 — four spellings of one
   resource and one soft 404 (S-4: reject, do not coerce). Slug parameters follow the same shape
   with their own pattern.
2. **`400` and `404` answer different questions and must stay different.** A malformed parameter
   is a 400; a *well-formed* one the dataset does not hold — year 2027, an unknown driver slug —
   is a 404. Collapsing them tells a reader who typed a real year that they made a syntax error.
   The range in the parameter schema is therefore the format's range (1950–2100), not the data's.
3. **An error body never echoes the value that caused it.** Every message comes from
   `ERROR_MESSAGES`, so `/api/seasons/1990'--` cannot put a SQL fragment on a page (S-6).
   `server/routes/seasons.test.ts` asserts this on the exact byte.
4. **In-process memoisation is for payloads that are global, small and requested on every
   navigation.** `/api/seasons` (8 KB) is memoised; `/api/seasons/:year` (13–23 KB) and
   `/api/seasons/:year/standings` (18–48 KB) are **not**, measured: 2.5–4.1 ms warm against a
   50 ms p95 budget, where caching them would retain up to ~15 MB of JSON across the parameter's
   bounded key space. The HTTP `Cache-Control` still covers the repeat-visit case. Revisit with a
   measurement, not an intuition. **The three race endpoints are not memoised either**, for the
   same reason and more strongly: the key space is every race in 77 seasons and the lap payload is
   the largest in the product.

6. **A `:reference` parameter is an allowlisted character class and a bounded length, and the
   class is measured rather than guessed** (added F4). `referenceParamSchema` is
   `^[A-Za-z0-9_-]{1,32}$` — **not** lowercase-only, which is the pattern that reads as
   obviously right: three driver references in the archive carry a capital (`scott_Brown`,
   `Changy`, `Cannoc`) and would have answered 400 for three real drivers, on URLs nobody types
   by hand. Hyphens are real too (`campbell-jones`, `brabham-alfa_romeo`). The length bound is
   the **format's** 32 against a measured maximum of 20, so convention 2 holds: a well-formed
   reference the dataset does not hold is a 404.

5. **A bound that the parameters already guarantee beats a narrowing parameter** (added F3,
   §10 #30). The race-lap endpoint declines the `?drivers=` and `?fromLap=` narrowing this section
   used to promise, on two grounds. **It is not needed:** `(year, round)` addresses exactly one
   race session, each round has exactly one, and the largest in the archive holds 1,649 lap rows
   at 1.45 ms — so the result set is bounded by construction and S-10 is satisfied without a
   parameter to validate. **And it would cost something real:** RD-1 plots the whole field, so the
   client fetches every lap regardless, and a filter parameter would turn RD-2's ≤ 4-driver
   selection into a network round-trip — breaking §8's "chart interaction < 100 ms, no network" to
   re-fetch rows already in the cache. A driver-profile endpoint spanning a whole season is where
   these parameters earn their place, and that is the amendment to make when it lands.

---

## 7. Security posture

There is no auth, no user input persisted, no PII, and no mutation. That eliminates most of the
usual surface — which makes the remaining items the ones that actually matter.

**Who checks this, since the `reviewer` was retired (§10 #25):** the engineer making the change
self-checks **S-4** (input validation), **S-6** (error hygiene), **S-7** (`npm audit` / lockfile /
no unvetted dependency) and **S-10** (query-cost bounds) on **every** change, and states a verdict on
each in its hand-off. The remaining items cannot fail in a read-only app with no auth and are not
re-verified per change — **but a diff that genuinely touches one must check it and say so**: a new
query touches S-1, a header change touches S-9, a filesystem path touches S-2, a dependency touches
S-14.

| # | Control | Requirement |
|---|---|---|
| S-1 | **SQL injection** | Every query parameterised. No template-literal SQL. No dynamic column/table names from user input. Sort/filter params validated against an allowlist. |
| S-2 | **Path traversal** | The database path is a server constant. No user input reaches the filesystem. No static file serving from user-supplied paths. |
| S-3 | **Read-only enforcement** | Connection opened `readonly: true`. Any write attempt throws. |
| S-4 | **Input validation** | Every route param and query param Zod-parsed before use. Reject, don't coerce silently. Bound `limit`. |
| S-5 | **No secrets in the repo** | Nothing to leak, and it stays that way. `.env` gitignored. No API keys in client bundles. CI must fail on a committed secret. |
| S-6 | **Error hygiene** | No stack traces, SQL text, or absolute paths in any response. Generic messages to the client, detail to server logs only. |
| S-7 | **Dependency hygiene** | `npm audit` clean of high/critical. Lockfile committed. No unvetted transitive additions. |
| S-8 | **XSS** | No `dangerouslySetInnerHTML`. Any external string (Wikipedia URLs) validated as `https:` before becoming an `href`. `rel="noopener noreferrer"` on external links. |
| S-9 | **Headers** | CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options`. CSP must not require `unsafe-inline` for scripts. |
| S-10 | **DoS via query cost** | Lap endpoints must bound the result set. An unbounded `lap` query is both a performance and availability defect. |
| S-11 | **CORS** | Same-origin only. No wildcard. |
| S-13 | **Rate limiting** | Basic per-IP limit on the API to protect the single-process server. |
| S-14 | **Supply chain** | Every new dependency vetted before it lands: licence permits commercial use, **zero install scripts**, measured gzipped cost, `npm audit` clean, and a §10 entry. Versions are pinned by the committed lockfile. (This item previously read "pin the Playwright and MCP tooling used by QA" — there is no Playwright dependency and no `qa` agent; §10 #25.) |

`S-12` was removed by **CR-005** (`docs/archive/PLAN-F0-archive.md` → §5.5 change-request log). Its
number is left as a gap rather than reused, so `S-13` and `S-14` keep their identifiers. The audit is
S-1…S-11 plus S-13…S-14.

### 7.1 S-7 — no exceptions

`npm audit` must report **`found 0 vulnerabilities`**. There is no permitted exception and no
allow-list, so any high/critical finding blocks a merge with no further discussion.

This is worth stating explicitly because it was nearly otherwise. On Node 20 there was no
audit-clean React Router: `≤7.17.0` carried 14 high advisories and `7.18.2` carried
`GHSA-qwww-vcr4-c8h2`, whose fix landed only in 8.3.0 — which needs Node `>=22.22.0`. A scoped,
justified exception was drafted (the advisory affects unstable RSC APIs this product does not use)
and then **discarded in favour of raising the runtime** (§10 #14). Deleting the finding beats
documenting it: an exception is a standing invitation to add a second one.

### 7.2 CORS is enforced by omission

No CORS middleware is registered, so no `Access-Control-Allow-Origin` header is ever sent and
browsers refuse cross-origin reads. That is S-11 satisfied. **Do not add `hono/cors`** — adding it
to "fix" a perceived gap would create the gap.

### 7.3 CSP forbids third-party origins outright

`connect-src 'self'` and `default-src 'self'` mean a stray third-party request fails loudly in the
browser instead of quietly violating DL-2. `script-src` never includes `'unsafe-inline'`; the
pre-paint theme script is therefore an external `public/theme-init.js`, not an inline block.

### 7.4 `style-src-attr 'unsafe-inline'` — the one allowance, and what it costs to remove

The policy in `server/app.ts` is `'self'` everywhere **except** `style-src-attr`, which is
`'unsafe-inline'`. That single allowance is deliberate and **may only be removed on one piece of
evidence: zero CSP violations observed in the production-preview browser console**
(`npm run build && npm run start`), re-verified after removal. A static argument is explicitly **not**
sufficient, because a static argument is what put the wrong reason in the code in the first place
(§10 #26).

Why it is not obviously unnecessary: `gsap/ScrollTrigger.js` calls `_body.setAttribute("style", "")`
on a path reached from `gsap.registerPlugin(ScrollTrigger)` — which runs at module evaluation, so on
**every** page load — and `setAttribute('style', …)` is precisely the form `style-src-attr` governs,
unlike `element.style.x = y`, which CSP does not see. Whether a browser reports a violation for an
**empty** value cannot be determined in Node: jsdom implements no CSP enforcement.

Scope discipline, so this stays one allowance rather than a habit:

- `script-src` and `style-src` must never gain `'unsafe-inline'`. `server/app.test.ts` asserts the
  whole header, so any widening fails the suite rather than passing review by inspection.
- The same file carries a **canary** on the GSAP source. When an upgrade removes that
  `setAttribute` call, the test fails and the message says to re-evaluate this directive — which is
  how the allowance gets revisited instead of inherited forever.
- Verified statically today, and asserted: neither the authored `index.html` nor the built
  `dist/index.html` has an inline `<style>`, an inline `<script>` body or a `style=` attribute, so
  nothing *we* author needs the allowance. The two tests that read `dist/` report as **skipped**
  when `dist/` is absent rather than passing quietly.

---

## 8. Performance budget

| Target | Budget | Enforced by |
|---|---|---|
| Season hub — first contentful paint | < 1.5 s | nothing automated — needs a browser |
| Race deep dive — interactive with lap chart | < 2.0 s | nothing automated — needs a browser |
| Chart interaction (hover, series toggle) | < 100 ms, no network | nothing automated — needs a browser |
| API p95 for any non-lap endpoint | < 50 ms | nothing automated |
| API p95 for a lap endpoint | < 200 ms | nothing automated. **Measured in F3: 1.45 ms** for the largest race in the archive (2010 R18, 1,649 lap rows), warm prepared statement, 30 runs — `server/queries/race.ts`. That is the SQL, not the whole request, and it is not a p95; it is the figure that says the budget is not the constraint here |
| **Initial module JS, gzipped** | **≤ 250 KB** | `npm run check:budget` |
| **Render-blocking CSS, gzipped** | **≤ 25 KB** (§10 #47) | `npm run check:budget` |
| **Parser-blocking `<script src>` in `<head>`, gzipped** | **≤ 2 KB** | `npm run check:budget` |

The first five rows are **aspirations with no mechanism**, and they are marked that way rather
than left to read as guarantees: none of them is observable without a browser, and there is no
browser in this pipeline (§10 #25). The last three are gated — see §8.1.

**Techniques**
- ✅ **Route-level code splitting — landed 2026-08-23 (§10 #36).** Ten of the twelve route
  surfaces are `React.lazy`; `RootLayout`, `Landing` and `NotFound` are eager. Initial JS
  **225.76 → 161.28 KB gzipped**. The chart kit is now a shared chunk fetched by the six routes
  that draw, and `worldLand.ts` — 12.9 KB of coastline for one component — rides in the
  `/circuits` chunk alone. Both were verified against the emitted chunks, not inferred.
- Server-side downsampling for the position chart when lap count is large.
- Precomputed aggregate tables for career/all-time surfaces, refreshed with the database.
- TanStack Query cache with a long `staleTime` — the data is immutable between refreshes.
- Virtualise long tables.

### 8.1 The three gated budgets — §10 #27

`npm run check:budget` runs as the last step of `npm run build`, so it fires on the machine
where a change was written and not only in CI. `npm run build:unchecked` skips it, and the
failure output names that hatch — otherwise the first person who needs a build while over
budget deletes the gate instead of using it. Exit codes match the palette validator: `0` pass,
`1` over budget, `2` nothing to measure.

**"Initial" is derived, never listed.** The gate reads the built `dist/index.html` and counts
what the browser must fetch before it can paint: the parser-blocking classic `<script src>`, the
`<script type="module">` entry plus every `<link rel="modulepreload">`, and every
`<link rel="stylesheet">`. Summing "every `.js` in `dist/`" would have been simpler and starts
over-counting the day route-level splitting lands — and a gate that fails for a reason that is
not a regression is a gate that gets switched off.

| Bucket | Budget | Ceiling its basis supports | Basis |
|---|---|---|---|
| `js-initial` | 250 KB | 250 KB | **Inherited, and its basis is written down here for the first time — honestly.** 250 KB is a conventional ceiling for initial JavaScript, **not** a derivation from the 1.5 s FCP row above: at the reference link below, 250 KB alone is 1.25 s of transfer, which does not fit inside 1.5 s. The two rows are reconciled by code splitting, which is also why the gate measures the initial set rather than all of `dist/`. If the initial set approaches 250 KB the honest fix is splitting, not a larger number. |
| `css-blocking` | **25 KB** | 25 KB | **It was 30 KB between 2026-10-01 and 2026-12-30 (§10 #43, reversed by #47).** **New.** §8 carried no CSS budget at all before 2026-08-07; the 10 KB the `designer` was being held to was a remembered number with no basis, and it had 0.15 KB left. Set from two independent derivations that agree: **(A) proportion** — styling is a support layer, and if it costs more than a tenth of the shipped application it has stopped being one; 10 % of 250 KB = **25 KB**. The ratio is chosen policy, not measurement. **(B) render-blocking transfer time** — a stylesheet blocks first paint, so allot it ≤ 10 % of the 1.5 s FCP target in transfer: 0.15 s × 200 000 B/s = **30 KB**. The tighter is enforced. |
| `js-blocking` | 2 KB | 2 KB | **New**, and separate from `js-initial` on purpose: a synchronous script in `<head>` delays paint by its whole fetch + parse + execute, where a module chunk is deferred by specification. A byte here is worth more than a byte there, so one 250 KB bucket would hide the growth that matters. Holds `public/theme-init.js`, which sets one attribute before first paint. The cap sits close to the current figure deliberately — this is the bucket where growth is the signal. |

**Reference link, for the two derivations that price bytes in milliseconds: 1.6 Mbit/s
downlink = 200 000 bytes/s.** That is an assumption of the calculation, not a measurement of
anyone's connection. If it is wrong, every ceiling derived from it moves in proportion — which
is why the arithmetic is written out here and in `scripts/budget-core.mjs` rather than only the
answer.

**Changing a number.** Each bucket carries a `max` the gate enforces and a `ceiling` its
recorded basis supports. Raising `max` toward `ceiling` is a local edit in
`scripts/budget-core.mjs` plus a line in that bucket's `changes` array saying who asked and
why. Raising `max` **past** `ceiling` is not a local edit: the basis no longer supports the
number, so it needs a new §10 entry supplying a different one. The failure mode of a budget is
not being exceeded — it is being quietly raised until it constrains nothing.

**One gzip figure, and this gate owns it.** Five gzip encoders were measured on the same
497,715-byte chunk of one build and span 1.3 % — Node zlib level 9 160,247 · Node zlib level 6
160,584 · GNU `gzip -9` 159,904 · GNU `gzip -6` 160,252 · Rolldown's Rust deflate 162,060. A
budget therefore cannot usefully be specified to better than about a percent, and what a gate
needs is a number that does not move for reasons unrelated to the code. The gate uses Node zlib
at an explicit level 9; `build.reportCompressedSize` is **off** in `vite.config.ts` so
`npm run build` cannot print a second, different size for the same file. **KB means 1000 bytes
throughout**, matching Vite and DevTools — at this scale the other convention is worth 6 KB of
budget.

**What is measured but deliberately not gated**, each reported by the gate so the figure is
visible rather than forgotten:

- **Lazily loaded chunks** — any `.js`/`.css` in `dist/` the built HTML does not reference.
  Not on the first-paint path, so not gated; growth there is still worth seeing, and nothing
  else reports it now that Vite's size report is off.
- **Preloaded fonts — 163.02 KB today** (`inter-latin.woff2` 72.92 + `archivo-latin.woff2`
  90.10), which is 6.5× the whole CSS budget and the largest single item on the first-paint
  path after the JS. Not gated because `woff2` is already compressed and the set is fixed by
  §10 #17 rather than by code, so a budget could only ever fire on a deliberate addition. It is
  named here because a CSS-budget conversation that ignores 163 KB of fonts is looking at the
  wrong number; whether both faces need preloading is the `designer`'s call to make with the
  figure in front of it.

---

## 9. Repository layout

Marked **(planned)** where the path does not exist yet, so this section can be diffed against the tree
rather than believed.

```
f1-analytics/
├── .claude/agents/          designer + developer; four retired definitions kept behind banners
├── .github/workflows/ci.yml typecheck · lint · format · build (+ §8 budget gate) · test ·
│                            validate:palette, plus a separate `npm audit` job. Every action
│                            pinned to a full commit SHA, never a tag (S-14)
├── CLAUDE.md                session context
├── PLAN.md                  agents, flow, non-negotiables — short by design
├── TASKS.md                 Rishabh's tracker; a line moves to Done only when pushed
├── REQUIREMENTS.md
├── docs/
│   ├── ARCHITECTURE.md      this file — owned by the senior engineer
│   ├── DATABASE.md          schema reference
│   ├── DESIGN_SYSTEM.md     visual + motion language — owned by the designer
│   └── archive/
│       └── PLAN-F0-archive.md  the former 5285-line plan, verbatim (§10 #25). Read a
│                               section for one decision's history, never the whole file
├── db/schema.sql            DDL for the 18 application tables (database supplied separately).
│                            The supplied file carries 19 tables — the extra one is seed
│                            bookkeeping and is deliberately not in this DDL
├── server/
│   ├── index.ts             entry: startup probe, then serve()
│   ├── app.ts               Hono app, exported without listening (testable)
│   ├── config.ts            PORT, DB_PATH, rate-limit and cache constants
│   ├── db.ts                readonly connection + canonical view bootstrap
│   ├── views.ts             v_entry / v_race DDL constants (DATABASE.md §6.1)
│   ├── coverage.ts          coverage-window constants (DATABASE.md §4)
│   ├── errors.ts            ApiError, error codes, non-leaking handler
│   ├── middleware/          rate limit (S-13), cache headers
│   ├── routes/              one module per resource (meta, seasons, races, entities —
│   │                        the last holds the six drivers/teams/circuits routes, which
│   │                        are two handlers three times: an index and a profile)
│   ├── queries/             ALL SQL, plus the pure row→payload builders each query
│   │                        module exports so CI — which never has data/f1.db —
│   │                        exercises the shaping rather than skipping all of it
│   ├── records/             F8's record engine — pure, no SQL: dimensions, the walk and
│   │                        what-if (`engine.ts`), significance, implied-duplicate folding,
│   │                        and the payload builder. Its rows come from `queries/records.ts`
│   ├── schemas/             Zod response schemas — zod-only imports
│   └── cache/               in-process memoisation for aggregates
├── src/                     React client
│   ├── main.tsx
│   ├── routes/              one module per surface
│   ├── features/            feature hooks + pure selectors (meta, landing, season, race).
│   │                        `race/` is selectors.ts (states, classification) + pace.ts
│   │                        (the axis ceiling, clean laps, the fit, the inferred SC) +
│   │                        series.ts (chart-ready series) + useRace.ts
│   ├── components/
│   │   ├── layout/          shell: CommandDock, AtmosphereField
│   │   ├── ui/
│   │   │   └── icons.tsx    eleven inline SVGs (§10 #18) — the only icon module
│   │   ├── entity/         driver/team/circuit surfaces — the designer's, except
│   │   │                    worldLand.ts, which is **generated** (§10 #35) and never edited
│   │   └── charts/          (planned — F2) the chart kit: axes, grid, legend, tooltip,
│   │                        crosshair, table view. Built on d3 primitives, no charting
│   │                        library (§10 #28). Presentational → the designer's
│   ├── lib/                 api, format, theme, queryClient, hooks
│   │   ├── motion/          the only place `gsap` may be imported (§10 #22)
│   │   ├── teamColor.ts     (planned — F1)
│   │   └── tokens.ts        (planned — F2; reads computed CSS custom properties so chart
│   │                        code has JS values — never its own copy of a hex, §4)
│   └── styles/              tokens.css, index.css, motion.css, backdrop.css,
│                            fonts.css (the @font-face block, §10 #17)
├── scripts/                 repo tooling, ESM run by Node directly. **The three gates are
│   │                        zero-dependency; the one generator is not** — see §10 #35
│   ├── validate-palette.mjs colour-gate validator (§10 #19) — the designer's
│   ├── budget-core.mjs      §8 budget gate, pure half: what counts, and the arithmetic
│   ├── check-budget.mjs     §8 budget gate, I/O half: reads dist/, gzips, exits 0/1/2
│   ├── generate-world-land.mjs  emits src/components/entity/worldLand.ts from Natural Earth
│   │                        110m. The only script with imports, and they are all
│   │                        devDependencies (§2, §10 #35). stdout-only, like the palette
│   │                        emitter: `node scripts/generate-world-land.mjs > <target>`
│   └── world-land.test.mjs  byte-identity against a fresh run, plus the gzip ceiling —
│                            it needs node:zlib, which is why it is not under src/
├── vite.config.ts           build + vitest config; `reportCompressedSize: false` (§8.1)
├── vitest.reporter.ts       prints what the run did **not** test — a conditionally skipped
│                            suite must not look like a green one
├── public/
│   ├── theme-init.js        pre-paint theme application (external — CSP, §7.3)
│   ├── favicon.svg          typographic placeholder until R3 lands
│   ├── fonts/               vendored woff2 + OFL.txt (§10 #17) — never a font CDN
│   ├── textures/grain.svg   static noise tile for the backdrop (§10 #24)
│   └── assets/              (planned)
│       ├── drivers/         supplied by Rishabh (R1)
│       └── teams/           supplied by Rishabh (R2)
├── data/f1.db               gitignored input, never an artefact — never committed
└── dist/                    build output, gitignored
```

**No `e2e/` directory, and no Playwright.** It appeared in this listing before 2026-08-06 and never
existed on disk. See the §2 "Tests (E2E)" row.

---

## 10. Decision log

Append-only. The **senior engineer** records every architectural decision here with its reason. Entries
1–24 were written under the five-agent workflow and name agents that no longer exist — see the note at
the top of this file. Nothing is deleted; a superseded entry is marked, not removed (see #11).

| # | Date | Decision | Rationale |
|---|---|---|---|
| 1 | 2026-08-04 | Server-side SQLite over browser-side | 66 MB database; unshippable to the client |
| 2 | 2026-08-04 | Hono over Express | TS-first, minimal, sufficient for GET-only JSON |
| 3 | 2026-08-04 | ~~Recharts + visx split at the lap-data boundary~~ — **superseded by #28, 2026-08-07** | Original reasoning: Recharts degrades past ~1k interactive points. Retained for the record; neither library is in the product. |
| 4 | 2026-08-04 | URL as the state container for comparisons | Shareability is a product requirement (NV-4) |
| 5 | 2026-08-04 | Comparison capped at 4 entities | Satisfies the direct-label rule and cuts colour-collision risk (`DESIGN_SYSTEM.md` §3) |
| 6 | 2026-08-04 | Team brand colours are **not** used as a bare categorical palette | Validator FAILs on CVD and normal-vision separation; secondary encoding mandatory |
| 7 | 2026-08-04 | `v_entry` / `v_race` are created as **`CREATE TEMP VIEW` at connection bootstrap**, then the connection latches `PRAGMA query_only = 1` | The connection is `readonly: true` (DL-1) and the database is an input supplied separately, so permanent views cannot be created and must not be assumed present in the file. Probed on this machine: temp DDL succeeds on a readonly connection while permanent DDL and `UPDATE` throw `SQLITE_READONLY`; `query_only = 1` afterwards blocks all further DDL including temp. The definition therefore lives in version control (`server/views.ts`, mirroring `DATABASE.md` §6.1) and the process can create exactly those two views and nothing else. `EXPLAIN QUERY PLAN` confirms the planner still uses `idx_lap_entry` and `idx_season_year` through the views — no `SCAN`. Cost ~2.7 ms once per process. Rejected: baking views into the shipped file (would depend on objects the repo cannot guarantee), composing SQL fragments per query (the shape S-1 forbids), opening read-write (flat DL-1 violation). |
| 8 | 2026-08-04 | `@hono/node-server` added as a dependency | Hono is runtime-agnostic and ships no Node adapter; decision 2 ("Hono on Node") is unimplementable without it. Also supplies the `conninfo` helper for the S-13 per-IP key and `serve-static` for production serving. Escalated to Rishabh. |
| 9 | 2026-08-04 | Per-IP rate limiting is a ~30-line in-process fixed-window counter, **not** a dependency | The threat model is protecting a single-process read-only server, not adversarial abuse. `hono-rate-limiter` would add supply-chain surface (S-7, S-14) for trivial logic. The bucket map is capped and evicts oldest, because an unbounded map is itself a DoS vector. `X-Forwarded-For` is never trusted — revisit with a new entry if ever deployed behind a proxy. |
| 10 | 2026-08-04 | Coverage windows are **constants** in `server/coverage.ts`, mirroring `DATABASE.md` §4 — never computed per request | Deriving the lap window at request time means scanning `lap` (717,764 rows), a trap-7 violation on the cheapest endpoint. `DATABASE.md` §9's post-refresh checklist is extended to re-verify the constant so it cannot drift. |
| 11 | 2026-08-04 | ~~Node's version floor, not "latest", sets the dependency ranges~~ — **superseded by #14 the same day** | Original reasoning: Node v20.18.2 is below the `^20.19.0` floor of Vite 7+, ESLint 10, `@vitejs/plugin-react` 5+ and `typescript-eslint` 8.56+, so the tree had to be pinned back. Retained for the record; the pinned-back set is no longer in force. |
| 12 | 2026-08-04 | The directory holding the database must be **writable** by the server process | The file is in WAL mode, and SQLite must create the `-shm`/`-wal` sidecars even to read. Probed: a WAL database in a `chmod 555` directory fails with `SQLITE_READONLY_DIRECTORY` even with `readonly: true`, and `file:…?immutable=1` does not help because `better-sqlite3` does not enable `SQLITE_OPEN_URI`. This is not a write to the data (DL-1 holds — `query_only` is latched); it is SQLite bookkeeping. Binding on any future deployment with a read-only filesystem. |
| 13 | 2026-08-04 | `reference` slugs are the only public identifiers; `api_id` is never used in a URL or a response | DL-3 and trap 11. `db/schema.sql` currently claims `api_id` is the public identifier; that comment is corrected in F0 (task T2). One rule, one place. |
| 14 | 2026-08-04 | **Runtime raised to Node 22 LTS, floor `>=22.22.0`** (supersedes #11). Approved by Rishabh. | Driven by security, not novelty. On Node 20 there was no audit-clean React Router: `≤7.17.0` carried 14 high advisories, `7.18.2` carried `GHSA-qwww-vcr4-c8h2`, and the fix exists only in `8.3.0`, which requires Node `>=22.22.0`. The alternative was a standing S-7 exception; raising the runtime **deletes** the finding instead. Verified by resolving the full set: 320 packages, `npm audit` → 0 vulnerabilities, and 0 of 320 packages exclude Node 22.22.0 (checked with `semver.satisfies` over every resolved `engines.node`). Also retires the §2.1 pin-back table: Vite 8, ESLint 10, `@vitejs/plugin-react` 6, `typescript-eslint` 8.66, `concurrently` 10 all become available. Enforced by `engines` + `.nvmrc`, not convention. |
| 15 | 2026-08-04 | `typescript` pinned to `~5.9.3`, **not** TypeScript 7, despite Node 22 | TypeScript 7 is a hard `ERESOLVE` failure against `typescript-eslint@8.66.0` (peer `typescript >=4.8.4 <6.1.0`); no v9 is published and the canary caps identically. Dropping `typescript-eslint` is not available because §2 makes `any` a review failure, which requires type-aware rules. TypeScript therefore follows `typescript-eslint`. Revisit when TypeScript 7 support ships. |
| 16 | 2026-08-04 | `better-sqlite3` remains the driver. **`node:sqlite` is recorded as a future consideration only — not acted on.** | Node 22 makes `node:sqlite` available, which removes the original reason for the choice (decision: `better-sqlite3` was selected because `node:sqlite` was unavailable on Node 20). It is now a legitimate option — dropping a native dependency would improve S-7/S-14 posture and remove a `prebuild-install` step. But it is **out of scope for F0**: `node:sqlite` is a different API surface, and F0's value is a working skeleton, not a driver migration. Revisit deliberately once the query layer is real (F2–F3), when the migration cost is measurable rather than guessed. |
| 17 | 2026-08-04 | **Fonts are vendored `woff2` files in `public/fonts/`; the `@fontsource-variable/*` packages are rejected.** A font CDN remains forbidden outright. | Three families (Archivo, Inter, Chivo Mono — `DESIGN_SYSTEM.md` §2.1), six files, `latin` + `latin-ext`, plus `public/fonts/OFL.txt`, which the SIL OFL 1.1 **requires** in a distribution and this repository is public. Decided on two grounds that a dependency cannot meet: (a) files in `public/` keep **literal, stable URLs**, so `<link rel="preload">` in `index.html` is a fixed string — imported from `node_modules`, Vite content-hashes the name and preloading needs the build manifest or a plugin, and avoiding a first-paint font flash is an F0 concern; (b) we author the `@font-face`, so the family name is `Archivo`, matching `DESIGN_SYSTEM.md` §2.2's `--font-display` token, where Fontsource would declare `'Archivo Variable'` and force a token change or an alias. "No dependency" (S-7/S-14) agrees but did not decide it: all three packages were checked and carry **no dependencies and no install scripts**, so the supply-chain delta was small either way. Acquisition is a pinned, integrity-checked `npm pack @fontsource-variable/<f>@5.3.0` plus a documented copy of six named files, with `sha256` values recorded in `docs/archive/PLAN-F0-archive.md` → F0 Technical Spec §3.9 so the `reviewer` can re-derive the binaries instead of trusting a copy step. **No axis instancing or re-subsetting**: pinning Archivo's `wdth 82` into the binary would need a Python `fonttools` step that is not part of this project and would be an unreviewable build stage — the axis stays in the file and is selected in CSS. |
| 18 | 2026-08-04 | **Icons are eleven inline SVGs in `src/components/ui/icons.tsx`; `lucide-react` is rejected.** | Eleven glyphs do not justify a dependency (S-7/S-14), and `lucide-react` is a barrel export over ~1,600 icon modules that the Vite dev server must resolve and transform on first request — a real cold-start cost for no shipped benefit at this size, since the production build tree-shakes it anyway. `DESIGN_SYSTEM.md` §2.5's "one set: Lucide" is **preserved rather than overridden**, because the path data is copied verbatim from `lucide-static@1.28.0` (ISC) with the licence notice retained in the file header; only the stroke width changes, from Lucide's source `2` to the design system's `1.5`. Consequences that are binding, not advisory: new glyphs are added to **this same file from this same source**, an icon is **never hand-drawn**, a second icon set stays a review failure, and the `size` prop is the union `16 \| 20` so an off-scale icon is a compile error. Full specification in `docs/archive/PLAN-F0-archive.md` → F0 Technical Spec §3.10. |
| 19 | 2026-08-04 | **`scripts/validate-palette.mjs` + `npm run validate:palette` — a zero-dependency colour gate in the repository. Lands in F1.** | `DESIGN_SYSTEM.md` §9.1 requires re-running the validator whenever a colour moves, and every figure in §9.2 — including the four measured brand-colour FAILs that decision #6 rests on — was produced by a validator that existed only in the `designer`'s working directory. Until it is in the repository the `reviewer` **cannot falsify a colour claim**, which makes §9.1 unenforceable and #6 unauditable: a governance gap, not a missing convenience. Zero dependencies is part of the decision, not an aspiration — §9.1 is pure arithmetic (matrix multiplies, a cube root, CIEDE2000's piecewise formula), and a colour library would create a second authority on what the numbers mean. Reads `src/styles/tokens.css` as the single source of truth and never carries its own copy of a hex value. Exit `0` pass / `1` regression, **including a recorded FAIL that silently became a PASS** / `2` input error. `DESIGN_SYSTEM.md` §9.2's calibration run **V-1** is the validator's own permanent regression test, and F1 must additionally assert the colour maths against published reference data (the Sharma/Wu/Dalal CIEDE2000 dataset) — reproducing §9.2 proves consistency with the `designer`'s implementation, not correctness. The two CVD models stay separately assertable and the reported figure names its model, because §9.1 mandates "the worse of the two" and they disagree materially on tritanopia. Technical shape in `docs/archive/PLAN-F0-archive.md` → F0 Technical Spec §9.6. |
| 20 | 2026-08-04 | **The upstream-attribution constraint is removed from this project, and with it `S-12` from the §7 security-audit item list** (CR-005, `docs/archive/PLAN-F0-archive.md` §5.5 change-request log). Forward-going only: the constraint stops applying from here on, and existing gate records, evidence entries and commit messages stand verbatim. Decided by Rishabh in session, 2026-08-04 (`docs/archive/PLAN-F0-archive.md` §5.5 change-request log → CR-005). | The repository is going private and he does not regard the exposure as a problem, so the control no longer protects anything — and a standing audit item that cannot fail is worse than none, because it consumes a gate and implies a guarantee the project is not making. **`S-12`'s number is retained as a gap, never reused**: `S-13` and `S-14` are cited by identifier across `PLAN.md`, the agent definitions and the review history, so renumbering would silently retarget every one of those citations. The audit list becomes S-1…S-11 plus S-13…S-14. `S-5` (no secrets) and the `.gitignore` entries for `private/` and `data/` are **unaffected** — those exist for a 66 MB binary and local-only tooling and are unrelated. No stack, layering, API-surface, routing or performance-budget consequence. |
| 21 | 2026-08-06 | **GSAP 3 replaces `framer-motion` as the animation library, and `@gsap/react` is approved alongside it** (CR-007, `docs/archive/PLAN-F0-archive.md` §5.5 change-request log). `framer-motion` is uninstalled, not kept. | Rishabh asked for GSAP; the engineering case holds independently, but **the bundle claim in the CR entry is wrong and is corrected here.** Measured on this machine (esbuild `--bundle --minify --format=esm`, `react` external, `gzip -9`) — a method calibrated against the real T13 build, where it reproduced `framer-motion` at 42.8 KB gz against the build's own 40.8 KB, i.e. ±2 KB: **`framer-motion` (our exact import surface) 128.8 KB raw / 42.8 KB gz · `gsap` alone 70.7 / 27.6 · `gsap` + `useGSAP` 71.8 / 28.1 · `gsap` + `ScrollTrigger` + `useGSAP` 116.3 / 45.5 · `SplitText` +3.0 · `Flip` +9.7.** So GSAP core is **~15 KB gz cheaper** than what it replaces, but **GSAP + ScrollTrigger is ~2.7 KB gz dearer** — the CR's "≈23 KB core, ≈33 KB with ScrollTrigger" understates both. The decision stands on those corrected figures because the 250 KB budget has ~100 KB of headroom either way. Licensing verified: GSAP has been free for commercial use including every formerly paid plugin since April 2025; `license` field is GreenSock's standard no-charge licence. Supply chain (S-7/S-14): **both packages have zero runtime dependencies and no install scripts**, `gsap` declares `sideEffects: false` and ships its own types, `@gsap/react` peers `react >=17` (satisfied by 19.2.8) and costs **0.4 KB gz**. `@gsap/react` is approved rather than hand-rolling `gsap.context()` in a `useLayoutEffect`, because incorrect cleanup is the single most common GSAP-in-React defect and `useGSAP()` is GreenSock's own answer to it. **Plugin allowlist: `ScrollTrigger`, `SplitText`, and `Flip` from F1 (it is the replacement for `layoutId` shared-element motion).** **Denylist, each for a stated reason: `ScrollSmoother` and `ScrollTrigger.normalizeScroll` (they hijack native scrolling, which breaks keyboard paging, anchor navigation and platform scroll behaviour), `CustomEase` (it exists to author bézier literals, which §2 forbids), `Draggable`/`InertiaPlugin`/`MorphSVG` (no requirement).** Any addition needs a new entry here. |
| 22 | 2026-08-06 | **Motion is split by mechanism, not by taste: looping motion is CSS `@keyframes`; one-shot and interaction motion is GSAP. There is no third mechanism.** Two structural chokepoints enforce `prefers-reduced-motion`. | GSAP's ticker sleeps when nothing is animating (verified in `gsap-core.js` — the global timeline calls `_ticker.sleep()` when it has no active child), so a *finite* GSAP animation costs nothing at rest. An *infinite* one never lets it sleep, and an always-running background is exactly that: a permanent `requestAnimationFrame` callback competing with the §8 "<100 ms chart interaction" budget on the same thread that runs React and the charts. A composited CSS animation on `transform`/`opacity` is handed to the compositor and costs the main thread nothing. **Chokepoint 1 (CSS):** one `@media (prefers-reduced-motion: reduce)` block in `src/styles/motion.css` sets `animation: none` and `transition: none` on `*, *::before, *::after` — global, so no loop can be added that escapes it. **Chokepoint 2 (GSAP):** no component may import `gsap`; an ESLint `no-restricted-imports` rule confines the import to `src/lib/motion/**`, and the only exported way to create a tween is the `useMotion` hook, whose `animate` builder is **never called** when `gsap.matchMedia()` reports `(prefers-reduced-motion: reduce)`. That yields a genuinely stopped state, not a slowed one, because no tween exists and the ticker stays asleep — and it is correct output rather than a broken one only because of the accompanying rule that **an element's CSS resting state is always its final, readable state, so all entrance motion is authored as `from`/`fromTo`.** State that must be applied in both modes goes in the hook's separate `settle` builder, which uses `gsap.set` and runs unconditionally. |
| 23 | 2026-08-06 | **The landing page occupies `/`; the season hub moves to `/seasons`** (§5 amended). No redirect either way. | NV-3 has always required a landing page; F0 shipped the season hub at `/` instead, which is why the F0 plan (now `docs/archive/PLAN-F0-archive.md`) had no landing surface to make attractive. A landing page that is not at `/` is not a landing page, so CR-007's "the first thing a visitor sees" forces the split rather than leaving it to taste. `/seasons` and `/seasons/:year` render one component with the year resolved from `/api/meta` when absent. No redirect: nothing outside this repository has linked to `/`, and a redirect would conceal the change from the only reader who needs to notice it. Route count goes 11 → 12 plus the catch-all; the `isActiveNavItem` rule becomes non-trivial (`/` must match exactly, everything else by path segment) and is therefore a pure, unit-tested function rather than inline JSX. |
| 24 | 2026-08-06 | **The moving background is CSS-composited gradient layers. Canvas 2D, WebGL and animated SVG filters are all rejected.** | Judged on bundle cost, main-thread cost and failure mode. **WebGL** — `three` is ≈150 KB gz and even a micro-renderer like `ogl` is ≈10 KB gz plus shader source, for decoration, on a page whose budget exists to protect charts; it also needs a context-loss path and a no-WebGL fallback, i.e. two implementations. **Canvas 2D** — cheap in bytes (~1 KB) but pays continuous main-thread CPU for every frame of an animation that runs for the entire session; `OffscreenCanvas` in a worker would fix the thread but adds a worker build target, a message protocol, and a fallback for the non-transferable case. **Animated `filter`/`backdrop-filter`** — forces a re-rasterisation per frame, which is the most expensive thing a decorative layer can do. **CSS gradient layers animated only on `transform` and `opacity`** cost **zero JavaScript**, are composited off the main thread, are paused by the browser when the tab is hidden, and degrade to a static gradient with one media query. Softness comes from wide `radial-gradient` colour stops, **not** `filter: blur()`, so nothing re-rasterises; grain comes from a static `data:image/svg+xml` `background-image`, which `img-src 'self' data:` already permits and which involves no network. Intensity is a pure function of the route (`full` on the landing, `muted` on data surfaces, `off` where dense charts land from F2/F3), and at `off` the animated layers are **removed from the DOM** rather than paused, because a paused compositor layer still holds memory. |
| 25 | 2026-08-06 | **The five-agent workflow is retired. Two agents remain — `designer` (the visual layer) and `developer`, a senior software engineer (everything else). Architecture ownership, and this document, move to the senior engineer.** The spec gate, the code-review gate, the security-audit gate and the E2E/QA gate are all removed. `PLAN.md` is cut from 5285 lines to ~107 and archived verbatim at `docs/archive/PLAN-F0-archive.md`. Decided by Rishabh in session. | Recorded here because it changes **who decides what this file says**, which is an architectural fact about the project, not a process preference. Two measured reasons. **(a) Handoff loss dominated defect count.** Of CR-007's five blocking defects, four were translation losses at an agent boundary rather than errors in anyone's own work — a spotlight authored in `%` where the spec meant `px`, a motion a comment claimed existed but nothing implemented, an indicator built in the wrong element so it snapped, a chart axis given `grid-column` inside a flex parent. Fewer boundaries, fewer of that class. **(b) Every dispatched agent paid for 5285 lines of plan** before doing any work, and the plan's growth was itself driven by the handoff format. **What is genuinely lost, stated rather than papered over:** the removed review gate is what *caught* those five defects, and 236 passing unit tests did not. jsdom performs no layout and no compositing, so position, size, timing and visual composition are **untested by construction** — the builder must name what it has not seen work, and Rishabh's eyes are now the acceptance criterion. **Consequences that are binding here:** the S-1…S-14 audit becomes a per-change self-check of S-4, S-6, S-7 and S-10 plus any item the diff genuinely touches (§7); a documentation edit named by a change ships in the same commit as the code, because no reviewer will notice a stale doc; and there is **no E2E layer at all** (§2), which is a stated absence, not an omission to be quietly filled. **Not changed:** every layering rule (§3), the chart constraints (§4), the URL contract (§5), the API conventions (§6), the security controls themselves (§7) and the performance budget (§8). Removing gates did not relax any of them — it moved who enforces them onto the person writing the code. |
| 26 | 2026-08-06 | **`style-src-attr 'unsafe-inline'` stays in the CSP, and the reason recorded in `server/app.ts` was wrong.** It is **not** merely a precaution against CSSOM writes; there is a concrete, reachable call in `gsap/ScrollTrigger.js` that uses the attribute form CSP governs. Removal still requires the one piece of evidence §7.4 names — zero CSP violations in a production-preview browser console — which nobody has yet gathered. | The previous comment read "React and GSAP both mutate styles through the CSSOM, which CSP does not govern, so this may well be unnecessary". The first clause is true and the conclusion does not follow. Read from the installed source: `ScrollTrigger.js` line ~2108, inside the block reached from `ScrollTrigger.enable()` ← `ScrollTrigger.register()` ← `gsap.registerPlugin(ScrollTrigger)`, executes `_body.setAttribute("style", "")` followed by `_body.removeAttribute("style")`, guarded by `if (!bodyHasStyle)`. Three facts make it load-bearing: `gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText)` runs at **module evaluation** of `src/lib/motion/gsap.ts`, so the path is reached on **every page load** rather than only when a trigger is created; `setAttribute('style', …)` is the inline-style-attribute form that `style-src-attr` governs, unlike `element.style.x = y`; and our `<body>` carries no `style` attribute, so the guard is satisfied and the call runs. What is **verified statically** (and asserted by `server/app.test.ts`): the authored `index.html` and the built `dist/index.html` both contain no inline `<style>`, no inline `<script>` body and no `style=` attribute, so nothing *we* write needs the allowance; and the ScrollTrigger call **survives minification into `dist/assets/*.js`**, quoted with backticks and an empty value — the risk is in the shipped artefact, not only in `node_modules`. (`gsap/Flip.js` uses the same attribute form, but it is not imported: §10 #21 defers `Flip` to F4, and that is a reason to re-read this entry then rather than a current exposure.) What is **not** verifiable in Node: whether a browser reports a violation for an **empty** attribute value, since jsdom implements no CSP enforcement at all. Rejected alternatives — removing the directive on the static argument alone (exactly what §7.4 forbids, and it would break real behaviour if the violation is reported); forcing `<body>` to carry a `style` attribute so the guard short-circuits (an inline attribute in markup is itself governed, and a CSSOM trick to create the attribute relies on unspecified serialisation timing); dropping `ScrollTrigger` (four named motions depend on it). Instead the allowance is **narrowed to `style-src-attr` only** — `style-src` and `script-src` stay `'self'` — and `server/app.test.ts` pins the whole header so widening it is a test failure, with a canary that fails when the GSAP call disappears on upgrade so the directive is re-evaluated rather than inherited forever. |
| 27 | 2026-08-07 | **The performance budget becomes three enforced numbers with written derivations, gated by `npm run check:budget` at the end of every build. A render-blocking CSS budget of 25 KB gzipped is introduced; the unwritten 10 KB the `designer` was being held to is retired.** Vite's own compressed-size report is turned off in the same change. | Asked for by Rishabh, who noticed the 10 KB figure appears **nowhere in this document** — it was a remembered number, and the `designer` had 0.15 KB of room left with F1's chart CSS still to write. Three decisions, each for a stated reason. **(a) A basis, not a figure.** Each bucket carries the derivation that produced its number: `css-blocking` from two independent routes that agree — 10 % of the 250 KB JS budget (25 KB), and ≤ 10 % of the 1.5 s FCP target spent on transfer at a stated 1.6 Mbit/s reference link (30 KB) — with the tighter enforced. The 250 KB JS row's basis is written down for the first time and it is **not** a derivation from the FCP row: 250 KB is 1.25 s of transfer at that link, so the two rows are reconciled by code splitting and this is said out loud rather than left to look rigorous. **(b) `max` versus `ceiling`.** Every bucket declares both. Raising `max` toward `ceiling` is a local edit plus a logged reason; raising it past `ceiling` needs a new entry here, because the basis no longer supports the number. The failure mode of a budget is not being exceeded — it is being quietly raised until it constrains nothing — and this makes the quiet raise structurally impossible while keeping the deliberate raise cheap. **(c) "Initial" is derived from the built `index.html`, never a maintained list**: the parser-blocking classic script, the module entry plus every `modulepreload`, and every stylesheet. Rejected: summing every `.js` in `dist/`, which is simpler and begins over-counting the day route-level splitting lands (§8) — a gate that fails for something that is not a regression gets switched off, so the definition had to be right before the splitting rather than after. **Parser-blocking `<script src>` is its own 2 KB bucket** rather than part of the 250 KB, because a byte in front of first paint costs more than a byte in a deferred module and one bucket would hide the growth that matters. **The gate is inside `npm run build`**, not only a CI step, so it fires on the machine where the change was written; `npm run build:unchecked` is the hatch and the failure output names it, because an unnamed hatch gets replaced by deleting the gate. Exit `0` pass (a WARN at 80–85 % still passes) / `1` over budget / `2` nothing to measure — **`2` rather than `0` is load-bearing**: a gate that cannot find `dist/`, reports 0.00 KB and exits 0 is indistinguishable from a very small bundle, which is the exact shape of the `npx tsc --noEmit` false green this project already paid for. **One gzip authority.** Five encoders measured on the same 497,715-byte chunk span 1.3 % — Node zlib L9 160,247 · Node zlib L6 160,584 · GNU `gzip -9` 159,904 · GNU `gzip -6` 160,252 · **Rolldown's Rust deflate 162,060**, the outlier and the one `npm run build` was printing. So `build.reportCompressedSize` is off and the gate's Node-zlib-L9 figure is the only gzipped size the project reports; nothing is lost, because the gate prints a per-asset table including the lazy chunks Vite was reporting. A budget cannot usefully be specified to better than about a percent, which is also why the gate never compares against a stored measurement — an encoder change on a Node upgrade must not be able to produce a failure. **Not gated, and named in §8.1 rather than omitted: 163.02 KB of preloaded fonts** — 6.5× the entire CSS budget, and the largest first-paint item after the JS. Left ungated because `woff2` is already compressed and the set is fixed by #17 rather than by code, but recorded because a CSS-budget conversation that ignores it is looking at the wrong number. |
| 28 | 2026-08-07 | **No charting library. The substrate is ~~four~~ **three** ISC d3 modules (`d3-time-format` removed by #31) — `d3-scale`, `d3-shape`, `d3-array`, `d3-time-format` — plus a chart kit written in this repository. Recharts and visx are both rejected, superseding #3.** ~~Nothing is installed yet; the four land with the first chart in F2.~~ — **installed in F2, 2026-08-07; see #29 for the re-measurement and the lint chokepoint.** | Rishabh's steer was to prefer primitives, on the grounds that this product's constraints will fight an opinionated library. Vetted rather than assumed, in an isolated scratch project so the repository's `node_modules` and lockfile were untouched; every figure below is `esbuild --bundle --minify --format=esm` with `react`/`react-dom` external, gzipped with Node zlib level 9 — the same method and the same encoder the §8 budget gate uses (#27), so these numbers are comparable to the build's. **Measured cost.** Recharts 3.10.1, our realistic 13-component import surface: 420,511 raw / **121,723 gz**. A minimal five-component surface (`LineChart`, `Line`, `XAxis`, `YAxis`, `Tooltip`) is still 353,961 / **104,971**, and Recharts declares `sideEffects: false`, so that is *after* tree-shaking — the floor is set by Recharts 3 having `@reduxjs/toolkit`, `react-redux`, `immer` and `reselect` as **runtime** dependencies. visx, a comparable surface across `@visx/{scale,shape,axis,group,tooltip,event,curve}`: 86,133 / **29,964**. The four d3 modules with a wide surface: 45,975 / **16,330**; `d3-scale` + `d3-shape` alone: 39,670 / **14,375**. Against the initial-JS budget the build stands at 160.25 KB of 250 KB, i.e. **89.75 KB of headroom** — so a minimal Recharts import exceeds the entire remaining budget before one chart is written. Charts will be route-split, so this is not literally a budget breach; it is ~105 KB gz per chart-bearing route, on the surface whose FCP target is 1.5 s, for capability we would then constrain heavily. **Supply chain (S-7/S-14).** d3 primitives: 10 packages, **all ISC**, **no install scripts anywhere in the tree**, all `sideEffects: false` bar two narrow locale entries, `npm audit` 0 vulnerabilities. They ship no types, so `@types/d3-{scale,shape,array,time-format}` (MIT, DefinitelyTyped, 6 packages, zero runtime cost) become devDependencies. Recharts: 42 packages, MIT, a `prepare: husky \|\| true` that npm does not run for a registry tarball, audit clean. visx: 47 packages, MIT, and `@visx/axis` → `@visx/text` → **`reduce-css-calc@1.3.0` → `math-expression-evaluator@1.4.0`** — a 2016-era expression evaluator reached for axis-label text measurement. **Why not visx, the obvious middle ground:** `@visx/vendor` is a re-export of the *same* d3 modules, with the `@types/d3-*` packages declared as **runtime** dependencies, and it pulls `d3-geo` and `d3-delaunay` we do not use. It costs 13.6 KB gz more than the primitives for React wrappers around components we must author anyway, because `DESIGN_SYSTEM.md` §6 requires one shared tooltip, token-driven colour rather than library defaults, a table view per chart and a designed dark mode. A single `@visx/*` package for a specific named need remains available as an amendment here. **Why not hand-rolled maths as well** (the most primitive option, 0 KB): `d3-array`'s tick-step selection and `d3-time`'s tick choice across day/month/year boundaries are the subtle part, and an axis spanning 1950–2026 with badly chosen ticks is a visible defect. The maths is not where this product's value is. Also rejected without measurement, each for a stated reason: **Chart.js / ECharts / Nivo / Observable Plot** — all more opinionated than Recharts and larger, and Chart.js and ECharts are dual-axis-first APIs, which is the one thing #6 and §4 forbid outright. **The decisive argument is not bytes, it is enforceability.** With no review gate (#25), §4's constraints otherwise rely on whoever writes the chart remembering them. Our own frame type takes exactly **one** y-scale, so a dual-axis chart is not expressible, where `<YAxis yAxisId="right">` is one line away in Recharts; series colour resolves from entity identity through `lib/teamColor.ts` with no index-into-a-palette path, so colour cannot follow rank; and a series without a non-colour channel does not compile, which is #6's mandatory secondary encoding turned into a type error. **Cost, stated rather than buried:** roughly an axis, a legend, a tooltip and a responsive wrapper move out of `node_modules` into this repository, and since they are presentational that work lands on the **`designer`** (§4). **What is not verified:** whether SVG at ~1,400 lap marks holds §8's <100 ms interaction budget. Paint and hit-test cost are not observable without a browser and there is none in this pipeline, so **no Canvas threshold is stated** — inventing one would be exactly the false precision #26 was written to correct. A line series renders one `<path>` per driver rather than one node per point, which is the reason to expect SVG to hold; moving a chart to Canvas is an amendment here carrying the measurement that justified it. |
| 29 | 2026-08-07 | **The four d3 primitives are installed (F2)** — *`d3-time-format` uninstalled again by #31, having never been imported*. **(F2), and `DESIGN_SYSTEM.md` §6's forbidden list becomes an ESLint error rather than a convention.** `d3-scale@4.0.2`, `d3-shape@3.2.0`, `d3-array@3.2.4`, `d3-time-format@4.1.0` as dependencies; `@types/d3-{scale,shape,array,time-format}` as devDependencies. `d3`, `d3-axis`, `d3-selection`, `d3-transition` and `d3-format` are added to `no-restricted-imports` for all of `src/**`. | #28 decided this on figures measured in an isolated scratch project. **Re-measured here, against the tree that actually shipped**, with #28's own method (`esbuild --bundle --minify --format=esm`, Node zlib level 9 — the encoder #27 makes the single authority): the wide surface §6.6 names is **45,568 raw / 16,299 gz = 16.30 KB**, reproducing #28's recorded 16,330 bytes to within 31 bytes, so the decision rests on a figure that has now been produced twice by two routes. **F2's own import surface is smaller — `scaleLinear`, `scalePoint`, `line`, `area`, `curveMonotoneX`, `extent`, `max`, `bisector`: 29,555 raw / 11,198 gz = 11.20 KB** — and charts are route-split, so the initial-JS bucket does not pay for it at all until a chart is on the first-paint path. **Supply chain re-verified on the installed tree, not on the registry metadata:** 10 packages resolved, **all ISC**, `sideEffects: false` on eight with `./src/defaultLocale.js` on `d3-format` and `d3-time-format`, and **zero `preinstall`/`install`/`postinstall`/`prepare`/`prepack` scripts anywhere in the subtree** — the `prepublishOnly`/`postpublish` entries `d3-scale` carries are publish-time and npm never runs them for a registry tarball. Types: 6 packages, **all MIT**, no scripts, no runtime cost. `npm audit` → `found 0 vulnerabilities` at 337 packages. **Why the lint rule and not a note:** §6 forbids `d3-axis`, `d3-selection`, `d3-transition` and `d3-format`, and with no review gate (#25) a forbidden import would otherwise be caught only by someone remembering the list. `d3-format` is the sharp case — it is **already in `node_modules`** as a transitive of `d3-scale`, so it resolves, type-checks and works, and the only thing standing between it and `src/lib/format.ts` drifting on lap-time formatting is a rule that fires. The `d3` meta-package is restricted too, though §6 does not name it: one `import { scaleLinear } from 'd3'` pulls `d3-geo`, `d3-delaunay` and the rest into the graph and defeats every figure above. The `src/lib/motion/**` block that lifts the gsap chokepoint **re-states** these five rather than switching `no-restricted-imports` off, because ESLint replaces a rule's options wholesale. **Not verified:** nothing here says the primitives are *sufficient* for the kit — that is the `designer`'s to find out while building it, and a fifth module would be an amendment on this line. |
| 30 | 2026-08-07 | **The race page is three endpoints, not one, and the lap-scale two are fetched only when the first says there is something to fetch. The axis-ceiling *rule* stays in the client; the *fact* it applies is stated by the server.** No `?drivers=` / `?fromLap=` narrowing (§6 convention 5, amending §6's own bullet). | **The reduced page is the common case, and that is the measurement the whole shape rests on: 484 races predate 1990 and exactly zero of them hold a single `lap` row.** So for most of the addressable pages the only thing there is to return is a classification and a grid, and a payload that shipped 1,649 lap rows to say "none" would make the majority case pay the flagship case's cost. The spine therefore carries `availability.hasLapData` / `hasPitData` — tested for `lap` rows, never `session.has_time_data` (trap 1) — and costs 0.22 ms with no `lap` access beyond one short-circuiting `EXISTS`. **The gating is structural, not documented:** `useRaceLaps` and `useRaceStints` take the `Race` payload rather than a year and a round, so the flag lives on the object the hook already needs and there is no way to call them for 1988 and have them fire. A `useRaceLaps(year, round)` signature would have made that the caller's job every time, forever. **One query, not two, for the lap payload.** `SQL_RACE_LAPS` returns every lap row for the race and one pure builder produces both the traces and the pace summary, so they cannot disagree about the session's fastest lap — a stronger guarantee than two statements agreeing by rule, and the reason the fastest lap can be server-stated at all. It is found as `min(time_ms)` over `is_deleted = 0` and **not** from `fastest_lap_rank`, which is absent on 133 race sessions that have lap rows and disagrees with the lap table on 5 more (`DATABASE.md` trap 18, §6.4a). **Where the ×1.5 lives, and why it is split.** The server states the *fact* (`pace.fastest`) because it is a pace metric — trap 8 belongs in the query layer — and because it is a property of the **session**, not of the selection: a ceiling derived from RD-2's four drivers would move when the fourth is toggled, so one race would show two axes on its two lap charts. The client applies the *rule* (`paceCeilingMs`, one exported function) because §6.3's 1.5 is a design decision about reading a chart; in the payload, changing it would be a server deploy and there would be two authorities on one number the moment §6.3 moved. Drift is prevented by there being exactly one function, not by moving the arithmetic across the wire. **Rejected:** one combined endpoint (the 1988 case carries two empty arrays and every reader of a classification pays 67 KB of laps); `?drivers=` narrowing (§6 convention 5 — the bound is already guaranteed by `(year, round)`, and the parameter would put a network round-trip inside a chart interaction); computing the pace summary in a second aggregate query (two derivations of one number, which is the thing this entry exists to avoid). **Not verified:** whether 22 lines × 58 laps of SVG holds §8's interaction budget — that needs a browser and #28 already declines to invent a threshold. |
| 31 | 2026-08-07 | **`d3-time-format` and `@types/d3-time-format` are uninstalled, and `d3-time-format` is added to `no-restricted-imports`.** The substrate is **three** d3 modules — `d3-scale`, `d3-shape`, `d3-array` — amending #28 and #29's four. | It had **zero import sites** across `src/` after both F2 and F3, measured by grep against `d3-array` 1, `d3-scale` 3, `d3-shape` 2. Nothing in this product plots a real date axis: the season hub's x-axis is a round number and the race page's is a lap number, both integers on a `scalePoint`, and the one place a date is rendered goes through `src/lib/format.ts`'s `formatIsoDate` because §2.4 requires one spelling of a date. So it was carried on an assumption from #28's planning — that a chart kit needs a time-axis formatter — that two features have now falsified. **The lint rule is the load-bearing half**, for exactly the reason #29 gave about `d3-format`: `d3-scale` declares `d3-time-format` as a dependency, so it stays **resolvable** after being uninstalled and would type-check and work. Removing the dependency without the rule would leave the package importable and the `package.json` misleading about what this product depends on. **Cost: 0 KB today**, since nothing imported it — this is dependency hygiene (S-7, S-14) rather than a budget change, and it is worth doing precisely because an unused dependency is invisible in a bundle measurement and visible in an audit surface. `npm audit` → `found 0 vulnerabilities` after removal. If a real date axis is ever needed, reinstate it with an entry here rather than importing what happens to resolve. |
| 32 | 2026-08-08 | **A query anchored on an *entity* re-derives the `driver`/`team`/`circuit` → `session_entry` spine in a `MATERIALIZED` CTE rather than filtering `v_race`. §3's "no feature re-derives a join path" is amended to "no feature re-derives a join path it can be entered through".** | The canonical views (#7) are entered by `(year, round)` and cannot be entered by an entity: `v_entry` starts at `session_entry` and reaches it through `session`, so a `driver_ref` predicate can only be applied **after** every row is produced. Measured on this machine, both shapes returning the same columns and the same rows, 30 timed runs warm: `alonso` (438 races, the deepest career) — `v_race WHERE driver_ref = ?` plans `SEARCH ses USING idx_session_type` and takes **20–23 ms p50**, the CTE plans `idx_driver_ref → idx_td_driver → idx_re_td → idx_se_re` and takes **5–8 ms**; `ferrari` (2,500 entries, the largest team) — **24–36 ms** against **13–17 ms**. A third shape was tried and is worse than both: resolving entry ids in a CTE and joining them back to `v_race` still enumerates every race entry and adds a bloom filter. **What is re-derived is exactly four joins** — the entity → `team_driver` → `round_entry` → `session_entry` spine — and everything below `session_entry` (round, season, circuit, team, driver) is joined the way `v_entry` joins it, so the *shape* of a classification row is still defined once. **`MATERIALIZED` is load-bearing, not decoration:** without it SQLite inlines the CTE and re-plans back to the view's shape. **`CROSS JOIN` is the second tool and it is a join-order hint, not a join kind** — SQLite forbids reordering across it. `SQL_CIRCUIT_RESULTS` needs it (without, the planner walked all 1,173 race sessions and checked the venue afterwards: 5.0 ms → 3.1 ms with the venue first) and `SQL_CIRCUIT_POLES` must **not** have it (forcing venue-first made it consult `idx_se_position` once per qualifying session: 1.2 ms → 74 ms). Both plans are asserted in `queries/circuits.test.ts`, and the driver and team plans in their own test files, because every one of these shapes returns **identical data** and only some of them are anchored on the parameter — a regression here is invisible except as latency. **What this does not license:** re-deriving a join path for a query that *can* be entered through the view, and inventing a third view. **Not verified:** nothing here says the anchored plan is optimal, only that it is anchored and faster; the figures move ~30 % between runs of the same process, so the ratio is what the decision rests on. |
| 33 | 2026-08-08 | **The three entity index endpoints list the *whole* archive — every driver, team and circuit — rather than only those that raced, and they take no query parameters at all.** | **Who is listed.** 63 of 881 drivers hold no race classification row, and they are two groups: **47 entered Grands Prix and never qualified** (Bernie Ecclestone 1958, Giovanna Amati 1992, Divina Galica, Desiré Wilson, and Claudio Langes, whose 14 entries in 1990 produced 14 failures to pre-qualify) and **16 hold FP1 rows only** — 2025–26 reserve drivers (Colton Herta, Felipe Drugovich, Paul Aron and thirteen more). 9 of 214 teams are the same case (Life, Eagle — `eagle` holds no `team_driver` row at all), and 1 of 78 circuits has a numbered round with no results (**Madring, 2026 R14** — trap 13, scheduled rather than missing). Filtering to `races > 0` was the alternative and was rejected on four grounds: **the index must enumerate exactly what the profile endpoint serves**, and `/api/drivers/ecclestone` answers 200 today — two endpoints disagreeing about what a driver is; **the product already prints “881 drivers”** to readers in `DriverPage`'s not-found copy, so a directory of 818 is an inconsistency a reader can see; **excluding is not reversible by the client and including is**, so the editorial decision stays where a human can change it; and it would **go stale by design**, because the 16 are current. The duty that creates is discharged in the payload shape: `races` (or `racesWithResults`) is on every row and the season span is null **exactly** when it is 0 — asserted on all 1,173 rows against the live database — so a client can tell an entered-only entity from a racing one *before* the click, without a second request. **Why no parameters.** The largest payload is **18.7 KB gzipped** (881 rows, 139 KB raw), immutable between refreshes and cached for an hour, so the client holds the whole directory and sorts or filters it in memory. A `?sort=` would add an allowlist to keep correct, a cache-key dimension, and a round-trip per click — and it would still be **wrong**, because SQLite compares text with BINARY collation and sorts `Räikkönen` after `Ryan`; the reader-facing sort needs `Intl.Collator` and therefore lives in `src/features/entity/selectors.ts`. The SQL's order is a stable default, nothing more. This is the counterpart to convention 5: a bound the *absence* of parameters guarantees beats a parameter to validate. **Memoisation.** All three are memoised for an hour, and this is convention 4's case rather than an exception — no parameter means a key space of exactly **one per endpoint**, ~180 KB retained in total, against 20.2 ms / 17.7 ms / 1.8 ms of aggregation per request (p50, 12 warm runs). **Not verified:** no surface renders these yet, so nothing about how a directory of 881 rows behaves in a browser has been observed. |
| 34 | 2026-08-23 | **The three index payloads carry achievement figures — `wins`, `podiums`, `championships`, `bestChampionshipPosition` (drivers and teams), `starts` (drivers), `latitude`/`longitude`/`lastScheduledYear` (circuits). This reverses the “a directory is not a dashboard” half of entry 33.** | **Why the reversal.** Entry 33's payload gave a client a name, a race count and a season span, so the only page the data permitted was a search box — and Rishabh rejected exactly that on 2026-08-23, contrasting it with the season hub, which is *“different, it has meaningful data, it's intuitive”*. Nothing was wrong with the reasoning; the result was undesignable. **A directory has to be rankable, stratifiable and groupable, and the API is where that becomes possible.** The rest of entry 33 stands unchanged: the whole archive is still listed, there are still no query parameters, and `races === 0` is still the field that separates the 63 drivers and 9 teams that never raced. **What it costs.** Four to five integers per row, no nested object: drivers 18.7 → **22.6 KB gzipped** (881 rows), teams 3.9 → **4.6 KB**, circuits 2.8 → **3.9 KB**. Query cost, p50 warm: drivers 11.1 → **15.9 ms**, teams **12.3 ms**, circuits **0.9 ms**, plus **5.4 ms** and **2.2 ms** for the two championship-standings statements — all of it paid once an hour behind the memo. The rule going forward is **a scalar or nothing**; a per-season array on an index row would be a profile. **The trap, and why it is structural.** `driver_championship` holds a *per-round snapshot*, so `WHERE position = 1` finds every driver who ever **led** a championship — 66, where the answer is **35** (17 constructors' teams, not 18). Two gates, neither of them a remembered check: the SQL joins `last_snapshot` so only a season's final standing exists in the result set, and `foldChampionshipStandings` takes the season-completeness map as a **required argument** so an unfinished season yields nothing. On the present data that gate is live rather than theoretical — 2026 is 10 rounds into 22 and would otherwise award Antonelli a title and Mercedes a ninth. It reads the same memoised map as `isChampion` on both profiles, so index and profile cannot drift, and `queries/directory.test.ts` asserts the 35/17 counts and the whole-archive equality with the profile endpoints. **Rejected: poles.** Measured first — qualifying classifications exist for **3 of Senna's 161 races**, 192 of Schumacher's 308, and none at all for Clark or Fangio. A `poles` column would print 3 beside Senna on a page built to rank. The profile can carry it because it carries `racesWithQualifying` and the prose beside it; a list row cannot. Fastest laps rejected on the same grounds (trap 18). Points rejected on trap 4. **Rejected: an `isCurrent` boolean.** `lastSeason === meta.latestSeason.year` already answers it (22 drivers, 11 teams) through one implementation, `selectEntityActivity`; a second representation is a second thing to keep true after a refresh. Circuits use `lastScheduledYear` against the same year, because a venue's round can be scheduled and unrun. **Not verified:** no page renders any of these fields yet — the `designer` is rebuilding the three index surfaces in parallel — so nothing about how they read on screen has been observed. |
| 35 | 2026-08-23 | **The circuit atlas gets a coastline, generated at build time from Natural Earth 110m into one string constant. `world-atlas`, `topojson-client` and `topojson-simplify` are added as `devDependencies`; nothing new reaches the client.** `scripts/generate-world-land.mjs` emits `src/components/entity/worldLand.ts`. | **§7.11's earlier ruling — a landmass "costs more than the entire chart kit" — was an estimate, and the number contradicts it.** Measured, gzipped at level 9, projected through the atlas's own identity map (`x = longitude + 180`, `y = 90 − latitude`): the naive 110m outline is **19.91 KB** and genuinely unaffordable, but at a simplification threshold of 1 on a 0.1° grid it is **5.01 KB** — 72 rings, 1,214 points, 12,919 bytes raw. Rishabh approved that spend. Wired into `CircuitAtlas` and rebuilt, initial JS goes **219.78 → 225.73 KB / 250 (87.9% → 90.3%)**, a marginal cost of **5.95 KB** — larger than the constant's standalone 5.01 KB because a 12.9 KB string compresses worse inside a 225 KB chunk of unrelated code than it does alone, which is the figure that actually matters and the one a standalone measurement understates by ~19%. ⚠ **`DESIGN_SYSTEM.md` §6.6.5.3 names the algorithm "Douglas–Peucker" and that is a mislabel.** Its recorded figures are `topojson-simplify`'s, which is **Visvalingam–Whyatt** — an *effective-area* rule, not a *perpendicular-distance* one. At the same numeric threshold the two are not interchangeable: a true DP at ε = 1.0° yields 744 points and 3.17 KB, a cheaper but visibly different map. The reproduced Visvalingam figures land within 6% of the recorded table at every threshold (1.0: 12.9 KB raw / 5.01 KB gz against a recorded 13.4 / 5.31; the residue is emit format — implicit linetos rather than explicit `L`), so **the numbers are right and the name is wrong**, and the picture the designer rasterised and signed off is Visvalingam's. The label is left for the designer to correct in its own document; the generator states the discrepancy at the point where someone would otherwise "fix" it by swapping the algorithm. **`d3-geo` is deliberately not a dependency** — the projection is two additions written out in the generator, because a `geoEquirectangular()` object carries scale, translate, rotate and clip extent, any of which moving would put the outline out of register with the 78 pips that `CircuitAtlas` places with that arithmetic inline. **Rejected: a static SVG in `public/`** — a second request, and it cannot follow the theme token. **Rejected: a CSS `background-image`** — the same bytes land in the render-blocking CSS bucket, which has 6.9 KB of headroom and would go to 93.6%. **Vetting:** all three packages ISC, no install scripts, one transitive addition (`commander@2`), `npm audit` unchanged — the single pre-existing high advisory is `nanoid` via `vite → postcss`, present on `main`, build-time only, and being fixed separately. `grep` over `dist/` after the build finds no `topojson`, `presimplify` or `world-atlas`. **Not verified: anything visual.** No agent can screenshot, and the constant is not rendered by anything at this commit — it tree-shakes away, so the committed tree still builds at 219.78 KB. Whether the outline registers with the pips, whether the one hole (the Caspian) punches out under `fill-rule: nonzero`, and whether the coastline reads at 517 px all need a browser. |
| 36 | 2026-08-23 | **Route-level code splitting lands: ten of the twelve route surfaces are `React.lazy`, with one Suspense boundary in `RootLayout` around the `Outlet`. `RootLayout`, `Landing` and `NotFound` stay eager.** Measured with `npm run check:budget`: initial JS **225.76 KB → 161.28 KB gzipped**, 90.3 % → 64.5 % of the 250 KB budget. | §8's own basis said the honest answer at 90 % is splitting, not a bigger number, and F7 needed the room. **What was actually in the initial chunk, read off the emitted chunks rather than reasoned about** (a `--sourcemap` build, `sources` per chunk): the whole chart kit plus its d3 modules, and `worldLand.ts` — 12.9 KB of coastline used by one component on one route. Both are now behind a dynamic import: the kit is a shared chunk (21.14 KB gz) fetched by the six routes that draw, the coastline rides in `CircuitIndex` alone. **The gate needed no change** — §8.1 defined "initial" as what the built `index.html` tells the browser to fetch, and Vite emits no `modulepreload` for a dynamically imported chunk, so the derivation was already right; verified on the built HTML, which now references exactly one JS file. Per-route incremental cost, gzipped: `/compare` and `/records` 0.67 · `/drivers` and `/teams` 12.15 · `/circuits` 18.29 · `/seasons` 32.70 · `/circuits/:ref` 32.22 · `/teams/:ref` 32.97 · `/seasons/:year/races/:round` 32.84 · `/drivers/:ref` 34.04 — so the **worst** first navigation, 195.3 KB, is still below the pre-split 225.76 KB every visitor used to pay. **Why the three eager ones:** the layout is on every URL and owns the boundary; `/` is the entry point for a visitor with no link; `*` answers a dead URL and costs ~0 bytes because the shell already carries `StateCard`, `ButtonLink` and the icons. **Why one stable boundary:** React does not show a fallback for a boundary already displaying content when the suspension happens inside a transition, and `BrowserRouter` wraps its location update in `startTransition` by default (verified in `react-router@8.3.0` source, `dist/production/lib/dom/lib.js`) — so an in-app navigation holds the current page until the chunk lands instead of flashing. A per-route boundary would be a *new* boundary each time and would flash. **Rejected:** `build.rolldownOptions.output.advancedChunks` hand-partitioning, because the dynamic-import graph already produced the split the routes imply and a hand-written chunk map is a second place for the route table to drift. **Not verified here:** anything about how the transition looks or feels — jsdom does no layout, compositing or timing. `src/App.test.tsx` pins the one edit that silently undoes the split (a static import of a lazy route module); the size claim is the build gate's, not a test's. |
| 37 | 2026-08-23 | **The comparison workspace is two endpoints, not one with a `lens` parameter: `GET /api/compare` and `GET /api/compare/seasons`.** | Their cache lifetimes are independent. Flipping the lens must not refetch a career payload that has not changed, and neither must a change of year — two routes are two TanStack Query keys and the client keeps both. Rejected: one endpoint returning both lenses, which couples them and doubles the cold cost of every interaction that touches either. |
| 38 | 2026-08-23 | **The season lens sends *every* season the selection entered in one response, rather than one year per request.** | `ComparePage` keeps the chosen year in local state and publishes no callback, so a per-year endpoint could not be told which year to ask for. Sending them all costs little and buys §8's "chart interaction < 100 ms, **no network**" on the year rail outright: measured at **29 seasons, 126.7 KB raw / 8.7 KB gzipped, p50 38 ms** for the four drivers the surface was designed against, and 164.8 KB / 12.0 KB for the four longest careers in the archive. It is bounded by the same parameter the career lens is — four careers, the longest 23 seasons — so the union cannot exceed the archive's 77 years. Revisit with a measurement if a future lens widens the selection. |
| 39 | 2026-08-23 | **The teammate graph joins two drivers only when they shared a *race*, and the chain search minimises unmeasured links before hops.** | The roster graph — anyone against the same team in the same season — over-claims: **38.6 % of its edges never shared a race**, and Coulthard and Senna are the proof, both Williams drivers of 1994 who never once lined up together. The shared-race graph is **777 drivers, 4,678 pairings, 759 in one component**, and **2,419 of those pairings (51.7 %) are unmeasured** — the two never both finished. So a hop-minimal chain is very often a chain of links that say nothing, and the Dijkstra weight is **1,001 for an unmeasured pairing against 1 for a measured one**: a total cost then decomposes exactly as `1000 × unmeasured + hops`, which sorts by both keys in one scalar. Ties break on the strongest weakest link, then total evidence, then `reference` — determinism is the requirement, because a chain that changed between two page loads would be worthless. Rejected: BFS by hop count, which is what the fixture used and which routes Verstappen to Fangio through two pairings with no measured result in them. |
| 40 | 2026-08-23 | **`GET /api/drivers` gains `colorTeamRef`** — the team with the driver's most starts, ties to the most recent. | `/compare`'s picker has to make a bay recognisable *before* it is filled, and cannot ask the comparison endpoint about a driver who is not in the comparison yet. Added to the existing memoised index rather than published as a near-duplicate `/api/compare/directory`: the client already caches that payload for `/drivers`, so the picker is usually free. Cost is one window function over the `driver_race` CTE that was already being produced. A reference, never a hex — no colour crosses a schema boundary (`DESIGN_SYSTEM.md` §3.3a.3). |
| 41 | 2026-08-23 | **`session_entry.position` is never NULL on a race row, so every metric derived from it gates on `is_classified`.** Four career figures were corrected: `positionsGained`, `gridVsFinish`, `qualifyingVsRace.meanDelta` and season `bestFinish`. | The column is non-NULL on all 26,093 race rows and carries the order the cars *stopped* on the 9,683 unclassified ones — minimum 5, so it never looks wrong and no `null` check ever fires. `grid - position` therefore measured against a retirement order: Senna read **−4.99** mean places lost per race against an honest **−0.30** over the 108 races he was classified in, and the exclusion counter beside it read **0 for all 818 drivers with a race** while `DriverProgress` rendered it in a sentence. 236 tests were green throughout, because the fixture for a retirement used `position: null` — a row shape the database has never produced. Recorded as `DATABASE.md` trap 27; §2.3's own column note said "NULL when not classified" and is corrected. Win and podium counts are **not** changed and were verified safe: no unclassified row carries a position under 5. Left unfixed and named rather than silent: the same `min(position)` shape in `queries/teams.ts` (twice) and `queries/circuits.ts` (once), neither of which reaches a screen today. |
| 42 | 2026-08-23 | **`GET /api/compare`'s career lens publishes `gridVsFinish` — the driver profile's object, from the driver profile's builder**, rather than a compare-shaped statistic of its own. `gridVsFinishSchema` moved to `schemas/entity.ts`; `buildGridVsFinish` takes a narrow `GridVsFinishRace` instead of a `DriverRace`. | The metric already existed on `/api/drivers/:reference`, so the only question was whether the two agree. A parallel definition would have been two answers to "how many places did Hamilton make up", and this module's stated contract is that its `totals` equal the profile's; extending that contract cost one widened parameter and one field. **No new SQL statement, no new parameter and no new whole-relation read** — everything is derived from the `CollapsedRace[]` the lens already builds, so S-4 and S-10 are unchanged. The schema moved to `entity.ts` rather than being imported from `driver.ts` so `schemas/compare.ts` does not pull the 400-line driver module into the browser bundle. **Career only:** a per-season figure sits on 14–22 counted races in a modern season and 2–8 in a 1950s one, and Hamilton's season means swing −1.67 to +3.25 against medians that stay at 0 — a noise series nobody asked for. **Counts published beside the mean**, because at ≥20 counted races Fangio and Clark are careers where the two disagree in sign. **Median rejected as the headline:** measured across an era-spanning panel it takes only the values {−1, 0, 1, 2} and is 0 for six of eleven, so a diverging bar drawn on it encodes almost nothing. |
| 43 | 2026-10-01 | **REVERSED by #47.** **The render-blocking CSS budget rises from 25 KB to 30 KB gzipped, and its ceiling moves with it: basis (B) — transfer time against first paint — now binds alone.** **Recommended by the senior engineer and taken when Rishabh said to proceed with the F8 build. That is not an explicit approval of the number, and the change is reversible** by restoring `max`/`ceiling` in `scripts/budget-core.mjs`. | §8.1 set 25 KB as the tighter of two derivations: (A) a chosen 10 % ratio to the JS budget, and (B) 10 % of the 1.5 s FCP target in transfer on the reference link = 30 KB. (A) was a policy picked when the product had three surfaces; it has twelve, the bucket stood at 21.52 KB (86.1 %) with 3.47 KB of headroom, and F8 touches the records hub plus four more pages. (B) is the derivation that actually prices a stylesheet's bytes against first paint, and it was already 30 KB — so this raises `max` *to* a recorded basis rather than past one, which §8.1 permits only with an entry like this one. Rejected: leaving it and splitting CSS per route first — the records surface already does that (its stylesheet rides its lazy chunk), and per-route CSS for the existing eleven is a designer project, not a prerequisite. The failure mode §8.1 warns about is a budget raised quietly until it constrains nothing; this one is raised once, to its own written basis, with the arithmetic still in the gate. |
| 44 | 2026-10-01 | **F8 records are discovered by an engine, not listed: `server/records/` walks every race in date order over (5 achievements × 6 superlatives × 6 scopes) and emits an event whenever a cell changes hands. It runs in-process, stateless with respect to the database, and is memoised for the season TTL like the directory and teammate-graph queries.** | **Where it runs.** The product has no writes, no cron and no job queue (§7), so a precomputed table is unavailable and was never the right shape: the walk is a pure function of the archive, and a refreshed archive produces a different payload at the next memo expiry with nothing maintained by hand. Measured: SQL ~65 ms (26,093 race rows) + ~13 ms (19,999 qualifying rows from 2003), walk ~100–120 ms after restructuring its state around per-scope slots (it was 520 ms with string-keyed cells), cold request ~0.38 s once an hour, warm 3 ms. Rejected: computing in the client (the input is ~26k rows, megabytes over the wire); a per-request walk (0.2–0.4 s per request against a 50 ms aspiration). **What-if** evaluates a hypothetical with `assess()` — the same function that judged history — against the final state, never mutating it and never replaying the archive; a test asserts what-if equals a replay with the race appended. **Consistency with shipped numbers**: the trap-17 collapse is `collapseRaces`' rule and pole is `pickQualifying`'s, imported; a live test asserts the engine's final win/podium/start counts equal the driver profile's for eight careers. **Windows**: pole 2003+ (qualifying is a hole 1996–2002, trap 23) and fastest lap 2004+ (the 1958–59 island is excluded, trap 24); a claim carries its window only where the window truncates *that scope*, and a `first-since` never does, because its previous occurrence is inside the window. **Significance and threshold** are written down with their rationale in `server/records/significance.ts`; the threshold (12) is pinned by consequences on the live archive — Spa 2026 leads with Antonelli/Ascari, Spain 2016 with Verstappen/Vettel, Portugal 2020 with Hamilton/Schumacher — and by a median of 1–6 shown records over the last 100 races. |
| 45 | 2026-10-01 | **Two achievements the prototype had or the brief named are not in F8 phase 1: `front-row` (withdrawn) and laps led (deferred).** | **Front row**: "grid 1 or 2" is a modern definition — 1950s front rows held three or four cars — and `grid` is the post-penalty slot, not the qualifying result (trap 23), so the cell would be wrong before 1970 and subtly wrong after; it was also the largest source of implied duplicates. **Laps led** needs `lap.position` (1996+), i.e. an aggregate over **627,025 race lap rows**. S-10 would allow it only as a structural bound — a parameterless, memoised per-entry aggregate — and that is buildable, but it would add a whole-`lap` scan to the cold path, change the counting unit from races to laps (a "most" that moves by 50 in one afternoon), and carry a 1996 window on every claim. Deferred until a surface asks for it. Sprints (2021+) likewise. |
| 46 | 2026-10-01 | **"The largest field" is the count of distinct cars — (team, car number) — that took the start, never a count of classification rows.** No surface may claim 55, and none may claim 35. | Measured on the archive: the **most rows** in one race is **55** (1954 Indianapolis 500) and it is not a field — relief drivers shared cars, so those 55 rows are **42 drivers in 33 cars**. The **most cars to start** is **34** (1953 German Grand Prix); every Indianapolis 500 of 1950–60 started 33. **35** matches no correct measure of a field — it is the 1955 Indianapolis 500's driver count, or the row count of a handful of 1950s races. `car_number` alone is not a car either: 8 (race, car number) pairs belong to two teams, which is why the identity is the pair (`DATABASE.md` trap 28). The records engine itself makes no field-size claim; this entry settles the wording for any surface that does. |
| 47 | 2026-12-30 | **The render-blocking CSS budget goes back to 25 KB gzipped.** Reverses #43. Approved by Rishabh | #43 raised it ahead of F8 in case F8 needed the room. F8 shipped and render-blocking CSS never moved from 21.52 KB, because the records stylesheet rides its own lazy chunk. A limit nothing presses on constrains nothing |
| 48 | 2026-12-30 | **A pole is first place on the grid, and race outcomes are corrected in one place: `server/views.ts`.** `v_pole` holds one row per race; the temp view `session_entry` shadows the table and corrects 38 entries. Rishabh: *"it should match whatever f1 says"* | Counting the fastest qualifier put 8 of 21 current drivers off formula1.com's totals (Hamilton 108, not 105) and could not count most poles before 2003 at all (Senna 0 of 65). First place on the grid equals formula1.com's figure for all 21, and for Schumacher, Senna, Vettel and Prost. **Shadowing the table** means a new query cannot forget the correction; the alternative was the same `CASE` in every query that reads it. **formula1.com is the check, not the source:** its terms do not allow its content to be extracted or redistributed and this repository is public, so its totals are test expectations and its tables are not copied |
| 49 | 2026-12-31 | **The records engine judges a race whole, not driver by driver.** Every driver is assessed against the records as they stood before the race; `settle` then keeps what is still true with the whole result in, and drivers who did the same thing together share one event (`sharedWith`, best finisher first) | Each driver used to be committed before the next was read, in alphabetical order. The order decided what was shown at **323 of 1,172** races, a driver was called *level with* a holder who had started the same race and was one ahead again, and only one of two drivers passing a record together was named. The shown list changes at 230 races. Checked by a recount written apart from the engine: 20,609 count and age records, no disagreement. Rejected: a fixed reading order (finishing order), which makes the answer repeatable and still wrong. Costs ~80 ms on the hourly cold walk |
| 50 | 2026-12-31 | **Retirement totals follow formula1.com: races and sprints together.** `totals.sprintDnfs` is published beside `totals.dnfs`, and the driver page adds them. `server/views.ts` corrects four more entries | formula1.com's DNF totals were 1 to 5 above ours for 16 of 21 current drivers. Counting sprints explained 17 of 21 exactly; the rest were single entries, each read on formula1.com: two sprint non-starts recorded as retirements, one classified retirement recorded as a finish, one finish recorded as a retirement. All 21 now match. **Two fields, not one**, because `dnfs` is read beside `starts`, which counts races: a sprint inside it would make the shares on `/compare` wrong |
| 51 | 2026-12-31 | **`totals.mechanicalDnfs` and `accidentDnfs` became `totals.dnfCauses`, and race pace has its own route.** | From 2023 the source codes nearly every retirement as mechanical (`DATABASE.md` trap 31), so the old pair was wrong for every current driver; nothing displayed it. Pace is the only driver figure that reads `lap`, so it is fetched apart and the profile never waits for it. DR-6, DR-7 and DR-8 are grouped in the browser from the `races` already sent. |
| 52 | 2026-12-31 | **`apiGet` asks once more, past the browser's cache, when a response does not match its schema.** | Responses are cached for an hour. After a release that changes one, a returning visitor's copy failed the new schema, the page said it could not be loaded, and *Try again* read the same copy. Seen in Chrome on `/teams/ferrari`. **Rejected:** loosening the schemas, which would let a wrong number through; a version in every URL, which every future change would have to remember. |
| 53 | 2026-12-31 | **The overtaking index is a circuit's own route, and it counts only swaps between two cars at racing speed.** | A rank needs every circuit, so the figure costs 0.6 s once an hour and the page must not wait for it. A plain count of position changes measures pit stops and retirements: it gives Monaco 78 a race, against 6. The index divides each race by its season's average, because passing nearly doubled in 2011 (31 to 59 a race). **Rejected:** excluding pit laps by `pit_stop`, which starts in 2011 and would give two definitions; a raw average per circuit, which marks down every circuit last used before 2011. |
