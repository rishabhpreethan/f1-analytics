import type { RecordEvent, RecordsPayload } from './types';

/**
 * **The record engine's own output, not a hand-written imitation of it.** Generated on 2026-10-01
 * by running the engineer's `readRecords()` (`server/queries/records.ts`, uncommitted at the
 * time) against `data/f1.db` — 2026 R10, Spa, 19 July 2026 — and pasting the result.
 *
 * Trimmed in one place only: `atStake.entries` keeps each driver's two most significant stakes
 * (36 of 106), so the fixture stays small. Everything else
 * — `latest`, `latestCounts`, `standing` — is complete.
 *
 * It disagrees with the brief in places, and the engine wins: Colapinto's Hungaroring stake is
 * *the first Argentine win since Carlos Reutemann in 1981*, not *the youngest Argentine winner*.
 * A fixture typed from a brief would have shipped the brief's version.
 *
 * `lineageLength` was regenerated from the same July data on 2026-12-30, when the engine stopped
 * counting drivers mid-race; every other field came out identical. `atStake.grid` was added from
 * the same data the same day.
 *
 * Regenerate it, never edit it by hand.
 */

export const RECORDS_FIXTURE: RecordsPayload = {
  asOf: {
    year: 2026,
    round: 10,
    name: 'Belgian Grand Prix',
    date: '2026-07-19',
    circuit: {
      ref: 'spa',
      name: 'Circuit de Spa-Francorchamps',
    },
  },
  latest: [
    {
      id: '2026-10:antonelli:win:first-since:nat=Italian|circuit=spa',
      kind: 'first-since',
      achievement: 'win',
      scope: {
        kind: 'nationality-circuit',
        nationality: 'Italian',
        countryCode: 'ITA',
        circuit: {
          ref: 'spa',
          name: 'Circuit de Spa-Francorchamps',
        },
      },
      race: {
        year: 2026,
        round: 10,
        name: 'Belgian Grand Prix',
        date: '2026-07-19',
        circuit: {
          ref: 'spa',
          name: 'Circuit de Spa-Francorchamps',
        },
      },
      holder: {
        ref: 'antonelli',
        name: 'Andrea Kimi Antonelli',
      },
      team: {
        ref: 'mercedes',
        name: 'Mercedes',
      },
      value: {},
      displaced: {
        holder: {
          ref: 'ascari',
          name: 'Alberto Ascari',
        },
        value: {},
        since: '1953-06-21',
        stoodYears: 73.1,
      },
      coverage: null,
      implies: [
        {
          achievement: 'podium',
          scope: {
            kind: 'nationality-circuit',
            nationality: 'Italian',
            countryCode: 'ITA',
            circuit: {
              ref: 'spa',
              name: 'Circuit de Spa-Francorchamps',
            },
          },
        },
      ],
      significance: 34.8,
      gapYears: 73.1,
      racesWithout: 41,
    },
    {
      id: '2026-10:antonelli:win:youngest:circuit=spa',
      kind: 'youngest',
      achievement: 'win',
      scope: {
        kind: 'circuit',
        circuit: {
          ref: 'spa',
          name: 'Circuit de Spa-Francorchamps',
        },
      },
      race: {
        year: 2026,
        round: 10,
        name: 'Belgian Grand Prix',
        date: '2026-07-19',
        circuit: {
          ref: 'spa',
          name: 'Circuit de Spa-Francorchamps',
        },
      },
      holder: {
        ref: 'antonelli',
        name: 'Andrea Kimi Antonelli',
      },
      team: {
        ref: 'mercedes',
        name: 'Mercedes',
      },
      value: {
        age: 19.899,
        ageParts: {
          years: 19,
          days: 328,
        },
      },
      displaced: {
        holder: {
          ref: 'leclerc',
          name: 'Charles Leclerc',
        },
        value: {
          age: 21.876,
          ageParts: {
            years: 21,
            days: 320,
          },
        },
        since: '2019-09-01',
        stoodYears: 6.9,
      },
      coverage: null,
      implies: [
        {
          achievement: 'podium',
          scope: {
            kind: 'circuit',
            circuit: {
              ref: 'spa',
              name: 'Circuit de Spa-Francorchamps',
            },
          },
        },
        {
          achievement: 'podium',
          scope: {
            kind: 'nationality-circuit',
            nationality: 'Italian',
            countryCode: 'ITA',
            circuit: {
              ref: 'spa',
              name: 'Circuit de Spa-Francorchamps',
            },
          },
        },
        {
          achievement: 'win',
          scope: {
            kind: 'nationality-circuit',
            nationality: 'Italian',
            countryCode: 'ITA',
            circuit: {
              ref: 'spa',
              name: 'Circuit de Spa-Francorchamps',
            },
          },
        },
        {
          achievement: 'win',
          scope: {
            kind: 'team-circuit',
            team: {
              ref: 'mercedes',
              name: 'Mercedes',
            },
            circuit: {
              ref: 'spa',
              name: 'Circuit de Spa-Francorchamps',
            },
          },
        },
        {
          achievement: 'podium',
          scope: {
            kind: 'team-circuit',
            team: {
              ref: 'mercedes',
              name: 'Mercedes',
            },
            circuit: {
              ref: 'spa',
              name: 'Circuit de Spa-Francorchamps',
            },
          },
        },
      ],
      significance: 29.4,
      achievers: 29,
    },
    {
      id: '2026-10:hamilton:start:oldest:nat=British|circuit=spa',
      kind: 'oldest',
      achievement: 'start',
      scope: {
        kind: 'nationality-circuit',
        nationality: 'British',
        countryCode: 'GBR',
        circuit: {
          ref: 'spa',
          name: 'Circuit de Spa-Francorchamps',
        },
      },
      race: {
        year: 2026,
        round: 10,
        name: 'Belgian Grand Prix',
        date: '2026-07-19',
        circuit: {
          ref: 'spa',
          name: 'Circuit de Spa-Francorchamps',
        },
      },
      holder: {
        ref: 'hamilton',
        name: 'Lewis Hamilton',
      },
      team: {
        ref: 'ferrari',
        name: 'Ferrari',
      },
      value: {
        age: 41.529,
        ageParts: {
          years: 41,
          days: 193,
        },
      },
      displaced: {
        holder: {
          ref: 'hill',
          name: 'Graham Hill',
        },
        value: {
          age: 41.307,
          ageParts: {
            years: 41,
            days: 112,
          },
        },
        since: '1967-06-18',
        stoodYears: 59.1,
      },
      coverage: null,
      implies: [],
      significance: 20.4,
      achievers: 57,
    },
    {
      id: '2026-10:arvid_lindblad:start:youngest:nat=British|circuit=spa',
      kind: 'youngest',
      achievement: 'start',
      scope: {
        kind: 'nationality-circuit',
        nationality: 'British',
        countryCode: 'GBR',
        circuit: {
          ref: 'spa',
          name: 'Circuit de Spa-Francorchamps',
        },
      },
      race: {
        year: 2026,
        round: 10,
        name: 'Belgian Grand Prix',
        date: '2026-07-19',
        circuit: {
          ref: 'spa',
          name: 'Circuit de Spa-Francorchamps',
        },
      },
      holder: {
        ref: 'arvid_lindblad',
        name: 'Arvid Lindblad',
      },
      team: {
        ref: 'rb',
        name: 'RB F1 Team',
      },
      value: {
        age: 18.946,
        ageParts: {
          years: 18,
          days: 345,
        },
      },
      displaced: {
        holder: {
          ref: 'norris',
          name: 'Lando Norris',
        },
        value: {
          age: 19.801,
          ageParts: {
            years: 19,
            days: 292,
          },
        },
        since: '2019-09-01',
        stoodYears: 6.9,
      },
      coverage: null,
      implies: [],
      significance: 17.4,
      achievers: 58,
    },
    {
      id: '2026-10:antonelli:pole:first-since:nat=Italian|circuit=spa',
      kind: 'first-since',
      achievement: 'pole',
      scope: {
        kind: 'nationality-circuit',
        nationality: 'Italian',
        countryCode: 'ITA',
        circuit: {
          ref: 'spa',
          name: 'Circuit de Spa-Francorchamps',
        },
      },
      race: {
        year: 2026,
        round: 10,
        name: 'Belgian Grand Prix',
        date: '2026-07-19',
        circuit: {
          ref: 'spa',
          name: 'Circuit de Spa-Francorchamps',
        },
      },
      holder: {
        ref: 'antonelli',
        name: 'Andrea Kimi Antonelli',
      },
      team: {
        ref: 'mercedes',
        name: 'Mercedes',
      },
      value: {},
      displaced: {
        holder: {
          ref: 'fisichella',
          name: 'Giancarlo Fisichella',
        },
        value: {},
        since: '2009-08-30',
        stoodYears: 16.9,
      },
      coverage: null,
      implies: [],
      significance: 14.5,
      gapYears: 16.9,
      racesWithout: 6,
    },
    {
      id: '2026-10:antonelli:pole:youngest:circuit=spa',
      kind: 'youngest',
      achievement: 'pole',
      scope: {
        kind: 'circuit',
        circuit: {
          ref: 'spa',
          name: 'Circuit de Spa-Francorchamps',
        },
      },
      race: {
        year: 2026,
        round: 10,
        name: 'Belgian Grand Prix',
        date: '2026-07-19',
        circuit: {
          ref: 'spa',
          name: 'Circuit de Spa-Francorchamps',
        },
      },
      holder: {
        ref: 'antonelli',
        name: 'Andrea Kimi Antonelli',
      },
      team: {
        ref: 'mercedes',
        name: 'Mercedes',
      },
      value: {
        age: 19.899,
        ageParts: {
          years: 19,
          days: 328,
        },
      },
      displaced: {
        holder: {
          ref: 'leclerc',
          name: 'Charles Leclerc',
        },
        value: {
          age: 21.876,
          ageParts: {
            years: 21,
            days: 320,
          },
        },
        since: '2019-09-01',
        stoodYears: 6.9,
      },
      coverage: {
        since: 2003,
        note: 'qualifying records are complete from 2003',
      },
      implies: [
        {
          achievement: 'pole',
          scope: {
            kind: 'nationality-circuit',
            nationality: 'Italian',
            countryCode: 'ITA',
            circuit: {
              ref: 'spa',
              name: 'Circuit de Spa-Francorchamps',
            },
          },
        },
        {
          achievement: 'pole',
          scope: {
            kind: 'team-circuit',
            team: {
              ref: 'mercedes',
              name: 'Mercedes',
            },
            circuit: {
              ref: 'spa',
              name: 'Circuit de Spa-Francorchamps',
            },
          },
        },
      ],
      significance: 14.5,
      achievers: 12,
    },
  ],
  latestCounts: {
    raw: 31,
    distinct: 23,
    shown: 6,
  },
  threshold: 12,
  atStake: {
    race: {
      year: 2026,
      round: 11,
      name: 'Hungarian Grand Prix',
      date: '2026-07-26',
      circuit: {
        ref: 'hungaroring',
        name: 'Hungaroring',
      },
    },
    grid: [
      {
        driver: { ref: 'antonelli', name: 'Andrea Kimi Antonelli' },
        team: { ref: 'mercedes', name: 'Mercedes' },
      },
      {
        driver: { ref: 'leclerc', name: 'Charles Leclerc' },
        team: { ref: 'ferrari', name: 'Ferrari' },
      },
      {
        driver: { ref: 'max_verstappen', name: 'Max Verstappen' },
        team: { ref: 'red_bull', name: 'Red Bull' },
      },
      {
        driver: { ref: 'hamilton', name: 'Lewis Hamilton' },
        team: { ref: 'ferrari', name: 'Ferrari' },
      },
      {
        driver: { ref: 'piastri', name: 'Oscar Piastri' },
        team: { ref: 'mclaren', name: 'McLaren' },
      },
      {
        driver: { ref: 'hadjar', name: 'Isack Hadjar' },
        team: { ref: 'red_bull', name: 'Red Bull' },
      },
      {
        driver: { ref: 'norris', name: 'Lando Norris' },
        team: { ref: 'mclaren', name: 'McLaren' },
      },
      {
        driver: { ref: 'bortoleto', name: 'Gabriel Bortoleto' },
        team: { ref: 'audi', name: 'Audi' },
      },
      {
        driver: { ref: 'arvid_lindblad', name: 'Arvid Lindblad' },
        team: { ref: 'rb', name: 'RB F1 Team' },
      },
      {
        driver: { ref: 'colapinto', name: 'Franco Colapinto' },
        team: { ref: 'alpine', name: 'Alpine F1 Team' },
      },
      {
        driver: { ref: 'gasly', name: 'Pierre Gasly' },
        team: { ref: 'alpine', name: 'Alpine F1 Team' },
      },
      { driver: { ref: 'lawson', name: 'Liam Lawson' }, team: { ref: 'rb', name: 'RB F1 Team' } },
      {
        driver: { ref: 'hulkenberg', name: 'Nico Hülkenberg' },
        team: { ref: 'audi', name: 'Audi' },
      },
      {
        driver: { ref: 'bearman', name: 'Oliver Bearman' },
        team: { ref: 'haas', name: 'Haas F1 Team' },
      },
      {
        driver: { ref: 'albon', name: 'Alexander Albon' },
        team: { ref: 'williams', name: 'Williams' },
      },
      {
        driver: { ref: 'sainz', name: 'Carlos Sainz' },
        team: { ref: 'williams', name: 'Williams' },
      },
      {
        driver: { ref: 'ocon', name: 'Esteban Ocon' },
        team: { ref: 'haas', name: 'Haas F1 Team' },
      },
      {
        driver: { ref: 'bottas', name: 'Valtteri Bottas' },
        team: { ref: 'cadillac', name: 'Cadillac F1 Team' },
      },
      {
        driver: { ref: 'alonso', name: 'Fernando Alonso' },
        team: { ref: 'aston_martin', name: 'Aston Martin' },
      },
      {
        driver: { ref: 'stroll', name: 'Lance Stroll' },
        team: { ref: 'aston_martin', name: 'Aston Martin' },
      },
      {
        driver: { ref: 'perez', name: 'Sergio Pérez' },
        team: { ref: 'cadillac', name: 'Cadillac F1 Team' },
      },
      {
        driver: { ref: 'russell', name: 'George Russell' },
        team: { ref: 'mercedes', name: 'Mercedes' },
      },
    ],
    entries: [
      {
        driver: {
          ref: 'albon',
          name: 'Alexander Albon',
        },
        outcome: 'win',
        record: {
          id: '2026-11:albon:win:first-ever:nat=Thai',
          kind: 'first-ever',
          achievement: 'win',
          scope: {
            kind: 'nationality',
            nationality: 'Thai',
            countryCode: 'THA',
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'albon',
            name: 'Alexander Albon',
          },
          team: {
            ref: 'williams',
            name: 'Williams',
          },
          value: {},
          displaced: null,
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'nationality-circuit',
                nationality: 'Thai',
                countryCode: 'THA',
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 55,
          racesWithout: 156,
        },
      },
      {
        driver: {
          ref: 'alonso',
          name: 'Fernando Alonso',
        },
        outcome: 'win',
        record: {
          id: '2026-11:alonso:win:first-ever:team=aston_martin',
          kind: 'first-ever',
          achievement: 'win',
          scope: {
            kind: 'team',
            team: {
              ref: 'aston_martin',
              name: 'Aston Martin',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'alonso',
            name: 'Fernando Alonso',
          },
          team: {
            ref: 'aston_martin',
            name: 'Aston Martin',
          },
          value: {},
          displaced: null,
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'team-circuit',
                team: {
                  ref: 'aston_martin',
                  name: 'Aston Martin',
                },
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 50,
          racesWithout: 129,
        },
      },
      {
        driver: {
          ref: 'bearman',
          name: 'Oliver Bearman',
        },
        outcome: 'win',
        record: {
          id: '2026-11:bearman:win:first-ever:team=haas',
          kind: 'first-ever',
          achievement: 'win',
          scope: {
            kind: 'team',
            team: {
              ref: 'haas',
              name: 'Haas F1 Team',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'bearman',
            name: 'Oliver Bearman',
          },
          team: {
            ref: 'haas',
            name: 'Haas F1 Team',
          },
          value: {},
          displaced: null,
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'team-circuit',
                team: {
                  ref: 'haas',
                  name: 'Haas F1 Team',
                },
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 50,
          racesWithout: 224,
        },
      },
      {
        driver: {
          ref: 'ocon',
          name: 'Esteban Ocon',
        },
        outcome: 'win',
        record: {
          id: '2026-11:ocon:win:first-ever:team=haas',
          kind: 'first-ever',
          achievement: 'win',
          scope: {
            kind: 'team',
            team: {
              ref: 'haas',
              name: 'Haas F1 Team',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'ocon',
            name: 'Esteban Ocon',
          },
          team: {
            ref: 'haas',
            name: 'Haas F1 Team',
          },
          value: {},
          displaced: null,
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'team-circuit',
                team: {
                  ref: 'haas',
                  name: 'Haas F1 Team',
                },
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 50,
          racesWithout: 224,
        },
      },
      {
        driver: {
          ref: 'stroll',
          name: 'Lance Stroll',
        },
        outcome: 'win',
        record: {
          id: '2026-11:stroll:win:first-ever:team=aston_martin',
          kind: 'first-ever',
          achievement: 'win',
          scope: {
            kind: 'team',
            team: {
              ref: 'aston_martin',
              name: 'Aston Martin',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'stroll',
            name: 'Lance Stroll',
          },
          team: {
            ref: 'aston_martin',
            name: 'Aston Martin',
          },
          value: {},
          displaced: null,
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'team-circuit',
                team: {
                  ref: 'aston_martin',
                  name: 'Aston Martin',
                },
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 50,
          racesWithout: 129,
        },
      },
      {
        driver: {
          ref: 'colapinto',
          name: 'Franco Colapinto',
        },
        outcome: 'win',
        record: {
          id: '2026-11:colapinto:win:first-since:nat=Argentine',
          kind: 'first-since',
          achievement: 'win',
          scope: {
            kind: 'nationality',
            nationality: 'Argentine',
            countryCode: 'ARG',
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'colapinto',
            name: 'Franco Colapinto',
          },
          team: {
            ref: 'alpine',
            name: 'Alpine F1 Team',
          },
          value: {},
          displaced: {
            holder: {
              ref: 'reutemann',
              name: 'Carlos Reutemann',
            },
            value: {},
            since: '1981-05-17',
            stoodYears: 45.2,
          },
          coverage: null,
          implies: [],
          significance: 49.5,
          gapYears: 45.2,
          racesWithout: 97,
        },
      },
      {
        driver: {
          ref: 'lawson',
          name: 'Liam Lawson',
        },
        outcome: 'win',
        record: {
          id: '2026-11:lawson:win:first-since:nat=New Zealander',
          kind: 'first-since',
          achievement: 'win',
          scope: {
            kind: 'nationality',
            nationality: 'New Zealander',
            countryCode: 'NZL',
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'lawson',
            name: 'Liam Lawson',
          },
          team: {
            ref: 'rb',
            name: 'RB F1 Team',
          },
          value: {},
          displaced: {
            holder: {
              ref: 'hulme',
              name: 'Denny Hulme',
            },
            value: {},
            since: '1974-01-13',
            stoodYears: 52.5,
          },
          coverage: null,
          implies: [],
          significance: 49.5,
          gapYears: 52.5,
          racesWithout: 97,
        },
      },
      {
        driver: {
          ref: 'alonso',
          name: 'Fernando Alonso',
        },
        outcome: 'pole',
        record: {
          id: '2026-11:alonso:pole:oldest:all',
          kind: 'oldest',
          achievement: 'pole',
          scope: {
            kind: 'all-time',
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'alonso',
            name: 'Fernando Alonso',
          },
          team: {
            ref: 'aston_martin',
            name: 'Aston Martin',
          },
          value: {
            age: 44.992,
            ageParts: {
              years: 44,
              days: 362,
            },
          },
          displaced: {
            holder: {
              ref: 'michael_schumacher',
              name: 'Michael Schumacher',
            },
            value: {
              age: 43.396,
              ageParts: {
                years: 43,
                days: 145,
              },
            },
            since: '2003-03-09',
            stoodYears: 23.4,
          },
          coverage: {
            since: 2003,
            note: 'qualifying records are complete from 2003',
          },
          implies: [
            {
              achievement: 'pole',
              scope: {
                kind: 'circuit',
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 45.2,
          achievers: 29,
        },
      },
      {
        driver: {
          ref: 'stroll',
          name: 'Lance Stroll',
        },
        outcome: 'win',
        record: {
          id: '2026-11:stroll:win:first-since:nat=Canadian',
          kind: 'first-since',
          achievement: 'win',
          scope: {
            kind: 'nationality',
            nationality: 'Canadian',
            countryCode: 'CAN',
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'stroll',
            name: 'Lance Stroll',
          },
          team: {
            ref: 'aston_martin',
            name: 'Aston Martin',
          },
          value: {},
          displaced: {
            holder: {
              ref: 'villeneuve',
              name: 'Jacques Villeneuve',
            },
            value: {},
            since: '1997-09-28',
            stoodYears: 28.8,
          },
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'nationality-circuit',
                nationality: 'Canadian',
                countryCode: 'CAN',
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 45.2,
          gapYears: 28.8,
          racesWithout: 333,
        },
      },
      {
        driver: {
          ref: 'arvid_lindblad',
          name: 'Arvid Lindblad',
        },
        outcome: 'win',
        record: {
          id: '2026-11:arvid_lindblad:win:first-ever:team=rb',
          kind: 'first-ever',
          achievement: 'win',
          scope: {
            kind: 'team',
            team: {
              ref: 'rb',
              name: 'RB F1 Team',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'arvid_lindblad',
            name: 'Arvid Lindblad',
          },
          team: {
            ref: 'rb',
            name: 'RB F1 Team',
          },
          value: {},
          displaced: null,
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'team-circuit',
                team: {
                  ref: 'rb',
                  name: 'RB F1 Team',
                },
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 44.2,
          racesWithout: 58,
        },
      },
      {
        driver: {
          ref: 'lawson',
          name: 'Liam Lawson',
        },
        outcome: 'win',
        record: {
          id: '2026-11:lawson:win:first-ever:team=rb',
          kind: 'first-ever',
          achievement: 'win',
          scope: {
            kind: 'team',
            team: {
              ref: 'rb',
              name: 'RB F1 Team',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'lawson',
            name: 'Liam Lawson',
          },
          team: {
            ref: 'rb',
            name: 'RB F1 Team',
          },
          value: {},
          displaced: null,
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'team-circuit',
                team: {
                  ref: 'rb',
                  name: 'RB F1 Team',
                },
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 44.2,
          racesWithout: 58,
        },
      },
      {
        driver: {
          ref: 'arvid_lindblad',
          name: 'Arvid Lindblad',
        },
        outcome: 'win',
        record: {
          id: '2026-11:arvid_lindblad:win:youngest:nat=British',
          kind: 'youngest',
          achievement: 'win',
          scope: {
            kind: 'nationality',
            nationality: 'British',
            countryCode: 'GBR',
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'arvid_lindblad',
            name: 'Arvid Lindblad',
          },
          team: {
            ref: 'rb',
            name: 'RB F1 Team',
          },
          value: {
            age: 18.965,
            ageParts: {
              years: 18,
              days: 352,
            },
          },
          displaced: {
            holder: {
              ref: 'hamilton',
              name: 'Lewis Hamilton',
            },
            value: {
              age: 22.421,
              ageParts: {
                years: 22,
                days: 154,
              },
            },
            since: '2007-06-10',
            stoodYears: 19.1,
          },
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'nationality-circuit',
                nationality: 'British',
                countryCode: 'GBR',
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 43.4,
          achievers: 21,
        },
      },
      {
        driver: {
          ref: 'bearman',
          name: 'Oliver Bearman',
        },
        outcome: 'win',
        record: {
          id: '2026-11:bearman:win:youngest:nat=British',
          kind: 'youngest',
          achievement: 'win',
          scope: {
            kind: 'nationality',
            nationality: 'British',
            countryCode: 'GBR',
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'bearman',
            name: 'Oliver Bearman',
          },
          team: {
            ref: 'haas',
            name: 'Haas F1 Team',
          },
          value: {
            age: 21.216,
            ageParts: {
              years: 21,
              days: 79,
            },
          },
          displaced: {
            holder: {
              ref: 'hamilton',
              name: 'Lewis Hamilton',
            },
            value: {
              age: 22.421,
              ageParts: {
                years: 22,
                days: 154,
              },
            },
            since: '2007-06-10',
            stoodYears: 19.1,
          },
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'nationality-circuit',
                nationality: 'British',
                countryCode: 'GBR',
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 43.4,
          achievers: 21,
        },
      },
      {
        driver: {
          ref: 'colapinto',
          name: 'Franco Colapinto',
        },
        outcome: 'pole',
        record: {
          id: '2026-11:colapinto:pole:first-ever:team=alpine',
          kind: 'first-ever',
          achievement: 'pole',
          scope: {
            kind: 'team',
            team: {
              ref: 'alpine',
              name: 'Alpine F1 Team',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'colapinto',
            name: 'Franco Colapinto',
          },
          team: {
            ref: 'alpine',
            name: 'Alpine F1 Team',
          },
          value: {},
          displaced: null,
          coverage: null,
          implies: [
            {
              achievement: 'pole',
              scope: {
                kind: 'team-circuit',
                team: {
                  ref: 'alpine',
                  name: 'Alpine F1 Team',
                },
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 40,
          racesWithout: 124,
        },
      },
      {
        driver: {
          ref: 'gasly',
          name: 'Pierre Gasly',
        },
        outcome: 'pole',
        record: {
          id: '2026-11:gasly:pole:first-ever:team=alpine',
          kind: 'first-ever',
          achievement: 'pole',
          scope: {
            kind: 'team',
            team: {
              ref: 'alpine',
              name: 'Alpine F1 Team',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'gasly',
            name: 'Pierre Gasly',
          },
          team: {
            ref: 'alpine',
            name: 'Alpine F1 Team',
          },
          value: {},
          displaced: null,
          coverage: null,
          implies: [
            {
              achievement: 'pole',
              scope: {
                kind: 'team-circuit',
                team: {
                  ref: 'alpine',
                  name: 'Alpine F1 Team',
                },
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 40,
          racesWithout: 124,
        },
      },
      {
        driver: {
          ref: 'bortoleto',
          name: 'Gabriel Bortoleto',
        },
        outcome: 'win',
        record: {
          id: '2026-11:bortoleto:win:first-since:nat=Brazilian',
          kind: 'first-since',
          achievement: 'win',
          scope: {
            kind: 'nationality',
            nationality: 'Brazilian',
            countryCode: 'BRA',
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'bortoleto',
            name: 'Gabriel Bortoleto',
          },
          team: {
            ref: 'audi',
            name: 'Audi',
          },
          value: {},
          displaced: {
            holder: {
              ref: 'barrichello',
              name: 'Rubens Barrichello',
            },
            value: {},
            since: '2009-09-13',
            stoodYears: 16.9,
          },
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'nationality-circuit',
                nationality: 'Brazilian',
                countryCode: 'BRA',
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 38.5,
          gapYears: 16.9,
          racesWithout: 194,
        },
      },
      {
        driver: {
          ref: 'antonelli',
          name: 'Andrea Kimi Antonelli',
        },
        outcome: 'win',
        record: {
          id: '2026-11:antonelli:win:youngest:circuit=hungaroring',
          kind: 'youngest',
          achievement: 'win',
          scope: {
            kind: 'circuit',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'antonelli',
            name: 'Andrea Kimi Antonelli',
          },
          team: {
            ref: 'mercedes',
            name: 'Mercedes',
          },
          value: {
            age: 19.918,
            ageParts: {
              years: 19,
              days: 335,
            },
          },
          displaced: {
            holder: {
              ref: 'alonso',
              name: 'Fernando Alonso',
            },
            value: {
              age: 22.07,
              ageParts: {
                years: 22,
                days: 26,
              },
            },
            since: '2003-08-24',
            stoodYears: 22.9,
          },
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'team-circuit',
                team: {
                  ref: 'mercedes',
                  name: 'Mercedes',
                },
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 37.1,
          achievers: 21,
        },
      },
      {
        driver: {
          ref: 'bortoleto',
          name: 'Gabriel Bortoleto',
        },
        outcome: 'win',
        record: {
          id: '2026-11:bortoleto:win:youngest:circuit=hungaroring',
          kind: 'youngest',
          achievement: 'win',
          scope: {
            kind: 'circuit',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'bortoleto',
            name: 'Gabriel Bortoleto',
          },
          team: {
            ref: 'audi',
            name: 'Audi',
          },
          value: {
            age: 21.78,
            ageParts: {
              years: 21,
              days: 285,
            },
          },
          displaced: {
            holder: {
              ref: 'alonso',
              name: 'Fernando Alonso',
            },
            value: {
              age: 22.07,
              ageParts: {
                years: 22,
                days: 26,
              },
            },
            since: '2003-08-24',
            stoodYears: 22.9,
          },
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'nationality-circuit',
                nationality: 'Brazilian',
                countryCode: 'BRA',
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 37.1,
          achievers: 21,
        },
      },
      {
        driver: {
          ref: 'hadjar',
          name: 'Isack Hadjar',
        },
        outcome: 'win',
        record: {
          id: '2026-11:hadjar:win:youngest:circuit=hungaroring',
          kind: 'youngest',
          achievement: 'win',
          scope: {
            kind: 'circuit',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'hadjar',
            name: 'Isack Hadjar',
          },
          team: {
            ref: 'red_bull',
            name: 'Red Bull',
          },
          value: {
            age: 21.824,
            ageParts: {
              years: 21,
              days: 301,
            },
          },
          displaced: {
            holder: {
              ref: 'alonso',
              name: 'Fernando Alonso',
            },
            value: {
              age: 22.07,
              ageParts: {
                years: 22,
                days: 26,
              },
            },
            since: '2003-08-24',
            stoodYears: 22.9,
          },
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'nationality-circuit',
                nationality: 'French',
                countryCode: 'FRA',
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
            {
              achievement: 'win',
              scope: {
                kind: 'team-circuit',
                team: {
                  ref: 'red_bull',
                  name: 'Red Bull',
                },
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 37.1,
          achievers: 21,
        },
      },
      {
        driver: {
          ref: 'albon',
          name: 'Alexander Albon',
        },
        outcome: 'win',
        record: {
          id: '2026-11:albon:win:first-since:team=williams',
          kind: 'first-since',
          achievement: 'win',
          scope: {
            kind: 'team',
            team: {
              ref: 'williams',
              name: 'Williams',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'albon',
            name: 'Alexander Albon',
          },
          team: {
            ref: 'williams',
            name: 'Williams',
          },
          value: {},
          displaced: {
            holder: {
              ref: 'maldonado',
              name: 'Pastor Maldonado',
            },
            value: {},
            since: '2012-05-13',
            stoodYears: 14.2,
          },
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'team-circuit',
                team: {
                  ref: 'williams',
                  name: 'Williams',
                },
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 33,
          gapYears: 14.2,
          racesWithout: 296,
        },
      },
      {
        driver: {
          ref: 'sainz',
          name: 'Carlos Sainz',
        },
        outcome: 'win',
        record: {
          id: '2026-11:sainz:win:first-since:team=williams',
          kind: 'first-since',
          achievement: 'win',
          scope: {
            kind: 'team',
            team: {
              ref: 'williams',
              name: 'Williams',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'sainz',
            name: 'Carlos Sainz',
          },
          team: {
            ref: 'williams',
            name: 'Williams',
          },
          value: {},
          displaced: {
            holder: {
              ref: 'maldonado',
              name: 'Pastor Maldonado',
            },
            value: {},
            since: '2012-05-13',
            stoodYears: 14.2,
          },
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'team-circuit',
                team: {
                  ref: 'williams',
                  name: 'Williams',
                },
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 33,
          gapYears: 14.2,
          racesWithout: 296,
        },
      },
      {
        driver: {
          ref: 'ocon',
          name: 'Esteban Ocon',
        },
        outcome: 'podium',
        record: {
          id: '2026-11:ocon:podium:first-ever:team=haas',
          kind: 'first-ever',
          achievement: 'podium',
          scope: {
            kind: 'team',
            team: {
              ref: 'haas',
              name: 'Haas F1 Team',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'ocon',
            name: 'Esteban Ocon',
          },
          team: {
            ref: 'haas',
            name: 'Haas F1 Team',
          },
          value: {},
          displaced: null,
          coverage: null,
          implies: [
            {
              achievement: 'podium',
              scope: {
                kind: 'team-circuit',
                team: {
                  ref: 'haas',
                  name: 'Haas F1 Team',
                },
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 32.5,
          racesWithout: 224,
        },
      },
      {
        driver: {
          ref: 'bottas',
          name: 'Valtteri Bottas',
        },
        outcome: 'win',
        record: {
          id: '2026-11:bottas:win:oldest:circuit=hungaroring',
          kind: 'oldest',
          achievement: 'win',
          scope: {
            kind: 'circuit',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'bottas',
            name: 'Valtteri Bottas',
          },
          team: {
            ref: 'cadillac',
            name: 'Cadillac F1 Team',
          },
          value: {
            age: 36.91,
            ageParts: {
              years: 36,
              days: 332,
            },
          },
          displaced: {
            holder: {
              ref: 'mansell',
              name: 'Nigel Mansell',
            },
            value: {
              age: 36.014,
              ageParts: {
                years: 36,
                days: 5,
              },
            },
            since: '1989-08-13',
            stoodYears: 37,
          },
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'nationality-circuit',
                nationality: 'Finnish',
                countryCode: 'FIN',
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 32.1,
          achievers: 21,
        },
      },
      {
        driver: {
          ref: 'hulkenberg',
          name: 'Nico Hülkenberg',
        },
        outcome: 'win',
        record: {
          id: '2026-11:hulkenberg:win:oldest:circuit=hungaroring',
          kind: 'oldest',
          achievement: 'win',
          scope: {
            kind: 'circuit',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'hulkenberg',
            name: 'Nico Hülkenberg',
          },
          team: {
            ref: 'audi',
            name: 'Audi',
          },
          value: {
            age: 38.936,
            ageParts: {
              years: 38,
              days: 341,
            },
          },
          displaced: {
            holder: {
              ref: 'mansell',
              name: 'Nigel Mansell',
            },
            value: {
              age: 36.014,
              ageParts: {
                years: 36,
                days: 5,
              },
            },
            since: '1989-08-13',
            stoodYears: 37,
          },
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'nationality-circuit',
                nationality: 'German',
                countryCode: 'DEU',
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 32.1,
          achievers: 21,
        },
      },
      {
        driver: {
          ref: 'perez',
          name: 'Sergio Pérez',
        },
        outcome: 'win',
        record: {
          id: '2026-11:perez:win:oldest:circuit=hungaroring',
          kind: 'oldest',
          achievement: 'win',
          scope: {
            kind: 'circuit',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'perez',
            name: 'Sergio Pérez',
          },
          team: {
            ref: 'cadillac',
            name: 'Cadillac F1 Team',
          },
          value: {
            age: 36.496,
            ageParts: {
              years: 36,
              days: 181,
            },
          },
          displaced: {
            holder: {
              ref: 'mansell',
              name: 'Nigel Mansell',
            },
            value: {
              age: 36.014,
              ageParts: {
                years: 36,
                days: 5,
              },
            },
            since: '1989-08-13',
            stoodYears: 37,
          },
          coverage: null,
          implies: [],
          significance: 32.1,
          achievers: 21,
        },
      },
      {
        driver: {
          ref: 'hamilton',
          name: 'Lewis Hamilton',
        },
        outcome: 'win',
        record: {
          id: '2026-11:hamilton:win:oldest:circuit=hungaroring',
          kind: 'oldest',
          achievement: 'win',
          scope: {
            kind: 'circuit',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'hamilton',
            name: 'Lewis Hamilton',
          },
          team: {
            ref: 'ferrari',
            name: 'Ferrari',
          },
          value: {
            age: 41.548,
            ageParts: {
              years: 41,
              days: 200,
            },
          },
          displaced: {
            holder: {
              ref: 'mansell',
              name: 'Nigel Mansell',
            },
            value: {
              age: 36.014,
              ageParts: {
                years: 36,
                days: 5,
              },
            },
            since: '1989-08-13',
            stoodYears: 37,
          },
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'nationality-circuit',
                nationality: 'British',
                countryCode: 'GBR',
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
            {
              achievement: 'win',
              scope: {
                kind: 'team-circuit',
                team: {
                  ref: 'ferrari',
                  name: 'Ferrari',
                },
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 31.8,
          achievers: 20,
        },
      },
      {
        driver: {
          ref: 'hulkenberg',
          name: 'Nico Hülkenberg',
        },
        outcome: 'win',
        record: {
          id: '2026-11:hulkenberg:win:oldest:nat=German',
          kind: 'oldest',
          achievement: 'win',
          scope: {
            kind: 'nationality',
            nationality: 'German',
            countryCode: 'DEU',
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'hulkenberg',
            name: 'Nico Hülkenberg',
          },
          team: {
            ref: 'audi',
            name: 'Audi',
          },
          value: {
            age: 38.936,
            ageParts: {
              years: 38,
              days: 341,
            },
          },
          displaced: {
            holder: {
              ref: 'michael_schumacher',
              name: 'Michael Schumacher',
            },
            value: {
              age: 37.742,
              ageParts: {
                years: 37,
                days: 271,
              },
            },
            since: '2002-03-31',
            stoodYears: 24.3,
          },
          coverage: null,
          implies: [],
          significance: 30,
          achievers: 7,
        },
      },
      {
        driver: {
          ref: 'antonelli',
          name: 'Andrea Kimi Antonelli',
        },
        outcome: 'win',
        record: {
          id: '2026-11:antonelli:win:first-ever:nat=Italian|circuit=hungaroring',
          kind: 'first-ever',
          achievement: 'win',
          scope: {
            kind: 'nationality-circuit',
            nationality: 'Italian',
            countryCode: 'ITA',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'antonelli',
            name: 'Andrea Kimi Antonelli',
          },
          team: {
            ref: 'mercedes',
            name: 'Mercedes',
          },
          value: {},
          displaced: null,
          coverage: null,
          implies: [],
          significance: 29.8,
          racesWithout: 30,
        },
      },
      {
        driver: {
          ref: 'hadjar',
          name: 'Isack Hadjar',
        },
        outcome: 'win',
        record: {
          id: '2026-11:hadjar:win:youngest:nat=French',
          kind: 'youngest',
          achievement: 'win',
          scope: {
            kind: 'nationality',
            nationality: 'French',
            countryCode: 'FRA',
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'hadjar',
            name: 'Isack Hadjar',
          },
          team: {
            ref: 'red_bull',
            name: 'Red Bull',
          },
          value: {
            age: 21.824,
            ageParts: {
              years: 21,
              days: 301,
            },
          },
          displaced: {
            holder: {
              ref: 'gasly',
              name: 'Pierre Gasly',
            },
            value: {
              age: 24.581,
              ageParts: {
                years: 24,
                days: 212,
              },
            },
            since: '2020-09-06',
            stoodYears: 5.9,
          },
          coverage: null,
          implies: [],
          significance: 29.3,
          achievers: 14,
        },
      },
      {
        driver: {
          ref: 'sainz',
          name: 'Carlos Sainz',
        },
        outcome: 'win',
        record: {
          id: '2026-11:sainz:win:first-since:nat=Spanish|circuit=hungaroring',
          kind: 'first-since',
          achievement: 'win',
          scope: {
            kind: 'nationality-circuit',
            nationality: 'Spanish',
            countryCode: 'ESP',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'sainz',
            name: 'Carlos Sainz',
          },
          team: {
            ref: 'williams',
            name: 'Williams',
          },
          value: {},
          displaced: {
            holder: {
              ref: 'alonso',
              name: 'Fernando Alonso',
            },
            value: {},
            since: '2003-08-24',
            stoodYears: 22.9,
          },
          coverage: null,
          implies: [],
          significance: 26.4,
          gapYears: 22.9,
          racesWithout: 22,
        },
      },
      {
        driver: {
          ref: 'bottas',
          name: 'Valtteri Bottas',
        },
        outcome: 'win',
        record: {
          id: '2026-11:bottas:win:first-ever:team=cadillac',
          kind: 'first-ever',
          achievement: 'win',
          scope: {
            kind: 'team',
            team: {
              ref: 'cadillac',
              name: 'Cadillac F1 Team',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'bottas',
            name: 'Valtteri Bottas',
          },
          team: {
            ref: 'cadillac',
            name: 'Cadillac F1 Team',
          },
          value: {},
          displaced: null,
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'team-circuit',
                team: {
                  ref: 'cadillac',
                  name: 'Cadillac F1 Team',
                },
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 26,
          racesWithout: 10,
        },
      },
      {
        driver: {
          ref: 'perez',
          name: 'Sergio Pérez',
        },
        outcome: 'win',
        record: {
          id: '2026-11:perez:win:first-ever:team=cadillac',
          kind: 'first-ever',
          achievement: 'win',
          scope: {
            kind: 'team',
            team: {
              ref: 'cadillac',
              name: 'Cadillac F1 Team',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'perez',
            name: 'Sergio Pérez',
          },
          team: {
            ref: 'cadillac',
            name: 'Cadillac F1 Team',
          },
          value: {},
          displaced: null,
          coverage: null,
          implies: [
            {
              achievement: 'win',
              scope: {
                kind: 'team-circuit',
                team: {
                  ref: 'cadillac',
                  name: 'Cadillac F1 Team',
                },
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 26,
          racesWithout: 10,
        },
      },
      {
        driver: {
          ref: 'gasly',
          name: 'Pierre Gasly',
        },
        outcome: 'pole',
        record: {
          id: '2026-11:gasly:pole:first-ever:nat=French',
          kind: 'first-ever',
          achievement: 'pole',
          scope: {
            kind: 'nationality',
            nationality: 'French',
            countryCode: 'FRA',
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'gasly',
            name: 'Pierre Gasly',
          },
          team: {
            ref: 'alpine',
            name: 'Alpine F1 Team',
          },
          value: {},
          displaced: null,
          coverage: {
            since: 2003,
            note: 'qualifying records are complete from 2003',
          },
          implies: [
            {
              achievement: 'pole',
              scope: {
                kind: 'nationality-circuit',
                nationality: 'French',
                countryCode: 'FRA',
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 22,
          racesWithout: 375,
        },
      },
      {
        driver: {
          ref: 'leclerc',
          name: 'Charles Leclerc',
        },
        outcome: 'win',
        record: {
          id: '2026-11:leclerc:win:first-ever:nat=Monegasque|circuit=hungaroring',
          kind: 'first-ever',
          achievement: 'win',
          scope: {
            kind: 'nationality-circuit',
            nationality: 'Monegasque',
            countryCode: 'MCO',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'leclerc',
            name: 'Charles Leclerc',
          },
          team: {
            ref: 'ferrari',
            name: 'Ferrari',
          },
          value: {},
          displaced: null,
          coverage: null,
          implies: [],
          significance: 20,
          racesWithout: 9,
        },
      },
      {
        driver: {
          ref: 'hamilton',
          name: 'Lewis Hamilton',
        },
        outcome: 'pole',
        record: {
          id: '2026-11:hamilton:pole:oldest:team=ferrari',
          kind: 'oldest',
          achievement: 'pole',
          scope: {
            kind: 'team',
            team: {
              ref: 'ferrari',
              name: 'Ferrari',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'hamilton',
            name: 'Lewis Hamilton',
          },
          team: {
            ref: 'ferrari',
            name: 'Ferrari',
          },
          value: {
            age: 41.548,
            ageParts: {
              years: 41,
              days: 200,
            },
          },
          displaced: {
            holder: {
              ref: 'raikkonen',
              name: 'Kimi Räikkönen',
            },
            value: {
              age: 38.878,
              ageParts: {
                years: 38,
                days: 320,
              },
            },
            since: '2017-05-28',
            stoodYears: 9.2,
          },
          coverage: {
            since: 2003,
            note: 'qualifying records are complete from 2003',
          },
          implies: [
            {
              achievement: 'pole',
              scope: {
                kind: 'team-circuit',
                team: {
                  ref: 'ferrari',
                  name: 'Ferrari',
                },
                circuit: {
                  ref: 'hungaroring',
                  name: 'Hungaroring',
                },
              },
            },
          ],
          significance: 13.4,
          achievers: 8,
        },
      },
      {
        driver: {
          ref: 'leclerc',
          name: 'Charles Leclerc',
        },
        outcome: 'podium',
        record: {
          id: '2026-11:leclerc:podium:first-ever:nat=Monegasque|circuit=hungaroring',
          kind: 'first-ever',
          achievement: 'podium',
          scope: {
            kind: 'nationality-circuit',
            nationality: 'Monegasque',
            countryCode: 'MCO',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          race: {
            year: 2026,
            round: 11,
            name: 'Hungarian Grand Prix',
            date: '2026-07-26',
            circuit: {
              ref: 'hungaroring',
              name: 'Hungaroring',
            },
          },
          holder: {
            ref: 'leclerc',
            name: 'Charles Leclerc',
          },
          team: {
            ref: 'ferrari',
            name: 'Ferrari',
          },
          value: {},
          displaced: null,
          coverage: null,
          implies: [],
          significance: 13,
          racesWithout: 9,
        },
      },
    ],
  },
  standing: [
    {
      id: '1950-1:fagioli:podium:oldest:all',
      kind: 'oldest',
      achievement: 'podium',
      scope: {
        kind: 'all-time',
      },
      race: {
        year: 1950,
        round: 1,
        name: 'British Grand Prix',
        date: '1950-05-13',
        circuit: {
          ref: 'silverstone',
          name: 'Silverstone Circuit',
        },
      },
      holder: {
        ref: 'fagioli',
        name: 'Luigi Fagioli',
      },
      team: {
        ref: 'alfa',
        name: 'Alfa Romeo',
      },
      value: {
        age: 53.058,
        ageParts: {
          years: 53,
          days: 22,
        },
      },
      displaced: null,
      coverage: null,
      implies: [],
      significance: 3.5,
      lineageLength: 1,
      coHolders: [],
    },
    {
      id: '1951-4:fagioli:win:oldest:all',
      kind: 'oldest',
      achievement: 'win',
      scope: {
        kind: 'all-time',
      },
      race: {
        year: 1951,
        round: 4,
        name: 'French Grand Prix',
        date: '1951-07-01',
        circuit: {
          ref: 'reims',
          name: 'Reims-Gueux',
        },
      },
      holder: {
        ref: 'fagioli',
        name: 'Luigi Fagioli',
      },
      team: {
        ref: 'alfa',
        name: 'Alfa Romeo',
      },
      value: {
        age: 53.058,
        ageParts: {
          years: 53,
          days: 22,
        },
      },
      displaced: {
        holder: {
          ref: 'farina',
          name: 'Nino Farina',
        },
        value: {
          age: 44.631,
          ageParts: {
            years: 44,
            days: 230,
          },
        },
        since: '1950-05-13',
        stoodYears: 1.1,
      },
      coverage: null,
      implies: [],
      significance: 19.9,
      achievers: 4,
      lineageLength: 2,
      coHolders: [],
    },
    {
      id: '1955-2:chiron:start:oldest:all',
      kind: 'oldest',
      achievement: 'start',
      scope: {
        kind: 'all-time',
      },
      race: {
        year: 1955,
        round: 2,
        name: 'Monaco Grand Prix',
        date: '1955-05-22',
        circuit: {
          ref: 'monaco',
          name: 'Circuit de Monaco',
        },
      },
      holder: {
        ref: 'chiron',
        name: 'Louis Chiron',
      },
      team: {
        ref: 'lancia',
        name: 'Lancia',
      },
      value: {
        age: 55.799,
        ageParts: {
          years: 55,
          days: 292,
        },
      },
      displaced: {
        holder: {
          ref: 'etancelin',
          name: 'Philippe Étancelin',
        },
        value: {
          age: 55.519,
          ageParts: {
            years: 55,
            days: 191,
          },
        },
        since: '1950-05-13',
        stoodYears: 5,
      },
      coverage: null,
      implies: [],
      significance: 33.8,
      achievers: 217,
      lineageLength: 2,
      coHolders: [],
    },
    {
      id: '2003-1:michael_schumacher:pole:oldest:all',
      kind: 'oldest',
      achievement: 'pole',
      scope: {
        kind: 'all-time',
      },
      race: {
        year: 2003,
        round: 1,
        name: 'Australian Grand Prix',
        date: '2003-03-09',
        circuit: {
          ref: 'albert_park',
          name: 'Albert Park Grand Prix Circuit',
        },
      },
      holder: {
        ref: 'michael_schumacher',
        name: 'Michael Schumacher',
      },
      team: {
        ref: 'ferrari',
        name: 'Ferrari',
      },
      value: {
        age: 43.396,
        ageParts: {
          years: 43,
          days: 145,
        },
      },
      displaced: null,
      coverage: {
        since: 2003,
        note: 'qualifying records are complete from 2003',
      },
      implies: [],
      significance: 3.2,
      lineageLength: 1,
      coHolders: [],
    },
    {
      id: '2004-1:michael_schumacher:fastest-lap:oldest:all',
      kind: 'oldest',
      achievement: 'fastest-lap',
      scope: {
        kind: 'all-time',
      },
      race: {
        year: 2004,
        round: 1,
        name: 'Australian Grand Prix',
        date: '2004-03-07',
        circuit: {
          ref: 'albert_park',
          name: 'Albert Park Grand Prix Circuit',
        },
      },
      holder: {
        ref: 'michael_schumacher',
        name: 'Michael Schumacher',
      },
      team: {
        ref: 'ferrari',
        name: 'Ferrari',
      },
      value: {
        age: 43.549,
        ageParts: {
          years: 43,
          days: 201,
        },
      },
      displaced: null,
      coverage: {
        since: 2004,
        note: 'fastest-lap records are complete from 2004',
      },
      implies: [],
      significance: 1.8,
      lineageLength: 1,
      coHolders: [],
    },
    {
      id: '2015-1:max_verstappen:start:youngest:all',
      kind: 'youngest',
      achievement: 'start',
      scope: {
        kind: 'all-time',
      },
      race: {
        year: 2015,
        round: 1,
        name: 'Australian Grand Prix',
        date: '2015-03-15',
        circuit: {
          ref: 'albert_park',
          name: 'Albert Park Grand Prix Circuit',
        },
      },
      holder: {
        ref: 'max_verstappen',
        name: 'Max Verstappen',
      },
      team: {
        ref: 'toro_rosso',
        name: 'Toro Rosso',
      },
      value: {
        age: 17.454,
        ageParts: {
          years: 17,
          days: 166,
        },
      },
      displaced: {
        holder: {
          ref: 'alguersuari',
          name: 'Jaime Alguersuari',
        },
        value: {
          age: 19.343,
          ageParts: {
            years: 19,
            days: 125,
          },
        },
        since: '2009-07-26',
        stoodYears: 5.6,
      },
      coverage: null,
      implies: [],
      significance: 41.1,
      achievers: 755,
      lineageLength: 7,
      coHolders: [],
    },
    {
      id: '2015-9:hamilton:pole:most:all',
      kind: 'most',
      achievement: 'pole',
      scope: {
        kind: 'all-time',
      },
      race: {
        year: 2015,
        round: 9,
        name: 'British Grand Prix',
        date: '2015-07-05',
        circuit: {
          ref: 'silverstone',
          name: 'Silverstone Circuit',
        },
      },
      holder: {
        ref: 'hamilton',
        name: 'Lewis Hamilton',
      },
      team: {
        ref: 'mercedes',
        name: 'Mercedes',
      },
      value: {
        count: 107,
      },
      displaced: {
        holder: {
          ref: 'vettel',
          name: 'Sebastian Vettel',
        },
        value: {
          count: 45,
        },
        since: '2011-06-26',
        stoodYears: 4,
      },
      coverage: {
        since: 2003,
        note: 'qualifying records are complete from 2003',
      },
      implies: [],
      significance: 29.8,
      achievers: 17,
      lineageLength: 4,
      coHolders: [],
    },
    {
      id: '2016-5:max_verstappen:podium:youngest:all',
      kind: 'youngest',
      achievement: 'podium',
      scope: {
        kind: 'all-time',
      },
      race: {
        year: 2016,
        round: 5,
        name: 'Spanish Grand Prix',
        date: '2016-05-15',
        circuit: {
          ref: 'catalunya',
          name: 'Circuit de Barcelona-Catalunya',
        },
      },
      holder: {
        ref: 'max_verstappen',
        name: 'Max Verstappen',
      },
      team: {
        ref: 'red_bull',
        name: 'Red Bull',
      },
      value: {
        age: 18.623,
        ageParts: {
          years: 18,
          days: 228,
        },
      },
      displaced: {
        holder: {
          ref: 'vettel',
          name: 'Sebastian Vettel',
        },
        value: {
          age: 21.202,
          ageParts: {
            years: 21,
            days: 73,
          },
        },
        since: '2008-09-14',
        stoodYears: 7.7,
      },
      coverage: null,
      implies: [],
      significance: 48.6,
      achievers: 206,
      lineageLength: 11,
      coHolders: [],
    },
    {
      id: '2016-5:max_verstappen:win:youngest:all',
      kind: 'youngest',
      achievement: 'win',
      scope: {
        kind: 'all-time',
      },
      race: {
        year: 2016,
        round: 5,
        name: 'Spanish Grand Prix',
        date: '2016-05-15',
        circuit: {
          ref: 'catalunya',
          name: 'Circuit de Barcelona-Catalunya',
        },
      },
      holder: {
        ref: 'max_verstappen',
        name: 'Max Verstappen',
      },
      team: {
        ref: 'red_bull',
        name: 'Red Bull',
      },
      value: {
        age: 18.623,
        ageParts: {
          years: 18,
          days: 228,
        },
      },
      displaced: {
        holder: {
          ref: 'vettel',
          name: 'Sebastian Vettel',
        },
        value: {
          age: 21.202,
          ageParts: {
            years: 21,
            days: 73,
          },
        },
        since: '2008-09-14',
        stoodYears: 7.7,
      },
      coverage: null,
      implies: [],
      significance: 74.8,
      achievers: 105,
      lineageLength: 8,
      coHolders: [],
    },
    {
      id: '2019-10:hamilton:fastest-lap:most:all',
      kind: 'most',
      achievement: 'fastest-lap',
      scope: {
        kind: 'all-time',
      },
      race: {
        year: 2019,
        round: 10,
        name: 'British Grand Prix',
        date: '2019-07-14',
        circuit: {
          ref: 'silverstone',
          name: 'Silverstone Circuit',
        },
      },
      holder: {
        ref: 'hamilton',
        name: 'Lewis Hamilton',
      },
      team: {
        ref: 'mercedes',
        name: 'Mercedes',
      },
      value: {
        count: 69,
      },
      displaced: {
        holder: {
          ref: 'raikkonen',
          name: 'Kimi Räikkönen',
        },
        value: {
          count: 42,
        },
        since: '2007-10-21',
        stoodYears: 11.7,
      },
      coverage: {
        since: 2004,
        note: 'fastest-lap records are complete from 2004',
      },
      implies: [],
      significance: 26,
      achievers: 33,
      lineageLength: 3,
      coHolders: [],
    },
    {
      id: '2020-6:hamilton:podium:most:all',
      kind: 'most',
      achievement: 'podium',
      scope: {
        kind: 'all-time',
      },
      race: {
        year: 2020,
        round: 6,
        name: 'Spanish Grand Prix',
        date: '2020-08-16',
        circuit: {
          ref: 'catalunya',
          name: 'Circuit de Barcelona-Catalunya',
        },
      },
      holder: {
        ref: 'hamilton',
        name: 'Lewis Hamilton',
      },
      team: {
        ref: 'mercedes',
        name: 'Mercedes',
      },
      value: {
        count: 207,
      },
      displaced: {
        holder: {
          ref: 'michael_schumacher',
          name: 'Michael Schumacher',
        },
        value: {
          count: 155,
        },
        since: '2002-07-07',
        stoodYears: 18.1,
      },
      coverage: null,
      implies: [],
      significance: 60.4,
      achievers: 211,
      lineageLength: 12,
      coHolders: [],
    },
    {
      id: '2020-12:hamilton:win:most:all',
      kind: 'most',
      achievement: 'win',
      scope: {
        kind: 'all-time',
      },
      race: {
        year: 2020,
        round: 12,
        name: 'Portuguese Grand Prix',
        date: '2020-10-25',
        circuit: {
          ref: 'portimao',
          name: 'Autódromo Internacional do Algarve',
        },
      },
      holder: {
        ref: 'hamilton',
        name: 'Lewis Hamilton',
      },
      team: {
        ref: 'mercedes',
        name: 'Mercedes',
      },
      value: {
        count: 106,
      },
      displaced: {
        holder: {
          ref: 'michael_schumacher',
          name: 'Michael Schumacher',
        },
        value: {
          count: 91,
        },
        since: '2001-09-02',
        stoodYears: 19.1,
      },
      coverage: null,
      implies: [],
      significance: 94.1,
      achievers: 108,
      lineageLength: 9,
      coHolders: [],
    },
    {
      id: '2022-18:alonso:start:most:all',
      kind: 'most',
      achievement: 'start',
      scope: {
        kind: 'all-time',
      },
      race: {
        year: 2022,
        round: 18,
        name: 'Japanese Grand Prix',
        date: '2022-10-09',
        circuit: {
          ref: 'suzuka',
          name: 'Suzuka Circuit',
        },
      },
      holder: {
        ref: 'alonso',
        name: 'Fernando Alonso',
      },
      team: {
        ref: 'alpine',
        name: 'Alpine F1 Team',
      },
      value: {
        count: 435,
      },
      displaced: {
        holder: {
          ref: 'raikkonen',
          name: 'Kimi Räikkönen',
        },
        value: {
          count: 351,
        },
        since: '2020-09-27',
        stoodYears: 2,
      },
      coverage: null,
      implies: [],
      significance: 30.2,
      achievers: 779,
      lineageLength: 11,
      coHolders: [],
    },
    {
      id: '2025-3:antonelli:fastest-lap:youngest:all',
      kind: 'youngest',
      achievement: 'fastest-lap',
      scope: {
        kind: 'all-time',
      },
      race: {
        year: 2025,
        round: 3,
        name: 'Japanese Grand Prix',
        date: '2025-04-06',
        circuit: {
          ref: 'suzuka',
          name: 'Suzuka Circuit',
        },
      },
      holder: {
        ref: 'antonelli',
        name: 'Andrea Kimi Antonelli',
      },
      team: {
        ref: 'mercedes',
        name: 'Mercedes',
      },
      value: {
        age: 18.615,
        ageParts: {
          years: 18,
          days: 224,
        },
      },
      displaced: {
        holder: {
          ref: 'max_verstappen',
          name: 'Max Verstappen',
        },
        value: {
          age: 19.122,
          ageParts: {
            years: 19,
            days: 44,
          },
        },
        since: '2016-11-13',
        stoodYears: 8.4,
      },
      coverage: {
        since: 2004,
        note: 'fastest-lap records are complete from 2004',
      },
      implies: [],
      significance: 24.9,
      achievers: 41,
      lineageLength: 7,
      coHolders: [],
    },
    {
      id: '2026-2:antonelli:pole:youngest:all',
      kind: 'youngest',
      achievement: 'pole',
      scope: {
        kind: 'all-time',
      },
      race: {
        year: 2026,
        round: 2,
        name: 'Chinese Grand Prix',
        date: '2026-03-15',
        circuit: {
          ref: 'shanghai',
          name: 'Shanghai International Circuit',
        },
      },
      holder: {
        ref: 'antonelli',
        name: 'Andrea Kimi Antonelli',
      },
      team: {
        ref: 'mercedes',
        name: 'Mercedes',
      },
      value: {
        age: 19.554,
        ageParts: {
          years: 19,
          days: 202,
        },
      },
      displaced: {
        holder: {
          ref: 'vettel',
          name: 'Sebastian Vettel',
        },
        value: {
          age: 21.202,
          ageParts: {
            years: 21,
            days: 73,
          },
        },
        since: '2008-09-14',
        stoodYears: 17.5,
      },
      coverage: {
        since: 2003,
        note: 'qualifying records are complete from 2003',
      },
      implies: [],
      significance: 49.7,
      achievers: 29,
      lineageLength: 4,
      coHolders: [],
    },
  ],
  excludedNoBirthDate: 0,
};

export const LATEST_FIXTURE: RecordEvent[] = RECORDS_FIXTURE.latest;
