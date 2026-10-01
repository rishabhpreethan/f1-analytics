import { describe, expect, it } from 'vitest';
import { LATEST_FIXTURE, RECORDS_FIXTURE } from './fixture';
import {
  archiveTicks,
  axisPosition,
  capitalise,
  circuitShort,
  displacedLine,
  excludedNote,
  formatAge,
  formatReign,
  fractionalYear,
  latestLead,
  rankLatest,
  recordClaim,
  recordSentence,
  reignOf,
} from './presenters';
import type { RecordEvent } from './types';

const AS_OF = RECORDS_FIXTURE.asOf;
const byId = (id: string): RecordEvent => {
  const found = LATEST_FIXTURE.find((event) => event.id === id);
  if (found === undefined) throw new Error(`fixture has no ${id}`);
  return found;
};

/** A synthetic record, for the states the latest race does not happen to exercise (§1.0b). */
function event(overrides: Partial<RecordEvent>): RecordEvent {
  return {
    id: 'synthetic',
    kind: 'youngest',
    achievement: 'win',
    scope: { kind: 'all-time' },
    holder: { ref: 'someone', name: 'Some One' },
    value: {},
    displaced: null,
    coverage: null,
    significance: 0.5,
    ...overrides,
  };
}

describe('rule 1 — a sentence a person would say', () => {
  it('says the Spa headline the way a commentator would', () => {
    expect(recordClaim(byId('first-since:win:nationality-circuit:Italian:spa'))).toBe(
      'the first Italian to win at Spa since Alberto Ascari in 1953',
    );
  });

  it('names a team and a circuit together in the order people say them', () => {
    expect(recordClaim(byId('youngest:win:team-circuit:mercedes:spa'))).toBe(
      'the youngest driver ever to win for Mercedes at Spa, aged 19 years, 328 days',
    );
  });

  it('uses the short name of a circuit, never the archive name', () => {
    expect(recordClaim(byId('youngest:pole:circuit:spa'))).not.toMatch(/Francorchamps/);
    expect(circuitShort({ ref: 'hungaroring', name: 'Hungaroring' })).toBe('the Hungaroring');
  });

  it('falls back to the archive name for a circuit it has no short form for — long, never wrong', () => {
    expect(circuitShort({ ref: 'pescara', name: 'Pescara Circuit' })).toBe('Pescara Circuit');
  });

  it('puts the default object on an unplaced verb', () => {
    expect(recordClaim(event({ scope: { kind: 'nationality', nationality: 'Brazilian' } }))).toBe(
      'the youngest Brazilian ever to win a Grand Prix',
    );
    expect(recordClaim(event({ achievement: 'pole' }))).toBe(
      'the youngest driver ever to take pole position',
    );
  });

  it('says "most" as a count among a group, without a tautological "Grand Prix starts at"', () => {
    expect(
      recordClaim(event({ kind: 'most', achievement: 'start', scope: { kind: 'all-time' } })),
    ).toBe('the most Grand Prix starts by any driver');
    expect(
      recordClaim(
        event({
          kind: 'most',
          achievement: 'start',
          scope: { kind: 'circuit', circuit: { ref: 'monza', name: 'x' } },
        }),
      ),
    ).toBe('the most starts at Monza by any driver');
  });

  it('a first-ever says "ever" and a first-since names who came before', () => {
    expect(
      recordClaim(
        event({
          kind: 'first-ever',
          scope: {
            kind: 'nationality-circuit',
            nationality: 'Thai',
            circuit: { ref: 'miami', name: 'Miami International Autodrome' },
          },
        }),
      ),
    ).toBe('the first Thai ever to win at Miami');
  });

  it('a first-since with no named predecessor still states a year, from the gap', () => {
    expect(recordClaim(event({ kind: 'first-since', gapYears: 52 }), AS_OF)).toBe(
      'the first driver to win a Grand Prix since 1974',
    );
  });

  it('says an unknown achievement plainly rather than dropping the record', () => {
    expect(recordClaim(event({ achievement: 'grand-slam' }))).toBe(
      'the youngest driver ever to record a grand slam',
    );
  });

  it('the full sentence leads with the holder', () => {
    expect(recordSentence(byId('first-since:win:nationality-circuit:Italian:spa'))).toBe(
      'Andrea Kimi Antonelli — the first Italian to win at Spa since Alberto Ascari in 1953.',
    );
  });

  it('capitalises the first letter only', () => {
    expect(capitalise('the Hungaroring')).toBe('The Hungaroring');
  });
});

describe('rule 2 — never overclaim a windowed record', () => {
  const windowed = event({
    achievement: 'fastest-lap',
    coverage: { since: 2004, note: 'Fastest laps are recorded from 2004.' },
    value: { ageExact: { years: 19, days: 335 } },
  });

  it('a windowed youngest says "since 2004" and never "ever"', () => {
    const claim = recordClaim(windowed);
    expect(claim).toBe(
      'the youngest driver to set a fastest lap since 2004, aged 19 years, 335 days',
    );
    expect(claim).not.toMatch(/\bever\b|history/);
  });

  it('a windowed first-ever is a first "in the record since", never "ever"', () => {
    const claim = recordClaim({ ...windowed, kind: 'first-ever' });
    expect(claim).toBe('the first driver to set a fastest lap in the record since 2004');
    expect(claim).not.toMatch(/\bever\b/);
  });

  it('a windowed most carries the window too', () => {
    expect(recordClaim({ ...windowed, kind: 'most' })).toBe(
      'the most fastest laps by any driver since 2004',
    );
  });

  it('"ever" appears only on a whole-archive record', () => {
    for (const fixture of LATEST_FIXTURE) {
      if (/\bever\b/.test(recordClaim(fixture))) expect(fixture.coverage).toBeNull();
    }
  });
});

describe('rule 3 — state what is excluded', () => {
  it('sizes the exclusion', () => {
    expect(excludedNote(16)).toBe(
      '16 drivers have no recorded date of birth, so no youngest or oldest record can include them.',
    );
    expect(excludedNote(1)).toMatch(/^1 driver has/);
  });

  it('says nothing when nothing is excluded', () => {
    expect(excludedNote(0)).toBeNull();
  });
});

describe('ages and the predecessor line', () => {
  it('prints an exact age as a record book does', () => {
    expect(formatAge({ ageExact: { years: 21, days: 1 } })).toBe('21 years, 1 day');
  });

  it('never derives a day count from a fraction — it prints the fraction, floored', () => {
    expect(formatAge({ age: 19.98 })).toBe('19.9 years');
    expect(formatAge({})).toBeNull();
  });

  it('names who held an age record, at what age and when', () => {
    expect(displacedLine(byId('youngest:win:circuit:spa'))).toBe(
      'Previously Charles Leclerc, aged 21 years, 320 days, in 2019.',
    );
  });

  it('a first-since gets no second line — its sentence already names the predecessor', () => {
    expect(displacedLine(byId('first-since:win:nationality-circuit:Italian:spa'))).toBeNull();
  });
});

describe('the reign — what the bar draws', () => {
  it('a displaced record reigns from the date it was set', () => {
    const reign = reignOf(byId('first-since:win:nationality-circuit:Italian:spa'), AS_OF);
    expect(reign.mode).toBe('reign');
    expect(reign.startYear).toBe(1953);
    expect(reign.years).toBeCloseTo(73.08);
    expect(reign.holder?.name).toBe('Alberto Ascari');
  });

  it('a first-since with only a gap is drawn as a gap', () => {
    const reign = reignOf(event({ kind: 'first-since', gapYears: 52 }), AS_OF);
    expect(reign).toMatchObject({ mode: 'gap', startYear: 1974, years: 52, holder: null });
  });

  it('a first-ever with no scope start draws NO bar — a bar from 1950 would invent a scope', () => {
    const reign = reignOf(event({ kind: 'first-ever' }), AS_OF);
    expect(reign).toMatchObject({ mode: 'first', start: null, years: null });
  });

  it('a first-ever with a scope start is drawn from it', () => {
    const reign = reignOf(event({ kind: 'first-ever', scopeSince: 2022 }), AS_OF);
    expect(reign.start).toBe(2022);
    expect(reign.years).toBeGreaterThan(4.5);
  });
});

describe('how long — always floored', () => {
  it.each([
    [73.08, '73', 'years'],
    [55.8, '55', 'years'],
    [16.88, '16.8', 'years'],
    [10.9, '10.9', 'years'],
    [7.0, '7', 'years'],
    [1.04, '1', 'year'],
    [0.5, '6', 'months'],
    [0.04, '14', 'days'],
  ])('%f years reads %s %s', (years, figure, unit) => {
    expect(formatReign(years)).toEqual({ figure, unit });
  });

  it('never rounds up — 55.8 is not 56', () => {
    expect(formatReign(55.99).figure).toBe('55');
  });
});

describe('the axis', () => {
  it('a date is a fractional year', () => {
    expect(fractionalYear('1953-01-01')).toBe(1953);
    expect(fractionalYear('2026-07-19')).toBeGreaterThan(2026.54);
    expect(fractionalYear('2026-07-19')).toBeLessThan(2026.55);
    expect(fractionalYear('1999')).toBe(1999);
  });

  it('runs from 1950 to the latest race, and a reign ending now touches the right edge', () => {
    expect(axisPosition(1950, AS_OF)).toBe(0);
    expect(axisPosition(fractionalYear(AS_OF.date), AS_OF)).toBe(1);
    expect(axisPosition(2100, AS_OF)).toBe(1);
  });

  it('places Ascari’s 1953 about 4% in', () => {
    expect(axisPosition(fractionalYear('1953-06-21'), AS_OF)).toBeCloseTo(0.0453, 3);
  });

  it('labels decades at full width and ends on the latest race', () => {
    const ticks = archiveTicks(AS_OF, false);
    expect(ticks.map((tick) => tick.year)).toEqual([
      1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020, 2026,
    ]);
    expect(ticks.at(-1)).toMatchObject({ at: 1, isNow: true });
  });

  it('drops to four ticks when compact, so 2020 and 2026 cannot collide at 390px', () => {
    expect(archiveTicks(AS_OF, true).map((tick) => tick.year)).toEqual([1950, 1975, 2000, 2026]);
  });

  it('drops a decade tick within four years of the end', () => {
    const ticks = archiveTicks({ year: 2022, date: '2022-11-20' }, false);
    expect(ticks.map((tick) => tick.year)).not.toContain(2020);
  });
});

describe('the lead', () => {
  it('counts what fell and names the oldest reign that ended', () => {
    expect(latestLead(LATEST_FIXTURE, AS_OF)).toBe(
      '7 records fell at Spa. The oldest of them had stood for 73 years.',
    );
  });

  it('has a designed sentence for a race that moved nothing', () => {
    expect(latestLead([], AS_OF)).toBe('Nothing in the record book moved at Spa.');
  });

  it('omits the reign clause when nothing that fell had a length', () => {
    expect(latestLead([event({ kind: 'first-ever' })], AS_OF)).toBe('1 record fell at Spa.');
  });

  it('ranks by significance, not by payload order', () => {
    const shuffled = [...LATEST_FIXTURE].reverse();
    expect(rankLatest(shuffled)[0]?.id).toBe('first-since:win:nationality-circuit:Italian:spa');
  });
});
