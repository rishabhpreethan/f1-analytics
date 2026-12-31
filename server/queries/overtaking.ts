import { memoize } from '../cache/memo';
import { SEASON_CACHE_TTL_MS } from '../config';
import type { CircuitOvertaking } from '../schemas/overtaking';
import { circuitExists } from './circuits';
import { cleanLapLimit } from './cleanLap';
import { groupBy } from './groupBy';
import { prepared } from './prepared';

/**
 * CI-4's queries and arithmetic. The definitions are on `circuitOvertakingSchema`.
 *
 * A rank needs every circuit, so this reads the laps of every race. They are read one race at a
 * time (trap 7), and the answer is a small table worked out once an hour and shared.
 */
const SQL_RACES = `
SELECT DISTINCT year, round_number AS round, circuit_ref AS circuitRef, session_id AS sessionId
FROM v_race
WHERE round_number IS NOT NULL AND circuit_ref IS NOT NULL
ORDER BY year, round_number`;

export const SQL_RACE_LAP_ORDER = `
SELECT se.id AS car, l.number AS lap, l.position AS position, l.time_ms AS timeMs
FROM session_entry se
JOIN lap l ON l.session_entry_id = se.id
WHERE se.session_id = @sessionId
  AND l.number > 1 AND l.is_deleted = 0 AND l.position IS NOT NULL AND l.time_ms IS NOT NULL`;

const Q_RACES = prepared(SQL_RACES);
const Q_RACE_LAP_ORDER = prepared(SQL_RACE_LAP_ORDER);

const FEWEST_RACES = 3;

export interface LapOrderRow {
  car: number;
  lap: number;
  position: number;
  timeMs: number;
}

export function countPasses(laps: readonly LapOrderRow[]): number {
  const byCar = groupBy(laps, (lap) => lap.car);

  /* Each lap's pairs of (place before, place after), for the cars at racing speed on both laps. */
  const moves = new Map<number, [number, number][]>();
  for (const own of byCar.values()) {
    const limit = cleanLapLimit(own.map((lap) => lap.timeMs));
    const places = new Map(
      own.filter((lap) => lap.timeMs <= limit).map((lap) => [lap.lap, lap.position]),
    );
    for (const [lap, after] of places) {
      const before = places.get(lap - 1);
      if (before === undefined) continue;
      const move = moves.get(lap) ?? [];
      moves.set(lap, move);
      move.push([before, after]);
    }
  }

  let passes = 0;
  for (const cars of moves.values()) {
    cars.forEach(([before, after], i) => {
      for (const [otherBefore, otherAfter] of cars.slice(i + 1)) {
        if ((before - otherBefore) * (after - otherAfter) < 0) passes += 1;
      }
    });
  }
  return passes;
}

export interface RacePasses {
  year: number;
  round: number;
  circuitRef: string;
  passes: number;
}

const mean = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

type OvertakingTable = ReadonlyMap<string, CircuitOvertaking>;

export function rankCircuits(races: readonly RacePasses[]): OvertakingTable {
  const seasonAverage = new Map(
    [...groupBy(races, (race) => race.year)].map(([year, season]) => [
      year,
      mean(season.map((race) => race.passes)),
    ]),
  );

  const circuits = [...groupBy(races, (race) => race.circuitRef)].map(([circuitRef, held]) => {
    const measured = held.map(({ year, round, passes }) => ({
      year,
      round,
      passes,
      seasonAverage: seasonAverage.get(year) ?? 0,
    }));
    return {
      circuitRef,
      races: measured,
      index: mean(measured.map((race) => race.passes / race.seasonAverage)),
    };
  });

  const ranked = circuits.filter((circuit) => circuit.races.length >= FEWEST_RACES);
  return new Map(
    circuits.map((circuit) => [
      circuit.circuitRef,
      {
        ...circuit,
        rank: ranked.includes(circuit)
          ? 1 + ranked.filter((other) => other.index > circuit.index).length
          : null,
        ranked: ranked.length,
        fewestRaces: FEWEST_RACES,
      },
    ]),
  );
}

function readOvertakingTable(): OvertakingTable {
  return memoize('overtaking', SEASON_CACHE_TTL_MS, () => {
    const races = Q_RACES().all() as (Omit<RacePasses, 'passes'> & { sessionId: number })[];
    return rankCircuits(
      races.flatMap(({ sessionId, ...race }) => {
        const laps = Q_RACE_LAP_ORDER().all({ sessionId }) as LapOrderRow[];
        return laps.length === 0 ? [] : [{ ...race, passes: countPasses(laps) }];
      }),
    );
  });
}

/** `GET /api/circuits/:reference/overtaking`, or null when the archive has no such circuit. */
export function readCircuitOvertaking(reference: string): CircuitOvertaking | null {
  if (!circuitExists(reference)) return null;
  const table = readOvertakingTable();
  const [any] = table.values();
  return (
    table.get(reference) ?? {
      circuitRef: reference,
      index: null,
      rank: null,
      ranked: any?.ranked ?? 0,
      fewestRaces: FEWEST_RACES,
      races: [],
    }
  );
}
