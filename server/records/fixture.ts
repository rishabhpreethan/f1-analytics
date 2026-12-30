import type { RecordRace } from '../schemas/records';
import type { DriverResult, RaceInput } from './dimensions';

/**
 * Hand-built archives for the engine's unit tests. CI has no database, so every rule the
 * engine applies is pinned here on races small enough to reason about by hand.
 */

export interface DriverSpec {
  ref: string;
  dob?: string | null;
  nationality?: string | null;
  team?: string;
}

export function result(
  spec: DriverSpec,
  outcome: Partial<
    Pick<DriverResult, 'position' | 'isClassified' | 'started' | 'pole' | 'fastestLap'>
  > = {},
): DriverResult {
  const team = spec.team ?? 'ferrari';
  return {
    driverRef: spec.ref,
    driverName: spec.ref.toUpperCase(),
    dateOfBirth: spec.dob === undefined ? '1980-01-01' : spec.dob,
    nationality: spec.nationality === undefined ? 'Italian' : spec.nationality,
    countryCode: null,
    teamRef: team,
    teamName: team.toUpperCase(),
    position: outcome.position ?? 10,
    isClassified: outcome.isClassified ?? true,
    started: outcome.started ?? true,
    pole: outcome.pole ?? false,
    fastestLap: outcome.fastestLap ?? false,
  };
}

let round = 0;

export function race(date: string, results: DriverResult[], circuit = 'monza'): RaceInput {
  round += 1;
  const r: RecordRace = {
    year: Number(date.slice(0, 4)),
    round: (round % 40) + 1,
    name: `${circuit} GP`,
    date,
    circuit: { ref: circuit, name: circuit.toUpperCase() },
  };
  return {
    race: r,
    results: [...results].sort((a, b) => a.position - b.position),
  };
}

/** A win, with everybody else in the list classified behind in order. */
export function won(date: string, winner: DriverSpec, others: DriverSpec[] = [], circuit?: string) {
  return race(
    date,
    [result(winner, { position: 1 }), ...others.map((o, i) => result(o, { position: i + 2 }))],
    circuit,
  );
}
