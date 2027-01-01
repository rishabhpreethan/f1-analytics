# Tasks

Rishabh's tracker. **A line moves to Done only when the work is finished _and pushed_.** Nothing else
gets written here — no specs, no findings, no discussion.

Status: `todo` · `doing` · `done`

---

## Now

_Nothing in flight._

## Next

_Nothing queued._

## Waiting on Rishabh

| # | Task | Status |
|---|---|---|
| R2 | Team logos — 7 of 11 sourced; Ferrari, Cadillac, Aston Martin and Racing Bulls have no free file | partial |
| R3 | App icons / favicon (a typographic placeholder ships meanwhile) | todo |

## Blocked on Rishabh

| Item | Why |
|---|---|
| **CR-004 — team logos where brand colours collide** | Needs **R2**. The slot is fully specified: `public/assets/teams/<reference>.svg`, 1:1, ≥64 viewBox, **single monochrome-capable path**. Monochrome is not an aesthetic preference — the colliding case is exactly where colour cannot be trusted, so a full-colour logo would reintroduce the collision inside the mark meant to resolve it. |

---

## Done

| # | Task | Pushed |
|---|---|---|
| 1 | F0 foundation — server, data layer, `/api/meta`, routing, 285 tests | ✅ 2026-08-06 · `471c6a6` |
| 2 | F0 frontend — landing page, CommandDock, theme, GSAP motion | ✅ 2026-08-06 · `471c6a6` |
| 3 | Monochrome theme — accent at the neutral poles, no colour hue | ✅ 2026-08-06 · `471c6a6` |
| 4 | Background rebuilt — dot lattice + pointer lamp, CSS-composited | ✅ 2026-08-06 · `471c6a6` |
| 5 | Dock rail — header clearance, glyph lane, full-height geometry | ✅ 2026-08-06 · `471c6a6` |
| 6 | Coverage chip explains itself — noun, boundary, meter, chevron | ✅ 2026-08-06 · `471c6a6` |
| 7 | F1 design system — entity colour encoding, chart language, chart motion, palette validator, CI, enforced budgets | ✅ 2026-08-07 · `main` |
| 8 | F2 season hub — calendar, standings, championship progression; the chart kit and `entityColor` mounted for the first time | ✅ 2026-08-07 · `main` (`59cd4ac`) |
| 9 | F3 race page — classification (trap-16 shared drives), rank/lap/pit charts on the new d3 chart kit, pace degradation with inferred safety-car bands. **1298 tests** | ✅ 2026-08-08 · `main` (`341d7a5`) |
| 10 | F4/F5/F6 — driver, team and circuit pages (P0 scope). `CareerRibbon` shared across all three; the season/race pages now link driver and team names to them. **1699 tests** | ✅ 2026-08-08 · `main` (`2df6295`) |
| 13 | Deeper driver, team and circuit pages — the ten panels deferred from F4/F5/F6: DR-6..9, CN-5..7, CI-4..6. **2968 tests** | ✅ 2026-12-31 · PRs #11, #12, #13 |
| 14 | Driver/team/circuit index pages — the `/drivers`, `/teams`, `/circuits` list views the sidebar nav needed but never had; F4/F5/F6 built only the individual profile pages. Lists all entities including 63 drivers/9 teams/1 circuit with no race, marked honestly rather than hidden. **1878 tests** | ✅ 2026-08-08 · `main` (`f2a64a8`) |
| 15 | Index pages redesigned — the payloads now carry rankable career figures, and each page opens with a `PopulationBoard`: an achievement ladder whose rungs are filters, beside the decade collapse (313 drivers in the 1950s → 40 in the 2020s). `/circuits` gets a coastline atlas. Championship counts gated structurally — the naive query says 66, the answer is 35. **1997 tests** | ✅ 2026-08-23 · `main` (`d7a3e1b`) |
| 11 | F7 compare — a computed verdict decides what evidence is admissible; the teammate chain where a direct comparison would be a lie; a season lens round by round with the teammate as a dashed shadow of the same colour. Routes code-split, initial JS 225.76 → 162.35 KB. `npm audit` clean. **2366 tests** | ✅ 2026-08-23 · `main` (`cfbbcde`) |
| 12 | Compare — the plain-language charts: result mix (100% stacked, no axis), career-relative arc, places gained, finishing strip. Found and fixed a wrong `gridVsFinish` on every driver page since F4 (trap 27) and three marks that painted a value of zero. Paid for by reclaiming the retired shade-pair tokens. **2475 tests** | ✅ 2026-08-23 · `main` (`a4f3fc3`) |
| 17 | Imagery — 22 driver portraits, 11 car photographs and 7 team marks from Wikimedia Commons under free licences, with a generated credits surface carrying photographer, licence and source. A reproducible sourcing pipeline in `scripts/`. **2573 tests** | ✅ 2026-09-12 · `main` (`2e9071a`) |
| 16 | F8 records — a record engine that discovers records from the data; `/records` shows what the last race changed, what is at stake next, and the 15 records still standing. Race data to the end of 2026 | ✅ 2026-12-30 · `main` (`078cc4a`) |
| 18 | Practice results on the race page, closed until clicked — 2025, 2026 and one weekend of 2023 | ✅ 2026-12-31 · PR #14 |
