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

describe('the masthead — a dateline, not a title card', () => {
  it('names the race and says the page is rewritten after every race', () => {
    render(RECORDS_FIXTURE);
    expect(
      screen.getByRole('heading', { level: 1, name: 'After the Belgian Grand Prix' }),
    ).toBeTruthy();
    expect(screen.getByText(/rewritten after every race/i)).toBeTruthy();
    expect(screen.getByText('No. 1,159')).toBeTruthy();
  });

  it('links the dateline to the race page (§1.0a)', () => {
    render(RECORDS_FIXTURE);
    expect(screen.getByRole('link', { name: '2026 · Round 10' }).getAttribute('href')).toBe(
      '/seasons/2026/races/10',
    );
  });

  it('leads with the news, counted from the payload', () => {
    render(RECORDS_FIXTURE);
    expect(
      screen.getByText('7 records fell at Spa. The oldest of them had stood for 73 years.'),
    ).toBeTruthy();
  });

  it('omits the edition number when the engine does not publish one, and still titles the race', () => {
    const bare = { ...RECORDS_FIXTURE.asOf };
    delete bare.name;
    delete bare.raceNumber;
    render({ ...RECORDS_FIXTURE, asOf: bare });
    expect(screen.queryByText(/^No\./)).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'After Spa' })).toBeTruthy();
  });
});

describe('the hero — the longest reign that ended', () => {
  it('is the most significant record, whatever the payload order', () => {
    render({ ...RECORDS_FIXTURE, latest: [...LATEST_FIXTURE].reverse() });
    expect(
      screen.getByRole('heading', {
        level: 3,
        name: 'The first Italian to win at Spa since Alberto Ascari in 1953.',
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

  it('draws one hero bar, solid, with the new holder’s identity on the cap', () => {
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
      screen.getByRole('button', { name: /Photograph of .* Open the imagery credits/ }),
    ).toBeTruthy();
  });

  it('ends the axis on the race, in ink, and renders both tick sets for CSS to choose', () => {
    const { container } = render(RECORDS_FIXTURE);
    const axis = container.querySelector('.reign-hero .reign-axis');
    const now = axis?.querySelector('[data-now="true"]');
    expect(now?.textContent).toBe('Spa 2026');
    expect(now?.getAttribute('data-edge')).toBe('end');
    expect(axis?.querySelectorAll('[data-compact="true"]')).toHaveLength(4);
    expect(axis?.querySelectorAll('[data-full="true"]')).toHaveLength(9);
  });
});

describe('the list — every other record, on the same axis', () => {
  it('lists the rest in significance order, each as a sentence', () => {
    render(RECORDS_FIXTURE);
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items).toHaveLength(6);
    expect(items[0]?.textContent).toMatch(
      /^The first Italian to take pole at Spa since Giancarlo Fisichella in 2009\./,
    );
  });

  it('names the predecessor of an age record, with the age', () => {
    render(RECORDS_FIXTURE);
    expect(
      screen.getAllByText(/Previously Charles Leclerc, aged 21 years, 320 days, in 2019\./).length,
    ).toBeGreaterThan(0);
  });

  it('draws one row bar per record', () => {
    const { container } = render(RECORDS_FIXTURE);
    expect(container.querySelectorAll(`[data-motion="${REIGN_BAR_ATTR}"]`)).toHaveLength(6);
  });

  it('states the no-birth-date exclusion because the list holds age records (rule 3)', () => {
    render(RECORDS_FIXTURE);
    expect(
      screen.getByText(
        '16 drivers have no recorded date of birth, so no youngest or oldest record can include them.',
      ),
    ).toBeTruthy();
  });

  it('does not state it when no age record is on the page', () => {
    const latest = LATEST_FIXTURE.filter((event) => event.kind === 'first-since');
    render({ ...RECORDS_FIXTURE, latest });
    expect(screen.queryByText(/no recorded date of birth/)).toBeNull();
  });

  it('holds back a long list behind a disclosure, and reveals it on request', async () => {
    const many: RecordEvent[] = Array.from({ length: 12 }, (_, index) => ({
      ...(LATEST_FIXTURE[5] as RecordEvent),
      id: `synthetic-${String(index)}`,
      significance: 0.3 - index / 100,
    }));
    render({ ...RECORDS_FIXTURE, latest: [LATEST_FIXTURE[0] as RecordEvent, ...many] });
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(6);
    await userEvent.click(screen.getByRole('button', { name: 'Show all 13 records from Spa' }));
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(12);
  });
});

describe('modes the latest race does not exercise (§1.0b — the enum is the checklist)', () => {
  const base = LATEST_FIXTURE[0] as RecordEvent;

  it('a gap is drawn in outline, from the year the gap began', () => {
    const gap: RecordEvent = { ...base, displaced: null, gapYears: 52 };
    const { container } = render({ ...RECORDS_FIXTURE, latest: [gap] });
    const bar = container.querySelector(`[data-motion="${REIGN_HERO_BAR_ATTR}"]`);
    expect(bar?.getAttribute('data-mode')).toBe('gap');
    expect(container.querySelector('.reign-pin-year')?.textContent).toBe('1974');
    expect(screen.getByText('Nobody had done it for')).toBeTruthy();
  });

  it('a first-ever with no scope start draws no bar and prints "1st ever", never a number', () => {
    const first: RecordEvent = { ...base, kind: 'first-ever', displaced: null };
    const { container } = render({ ...RECORDS_FIXTURE, latest: [first] });
    expect(container.querySelector(`[data-motion="${REIGN_HERO_BAR_ATTR}"]`)).toBeNull();
    expect(container.querySelector('.reign-figure-value')?.textContent).toBe('1st');
    expect(container.querySelector('.reign-figure-value')?.hasAttribute('data-reign-count')).toBe(
      false,
    );
    expect(container.querySelector('.reign-figure-unit')?.textContent).toBe('ever');
  });

  it('a windowed record hatches what it cannot see and says so in words (rule 2)', () => {
    const windowed: RecordEvent = {
      ...(LATEST_FIXTURE[5] as RecordEvent),
      achievement: 'fastest-lap',
      coverage: { since: 2004, note: 'Fastest laps are recorded from 2004.' },
    };
    const { container } = render({ ...RECORDS_FIXTURE, latest: [windowed] });
    expect(container.querySelector('.reign-unrecorded')).not.toBeNull();
    const until = container
      .querySelector<HTMLElement>('.reign-track')
      ?.style.getPropertyValue('--reign-unrecorded');
    expect(Number.parseFloat(until ?? '')).toBeCloseTo(70.6, 0);
    expect(screen.getByText('Fastest laps are recorded from 2004.')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3 }).textContent).not.toMatch(/\bever\b/);
  });
});

describe('the states', () => {
  it('a race that broke nothing has a sentence, not a blank', () => {
    render({ ...RECORDS_FIXTURE, latest: [] });
    expect(screen.getAllByText('Nothing in the record book moved at Spa.').length).toBeGreaterThan(
      0,
    );
    expect(screen.queryByRole('list')).toBeNull();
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
