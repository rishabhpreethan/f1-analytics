import type {
  RecordAchievement,
  RecordCoverage,
  RecordDisplaced,
  RecordKind,
  RecordRace,
  RecordRef,
  RecordScope,
  RecordScopeKind,
  RecordValue,
} from '../schemas/records';
import { type Age, ageOn, round1, yearsBetween } from './age';
import {
  ACHIEVEMENTS,
  type AchievementDef,
  type DriverResult,
  type RaceInput,
  SCOPES,
  type ScopeDef,
  windowStart,
} from './dimensions';

/**
 * The records engine. **It is not given a list of records.**
 *
 * It walks every race in date order and keeps, for every (achievement × scope value) cell,
 * the youngest and oldest driver to have achieved it, the running count per driver and who
 * leads it, and the last time anyone did it. Whenever a result changes a cell it emits a
 * `RawEvent`. Records nobody thought to list fall out on their own.
 *
 * ========================================================================= one rule, twice
 *
 * **`assess` decides and `commit` mutates, and they are separate functions on purpose.**
 * The historical walk calls `assess` for every result and then `commit`; the what-if mode calls
 * `assess` alone against the final state. So a hypothetical is judged by *exactly* the code
 * that judged history — there is no second implementation to drift — and it can never
 * mutate the state it reads. Replaying the archive per hypothetical is never needed.
 *
 * ============================================================== a race is judged whole
 *
 * Every driver in a race is assessed against the records as they stood **before** it, then
 * `settle` keeps what is still true with the whole result in: a tally counts only if nobody ended
 * the race above it, an age record goes to the youngest or oldest of those who beat it, and
 * drivers who did the same thing together share one event. Until 2026-12-31 each driver was
 * committed before the next was read, in alphabetical order, and the order decided what was shown
 * at 323 of 1,172 races.
 *
 * ============================================================ the dates a record carries
 *
 * A holding's `since` is when the holder **took** the cell, and is never moved by the
 * holder adding to it. Hamilton took most-wins from Schumacher in 2020; his every later
 * win raises the count and leaves `since` alone. The prototype reset it per increment and
 * reported the record as 0.1 years old.
 */

export interface RawEvent {
  kind: RecordKind;
  achievement: RecordAchievement;
  scopeKind: RecordScopeKind;
  scopeKey: string;
  scope: RecordScope;
  race: RecordRace;
  /** The best-placed finisher, when several drivers share the event. */
  holder: RecordRef;
  sharedWith: RecordRef[];
  team: RecordRef;
  value: RecordValue;
  displaced: RecordDisplaced | null;
  gapYears?: number;
  racesWithout?: number;
  achievers?: number;
  coverage: RecordCoverage;
}

interface AgeHolding {
  holder: RecordRef;
  team: RecordRef;
  ageDays: number;
  value: RecordValue;
  since: string;
  race: RecordRace;
  created: RawEvent | null;
}

/** The three kinds of record that stand until somebody beats them. */
const STANDING_KINDS = ['youngest', 'oldest', 'most'] as const;
type StandingKind = (typeof STANDING_KINDS)[number];

interface MostHolding {
  holder: RecordRef;
  team: RecordRef;
  count: number;
  since: string;
  race: RecordRace;
  created: RawEvent | null;
}

/**
 * The driver who last held a record **outright**, and how many have. A shared lead changes
 * nothing — the count moves when one driver is alone at the top and was not the last to be.
 */
interface Outright {
  ref: string | null;
  holders: number;
}

export interface Cell {
  achievement: RecordAchievement;
  scopeKind: RecordScopeKind;
  scope: RecordScope;
  youngest: AgeHolding | null;
  oldest: AgeHolding | null;
  most: MostHolding | null;
  /** All-time cells only: a standing record is the one thing that prints it. */
  outright: Record<StandingKind, Outright>;
  counts: Map<string, number>;
  names: Map<string, string>;
  achievers: Set<string>;
  last: { holder: RecordRef; date: string; scopeRacesBefore: number } | null;
}

/**
 * One scope value — "Italian", "Mercedes at Monza" — and everything the walk keeps for it.
 * Keyed once per result rather than once per (result × achievement), which is what made
 * string-keyed lookups the largest cost of the walk before this shape.
 */
export interface ScopeSlot {
  def: ScopeDef;
  key: string;
  /** Races in this scope so far, one counter per entry of `WINDOW_STARTS`. */
  races: number[];
  /** One cell per entry of `ACHIEVEMENTS`, created on the first achievement. */
  cells: (Cell | undefined)[];
}

export interface EngineState {
  slots: Map<string, ScopeSlot>;
}

export interface EngineResult {
  state: EngineState;
  /** Every raw event, keyed by race id (`year-round`), in walk order. */
  eventsByRace: Map<string, RawEvent[]>;
  races: readonly RaceInput[];
}

/**
 * A gap shorter than this is not a drought. Five years is a full generation of a grid in
 * every era — the median F1 career is shorter — so a "first since" inside it is a driver
 * coming back, not a scope going without. Significance then scales the gaps that remain.
 */
export const FIRST_SINCE_MIN_YEARS = 5;

export const raceId = (race: Pick<RecordRace, 'year' | 'round'>): string =>
  `${String(race.year)}-${String(race.round)}`;

/** The distinct first seasons across the achievements — `[0, 2004]` today. */
const WINDOW_STARTS: readonly number[] = [...new Set(ACHIEVEMENTS.map(windowStart))].sort(
  (a, b) => a - b,
);
const WINDOW_OF: readonly number[] = ACHIEVEMENTS.map((def) =>
  WINDOW_STARTS.indexOf(windowStart(def)),
);
/** Index of the unwindowed counter — every scope's full history. */
const FULL_WINDOW = WINDOW_STARTS.indexOf(0);

function ageValue(age: Age): RecordValue {
  return { age: age.decimal, ageParts: { years: age.years, days: age.daysSinceBirthday } };
}

export function newState(): EngineState {
  if (FULL_WINDOW < 0) throw new Error('records engine: no unwindowed achievement');
  return { slots: new Map() };
}

/**
 * The slot for each scope a result belongs to, aligned with `SCOPES` (`null` where the scope
 * does not apply — a driver with no nationality). `create: false` is the what-if path: a
 * missing slot is returned unstored, so a hypothetical cannot add a scope to the state.
 */
function slotsFor(
  state: EngineState,
  race: RecordRace,
  result: DriverResult,
  create: boolean,
): (ScopeSlot | null)[] {
  return SCOPES.map((def) => {
    const key = def.key(result, race);
    if (key === null) return null;
    let slot = state.slots.get(key);
    if (slot === undefined) {
      slot = { def, key, races: WINDOW_STARTS.map(() => 0), cells: [] };
      if (create) state.slots.set(key, slot);
    }
    return slot;
  });
}

interface Context {
  result: DriverResult;
  /** `ageOn(result.dateOfBirth, race.date)`, computed once per result rather than per cell. */
  age: Age | null;
  race: RecordRace;
  def: AchievementDef;
  achievementIndex: number;
  slot: ScopeSlot;
  scopeDef: ScopeDef;
  scopeKey: string;
  scopeRacesBefore: number;
  /**
   * Whether the achievement's window truncates **this scope**. Toro Rosso first raced in
   * 2006, so its first fastest lap is a first outright, not "first since 2004"; the all-time
   * scope and anything that raced before the window are truncated. False whenever the
   * achievement has no window.
   */
  truncated: boolean;
}

const refOf = (result: DriverResult): RecordRef => ({
  ref: result.driverRef,
  name: result.driverName,
});

function base(ctx: Context, kind: RecordKind): Omit<RawEvent, 'kind' | 'value' | 'displaced'> {
  return {
    achievement: ctx.def.id,
    scopeKind: ctx.scopeDef.kind,
    scopeKey: ctx.scopeKey,
    scope: ctx.scopeDef.describe(ctx.result, ctx.race),
    race: ctx.race,
    holder: refOf(ctx.result),
    sharedWith: [],
    team: { ref: ctx.result.teamRef, name: ctx.result.teamName },
    // A `first-since` names a previous occurrence **inside** the window, and nothing between
    // it and now is missing — so it is true outright and carries no caveat. Every other kind
    // claims something about the whole scope's history, which the window may have cut.
    coverage: ctx.truncated && kind !== 'first-since' ? ctx.def.coverage : null,
  };
}

/**
 * What this result, on its own, would do to this cell — **without changing it**. `cell` is
 * undefined when nobody has achieved this in this scope yet.
 */
export function assess(cell: Cell | undefined, ctx: Context): RawEvent[] {
  const { result, race } = ctx;
  const events: RawEvent[] = [];
  const allTime = ctx.scopeDef.kind === 'all-time';

  if (cell === undefined || cell.achievers.size === 0) {
    // Nobody has done this in this scope. For all-time that is the 1950 British Grand
    // Prix doing everything for the first time, which is not a record.
    if (!allTime) {
      events.push({
        ...base(ctx, 'first-ever'),
        kind: 'first-ever',
        value: {},
        displaced: null,
        racesWithout: ctx.scopeRacesBefore,
      });
    }
    return events;
  }

  if (!allTime && cell.last !== null) {
    const gap = yearsBetween(cell.last.date, race.date);
    if (gap >= FIRST_SINCE_MIN_YEARS) {
      events.push({
        ...base(ctx, 'first-since'),
        kind: 'first-since',
        value: {},
        displaced: {
          holder: cell.last.holder,
          value: {},
          since: cell.last.date,
          stoodYears: round1(gap),
        },
        gapYears: round1(gap),
        // Races in this scope strictly between the last time and this one.
        racesWithout: Math.max(0, ctx.scopeRacesBefore - cell.last.scopeRacesBefore - 1),
      });
    }
  }

  const ref = result.driverRef;
  const firstTime = !cell.achievers.has(ref);
  const achievers = cell.achievers.size - (firstTime ? 0 : 1);
  const age = ctx.age;

  // Youngest *to* do it is decided at a driver's first time, never at a repeat.
  if (age !== null && firstTime && cell.youngest !== null && age.days < cell.youngest.ageDays) {
    events.push({
      ...base(ctx, 'youngest'),
      kind: 'youngest',
      value: ageValue(age),
      displaced: {
        holder: cell.youngest.holder,
        value: cell.youngest.value,
        since: cell.youngest.since,
        stoodYears: round1(yearsBetween(cell.youngest.since, race.date)),
      },
      achievers,
    });
  }

  // Oldest: any time, but extending your own record is not a new record.
  if (
    age !== null &&
    cell.oldest !== null &&
    age.days > cell.oldest.ageDays &&
    cell.oldest.holder.ref !== ref
  ) {
    events.push({
      ...base(ctx, 'oldest'),
      kind: 'oldest',
      value: ageValue(age),
      displaced: {
        holder: cell.oldest.holder,
        value: cell.oldest.value,
        since: cell.oldest.since,
        stoodYears: round1(yearsBetween(cell.oldest.since, race.date)),
      },
      achievers,
    });
  }

  const most = cell.most;
  if (most !== null && most.holder.ref !== ref) {
    const count = (cell.counts.get(ref) ?? 0) + 1;
    if (count >= most.count) {
      events.push({
        ...base(ctx, count > most.count ? 'most' : 'equal'),
        kind: count > most.count ? 'most' : 'equal',
        value: { count },
        displaced: {
          holder: most.holder,
          value: { count: most.count },
          since: most.since,
          stoodYears: round1(yearsBetween(most.since, race.date)),
        },
        achievers,
      });
    }
  }

  return events;
}

/** Best finisher first. Shared drives share a position, so the name settles those. */
const byFinish = (a: DriverResult, b: DriverResult): number =>
  a.position - b.position || a.driverRef.localeCompare(b.driverRef);

const daysOf = (ctx: Context): number | null => ctx.age?.days ?? null;

/** The youngest (`-1`) or oldest (`1`) of a group; the better finisher where two are level. */
function extreme(group: readonly Context[], sign: 1 | -1): Context | null {
  let best: Context | null = null;
  for (const ctx of group) {
    const days = daysOf(ctx);
    if (days === null) continue;
    const bestDays = best === null ? null : daysOf(best);
    if (bestDays === null || (days - bestDays) * sign > 0) best = ctx;
  }
  return best;
}

const countAfter = (cell: Cell | undefined, ctx: Context): number =>
  (cell?.counts.get(ctx.result.driverRef) ?? 0) + 1;

/**
 * What a race did to one cell. `group` is everyone in the race who achieved it in this scope, best
 * finisher first, and `cell` is as it stood before the race.
 */
function settle(cell: Cell | undefined, group: readonly Context[]): RawEvent[] {
  const found = group.map((ctx) => ({ ctx, events: assess(cell, ctx) }));
  if (group.length === 1) return found[0]?.events ?? [];

  const holds = (kind: 'oldest' | 'most'): boolean =>
    cell !== undefined && group.some((ctx) => ctx.result.driverRef === cell[kind]?.holder.ref);
  const top = Math.max(...group.map((ctx) => countAfter(cell, ctx)));
  /* A driver's first time only: someone younger who has done it before is not "youngest to". */
  const youngest = extreme(
    group.filter((ctx) => cell?.achievers.has(ctx.result.driverRef) !== true),
    -1,
  );
  const oldest = extreme(group, 1);

  const stands = (event: RawEvent, ctx: Context): boolean => {
    switch (event.kind) {
      case 'first-ever':
      case 'first-since':
        return true;
      case 'youngest':
        return ctx === youngest;
      case 'oldest':
        return ctx === oldest;
      case 'most':
      case 'equal':
        /* A holder in the same race added to it too, so nobody gained on them. */
        return !holds('most') && countAfter(cell, ctx) === top;
    }
  };

  const out: RawEvent[] = [];
  for (const { ctx, events } of found) {
    for (const event of events) {
      if (!stands(event, ctx)) continue;
      const together = out.find((e) => e.kind === event.kind);
      if (together === undefined) out.push(event);
      else together.sharedWith.push(event.holder);
    }
  }
  return out;
}

function newCell(ctx: Context): Cell {
  return {
    achievement: ctx.def.id,
    scopeKind: ctx.scopeDef.kind,
    scope: ctx.scopeDef.describe(ctx.result, ctx.race),
    youngest: null,
    oldest: null,
    most: null,
    outright: {
      youngest: { ref: null, holders: 0 },
      oldest: { ref: null, holders: 0 },
      most: { ref: null, holders: 0 },
    },
    counts: new Map(),
    names: new Map(),
    achievers: new Set(),
    last: null,
  };
}

/** Apply a race to one cell. `group` and `events` are `settle`'s input and output. */
function commit(group: readonly Context[], events: readonly RawEvent[]): void {
  const [first] = group;
  if (first === undefined) return;
  const cell = (first.slot.cells[first.achievementIndex] ??= newCell(first));
  const { race } = first;
  const taken = (ctx: Context, kind: StandingKind) => ({
    holder: refOf(ctx.result),
    team: { ref: ctx.result.teamRef, name: ctx.result.teamName },
    since: race.date,
    race,
    created: events.find((e) => e.kind === kind) ?? null,
  });

  const youngest = extreme(
    group.filter((ctx) => !cell.achievers.has(ctx.result.driverRef)),
    -1,
  );
  if (
    youngest?.age != null &&
    (cell.youngest === null || youngest.age.days < cell.youngest.ageDays)
  ) {
    const { age } = youngest;
    cell.youngest = { ...taken(youngest, 'youngest'), ageDays: age.days, value: ageValue(age) };
  }

  const oldest = extreme(group, 1);
  if (oldest?.age != null && (cell.oldest === null || oldest.age.days > cell.oldest.ageDays)) {
    const { age } = oldest;
    if (cell.oldest?.holder.ref === oldest.result.driverRef) {
      // Extending one's own record moves the value and never the date it was taken.
      cell.oldest.ageDays = age.days;
      cell.oldest.value = ageValue(age);
    } else {
      cell.oldest = { ...taken(oldest, 'oldest'), ageDays: age.days, value: ageValue(age) };
    }
  }

  for (const { result } of group) {
    cell.counts.set(result.driverRef, (cell.counts.get(result.driverRef) ?? 0) + 1);
    cell.names.set(result.driverRef, result.driverName);
    cell.achievers.add(result.driverRef);
  }
  const countOf = (ctx: Context): number => cell.counts.get(ctx.result.driverRef) ?? 0;
  if (cell.most !== null) cell.most.count = cell.counts.get(cell.most.holder.ref) ?? 0;
  for (const ctx of group) {
    // Level is not passed: a shared record stays with whoever had it first.
    if (cell.most !== null && countOf(ctx) <= cell.most.count) continue;
    cell.most = { ...taken(ctx, 'most'), count: countOf(ctx) };
  }

  cell.last = {
    holder: refOf(first.result),
    date: race.date,
    scopeRacesBefore: first.scopeRacesBefore,
  };
}

/** The one driver alone at the top of a tally, or `null` when two or more are level. */
function soleLeader(cell: Cell): string | null {
  let leader: string | null = null;
  let best = 0;
  for (const [ref, count] of cell.counts) {
    if (count > best) {
      best = count;
      leader = ref;
    } else if (count === best) {
      leader = null;
    }
  }
  return leader;
}

/** Called once a race's results are all committed — see `Outright`. */
function countOutrightHolders(state: EngineState): void {
  for (const cell of state.slots.get('all')?.cells ?? []) {
    if (cell === undefined) continue;
    const now: Record<StandingKind, string | null> = {
      youngest: cell.youngest?.holder.ref ?? null,
      oldest: cell.oldest?.holder.ref ?? null,
      most: soleLeader(cell),
    };
    for (const kind of STANDING_KINDS) {
      const ref = now[kind];
      if (ref === null || ref === cell.outright[kind].ref) continue;
      cell.outright[kind] = { ref, holders: cell.outright[kind].holders + 1 };
    }
  }
}

/** Every (achievement, scope) context a result touches in a race, with its prior scope count. */
function contexts(
  race: RecordRace,
  result: DriverResult,
  slots: readonly (ScopeSlot | null)[],
): Context[] {
  const out: Context[] = [];
  const age = ageOn(result.dateOfBirth, race.date);
  ACHIEVEMENTS.forEach((def, achievementIndex) => {
    if (race.year < windowStart(def) || !def.test(result)) return;
    const window = WINDOW_OF[achievementIndex] ?? FULL_WINDOW;
    for (const slot of slots) {
      if (slot === null) continue;
      const inWindow = slot.races[window] ?? 0;
      const ever = slot.races[FULL_WINDOW] ?? 0;
      out.push({
        result,
        age,
        race,
        def,
        achievementIndex,
        slot,
        scopeDef: slot.def,
        scopeKey: slot.key,
        scopeRacesBefore: inWindow,
        truncated: def.coverage !== null && ever > inWindow,
      });
    }
  });
  return out;
}

/**
 * Count this race as an opportunity for every scope a **starter** belongs to, per window.
 * Called after the race's results are committed, so `scopeRacesBefore` inside the race
 * means "races before this one" for every driver in it alike.
 */
function countScopeRaces(
  race: RecordRace,
  results: readonly DriverResult[],
  slotsByResult: readonly (readonly (ScopeSlot | null)[])[],
): void {
  const seen = new Set<ScopeSlot>();
  results.forEach((result, i) => {
    if (!result.started) return;
    for (const slot of slotsByResult[i] ?? []) {
      if (slot === null || seen.has(slot)) continue;
      seen.add(slot);
      WINDOW_STARTS.forEach((since, w) => {
        if (race.year >= since) slot.races[w] = (slot.races[w] ?? 0) + 1;
      });
    }
  });
}

/** The historical walk. `races` must be in date order; the function asserts it. */
export function runEngine(races: readonly RaceInput[]): EngineResult {
  const state = newState();
  const eventsByRace = new Map<string, RawEvent[]>();
  let previous = '';

  for (const input of races) {
    if (input.race.date < previous) {
      throw new Error(`records engine: races out of date order at ${raceId(input.race)}`);
    }
    previous = input.race.date;

    const events: RawEvent[] = [];
    const results = [...input.results].sort(byFinish);
    const slotsByResult = results.map((r) => slotsFor(state, input.race, r, true));
    /* Everyone who touched a cell in this race, together. A cell is a slot and an achievement. */
    const groups = new Map<ScopeSlot, Context[][]>();
    results.forEach((result, i) => {
      for (const ctx of contexts(input.race, result, slotsByResult[i] ?? [])) {
        let bySlot = groups.get(ctx.slot);
        if (bySlot === undefined) groups.set(ctx.slot, (bySlot = []));
        (bySlot[ctx.achievementIndex] ??= []).push(ctx);
      }
    });
    for (const bySlot of groups.values()) {
      for (const group of bySlot) {
        const [first] = group ?? [];
        if (first === undefined) continue;
        const found = settle(first.slot.cells[first.achievementIndex], group);
        commit(group, found);
        events.push(...found);
      }
    }
    countScopeRaces(input.race, results, slotsByResult);
    countOutrightHolders(state);
    eventsByRace.set(raceId(input.race), events);
  }

  return { state, eventsByRace, races };
}

/**
 * What-if: the events one hypothetical result would produce against the **final** state.
 * Never mutates. `only` restricts it to the achievement the hypothetical is about, so "if
 * Lawson wins" is judged as a win and not also as the start he would make anyway.
 */
export function whatIf(
  state: EngineState,
  race: RecordRace,
  result: DriverResult,
  only: RecordAchievement,
): RawEvent[] {
  const events: RawEvent[] = [];
  for (const ctx of contexts(race, result, slotsFor(state, race, result, false))) {
    if (ctx.def.id !== only) continue;
    events.push(...assess(ctx.slot.cells[ctx.achievementIndex], ctx));
  }
  return events;
}

export interface Standing {
  event: RawEvent;
  /** Drivers who have held it outright, the current one included. 0 = only ever shared. */
  lineageLength: number;
  coHolders: RecordRef[];
}

/**
 * Every all-time youngest / oldest / most record as it stands, built from the holding
 * itself. `event.race` and `displaced` describe the moment the holder **took** it; `value`
 * is today's — Hamilton's current win count, Chiron's age at his last start — because a
 * standing record is read as "the record is N, held since D".
 */
export function standingRecords(state: EngineState): Standing[] {
  const out: Standing[] = [];
  const all = state.slots.get('all');
  for (const [i, def] of ACHIEVEMENTS.entries()) {
    const cell = all?.cells[i];
    if (cell === undefined) continue;

    const fromAge = (kind: 'youngest' | 'oldest', h: AgeHolding): Standing => ({
      event: {
        ...(h.created ?? holdingEvent(cell, def, h.race, h.holder, h.team)),
        kind,
        value: h.value,
      },
      lineageLength: cell.outright[kind].holders,
      coHolders: [],
    });
    if (cell.youngest !== null) out.push(fromAge('youngest', cell.youngest));
    if (cell.oldest !== null) out.push(fromAge('oldest', cell.oldest));

    const most = cell.most;
    if (most !== null) {
      const coHolders: RecordRef[] = [];
      for (const [ref, count] of cell.counts) {
        if (ref !== most.holder.ref && count === most.count) {
          coHolders.push({ ref, name: cell.names.get(ref) ?? ref });
        }
      }
      out.push({
        event: {
          ...(most.created ?? holdingEvent(cell, def, most.race, most.holder, most.team)),
          kind: 'most',
          value: { count: most.count },
        },
        lineageLength: cell.outright.most.holders,
        coHolders,
      });
    }
  }
  return out;
}

/** A holding nobody displaced — the first holder of a cell — has no creating event. */
function holdingEvent(
  cell: Cell,
  def: AchievementDef,
  race: RecordRace,
  holder: RecordRef,
  team: RecordRef,
): RawEvent {
  return {
    kind: 'most',
    achievement: def.id,
    scopeKind: cell.scopeKind,
    scopeKey: 'all',
    scope: cell.scope,
    race,
    holder,
    sharedWith: [],
    team,
    value: {},
    displaced: null,
    coverage: def.coverage,
  };
}
