import { describe, expect, it } from 'vitest';
import { FASTEST_LAP_COVERAGE } from './dimensions';
import { type RawEvent, raceId, runEngine } from './engine';
import { type DriverSpec, race, result, won } from './fixture';
import { eventId, fold, toRecordEvent } from './fold';

/**
 * Implied duplicates (prototype defect 1). The prototype's top five lines at Spa were one
 * fact five times; these pin the relation that folds them and the cases it must not touch.
 */

const vet: DriverSpec = { ref: 'vet', dob: '1987-07-03', nationality: 'German', team: 'tr' };
const ver: DriverSpec = { ref: 'ver', dob: '1997-09-30', nationality: 'Dutch', team: 'rb' };
const others: DriverSpec[] = [
  { ref: 'p2', dob: '1970-01-01', nationality: 'British', team: 'x' },
  { ref: 'p3', dob: '1971-01-01', nationality: 'British', team: 'y' },
];

function lastRaceEvents(engine: ReturnType<typeof runEngine>): RawEvent[] {
  const last = engine.races.at(-1);
  if (last === undefined) throw new Error('fixture');
  return engine.eventsByRace.get(raceId(last.race)) ?? [];
}

describe('fold', () => {
  // vet becomes the youngest winner; eight years later ver takes it, at another circuit.
  const engine = runEngine([
    won('2008-09-14', vet, others, 'monza'),
    won('2010-06-01', others[0] ?? vet, [others[1] ?? vet], 'monza'),
    won('2016-05-15', ver, others, 'catalunya'),
  ]);
  const raw = lastRaceEvents(engine);
  const folded = fold(raw);

  it('collapses the youngest win, podium and start, in every scope, into one line', () => {
    const youngest = folded.filter((e) => e.holder.ref === 'ver' && e.kind === 'youngest');
    expect(youngest).toHaveLength(1);
    const [line] = youngest;
    expect(line?.achievement).toBe('win');
    expect(line?.scopeKind).toBe('all-time');
    // The absorbed facts are listed, not lost.
    expect(line?.implies).toContainEqual({ achievement: 'podium', scope: { kind: 'all-time' } });
    expect(line?.implies.some((i) => i.scope.kind === 'team')).toBe(false); // ver's team is new: first-ever, not youngest
  });

  it('never folds across kinds — "first Dutch winner" survives beside "youngest winner"', () => {
    const kinds = new Set(folded.filter((e) => e.holder.ref === 'ver').map((e) => e.kind));
    expect(kinds).toContain('youngest');
    expect(kinds).toContain('first-ever');
  });

  it('keeps a narrower first-ever folded under the broader one it follows from', () => {
    const firstEver = folded.filter(
      (e) => e.holder.ref === 'ver' && e.kind === 'first-ever' && e.achievement === 'win',
    );
    // Dutch, team rb, Dutch-at-catalunya, rb-at-catalunya, catalunya(not first: no) — the
    // broadest survives and the rest are its implications.
    const scopes = firstEver.map((e) => e.scopeKind);
    expect(scopes).not.toContain('nationality-circuit');
    expect(scopes).not.toContain('team-circuit');
  });

  it('is total: every raw event is either kept or listed in exactly one keeper’s implies', () => {
    const implied = folded.reduce((n, e) => n + e.implies.length, 0);
    expect(folded.length + implied).toBe(raw.length);
  });

  it('is deterministic — the output does not depend on input order', () => {
    const reversed = fold([...raw].reverse());
    expect(reversed.map(eventId)).toEqual(folded.map(eventId));
  });
});

describe('fold, when drivers share a record', () => {
  const fr = (ref: string): DriverSpec => ({ ref, dob: '1980-01-01', nationality: 'French' });
  const gb = (ref: string): DriverSpec => ({ ref, dob: '1980-01-01', nationality: 'British' });
  const shared = (events: ReturnType<typeof fold>, achievement: string) =>
    events
      .filter((e) => e.achievement === achievement && e.scopeKind === 'nationality')
      .map((e) => [e.kind, e.holder.ref, e.sharedWith.map((d) => d.ref)]);

  it('keeps a shared podium out of one driver’s win, so the other is still named', () => {
    // Forty races without a French driver on the podium, then a one-two.
    const drought = Array.from({ length: 40 }, (_, i) =>
      race(`${String(1960 + i)}-06-01`, [
        result(gb('g1'), { position: 1 }),
        result(fr('back'), { position: 9 }),
      ]),
    );
    const engine = runEngine([
      ...drought,
      race('2000-06-01', [result(fr('one'), { position: 1 }), result(fr('two'), { position: 2 })]),
    ]);
    const folded = fold(lastRaceEvents(engine));
    expect(shared(folded, 'win')).toEqual([['first-ever', 'one', []]]);
    expect(shared(folded, 'podium')).toEqual([['first-ever', 'one', ['two']]]);
  });

  it('still folds what one of the sharers did in a narrower scope', () => {
    // French and British drivers take the most podiums together; each also takes the most by
    // their own nationality at the circuit, which the wider record already says.
    const engine = runEngine([
      ...Array.from({ length: 3 }, (_, i) =>
        won(`${String(1990 + i)}-06-01`, fr('f0'), [gb('g0')], 'spa'),
      ),
      ...Array.from({ length: 4 }, (_, i) =>
        won(`${String(2000 + i)}-06-01`, gb('g1'), [fr('f1')], 'spa'),
      ),
    ]);
    const most = fold(lastRaceEvents(engine)).filter(
      (e) => e.kind === 'most' && e.achievement === 'podium',
    );
    expect(most.map((e) => [e.scopeKind, e.holder.ref, e.sharedWith.map((d) => d.ref)])).toEqual([
      ['all-time', 'g1', ['f1']],
    ]);
  });
});

describe('fold keeps a different, bigger record visible', () => {
  it('does not bury a more significant podium record under a weaker win record', () => {
    // An ancient youngest-podium mark (1960) and a fresh youngest-win mark (2019): the
    // 2020 driver breaks both. The podium mark stood 60 years, so it must stand alone.
    const a: DriverSpec = { ref: 'a', dob: '1940-01-01' };
    const b: DriverSpec = { ref: 'b', dob: '1998-01-01' };
    const c: DriverSpec = { ref: 'c', dob: '2001-06-01' };
    const filler = Array.from({ length: 40 }, (_, i) => ({
      ref: `f${String(i)}`,
      dob: '1920-01-01',
    }));
    const history = [
      race('1960-06-01', [result(filler[0] ?? a, { position: 1 }), result(a, { position: 3 })]),
      ...filler.map((f, i) =>
        race(`${String(1961 + i)}-06-01`, [
          result(f, { position: 1 }),
          result(filler[(i + 1) % 40] ?? f, { position: 2 }),
        ]),
      ),
      race('2019-06-01', [result(b, { position: 1 })]),
      race('2020-06-01', [result(c, { position: 1 })]),
    ];
    const folded = fold(lastRaceEvents(runEngine(history)));
    const allTimeYoungest = folded.filter(
      (e) => e.kind === 'youngest' && e.scopeKind === 'all-time',
    );
    const podium = allTimeYoungest.find((e) => e.achievement === 'podium');
    const win = allTimeYoungest.find((e) => e.achievement === 'win');
    expect(podium).toBeDefined();
    expect(win).toBeDefined();
    expect(podium?.significance ?? 0).toBeGreaterThan(win?.significance ?? 0);
  });

  it('does not let a windowed record absorb a full-archive one', () => {
    const d: DriverSpec = { ref: 'd', dob: '2000-01-01' };
    const e = runEngine([
      race('1990-06-01', [result(old())]),
      race('2005-06-01', [result(old(), { fastestLap: true })]),
      race('2018-06-01', [result(d, { position: 1, fastestLap: true })]),
    ]);
    const folded = fold(lastRaceEvents(e));
    const lap = folded.find((x) => x.achievement === 'fastest-lap' && x.kind === 'youngest');
    expect(lap?.coverage).toEqual(FASTEST_LAP_COVERAGE);
    expect(lap?.implies.some((i) => i.achievement === 'start')).toBe(false);
  });
});

function old(): DriverSpec {
  return { ref: 'old', dob: '1960-01-01' };
}

describe('toRecordEvent', () => {
  it('publishes optional magnitudes only where the kind defines them', () => {
    const e = runEngine([won('2000-06-01', old()), won('2001-06-01', ver)]);
    const youngest = fold(lastRaceEvents(e)).find((x) => x.kind === 'youngest');
    if (youngest === undefined) throw new Error('fixture');
    const out = toRecordEvent(youngest);
    expect(out.achievers).toBe(1);
    expect('gapYears' in out).toBe(false);
    expect('racesWithout' in out).toBe(false);
    expect(out.id).toBe(eventId(youngest));
  });
});
