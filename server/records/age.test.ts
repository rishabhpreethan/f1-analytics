import { describe, expect, it } from 'vitest';
import { ageOn, dayNumber, round1, yearsBetween } from './age';

describe('ageOn', () => {
  it('gives the broadcaster figure, completed years plus days since the birthday', () => {
    // Verstappen, 2015 Australian GP — 17 years 166 days, the youngest start in the archive.
    const age = ageOn('1997-09-30', '2015-03-15');
    expect(age).toMatchObject({ years: 17, daysSinceBirthday: 166 });
    // Verstappen, 2016 Spanish GP — 18 years 228 days.
    expect(ageOn('1997-09-30', '2016-05-15')).toMatchObject({ years: 18, daysSinceBirthday: 228 });
  });

  it('compares on whole days, so the decimal is display-only', () => {
    const a = ageOn('2000-01-01', '2020-01-01');
    const b = ageOn('2000-01-01', '2020-01-02');
    expect(a?.days).toBe(7305);
    expect((b?.days ?? 0) - (a?.days ?? 0)).toBe(1);
    expect(a?.decimal).toBeCloseTo(20, 2);
  });

  it('counts the birthday itself as day 0 of the new year', () => {
    expect(ageOn('1990-06-15', '2010-06-15')).toMatchObject({ years: 20, daysSinceBirthday: 0 });
    expect(ageOn('1990-06-15', '2010-06-14')).toMatchObject({ years: 19, daysSinceBirthday: 364 });
  });

  it('takes a 29 February birthday as 1 March in a common year, keeping days within 0–365', () => {
    expect(ageOn('1932-02-29', '1955-02-28')).toMatchObject({ years: 22, daysSinceBirthday: 364 });
    expect(ageOn('1932-02-29', '1955-03-01')).toMatchObject({ years: 23, daysSinceBirthday: 0 });
    expect(ageOn('1932-02-29', '1956-02-29')).toMatchObject({ years: 24, daysSinceBirthday: 0 });
  });

  it('refuses a missing birth date and a date before the birth rather than inventing an age', () => {
    expect(ageOn(null, '2020-01-01')).toBeNull();
    expect(ageOn('2020-01-02', '2020-01-01')).toBeNull();
  });
});

describe('yearsBetween / dayNumber / round1', () => {
  it('measures in mean Gregorian years', () => {
    expect(round1(yearsBetween('2008-09-14', '2016-05-15'))).toBe(7.7);
    expect(round1(yearsBetween('1953-06-21', '2026-07-19'))).toBe(73.1);
  });

  it('returns the same day number for the same date every time (memoised)', () => {
    expect(dayNumber('1970-01-02')).toBe(1);
    expect(dayNumber('1970-01-02')).toBe(1);
  });
});
