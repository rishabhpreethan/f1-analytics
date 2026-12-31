import { describe, expect, it } from 'vitest';
import { LATEST_FIXTURE, RECORDS_FIXTURE } from './fixture';
import {
  archiveTicks,
  axisPosition,
  capitalise,
  circuitShort,
  cutNote,
  displacedLine,
  excludedNote,
  formatAge,
  formatReign,
  fractionalYear,
  holdersOf,
  latestLead,
  noteSentence,
  rankLatest,
  recordClaim,
  recordSentence,
  reignOf,
} from './presenters';
import { ordinal } from '@/lib/ordinal';
import type { RecordEvent } from './types';

const AS_OF = RECORDS_FIXTURE.asOf;
const COUNTS = RECORDS_FIXTURE.latestCounts;
const ID = {
  ascari: '2026-10:antonelli:win:first-since:nat=Italian|circuit=spa',
  youngestWin: '2026-10:antonelli:win:youngest:circuit=spa',
  oldestStart: '2026-10:hamilton:start:oldest:nat=British|circuit=spa',
};
const byId = (id: string): RecordEvent => {
  const found = LATEST_FIXTURE.find((event) => event.id === id);
  if (found === undefined) throw new Error(`fixture has no ${id}`);
  return found;
};

/** The one windowed achievement, from the engine's standing records: the flag is complete from 2004. */
const windowed = (): RecordEvent => {
  const found = RECORDS_FIXTURE.standing.find(
    (r) => r.id === '2025-3:antonelli:fastest-lap:youngest:all',
  );
  if (found === undefined) throw new Error('fixture has no windowed record');
  return found;
};

/** A synthetic record, for the states the latest race does not happen to exercise (§1.0b). */
function event(overrides: Partial<RecordEvent>): RecordEvent {
  return { ...byId(ID.youngestWin), id: 'synthetic', displaced: null, ...overrides };
}

describe('the fixture is the engine’s, and exercises what it claims to', () => {
  it('is the latest race the brief describes', () => {
    expect(AS_OF).toMatchObject({ year: 2026, round: 10, name: 'Belgian Grand Prix' });
  });

  it('holds a windowed record, so rule 2 is tested on real output', () => {
    expect(windowed().coverage?.since).toBe(2004);
  });
});

describe('rule 1 — a sentence a person would say', () => {
  it('says the Spa headline the way a commentator would', () => {
    expect(recordClaim(byId(ID.ascari))).toBe(
      'the first Italian driver to win at Spa since Alberto Ascari in 1953',
    );
  });

  it('puts a nationality and a circuit together, with the age as a person says it', () => {
    expect(recordClaim(byId(ID.oldestStart))).toBe(
      'the oldest British driver ever to start at Spa, aged 41 years, 193 days',
    );
  });

  it('a demonym is always followed by a noun — "the first French to" is not English', () => {
    expect(
      recordClaim(
        event({ kind: 'first-ever', scope: { kind: 'nationality', nationality: 'French' } }),
      ),
    ).toBe('the first French driver ever to win a Grand Prix');
  });

  it('names a team and a circuit in the order people say them', () => {
    expect(
      recordClaim(
        event({
          scope: {
            kind: 'team-circuit',
            team: { ref: 'mercedes', name: 'Mercedes' },
            circuit: { ref: 'spa', name: 'Circuit de Spa-Francorchamps' },
          },
        }),
      ),
    ).toBe('the youngest driver ever to win for Mercedes at Spa, aged 19 years, 328 days');
  });

  it('uses the short name of a circuit, never the archive name', () => {
    expect(recordClaim(byId(ID.youngestWin))).not.toMatch(/Francorchamps/);
    expect(circuitShort({ ref: 'hungaroring', name: 'Hungaroring' })).toBe('the Hungaroring');
  });

  it('falls back to the archive name for a circuit it has no short form for — long, never wrong', () => {
    expect(circuitShort({ ref: 'pescara', name: 'Pescara Circuit' })).toBe('Pescara Circuit');
  });

  it('puts the default object on an unplaced verb', () => {
    expect(recordClaim(event({ scope: { kind: 'all-time' }, value: {} }))).toBe(
      'the youngest driver ever to win a Grand Prix',
    );
    expect(
      recordClaim(event({ achievement: 'pole', scope: { kind: 'all-time' }, value: {} })),
    ).toBe('the youngest driver ever to take pole position');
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

  it('a first-ever for a team says "for", as the stakes at the Hungaroring need', () => {
    expect(
      recordClaim(
        event({
          kind: 'first-ever',
          scope: { kind: 'team', team: { ref: 'aston_martin', name: 'Aston Martin' } },
        }),
      ),
    ).toBe('the first driver ever to win for Aston Martin');
  });

  it('never says a driver is the first since themselves', () => {
    const own = event({
      kind: 'first-since',
      achievement: 'podium',
      scope: { kind: 'nationality', nationality: 'Thai', countryCode: 'THA' },
      holder: { ref: 'albon', name: 'Alexander Albon' },
      displaced: {
        holder: { ref: 'albon', name: 'Alexander Albon' },
        value: {},
        since: '2020-11-29',
        stoodYears: 5.7,
      },
    });
    expect(recordClaim(own)).toBe('the first Thai driver to finish on the podium since 2020');
  });

  it('a first-since with no named predecessor still states a year, from the gap', () => {
    expect(recordClaim(event({ kind: 'first-since', gapYears: 52 }), AS_OF)).toBe(
      'the first driver to win at Spa since 1974',
    );
  });

  it('the full sentence leads with the holder', () => {
    expect(recordSentence(byId(ID.ascari))).toBe(
      'Andrea Kimi Antonelli — the first Italian driver to win at Spa since Alberto Ascari in 1953.',
    );
  });

  it('capitalises the first letter only', () => {
    expect(capitalise('the Hungaroring')).toBe('The Hungaroring');
  });

  it('turns an engine note into a sentence without rewriting it', () => {
    expect(noteSentence('qualifying records are complete from 2003')).toBe(
      'Qualifying records are complete from 2003.',
    );
    expect(noteSentence('Already a sentence.')).toBe('Already a sentence.');
  });
});

describe('rule 2 — never overclaim a windowed record', () => {
  it('the real windowed record says "since 2004" and never "ever"', () => {
    const claim = recordClaim(windowed());
    expect(claim).toBe(
      'the youngest driver to set a fastest lap since 2004, aged 18 years, 224 days',
    );
    expect(claim).not.toMatch(/\bever\b|history/);
  });

  it('a windowed first-ever is a first "in the record since", never "ever"', () => {
    const claim = recordClaim({ ...windowed(), kind: 'first-ever' });
    expect(claim).toBe('the first driver to set a fastest lap in the record since 2004');
    expect(claim).not.toMatch(/\bever\b/);
  });

  it('a windowed most carries the window too', () => {
    expect(recordClaim({ ...windowed(), kind: 'most' })).toBe(
      'the most fastest laps by any driver since 2004',
    );
  });

  it('"ever" appears only on a whole-archive record — over every record in the payload', () => {
    const all = [
      ...RECORDS_FIXTURE.latest,
      ...RECORDS_FIXTURE.standing,
      ...RECORDS_FIXTURE.atStake.entries.map((stake) => stake.record),
    ];
    expect(all.length).toBeGreaterThan(40);
    for (const record of all) {
      if (/\bever\b/.test(recordClaim(record))) expect(record.coverage).toBeNull();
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

  it('says nothing when nothing is excluded — which is the present archive', () => {
    expect(RECORDS_FIXTURE.excludedNoBirthDate).toBe(0);
    expect(excludedNote(0)).toBeNull();
  });

  it('says what the significance threshold left out, with both numbers', () => {
    expect(cutNote(COUNTS)).toBe(
      'These are the 6 that clear the engine’s significance threshold. 13 smaller records from the same race are not shown.',
    );
    expect(cutNote({ distinct: 6, shown: 6 })).toBeNull();
  });
});

describe('ages and the predecessor line', () => {
  it('prints an exact age as a record book does', () => {
    expect(formatAge({ ageParts: { years: 21, days: 1 } })).toBe('21 years, 1 day');
  });

  it('never derives a day count from a fraction — it prints the fraction, floored', () => {
    expect(formatAge({ age: 19.98 })).toBe('19.9 years');
    expect(formatAge({})).toBeNull();
  });

  it('names who held an age record, at what age and when', () => {
    expect(displacedLine(byId(ID.oldestStart))).toBe(
      'Previously Graham Hill, aged 41 years, 112 days, in 1967.',
    );
  });

  it('a first-since gets no second line — its sentence already names the predecessor', () => {
    expect(displacedLine(byId(ID.ascari))).toBeNull();
  });
});

describe('the reign — what the bar draws', () => {
  it('a displaced record reigns from the date it was set', () => {
    const reign = reignOf(byId(ID.ascari), AS_OF);
    expect(reign.mode).toBe('reign');
    expect(reign.startYear).toBe(1953);
    expect(reign.years).toBeCloseTo(73.1);
    expect(reign.holder?.name).toBe('Alberto Ascari');
  });

  it('a first-since with only a gap is drawn as a gap', () => {
    const reign = reignOf(event({ kind: 'first-since', gapYears: 52 }), AS_OF);
    expect(reign).toMatchObject({ mode: 'gap', startYear: 1974, years: 52, holder: null });
  });

  it('a first-ever draws NO bar — a bar from 1950 would invent a scope that did not exist', () => {
    expect(reignOf(event({ kind: 'first-ever' }), AS_OF)).toMatchObject({
      mode: 'first',
      start: null,
      years: null,
    });
  });
});

describe('how long — always floored', () => {
  it.each([
    [73.1, '73', 'years'],
    [59.1, '59', 'years'],
    [55.8, '55', 'years'],
    [16.9, '16.9', 'years'],
    [16.88, '16.8', 'years'],
    [7.0, '7', 'years'],
    [1.04, '1', 'year'],
    [0.5, '6', 'months'],
    [0.04, '14', 'days'],
  ])('%f years reads %s %s', (years, figure, unit) => {
    expect(formatReign(years)).toEqual({ figure, unit });
  });

  it('never rounds up — 55.99 is not 56', () => {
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

  it('places Ascari’s 1953 about 4.5% in', () => {
    expect(axisPosition(fractionalYear('1953-06-21'), AS_OF)).toBeCloseTo(0.0453, 3);
  });

  it('labels decades at full width and ends on the latest race', () => {
    const ticks = archiveTicks(AS_OF, false);
    expect(ticks.map((tick) => tick.year)).toEqual([
      1950, 1960, 1970, 1980, 1990, 2000, 2010, 2026,
    ]);
    expect(ticks.at(-1)).toMatchObject({ at: 1, isNow: true });
  });

  it('drops to four ticks when compact, so 2020 and 2026 cannot collide at 390px', () => {
    expect(archiveTicks(AS_OF, true).map((tick) => tick.year)).toEqual([1950, 1975, 2000, 2026]);
  });

  /* The narrowest full axis is the list's at 1024px: 405px, so a year is ~5.4px. The end label is
   * 27px, right-aligned; a decade label is 27px, centred. Clear of each other from nine years. */
  it('keeps every decade label clear of the end label on the narrowest full axis', () => {
    for (let year = 2020; year <= 2040; year += 1) {
      const ticks = archiveTicks({ year, date: `${String(year)}-12-06` }, false);
      const last = ticks.at(-2);
      if (last === undefined) throw new Error('no decade tick');
      expect((1 - last.at) * 405).toBeGreaterThan(27 + 27 / 2);
    }
  });
});

describe('the lead', () => {
  it('counts what the engine says fell — distinct, not the shown list — and the oldest reign', () => {
    expect(latestLead(LATEST_FIXTURE, AS_OF, COUNTS)).toBe(
      '19 records fell at Spa. The oldest of them had stood for 73 years.',
    );
  });

  it('has a designed sentence for a race that moved nothing', () => {
    expect(latestLead([], AS_OF, { distinct: 0, shown: 0 })).toBe(
      'Nothing in the record book moved at Spa.',
    );
  });

  it('omits the reign clause when nothing shown had a length', () => {
    expect(latestLead([event({ kind: 'first-ever' })], AS_OF, { distinct: 1, shown: 1 })).toBe(
      '1 record fell at Spa.',
    );
  });

  it('ranks by significance, not by payload order', () => {
    expect(rankLatest([...LATEST_FIXTURE].reverse())[0]?.id).toBe(ID.ascari);
  });
});

describe('still standing', () => {
  it('counts holders in English', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 112].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '22nd',
      '112th',
    ]);
  });
});

describe('a record two drivers reached together', () => {
  const hamilton = { ref: 'hamilton', name: 'Lewis Hamilton' };
  const alonso = { ref: 'alonso', name: 'Fernando Alonso' };
  const bottas = { ref: 'bottas', name: 'Valtteri Bottas' };
  const starts = (overrides: Partial<RecordEvent>) =>
    event({ kind: 'most', achievement: 'start', value: { count: 18 }, ...overrides });

  it('names everybody, the holder first', () => {
    expect(holdersOf(starts({ holder: hamilton, sharedWith: [alonso] }))).toEqual([
      hamilton,
      alonso,
    ]);
    expect(recordSentence(starts({ holder: hamilton, sharedWith: [alonso] }))).toMatch(
      /^Lewis Hamilton and Fernando Alonso — the most starts/,
    );
    expect(recordSentence(starts({ holder: hamilton, sharedWith: [alonso, bottas] }))).toMatch(
      /^Lewis Hamilton, Fernando Alonso and Valtteri Bottas — /,
    );
  });

  it('does not say "since Alonso" when Alonso is one of them', () => {
    const since = event({
      kind: 'first-since',
      holder: hamilton,
      sharedWith: [alonso],
      displaced: { holder: alonso, value: {}, since: '2012-06-24', stoodYears: 8 },
    });
    expect(recordClaim(since)).toMatch(/ since 2012$/);
  });
});
