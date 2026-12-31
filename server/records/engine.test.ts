import { describe, expect, it } from 'vitest';
import { FASTEST_LAP_COVERAGE, type RaceInput } from './dimensions';
import { type RawEvent, raceId, runEngine, standingRecords, whatIf } from './engine';
import { type DriverSpec, race, result, won } from './fixture';

/**
 * The engine's rules, one at a time, on archives small enough to check by hand.
 *
 * The live-archive checks — Verstappen in 2016, Hamilton in 2020, Antonelli at Spa — are in
 * `queries/records.test.ts` and skip without `data/f1.db`. These run everywhere.
 */

const find = (
  events: readonly RawEvent[],
  match: Partial<Pick<RawEvent, 'kind' | 'achievement' | 'scopeKind'>> & { holder?: string },
): RawEvent[] =>
  events.filter(
    (e) =>
      (match.kind === undefined || e.kind === match.kind) &&
      (match.achievement === undefined || e.achievement === match.achievement) &&
      (match.scopeKind === undefined || e.scopeKind === match.scopeKind) &&
      (match.holder === undefined || e.holder.ref === match.holder),
  );

const eventsAt = (engine: ReturnType<typeof runEngine>, index: number): RawEvent[] => {
  const input = engine.races[index];
  if (input === undefined) throw new Error(`no race ${String(index)}`);
  return engine.eventsByRace.get(raceId(input.race)) ?? [];
};

const old: DriverSpec = { ref: 'old', dob: '1960-01-01' };
const mid: DriverSpec = { ref: 'mid', dob: '1975-01-01' };
const kid: DriverSpec = { ref: 'kid', dob: '1990-01-01' };

describe('youngest', () => {
  const engine = runEngine([
    won('2000-06-01', old, [mid]),
    won('2010-06-01', kid, [old]),
    won('2012-06-01', kid, [old]),
  ]);

  it('displaces the holder, with when they took it and how long it stood', () => {
    const [event] = find(eventsAt(engine, 1), {
      kind: 'youngest',
      achievement: 'win',
      scopeKind: 'all-time',
    });
    expect(event?.holder.ref).toBe('kid');
    expect(event?.value.ageParts).toEqual({ years: 20, days: 151 });
    expect(event?.displaced).toMatchObject({
      holder: { ref: 'old' },
      since: '2000-06-01',
      stoodYears: 10,
    });
    expect(event?.achievers).toBe(1);
  });

  it('is decided at a driver’s first time only — a repeat win is not a new youngest', () => {
    expect(find(eventsAt(engine, 2), { kind: 'youngest', achievement: 'win' })).toEqual([]);
  });

  it('excludes a driver with no birth date from youngest and oldest, never from counts', () => {
    const ghost: DriverSpec = { ref: 'ghost', dob: null };
    const e = runEngine([
      won('2000-06-01', old),
      won('2001-06-01', ghost),
      won('2002-06-01', ghost),
      won('2003-06-01', ghost),
    ]);
    const all = e.races.flatMap((_, i) => eventsAt(e, i));
    expect(find(all, { holder: 'ghost', kind: 'youngest' })).toEqual([]);
    expect(find(all, { holder: 'ghost', kind: 'oldest' })).toEqual([]);
    expect(
      find(all, { holder: 'ghost', kind: 'most', achievement: 'win', scopeKind: 'all-time' }),
    ).toHaveLength(1);
  });
});

describe('oldest', () => {
  it('lets a holder extend their own record without an event or a new date', () => {
    const veteran: DriverSpec = { ref: 'veteran', dob: '1950-01-01' };
    const elder: DriverSpec = { ref: 'elder', dob: '1940-01-01' };
    const engine = runEngine([
      won('1990-06-01', veteran),
      won('1995-06-01', veteran),
      won('2000-06-01', elder),
    ]);
    expect(find(eventsAt(engine, 1), { kind: 'oldest' })).toEqual([]);
    const [taken] = find(eventsAt(engine, 2), {
      kind: 'oldest',
      achievement: 'win',
      scopeKind: 'all-time',
    });
    // The displaced value is the extended one (45), the date the one it was taken (1990).
    expect(taken?.displaced?.value.ageParts?.years).toBe(45);
    expect(taken?.displaced?.since).toBe('1990-06-01');
    expect(taken?.displaced?.stoodYears).toBe(10);
  });
});

describe('most — a record dates from when its holder took it (prototype defect 5)', () => {
  const a: DriverSpec = { ref: 'a' };
  const b: DriverSpec = { ref: 'b' };
  const engine = runEngine([
    won('2000-03-01', a),
    won('2000-04-01', a),
    won('2001-03-01', b),
    won('2001-04-01', b), // equals a's 2
    won('2001-05-01', b), // takes it at 3
    won('2001-06-01', b), // extends to 4
    won('2009-06-01', b), // extends to 5, eight years later
  ]);
  const winsOverall = { achievement: 'win', scopeKind: 'all-time' } as const;

  it('emits an equal when a challenger draws level, naming the holder still holding it', () => {
    const [equal] = find(eventsAt(engine, 3), { ...winsOverall, kind: 'equal' });
    expect(equal?.value.count).toBe(2);
    expect(equal?.displaced).toMatchObject({ holder: { ref: 'a' }, value: { count: 2 } });
  });

  it('emits most when passed, with the displaced holder’s count and their date', () => {
    const [most] = find(eventsAt(engine, 4), { ...winsOverall, kind: 'most' });
    expect(most?.value.count).toBe(3);
    expect(most?.displaced).toMatchObject({
      holder: { ref: 'a' },
      value: { count: 2 },
      since: '2000-03-01',
    });
  });

  it('does not move `since` when the holder adds to it', () => {
    expect(find(eventsAt(engine, 5), { kind: 'most' })).toEqual([]);
    const standing = standingRecords(engine.state).find(
      (s) => s.event.kind === 'most' && s.event.achievement === 'win',
    );
    expect(standing?.event.race.date).toBe('2001-05-01');
    expect(standing?.event.value.count).toBe(5);
    expect(standing?.lineageLength).toBe(2);
  });
});

describe('lineage — how many drivers have held a record outright', () => {
  const standing = (races: RaceInput[], kind: string, achievement: string) =>
    standingRecords(runEngine(races).state).find(
      (s) => s.event.kind === kind && s.event.achievement === achievement,
    );
  /** The same races with every result list read backwards. Nothing about a record may change. */
  const backwards = (races: RaceInput[]) =>
    races.map((r) => ({ ...r, results: [...r.results].reverse() }));

  /* The first race of the archive: its oldest starter is the first holder, however many drivers
   * were older than the one before them in the order the list happened to be read. */
  const elder: DriverSpec = { ref: 'elder', dob: '1940-01-01' };
  const grid = [won('2000-06-01', kid, [mid, old]), won('2001-06-01', kid, [mid, old, elder])];

  it('counts one holder a race, not one per driver read', () => {
    expect(standing(grid, 'oldest', 'start')?.event.holder.ref).toBe('elder');
    expect(standing(grid, 'oldest', 'start')?.lineageLength).toBe(2);
    expect(standing(backwards(grid), 'oldest', 'start')?.lineageLength).toBe(2);
    expect(standing(grid, 'youngest', 'start')?.lineageLength).toBe(1);
    expect(standing(backwards(grid), 'youngest', 'start')?.lineageLength).toBe(1);
  });

  const a: DriverSpec = { ref: 'a' };
  const b: DriverSpec = { ref: 'b' };
  const c: DriverSpec = { ref: 'c' };
  const starts = [
    won('2000-03-01', a, [b, c]), // all level on 1
    won('2000-04-01', a, [b]), // a and b level on 2
    won('2000-05-01', b), // b alone on 3: the first outright holder
    won('2000-06-01', a), // level again on 3
    won('2000-07-01', a, [b]), // still level, on 4 — nobody has passed anybody
    won('2000-08-01', a), // a alone on 5: the second
  ];

  it('a level tally is not a new holder, in either reading order', () => {
    expect(standing(starts, 'most', 'start')?.event.holder.ref).toBe('a');
    expect(standing(starts, 'most', 'start')?.lineageLength).toBe(2);
    expect(standing(backwards(starts), 'most', 'start')?.lineageLength).toBe(2);
  });

  it('is 0 while a tally has only ever been shared', () => {
    const shared = standing(starts.slice(0, 2), 'most', 'start');
    expect(shared?.lineageLength).toBe(0);
    expect(shared?.coHolders).toHaveLength(1);
  });
});

describe('first-ever and first-since', () => {
  const it1: DriverSpec = { ref: 'it1', nationality: 'Italian' };
  const it2: DriverSpec = { ref: 'it2', nationality: 'Italian' };
  const gb: DriverSpec = { ref: 'gb', nationality: 'British' };

  const engine = runEngine([
    won('1990-06-01', gb, [it1]),
    won('1991-06-01', it1, [gb]),
    won('1993-06-01', gb, [it1]),
    won('1995-06-01', gb, [it2]),
    won('1997-06-01', gb), // no Italian starts here
    won('1999-06-01', gb, [it2]),
    won('2001-06-01', it2, [gb]),
  ]);

  it('says first-ever in a scope, counting the scope’s races without it', () => {
    const [first] = find(eventsAt(engine, 1), {
      kind: 'first-ever',
      achievement: 'win',
      scopeKind: 'nationality',
    });
    expect(first?.holder.ref).toBe('it1');
    expect(first?.racesWithout).toBe(1);
  });

  it('never says first-ever all-time — the first race did everything first', () => {
    expect(find(eventsAt(engine, 0), { kind: 'first-ever', scopeKind: 'all-time' })).toEqual([]);
  });

  it('says first-since past the gap floor, counting only races the scope actually ran', () => {
    const [since] = find(eventsAt(engine, 6), {
      kind: 'first-since',
      achievement: 'win',
      scopeKind: 'nationality',
    });
    expect(since?.displaced).toMatchObject({ holder: { ref: 'it1' }, since: '1991-06-01' });
    expect(since?.gapYears).toBe(10);
    // 1993, 1995, 1999 had an Italian starter; 1997 did not.
    expect(since?.racesWithout).toBe(3);
  });

  it('stays silent inside the floor', () => {
    const e = runEngine([won('2000-06-01', it1), won('2002-06-01', gb), won('2004-06-01', it2)]);
    expect(find(eventsAt(e, 2), { kind: 'first-since' })).toEqual([]);
  });
});

describe('a race is judged whole, not driver by driver', () => {
  const a: DriverSpec = { ref: 'a', dob: '1970-01-01' };
  const b: DriverSpec = { ref: 'b', dob: '1972-01-01' };
  const c: DriverSpec = { ref: 'c', dob: '1974-01-01' };
  const START = { achievement: 'start', scopeKind: 'all-time' } as const;
  /** Both reading orders of every result list. Neither may change what a race did. */
  const bothWays = (races: RaceInput[]) =>
    [races, races.map((r) => ({ ...r, results: [...r.results].reverse() }))].map((input) =>
      runEngine(input),
    );
  const tallies = (events: RawEvent[]) =>
    find(events, START).filter((e) => e.kind === 'most' || e.kind === 'equal');
  const names = (events: RawEvent[]) =>
    events.map((e) => [e.kind, e.holder.ref, e.sharedWith.map((d) => d.ref), e.value.count]);

  it('does not call a driver level with a holder who added to the record in the same race', () => {
    const races = [won('2000-03-01', b), won('2000-04-01', b, [a]), won('2000-05-01', b, [a])];
    for (const engine of bothWays(races)) {
      expect(tallies(eventsAt(engine, 1))).toEqual([]);
      expect(tallies(eventsAt(engine, 2))).toEqual([]);
    }
  });

  it('keeps a shared lead with whoever had it first, and its date', () => {
    const races = [won('2000-03-01', b), won('2000-04-01', a), won('2000-05-01', a, [b])];
    for (const engine of bothWays(races)) {
      expect(find(eventsAt(engine, 2), { ...START, kind: 'most' })).toEqual([]);
      const most = standingRecords(engine.state).find(
        (s) => s.event.kind === 'most' && s.event.achievement === 'start',
      );
      expect(most?.event.holder.ref).toBe('b');
      expect(most?.event.race.date).toBe('2000-03-01');
      expect(most?.coHolders.map((d) => d.ref)).toEqual(['a']);
    }
  });

  it('names both drivers who pass a record together, the better finisher first', () => {
    const races = [won('2000-03-01', c, [a, b]), won('2000-04-01', b, [a])];
    for (const engine of bothWays(races)) {
      expect(names(tallies(eventsAt(engine, 1)))).toEqual([['most', 'b', ['a'], 2]]);
    }
  });

  it('names both drivers who draw level together', () => {
    const races = [won('2000-03-01', c), won('2000-04-01', a, [b])];
    for (const engine of bothWays(races)) {
      expect(names(tallies(eventsAt(engine, 1)))).toEqual([['equal', 'a', ['b'], 1]]);
    }
  });

  it('gives an age record to the youngest or oldest of those who beat it, and to nobody else', () => {
    const races = [won('2000-06-01', b), won('2001-06-01', old, [a, kid, c])];
    for (const engine of bothWays(races)) {
      const events = find(eventsAt(engine, 1), START);
      expect(names(events.filter((e) => e.kind === 'youngest'))).toEqual([
        ['youngest', 'kid', [], undefined],
      ]);
      expect(names(events.filter((e) => e.kind === 'oldest'))).toEqual([
        ['oldest', 'old', [], undefined],
      ]);
    }
  });

  it('does not take "oldest" from a holder who is older again today', () => {
    // a was 30 when it was set. b is 31 here, but a is racing too, and is 33.
    const races = [won('2000-06-01', a), won('2003-06-01', b, [a])];
    for (const engine of bothWays(races)) {
      expect(find(eventsAt(engine, 1), { ...START, kind: 'oldest' })).toEqual([]);
      const oldest = standingRecords(engine.state).find(
        (s) => s.event.kind === 'oldest' && s.event.achievement === 'start',
      );
      expect(oldest?.event.holder.ref).toBe('a');
      expect(oldest?.event.race.date).toBe('2000-06-01');
    }
  });

  it('names both when two drivers end a wait, or do it first', () => {
    const fr1: DriverSpec = { ref: 'fr1', nationality: 'French' };
    const fr2: DriverSpec = { ref: 'fr2', nationality: 'French' };
    const podium = { achievement: 'podium', scopeKind: 'nationality' } as const;
    const races = [
      won('2000-06-01', a),
      won('2001-06-01', fr2, [fr1]),
      won('2002-06-01', a),
      won('2010-06-01', fr1, [fr2]),
    ];
    for (const engine of bothWays(races)) {
      expect(names(find(eventsAt(engine, 1), { ...podium, kind: 'first-ever' }))).toEqual([
        ['first-ever', 'fr2', ['fr1'], undefined],
      ]);
      const [since] = find(eventsAt(engine, 3), { ...podium, kind: 'first-since' });
      expect(since?.holder.ref).toBe('fr1');
      expect(since?.sharedWith.map((d) => d.ref)).toEqual(['fr2']);
      expect(since?.displaced?.holder.ref).toBe('fr2');
    }
  });

  it('says only "first" of a scope’s first race, whoever is youngest in it', () => {
    const e = runEngine([race('2000-06-01', [result(old), result(kid, { position: 11 })], 'new')]);
    const events = eventsAt(e, 0);
    expect(find(events, { kind: 'youngest' })).toEqual([]);
    expect(find(events, { kind: 'equal' })).toEqual([]);
    const youngestStart = standingRecords(e.state).find(
      (s) => s.event.kind === 'youngest' && s.event.achievement === 'start',
    );
    expect(youngestStart?.event.holder.ref).toBe('kid');
  });
});

describe('coverage windows', () => {
  const veteranTeam: DriverSpec = { ref: 'vt', team: 'ferrari', dob: '1970-01-01' };
  const newTeam: DriverSpec = { ref: 'nt', team: 'newco', dob: '1985-01-01' };
  const engine = runEngine([
    race('2001-06-01', [result(veteranTeam, { position: 1, fastestLap: true })]),
    race('2004-06-01', [result(veteranTeam, { position: 1, fastestLap: true })]),
    race('2005-06-01', [
      result(newTeam, { position: 1, fastestLap: true }),
      result(veteranTeam, { position: 2 }),
    ]),
  ]);

  it('ignores an achievement before its window entirely', () => {
    expect(find(eventsAt(engine, 0), { achievement: 'fastest-lap' })).toEqual([]);
    const standing = standingRecords(engine.state).find(
      (s) => s.event.kind === 'most' && s.event.achievement === 'fastest-lap',
    );
    expect(standing?.event.value.count).toBe(1);
  });

  it('carries the window on a claim the window truncates', () => {
    const [youngest] = find(eventsAt(engine, 2), {
      kind: 'youngest',
      achievement: 'fastest-lap',
      scopeKind: 'all-time',
    });
    expect(youngest?.coverage).toEqual(FASTEST_LAP_COVERAGE);
  });

  it('drops it where the scope began inside the window — newco’s first fastest lap is a first outright', () => {
    const [first] = find(eventsAt(engine, 2), {
      kind: 'first-ever',
      achievement: 'fastest-lap',
      scopeKind: 'team',
    });
    expect(first?.coverage).toBeNull();
  });

  it('never puts it on a first-since, whose previous occurrence is inside the window', () => {
    const e = runEngine([
      race('2004-06-01', [result(veteranTeam, { position: 1, fastestLap: true })]),
      race('2006-06-01', [result(newTeam, { position: 1 })]),
      race('2010-06-01', [result(veteranTeam, { position: 1, fastestLap: true })]),
    ]);
    const since = find(eventsAt(e, 2), { kind: 'first-since', achievement: 'fastest-lap' });
    expect(since.length).toBeGreaterThan(0);
    for (const event of since) expect(event.coverage).toBeNull();
  });
});

describe('whatIf', () => {
  const history = [
    won('2000-06-01', old, [mid]),
    won('2004-06-01', mid, [old]),
    won('2006-06-01', mid, [old]),
  ];

  it('judges a hypothetical with exactly the rules that judged history', () => {
    const engine = runEngine(history);
    const next = won('2008-06-01', kid, [mid]);
    const hypothetical = next.results[0];
    if (hypothetical === undefined) throw new Error('fixture');
    const predicted = whatIf(engine.state, next.race, hypothetical, 'win');

    const replayed = runEngine([...history, next]);
    const actual = find(replayed.eventsByRace.get(raceId(next.race)) ?? [], {
      holder: 'kid',
      achievement: 'win',
    });
    expect(predicted).toEqual(actual);
    expect(predicted.length).toBeGreaterThan(0);
  });

  it('never mutates the state it reads', () => {
    const engine = runEngine(history);
    const before = JSON.stringify(standingRecords(engine.state));
    const slots = engine.state.slots.size;
    const next = won('2008-06-01', kid, [], 'never-raced-here');
    const hypothetical = next.results[0];
    if (hypothetical === undefined) throw new Error('fixture');
    whatIf(engine.state, next.race, hypothetical, 'win');
    expect(engine.state.slots.size).toBe(slots);
    expect(JSON.stringify(standingRecords(engine.state))).toBe(before);
  });
});

describe('runEngine', () => {
  it('refuses races out of date order rather than computing nonsense', () => {
    expect(() => runEngine([won('2001-01-01', old), won('2000-01-01', old)])).toThrow(/order/);
  });
});
