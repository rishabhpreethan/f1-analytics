// @vitest-environment jsdom
import { cleanup, render as renderBare, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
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

import { CreditsProvider } from '@/features/credits/CreditsProvider';
import { REIGN_BAR_ATTR, REIGN_HERO_BAR_ATTR } from '@/lib/motion/records';
import { LATEST_FIXTURE, RECORDS_FIXTURE } from './fixture';
import { RecordsPage } from './RecordsPage';
import type { RecordEvent, RecordsPayload } from './types';

/**
 * **What this file can prove, and what it cannot.** jsdom performs no layout, so nothing here says
 * whether the 73-year bar is 96% of the page wide, whether the pin collides with the figure, or
 * whether the axis lines up with the list's tracks on screen. Those are named in the hand-off. What
 * it proves is the contract: what the page says, what it links to, which marks it draws in which
 * mode, and the states.
 */

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter>
      <CreditsProvider>{children}</CreditsProvider>
    </MemoryRouter>
  );
}

const render = (
  data: RecordsPayload | null,
  extra: Partial<Parameters<typeof RecordsPage>[0]> = {},
) =>
  renderBare(
    <RecordsPage data={data} pending={false} error={null} onRetry={() => undefined} {...extra} />,
    { wrapper: Wrapper },
  );

afterEach(cleanup);

/** The first section. The page has two lists, and these tests are about the news. */
const news = () => screen.getByRole('region', { name: 'What the Belgian Grand Prix changed' });

const ASCARI = '2026-10:antonelli:win:first-since:nat=Italian|circuit=spa';
const POLE = '2026-10:antonelli:pole:youngest:circuit=spa';
const pick = (id: string) => LATEST_FIXTURE.find((event) => event.id === id) as RecordEvent;
/** Fastest laps are the one record with a window, and no race in the fixture set one. */
const WINDOWED = RECORDS_FIXTURE.standing.find(
  (record) => record.id === '2025-3:antonelli:fastest-lap:youngest:all',
) as RecordEvent;

describe('the masthead — a dateline, not a title card', () => {
  it('names the race and says the page is rewritten after every race', () => {
    render(RECORDS_FIXTURE);
    expect(
      screen.getByRole('heading', { level: 1, name: 'After the Belgian Grand Prix' }),
    ).toBeTruthy();
    expect(screen.getByText(/rewritten after every race/i)).toBeTruthy();
    expect(screen.getByText('19 Jul 2026')).toBeTruthy();
  });

  it('links the dateline to the race page (§1.0a)', () => {
    render(RECORDS_FIXTURE);
    expect(screen.getByRole('link', { name: '2026 · Round 10' }).getAttribute('href')).toBe(
      '/seasons/2026/races/10',
    );
  });

  it('leads with the news — the engine’s distinct count, not the length of the list', () => {
    render(RECORDS_FIXTURE);
    expect(
      screen.getByText('19 records fell at Spa. The oldest of them had stood for 73 years.'),
    ).toBeTruthy();
  });
});

describe('the hero — the longest reign that ended', () => {
  it('is the most significant record, whatever the payload order', () => {
    render({ ...RECORDS_FIXTURE, latest: [...LATEST_FIXTURE].reverse() });
    expect(
      screen.getByRole('heading', {
        level: 3,
        name: 'The first Italian driver to win at Spa since Alberto Ascari in 1953.',
      }),
    ).toBeTruthy();
  });

  it('prints how long it stood as the page’s largest figure, ready to count', () => {
    const { container } = render(RECORDS_FIXTURE);
    const value = container.querySelector('.reign-figure-value');
    expect(value?.textContent).toBe('73');
    expect(value?.getAttribute('data-reign-count')).toBe('73');
    expect(container.querySelector('.reign-figure-unit')?.textContent).toBe('years');
    expect(screen.getByText('The record had stood for')).toBeTruthy();
  });

  it('pins the start of the reign to Ascari, 1953, at its fraction of the archive', () => {
    const { container } = render(RECORDS_FIXTURE);
    const plot = container.querySelector<HTMLElement>('.reign-plot');
    const start = Number.parseFloat(plot?.style.getPropertyValue('--reign-start') ?? '');
    expect(start).toBeCloseTo(4.53, 1);
    const pin = container.querySelector('.reign-pin');
    expect(pin?.textContent).toBe('1953Alberto Ascari');
    expect(pin?.getAttribute('data-flip')).toBe('false');
  });

  it('draws one hero bar, solid, with the new holder’s team on the cap', () => {
    const { container } = render(RECORDS_FIXTURE);
    const bars = container.querySelectorAll(`[data-motion="${REIGN_HERO_BAR_ATTR}"]`);
    expect(bars).toHaveLength(1);
    expect(bars[0]?.getAttribute('data-mode')).toBe('reign');
    const track = bars[0]?.closest<HTMLElement>('.reign-track');
    expect(track?.style.getPropertyValue('--identity')).toBe('var(--team-mercedes)');
  });

  it('links the holder to the driver profile (§1.0a)', () => {
    render(RECORDS_FIXTURE);
    const links = screen.getAllByRole('link', { name: 'Andrea Kimi Antonelli' });
    expect(links[0]?.getAttribute('href')).toBe('/drivers/antonelli');
  });

  it('credits the portrait beside it, because CC BY asks for visible attribution', () => {
    render(RECORDS_FIXTURE);
    expect(
      within(news()).getByRole('button', { name: /Photograph of .* Open the imagery credits/ }),
    ).toBeTruthy();
  });

  it('ends the axis on the race, in ink, and renders both tick sets for CSS to choose', () => {
    const { container } = render(RECORDS_FIXTURE);
    const axis = container.querySelector('.reign-hero .reign-axis');
    const now = axis?.querySelector('[data-now="true"]');
    expect(now?.textContent).toBe('2026');
    expect(now?.getAttribute('data-edge')).toBe('end');
    expect(axis?.querySelectorAll('[data-compact="true"]')).toHaveLength(4);
    expect(axis?.querySelectorAll('[data-full="true"]')).toHaveLength(8);
  });
});

describe('the list — every other record, on the same axis', () => {
  it('lists the rest in significance order, each as a sentence', () => {
    render(RECORDS_FIXTURE);
    const items = within(within(news()).getByRole('list')).getAllByRole('listitem');
    expect(items).toHaveLength(5);
    expect(items[0]?.textContent).toMatch(
      /^The youngest driver ever to win at Spa, aged 19 years, 328 days\./,
    );
  });

  it('names the predecessor of an age record, with the age', () => {
    render(RECORDS_FIXTURE);
    expect(
      screen.getByText(/Previously Graham Hill, aged 41 years, 112 days, in 1967\./),
    ).toBeTruthy();
  });

  it('colours each cap by that row’s own holder — Hamilton’s Ferrari, Lindblad’s RB', () => {
    render(RECORDS_FIXTURE);
    const identities = [...news().querySelectorAll<HTMLElement>('.reign-row .reign-track')].map(
      (track) => track.style.getPropertyValue('--identity'),
    );
    expect(identities).toContain('var(--team-ferrari)');
    expect(identities).toContain('var(--team-rb)');
  });

  it('draws one row bar per record', () => {
    render(RECORDS_FIXTURE);
    expect(news().querySelectorAll(`[data-motion="${REIGN_BAR_ATTR}"]`)).toHaveLength(5);
  });

  it('hatches what a windowed record cannot see, and says why (rule 2)', () => {
    render({ ...RECORDS_FIXTURE, latest: [pick(ASCARI), WINDOWED] });
    const row = news().querySelector('.reign-row');
    expect(row?.textContent).toContain('since 2004');
    expect(row?.querySelector('.reign-unrecorded')).not.toBeNull();
    const until = row
      ?.querySelector<HTMLElement>('.reign-track')
      ?.style.getPropertyValue('--reign-unrecorded');
    expect(Number.parseFloat(until ?? '')).toBeCloseTo(70.5, 0);
    expect(row?.textContent).toContain('Fastest-lap records are complete from 2004.');
    expect(row?.textContent).not.toMatch(/\bever\b/);
  });

  it('says what the significance threshold left out', () => {
    render(RECORDS_FIXTURE);
    expect(screen.getByText(/13 smaller records from the same race are not shown\./)).toBeTruthy();
  });

  it('states a no-birth-date exclusion when there is one and an age record is shown (rule 3)', () => {
    render({ ...RECORDS_FIXTURE, excludedNoBirthDate: 16 });
    expect(
      within(news()).getByText(
        '16 drivers have no recorded date of birth, so no youngest or oldest record can include them.',
      ),
    ).toBeTruthy();
  });

  it('says nothing about exclusions on the present archive, where there are none', () => {
    render(RECORDS_FIXTURE);
    expect(screen.queryByText(/no recorded date of birth/)).toBeNull();
  });

  it('holds back a long list behind a disclosure, and reveals it on request', async () => {
    const many: RecordEvent[] = Array.from({ length: 12 }, (_, index) => ({
      ...pick(POLE),
      id: `synthetic-${String(index)}`,
      significance: 10 - index / 10,
    }));
    render({ ...RECORDS_FIXTURE, latest: [pick(ASCARI), ...many] });
    expect(within(within(news()).getByRole('list')).getAllByRole('listitem')).toHaveLength(6);
    await userEvent.click(screen.getByRole('button', { name: 'Show all 13 records from Spa' }));
    expect(within(within(news()).getByRole('list')).getAllByRole('listitem')).toHaveLength(12);
  });
});

describe('a record several drivers reached together', () => {
  const together = (index: number): RecordsPayload => ({
    ...RECORDS_FIXTURE,
    latest: LATEST_FIXTURE.map((event, i) =>
      i === index
        ? {
            ...event,
            sharedWith: [
              { ref: 'alonso', name: 'Fernando Alonso' },
              { ref: 'ocon', name: 'Esteban Ocon' },
            ],
          }
        : event,
    ),
  });

  it.each([
    ['the hero', 0, '.reign-hero-holder'],
    ['a row', 1, '.reign-row-meta'],
  ])('%s names and links every one of them', (_, index, selector) => {
    render(together(index));
    const line = news().querySelector<HTMLElement>(selector);
    if (line === null) throw new Error(`no ${selector}`);
    const holder = LATEST_FIXTURE[index]?.holder.name ?? '';
    expect(line.textContent).toMatch(new RegExp(`^${holder}, Fernando Alonso and Esteban Ocon`));
    expect(within(line).getByRole('link', { name: 'Fernando Alonso' }).getAttribute('href')).toBe(
      '/drivers/alonso',
    );
    expect(within(line).getByRole('link', { name: 'Esteban Ocon' }).getAttribute('href')).toBe(
      '/drivers/ocon',
    );
  });
});

describe('modes the latest race does not exercise (§1.0b — the enum is the checklist)', () => {
  it('a gap is drawn in outline, from the year the gap began', () => {
    const gap: RecordEvent = { ...pick(ASCARI), displaced: null, gapYears: 52 };
    const { container } = render({ ...RECORDS_FIXTURE, latest: [gap] });
    const bar = container.querySelector(`[data-motion="${REIGN_HERO_BAR_ATTR}"]`);
    expect(bar?.getAttribute('data-mode')).toBe('gap');
    expect(container.querySelector('.reign-pin-year')?.textContent).toBe('1974');
    expect(screen.getByText('Nobody had done it for')).toBeTruthy();
  });

  it('a first-ever draws no bar and prints "1st ever", never a number', () => {
    const first: RecordEvent = { ...pick(ASCARI), kind: 'first-ever', displaced: null };
    const { container } = render({ ...RECORDS_FIXTURE, latest: [first] });
    expect(container.querySelector(`[data-motion="${REIGN_HERO_BAR_ATTR}"]`)).toBeNull();
    const value = container.querySelector('.reign-figure-value');
    expect(value?.textContent).toBe('1st');
    expect(value?.hasAttribute('data-reign-count')).toBe(false);
    expect(container.querySelector('.reign-figure-unit')?.textContent).toBe('ever');
  });

  it('a windowed hero hatches what it cannot see', () => {
    const { container } = render({ ...RECORDS_FIXTURE, latest: [WINDOWED] });
    expect(container.querySelector('.reign-hero .reign-unrecorded')).not.toBeNull();
    expect(within(news()).getByRole('heading', { level: 3 }).textContent).not.toMatch(/\bever\b/);
  });
});

describe('the states', () => {
  it('a race that broke nothing has a sentence, not a blank', () => {
    render({
      ...RECORDS_FIXTURE,
      latest: [],
      latestCounts: { raw: 0, distinct: 0, shown: 0 },
    });
    expect(screen.getAllByText('Nothing in the record book moved at Spa.').length).toBeGreaterThan(
      0,
    );
    expect(within(news()).queryByRole('list')).toBeNull();
  });

  it('a race whose records all fell below the threshold says so, rather than "nothing moved"', () => {
    render({ ...RECORDS_FIXTURE, latest: [], latestCounts: { raw: 4, distinct: 3, shown: 0 } });
    expect(
      screen.getByText('3 small records changed hands at Spa, and none of them is a headline.'),
    ).toBeTruthy();
    expect(screen.queryByText(/Nothing in the record book moved/)).toBeNull();
  });

  it('loading holds the geometry and keeps a level-one heading', () => {
    const { container } = render(null, { pending: true });
    expect(screen.getByRole('heading', { level: 1, name: 'Records' })).toBeTruthy();
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(container.querySelector('.skeleton-records-track')).not.toBeNull();
  });

  it('an error offers a retry and its code', async () => {
    const onRetry = vi.fn();
    render(null, { error: { code: 'INTERNAL' }, onRetry });
    expect(screen.getByText('The record book could not be loaded')).toBeTruthy();
    expect(screen.getByText('INTERNAL')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /Try again/ }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('the sections below the news', () => {
  it('previews the next race, then lists every all-time record still standing', () => {
    render(RECORDS_FIXTURE);
    const standing = screen.getByRole('region', { name: 'Still standing' });
    expect(within(standing).getAllByRole('listitem')).toHaveLength(15);
    const stakes = screen.getByRole('region', { name: 'At stake at the Hungarian Grand Prix' });
    const follows = (a: HTMLElement, b: HTMLElement) =>
      (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    expect(follows(news(), stakes)).toBe(true);
    expect(follows(stakes, standing)).toBe(true);
  });
});
