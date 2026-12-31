import { describe, expect, it } from 'vitest';
import { recordEventSchema, recordScopeSchema, recordValueSchema } from './records';

/** What the contract refuses to let mean two things, exercised without a database. */

const circuit = { ref: 'spa', name: 'Spa' };
const event = {
  id: '2026-10:antonelli:win:first-since:nat=Italian|circuit=spa',
  kind: 'first-since',
  achievement: 'win',
  scope: { kind: 'nationality-circuit', nationality: 'Italian', countryCode: 'ITA', circuit },
  race: { year: 2026, round: 10, name: 'Belgian Grand Prix', date: '2026-07-19', circuit },
  holder: { ref: 'antonelli', name: 'Andrea Kimi Antonelli' },
  sharedWith: [],
  team: { ref: 'mercedes', name: 'Mercedes' },
  value: {},
  displaced: {
    holder: { ref: 'ascari', name: 'Alberto Ascari' },
    value: {},
    since: '1953-06-21',
    stoodYears: 73.1,
  },
  gapYears: 73.1,
  racesWithout: 41,
  coverage: null,
  implies: [],
  significance: 34.8,
};

describe('recordScopeSchema', () => {
  it('requires exactly the fields its kind names', () => {
    expect(recordScopeSchema.safeParse({ kind: 'all-time' }).success).toBe(true);
    expect(recordScopeSchema.safeParse({ kind: 'circuit', circuit }).success).toBe(true);
    expect(recordScopeSchema.safeParse({ kind: 'circuit' }).success).toBe(false);
    expect(recordScopeSchema.safeParse({ kind: 'all-time', circuit }).success).toBe(false);
    expect(
      recordScopeSchema.safeParse({ kind: 'team-circuit', team: circuit, circuit }).success,
    ).toBe(true);
    expect(
      recordScopeSchema.safeParse({ kind: 'nationality-circuit', nationality: 'Italian' }).success,
    ).toBe(false);
  });
});

describe('recordValueSchema', () => {
  it('bounds the days since a birthday', () => {
    expect(recordValueSchema.safeParse({ ageParts: { years: 19, days: 365 } }).success).toBe(true);
    expect(recordValueSchema.safeParse({ ageParts: { years: 19, days: 366 } }).success).toBe(false);
  });
});

describe('recordEventSchema', () => {
  it('accepts a real event from the engine', () => {
    expect(recordEventSchema.safeParse(event).success).toBe(true);
  });

  it('refuses a field the contract does not define', () => {
    expect(recordEventSchema.safeParse({ ...event, sentence: 'Antonelli wins' }).success).toBe(
      false,
    );
  });

  it('refuses an achievement the engine does not measure — front-row was withdrawn', () => {
    expect(recordEventSchema.safeParse({ ...event, achievement: 'front-row' }).success).toBe(false);
  });

  it('refuses a significance outside 0–100', () => {
    expect(recordEventSchema.safeParse({ ...event, significance: 101 }).success).toBe(false);
  });
});
