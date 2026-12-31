import type { DriverRace } from '@schemas/driver';
import type { RetirementCauses } from '@schemas/entity';
import type { CareerRow } from './CareerTable';

/**
 * A career's races, grouped three ways: by team (DR-6), by circuit (DR-7) and by how they ended
 * (DR-8). Every figure is a count or a mean of the rows on the page's own payload.
 */

const started = (race: DriverRace): boolean =>
  race.outcome !== 'didNotStart' && race.outcome !== 'didNotQualify';

const finish = (race: DriverRace): number | null => (race.isClassified ? race.position : null);

function groupBy(races: readonly DriverRace[], keyOf: (race: DriverRace) => string | null) {
  const groups = new Map<string, DriverRace[]>();
  for (const race of races) {
    const key = keyOf(race);
    if (key === null) continue;
    const group = groups.get(key);
    if (group === undefined) groups.set(key, [race]);
    else group.push(race);
  }
  return groups;
}

/** The record of one group. A mean finish is over classified finishes only (trap 27). */
function record(races: readonly DriverRace[]) {
  const finishes = races.map(finish).filter((position) => position !== null);
  return {
    starts: races.filter(started).length,
    wins: finishes.filter((position) => position === 1).length,
    podiums: finishes.filter((position) => position <= 3).length,
    best: finishes.length === 0 ? null : Math.min(...finishes),
    average:
      finishes.length === 0
        ? null
        : finishes.reduce((total, position) => total + position, 0) / finishes.length,
  };
}

/** `[2003, 2004, 2005, 2008]` → `['2003–2005', '2008']`. */
export function yearSpans(years: readonly number[]): string[] {
  const spans: [number, number][] = [];
  for (const year of [...new Set(years)].sort((a, b) => a - b)) {
    const open = spans.at(-1);
    if (open !== undefined && year === open[1] + 1) open[1] = year;
    else spans.push([year, year]);
  }
  return spans.map(([first, last]) =>
    first === last ? String(first) : `${String(first)}–${String(last)}`,
  );
}

/** DR-6. Every team the driver was entered by, the most recent first. */
export function teamHistory(races: readonly DriverRace[]): CareerRow[] {
  return [...groupBy(races, (race) => race.teamRef)]
    .sort(([, a], [, b]) => lastOf(b) - lastOf(a))
    .map(([ref, group]) => ({
      key: ref,
      name: group.at(-1)?.teamName ?? ref,
      to: `/teams/${ref}`,
      years: yearSpans(group.map((race) => race.year)),
      ...record(group),
    }));
}

/** Rounds stay under 100, so a race's place in time is one number. */
const lastOf = (races: readonly DriverRace[]): number =>
  Math.max(...races.map((race) => race.year * 100 + race.round));

/** DR-7. Every circuit the driver started at, best record first. */
export function circuitForm(races: readonly DriverRace[]): CareerRow[] {
  return [...groupBy(races.filter(started), (race) => race.circuitRef)]
    .map(([ref, group]) => ({
      key: ref,
      name: group.at(-1)?.circuitName ?? ref,
      to: `/circuits/${ref}`,
      ...record(group),
    }))
    .sort(
      (a, b) =>
        b.wins - a.wins ||
        b.podiums - a.podiums ||
        (a.average ?? Infinity) - (b.average ?? Infinity) ||
        b.starts - a.starts ||
        a.name.localeCompare(b.name),
    );
}

export interface SeasonReliability {
  year: number;
  starts: number;
  retirements: number;
  /** The team of most of the season's races, for the bar's colour. */
  teamRef: string;
}

/** DR-8, per season. A season without a retirement is a row at zero: that is a result. */
export function reliabilityBySeason(races: readonly DriverRace[]): SeasonReliability[] {
  return [...groupBy(races.filter(started), (race) => String(race.year))]
    .map(([year, group]) => ({
      year: Number(year),
      starts: group.length,
      retirements: group.filter((race) => race.retirementCause !== null).length,
      teamRef: mostRaced(group),
    }))
    .sort((a, b) => a.year - b.year);
}

/** Ties go to the first reference in the alphabet, so a colour cannot change between reloads. */
function mostRaced(races: readonly DriverRace[]): string {
  const [first] = [...groupBy(races, (race) => race.teamRef)].sort(
    ([aRef, a], [bRef, b]) => b.length - a.length || (aRef < bRef ? -1 : 1),
  );
  return first?.[0] ?? '';
}

/** The causes as tiles. A cause nobody had is left out, but the car and accidents always show. */
export function causeTiles(causes: RetirementCauses) {
  const tiles = [
    { key: 'mechanical', label: 'Car trouble', value: causes.mechanical },
    { key: 'accident', label: 'Accidents', value: causes.accident },
    { key: 'driver', label: 'Driver unwell or hurt', value: causes.driver },
    {
      key: 'unrecorded',
      label: 'Cause not recorded',
      value: causes.unrecorded,
      note: 'unrecorded',
    },
  ];
  return tiles.filter(({ key, value }) => value > 0 || key === 'mechanical' || key === 'accident');
}
