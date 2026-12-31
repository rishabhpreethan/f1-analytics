import { describe, expect, it } from 'vitest';
import { FASTEST_LAP_COVERAGE } from './dimensions';
import type { RawEvent } from './engine';
import { SIGNIFICANCE_THRESHOLD, coverageFactor, saturate, significance } from './significance';

/**
 * The significance formula's **consequences**, not its constants. Each case is an ordering a
 * person would agree with on sight; a re-weighting that breaks one has made the ranking
 * worse, whatever it did to the numbers. The live-archive cases (Spa 2026, Spain 2016,
 * Portugal 2020) are in `queries/records.test.ts`.
 */

const race = {
  year: 2026,
  round: 10,
  name: 'Belgian Grand Prix',
  date: '2026-07-19',
  circuit: { ref: 'spa', name: 'Spa' },
};

/** `undefined` in an override **removes** the field, so a test can say "no achievers". */
type Overrides = { [K in keyof RawEvent]?: RawEvent[K] | undefined };

function event(overrides: Overrides): RawEvent {
  const merged: Record<string, unknown> = {
    kind: 'youngest',
    achievement: 'win',
    scopeKind: 'all-time',
    scopeKey: 'all',
    scope: { kind: 'all-time' },
    race,
    holder: { ref: 'h', name: 'H' },
    team: { ref: 't', name: 'T' },
    value: { age: 19.5 },
    displaced: { holder: { ref: 'd', name: 'D' }, value: {}, since: '2008-09-14', stoodYears: 8 },
    achievers: 100,
    coverage: null,
    ...overrides,
  };
  for (const key of Object.keys(merged)) if (merged[key] === undefined) delete merged[key];
  return merged as unknown as RawEvent;
}

const displacedFor = (stoodYears: number) => ({
  holder: { ref: 'd', name: 'D' },
  value: {},
  since: '1953-06-21',
  stoodYears,
});

describe('saturate', () => {
  it('is 0 at 0, 1 at its saturation point, monotone, and never above 1', () => {
    expect(saturate(0, 25)).toBe(0);
    expect(saturate(25, 25)).toBeCloseTo(1, 10);
    expect(saturate(1000, 25)).toBe(1);
    expect(saturate(5, 25)).toBeLessThan(saturate(10, 25));
    expect(saturate(-3, 25)).toBe(0);
  });
});

describe('significance — orderings it must preserve', () => {
  it('ranks beating one of a hundred above beating the sole previous holder', () => {
    expect(significance(event({ achievers: 100 }))).toBeGreaterThan(
      significance(event({ achievers: 1 })),
    );
  });

  it('ranks displacing a long-standing mark above displacing a recent one', () => {
    expect(significance(event({ displaced: displacedFor(20) }))).toBeGreaterThan(
      significance(event({ displaced: displacedFor(1) })),
    );
  });

  it('ranks a scope that went 73 years without a win above one that went 6', () => {
    const since = (gapYears: number) =>
      event({
        kind: 'first-since',
        scopeKind: 'nationality-circuit',
        scope: {
          kind: 'nationality-circuit',
          nationality: 'Italian',
          circuit: race.circuit,
        },
        displaced: displacedFor(gapYears),
        gapYears,
        racesWithout: 41,
        achievers: undefined,
      });
    expect(significance(since(73))).toBeGreaterThan(significance(since(6)));
  });

  it('ranks a long first-since in a narrow scope above beating its sole holder in it — the Ascari case', () => {
    const scope = {
      kind: 'nationality-circuit' as const,
      nationality: 'Italian',
      circuit: race.circuit,
    };
    const firstSince = event({
      kind: 'first-since',
      scopeKind: 'nationality-circuit',
      scope,
      displaced: displacedFor(73.1),
      gapYears: 73.1,
      racesWithout: 41,
      achievers: undefined,
    });
    const youngestOfOne = event({
      scopeKind: 'nationality-circuit',
      scope,
      displaced: displacedFor(73.1),
      achievers: 1,
    });
    expect(significance(firstSince)).toBeGreaterThan(significance(youngestOfOne));
  });

  it('ranks the same record all-time above the same record in a narrower scope', () => {
    expect(significance(event({}))).toBeGreaterThan(
      significance(
        event({ scopeKind: 'team', scope: { kind: 'team', team: { ref: 't', name: 'T' } } }),
      ),
    );
  });

  it('ranks a window-truncated claim below the same claim made over the whole archive', () => {
    expect(coverageFactor(event({ coverage: FASTEST_LAP_COVERAGE }))).toBeLessThan(1);
    expect(significance(event({ coverage: FASTEST_LAP_COVERAGE }))).toBeLessThan(
      significance(event({})),
    );
    // A truncated first-ever is weaker still: it is really a first-since of unknown gap.
    expect(
      coverageFactor(event({ kind: 'first-ever', coverage: FASTEST_LAP_COVERAGE })),
    ).toBeLessThan(coverageFactor(event({ coverage: FASTEST_LAP_COVERAGE })));
  });

  it('gives a first-ever with no prior races in the scope nothing — an inaugural race is not a record', () => {
    expect(
      significance(
        event({
          kind: 'first-ever',
          scopeKind: 'circuit',
          scope: { kind: 'circuit', circuit: race.circuit },
          displaced: null,
          racesWithout: 0,
          achievers: undefined,
        }),
      ),
    ).toBe(0);
  });

  it('stays within 0–100', () => {
    const strongest = event({ displaced: displacedFor(100), achievers: 1000 });
    expect(significance(strongest)).toBeLessThanOrEqual(100);
    expect(significance(strongest)).toBeGreaterThan(SIGNIFICANCE_THRESHOLD);
  });
});
