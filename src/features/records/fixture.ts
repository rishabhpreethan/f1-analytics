import type { RecordEvent, RecordsPayload } from './types';

/**
 * **A fixture made from the archive, not from imagination.** Every holder, date and age below was
 * queried from `data/f1.db` on 2026-10-01 (2026 R10, Spa, 19 July 2026 — Antonelli won from pole,
 * Leclerc second, Verstappen third). The ages were computed from `driver.date_of_birth` and
 * `round.date`, not typed.
 *
 * Two things in it are **not** archive facts and are labelled as such:
 *
 *  - `significance` — the engine's ranking is the engine's. The values here only fix an order.
 *  - the fields `types.ts` marks REQUESTED (`team`, `ageExact`, `name`, `raceNumber`, `grid`) — they
 *    are populated so the surface can be seen in its intended state; the endpoint may not publish
 *    them, and the surface renders without each one.
 *
 * `standing` is empty on purpose: surface 3 is not built in this pass, and an unverified list of
 * all-time records would be exactly the kind of invented fact this file exists to keep out.
 */

const SPA = { ref: 'spa', name: 'Circuit de Spa-Francorchamps' };
const HUNGARORING = { ref: 'hungaroring', name: 'Hungaroring' };
const MERCEDES = { ref: 'mercedes', name: 'Mercedes' };
const ANTONELLI = { ref: 'antonelli', name: 'Andrea Kimi Antonelli', team: MERCEDES };
const ANTONELLI_AT_SPA = { age: 19.9, ageExact: { years: 19, days: 328 } };

export const LATEST_FIXTURE: RecordEvent[] = [
  {
    id: 'first-since:win:nationality-circuit:Italian:spa',
    kind: 'first-since',
    achievement: 'win',
    scope: { kind: 'nationality-circuit', nationality: 'Italian', circuit: SPA },
    holder: ANTONELLI,
    value: {},
    displaced: {
      holder: { ref: 'ascari', name: 'Alberto Ascari', team: { ref: 'ferrari', name: 'Ferrari' } },
      value: {},
      since: '1953-06-21',
      stoodYears: 73.08,
    },
    gapYears: 73,
    coverage: null,
    significance: 0.97,
  },
  {
    id: 'first-since:pole:nationality-circuit:Italian:spa',
    kind: 'first-since',
    achievement: 'pole',
    scope: { kind: 'nationality-circuit', nationality: 'Italian', circuit: SPA },
    holder: ANTONELLI,
    value: {},
    displaced: {
      holder: {
        ref: 'fisichella',
        name: 'Giancarlo Fisichella',
        team: { ref: 'force_india', name: 'Force India' },
      },
      value: {},
      since: '2009-08-30',
      stoodYears: 16.88,
    },
    gapYears: 17,
    coverage: null,
    significance: 0.62,
  },
  {
    id: 'first-since:podium:nationality-circuit:Italian:spa',
    kind: 'first-since',
    achievement: 'podium',
    scope: { kind: 'nationality-circuit', nationality: 'Italian', circuit: SPA },
    holder: ANTONELLI,
    value: {},
    displaced: {
      holder: {
        ref: 'fisichella',
        name: 'Giancarlo Fisichella',
        team: { ref: 'force_india', name: 'Force India' },
      },
      value: {},
      since: '2009-08-30',
      stoodYears: 16.88,
    },
    gapYears: 17,
    coverage: null,
    significance: 0.58,
  },
  {
    id: 'youngest:win:team-circuit:mercedes:spa',
    kind: 'youngest',
    achievement: 'win',
    scope: { kind: 'team-circuit', team: MERCEDES, circuit: SPA },
    holder: ANTONELLI,
    value: ANTONELLI_AT_SPA,
    displaced: {
      holder: { ref: 'hamilton', name: 'Lewis Hamilton', team: MERCEDES },
      value: { age: 30.62, ageExact: { years: 30, days: 228 } },
      since: '2015-08-23',
      stoodYears: 10.9,
    },
    coverage: null,
    significance: 0.41,
  },
  {
    id: 'youngest:podium:circuit:spa',
    kind: 'youngest',
    achievement: 'podium',
    scope: { kind: 'circuit', circuit: SPA },
    holder: ANTONELLI,
    value: ANTONELLI_AT_SPA,
    displaced: {
      holder: {
        ref: 'max_verstappen',
        name: 'Max Verstappen',
        team: { ref: 'red_bull', name: 'Red Bull' },
      },
      value: { age: 20.9, ageExact: { years: 20, days: 330 } },
      since: '2018-08-26',
      stoodYears: 7.9,
    },
    coverage: null,
    significance: 0.38,
  },
  {
    id: 'youngest:win:circuit:spa',
    kind: 'youngest',
    achievement: 'win',
    scope: { kind: 'circuit', circuit: SPA },
    holder: ANTONELLI,
    value: ANTONELLI_AT_SPA,
    displaced: {
      holder: {
        ref: 'leclerc',
        name: 'Charles Leclerc',
        team: { ref: 'ferrari', name: 'Ferrari' },
      },
      value: { age: 21.88, ageExact: { years: 21, days: 320 } },
      since: '2019-09-01',
      stoodYears: 6.88,
    },
    coverage: null,
    significance: 0.36,
  },
  {
    id: 'youngest:pole:circuit:spa',
    kind: 'youngest',
    achievement: 'pole',
    scope: { kind: 'circuit', circuit: SPA },
    holder: ANTONELLI,
    value: ANTONELLI_AT_SPA,
    displaced: {
      holder: {
        ref: 'leclerc',
        name: 'Charles Leclerc',
        team: { ref: 'ferrari', name: 'Ferrari' },
      },
      value: { age: 21.88, ageExact: { years: 21, days: 320 } },
      since: '2019-09-01',
      stoodYears: 6.88,
    },
    coverage: null,
    significance: 0.34,
  },
];

export const RECORDS_FIXTURE: RecordsPayload = {
  asOf: {
    year: 2026,
    round: 10,
    date: '2026-07-19',
    circuit: SPA,
    name: 'Belgian Grand Prix',
    raceNumber: 1159,
  },
  latest: LATEST_FIXTURE,
  atStake: {
    race: {
      year: 2026,
      round: 11,
      date: '2026-07-26',
      circuit: HUNGARORING,
      name: 'Hungarian Grand Prix',
      raceNumber: 1160,
    },
    entries: [],
  },
  standing: [],
  excludedNoBirthDate: 16,
};
