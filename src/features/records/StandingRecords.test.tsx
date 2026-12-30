// @vitest-environment jsdom
import { cleanup, render as renderBare, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  Object.defineProperty(globalThis, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (media: string) => ({
      matches: media.includes('reduce'),
      media,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
});

import { REIGN_BAR_ATTR } from '@/lib/motion/records';
import { RECORDS_FIXTURE } from './fixture';
import { StandingRecords } from './StandingRecords';
import type { StandingRecord } from './types';

/**
 * **What this file can prove, and what it cannot.** jsdom performs no layout, so whether the bars
 * line up with the axis, reach the edge or collide with a label is looked at in a browser. What it
 * proves is what the section says about each record, and which mark it asks for.
 */

const { asOf, standing } = RECORDS_FIXTURE;
const byId = (id: string) => standing.find((record) => record.id === id) as StandingRecord;
const OLDEST_WIN = byId('1951-4:fagioli:win:oldest:all');
const OLDEST_PODIUM = byId('1950-1:fagioli:podium:oldest:all');
const OLDEST_POLE = byId('2003-1:michael_schumacher:pole:oldest:all');
const MOST_WINS = byId('2020-12:hamilton:win:most:all');

const render = (records: readonly StandingRecord[] = standing, excluded = 0) =>
  renderBare(<StandingRecords records={records} asOf={asOf} excludedNoBirthDate={excluded} />, {
    wrapper: MemoryRouter,
  });

const rows = () => screen.getAllByRole('listitem');
const only = (record: StandingRecord) => {
  render([record]);
  return rows()[0] as HTMLElement;
};

afterEach(cleanup);

describe('the list — every all-time record, oldest first', () => {
  it('draws one row per record, from 1950 to this season', () => {
    render();
    expect(rows()).toHaveLength(15);
    expect(within(rows()[0] as HTMLElement).getByText(/held since 1950/)).toBeTruthy();
    expect(within(rows()[14] as HTMLElement).getByText(/held since 2026/)).toBeTruthy();
  });

  it('sorts by the date each was taken, whatever order the payload arrives in', () => {
    render([...standing].reverse());
    expect(within(rows()[0] as HTMLElement).getByText(/held since 1950/)).toBeTruthy();
  });

  it('says how many there are and how long the oldest has been held', () => {
    render();
    expect(
      screen.getByText(
        '15 all-time records as they stand today. The longest-held has not changed hands for 76 years.',
      ),
    ).toBeTruthy();
  });

  it('is absent when the archive holds no record to stand', () => {
    const { container } = render([]);
    expect(container.innerHTML).toBe('');
  });
});

describe('a row — the claim, the holder and how long', () => {
  it('says the record, who holds it, since when, from whom, for how long and in what order', () => {
    const row = only(OLDEST_WIN);
    expect(row.textContent).toContain(
      'The oldest driver ever to win a Grand Prix, aged 53 years, 22 days.',
    );
    expect(within(row).getByRole('link', { name: 'Luigi Fagioli' }).getAttribute('href')).toBe(
      '/drivers/fagioli',
    );
    expect(row.textContent).toContain('held since 1951');
    expect(row.textContent).toContain('Previously Nino Farina');
    expect(row.textContent).toContain('75years');
    expect(row.textContent).toContain('2nd holder');
  });

  it('prints the number a "most" record stands at', () => {
    expect(only(MOST_WINS).textContent).toContain(
      `The most wins by any driver:\u00a0${String(MOST_WINS.value.count)}.`,
    );
  });

  /* The value is today's and the date is when the record was first taken: Fagioli took the oldest
   * podium in May 1950 and was 53 in July 1951. "Set in 1950, aged 53" would be false. */
  it('never says a record was set in the year it was taken', () => {
    render();
    expect(screen.queryByText(/\bset (in|on)\b/i)).toBeNull();
  });

  it('names nobody before the first holder', () => {
    const row = only(OLDEST_PODIUM);
    expect(row.textContent).not.toContain('Previously');
    expect(row.textContent).toContain('1st holder');
  });
});

describe('a tie — everyone level is named', () => {
  const tied = (names: string[]): StandingRecord => ({
    ...MOST_WINS,
    coHolders: names.map((name) => ({ ref: name.toLowerCase(), name })),
  });

  it('names one', () => {
    expect(only(tied(['Prost'])).textContent).toContain('level with Prost');
  });

  it('names all of several', () => {
    expect(only(tied(['Prost', 'Senna', 'Clark'])).textContent).toContain(
      'level with Prost, Senna and Clark',
    );
  });

  it('gives no order to a record that has only ever been shared', () => {
    const row = only({ ...tied(['Prost']), lineageLength: 0 });
    expect(row.textContent).not.toMatch(/\d(st|nd|rd|th) holder/);
  });
});

describe('what the data can and cannot say', () => {
  it('a record from partial data carries its first year, its hatch, and never "ever"', () => {
    const row = only(OLDEST_POLE);
    expect(row.textContent).toContain('since 2003');
    expect(row.textContent).toContain('Qualifying records are complete from 2003.');
    expect(row.textContent).not.toMatch(/\bever\b/);
    expect(row.querySelector('.reign-unrecorded')).not.toBeNull();
  });

  /* The archive's pole is the fastest qualifier. Schumacher was that at Monaco in 2012 and started
   * sixth; Webber is the official polesitter. The row has to say which one it counts. */
  it('says what a pole counts, on every pole record and on no other', () => {
    render();
    const noted = rows().filter((row) => /before any grid penalty/.test(row.textContent ?? ''));
    expect(noted).toHaveLength(3);
    for (const row of noted) expect(row.textContent).toMatch(/pole position/);
  });

  it('sizes the drivers no age record can include, and says nothing when there are none', () => {
    render(standing, 8);
    expect(screen.getByText(/^8 drivers have no recorded date of birth/)).toBeTruthy();
    cleanup();
    render();
    expect(screen.queryByText(/no recorded date of birth/)).toBeNull();
  });
});

describe('the track', () => {
  it('runs a solid bar into the edge — a reign that has not ended', () => {
    const { container } = render();
    const bars = [...container.querySelectorAll(`[data-motion="${REIGN_BAR_ATTR}"]`)];
    expect(bars).toHaveLength(15);
    for (const bar of bars) expect(bar.getAttribute('data-mode')).toBe('standing');
  });

  it('starts Fagioli’s bar at July 1951, 2% into the archive', () => {
    const track = only(OLDEST_WIN).querySelector<HTMLElement>('.reign-track');
    expect(Number.parseFloat(track?.style.getPropertyValue('--reign-start') ?? '')).toBeCloseTo(
      1.96,
      1,
    );
  });

  it('colours the cap by the team the holder took it with', () => {
    const track = only(MOST_WINS).querySelector<HTMLElement>('.reign-track');
    expect(track?.style.getPropertyValue('--identity')).toContain('mercedes');
  });
});
