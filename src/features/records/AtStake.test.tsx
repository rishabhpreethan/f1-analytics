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
import { AtStake } from './AtStake';
import { RECORDS_FIXTURE } from './fixture';
import type { RecordsPayload } from './types';

/**
 * The preview, on the engine's own output for the Hungaroring in July 2026. jsdom performs no
 * layout: the wall, the photographs and the dashes are looked at in a browser.
 */

type Stakes = RecordsPayload['atStake'];
const { asOf, atStake } = RECORDS_FIXTURE;
const race = atStake.race as NonNullable<Stakes['race']>;

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter>
      <CreditsProvider>{children}</CreditsProvider>
    </MemoryRouter>
  );
}
const render = (stakes: Stakes = atStake) =>
  renderBare(<AtStake atStake={stakes} asOf={asOf} />, { wrapper: Wrapper });
const cards = () => screen.getAllByRole('listitem');
const card = (name: string) =>
  screen.getByRole('link', { name }).closest('li') as unknown as HTMLElement;
const showAll = () => userEvent.click(screen.getByRole('button', { name: /^Show all/ }));
/** One driver's stakes and nobody else's. */
const only = (ref: string): Stakes => ({
  ...atStake,
  entries: atStake.entries.filter((entry) => entry.driver.ref === ref),
});

afterEach(cleanup);

describe('the wall — what each driver could take, and by what result', () => {
  it('names the race, its date and the line-up the stakes were judged on', () => {
    render();
    expect(
      screen.getByRole('heading', { level: 2, name: 'At stake at the Hungarian Grand Prix' }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'The biggest record each driver would take with a win, pole or a podium on 26 Jul 2026, judged on the line-up at Spa.',
      ),
    ).toBeTruthy();
  });

  it('says the result, then the record, without guessing a pronoun or a surname', () => {
    render(only('albon'));
    const albon = card('Alexander Albon');
    expect(within(albon).getByText('With a win')).toBeTruthy();
    expect(within(albon).getByText('The first Thai driver ever to win a Grand Prix.')).toBeTruthy();
    expect(albon.textContent).not.toMatch(/\b(he|she|his|her)\b/i);
  });

  it('puts the driver with the biggest stake first, whatever order the payload arrives in', () => {
    const strongest = [...atStake.entries].sort(
      (a, b) => b.record.significance - a.record.significance,
    )[0];
    render({ ...atStake, entries: [...atStake.entries].reverse() });
    expect(within(cards()[0] as HTMLElement).getByRole('link').textContent).toBe(
      strongest?.driver.name,
    );
  });

  it('gives each result one line — the biggest record it would take — in a fixed order', () => {
    const [win] = only('albon').entries;
    if (win === undefined) throw new Error('no fixture stake');
    const lesser = { ...win, record: { ...win.record, id: 'lesser', significance: 1 } };
    const stakes: Stakes = {
      ...atStake,
      entries: [{ ...lesser, outcome: 'podium' }, lesser, { ...win, outcome: 'pole' }, win],
    };
    render(stakes);
    expect(
      [...card('Alexander Albon').querySelectorAll('.stake-outcome')].map((el) => el.textContent),
    ).toEqual(['With a win', 'With pole', 'With a podium']);
  });

  it('names who holds the record now, as a holder and not as a predecessor', () => {
    const held = atStake.entries.find(
      (entry) => entry.record.kind === 'oldest' && entry.record.displaced !== null,
    );
    if (held === undefined) throw new Error('no fixture stake against an age record');
    render({ ...atStake, entries: [held] });
    const text = cards()[0]?.textContent ?? '';
    expect(text).toContain(`Held by ${held.record.displaced?.holder.name ?? ''} since `);
    expect(text).not.toContain('Previously');
  });

  it('holds back a long wall and reveals it on request', async () => {
    render();
    expect(cards()).toHaveLength(8);
    await showAll();
    expect(cards()).toHaveLength(18);
    expect(screen.queryByRole('button', { name: /^Show all/ })).toBeNull();
  });

  it('credits each photograph it shows', () => {
    render(only('albon'));
    expect(
      within(card('Alexander Albon')).getByRole('button', { name: /Photograph of Alex/ }),
    ).toBeTruthy();
  });
});

describe('the track — a reign under threat', () => {
  it('stops short of the race, because the race has not happened', () => {
    const held = atStake.entries.find((entry) => entry.record.displaced !== null);
    if (held === undefined) throw new Error('no fixture stake against a holder');
    const { container } = render({ ...atStake, entries: [held] });
    expect(container.querySelector('.reign-track')?.getAttribute('data-threatened')).toBe('true');
    expect(container.querySelector('.reign-open')).not.toBeNull();
  });

  it('is absent for something nobody has done — there is no reign to draw', () => {
    const { container } = render(only('albon'));
    expect(container.querySelector('.reign-track')).toBeNull();
  });
});

describe('what is not at stake, and what is not known', () => {
  /* "Nothing in the record book turns on it" would be false: smaller records than this page shows
   * can still be in reach. */
  it('names the drivers with no headline record in reach', () => {
    render();
    expect(
      screen.getByText(
        'No headline record is in reach for Max Verstappen, Oscar Piastri, Lando Norris and George Russell.',
      ),
    ).toBeTruthy();
  });

  it('says nothing of the kind when everybody has a stake', () => {
    const refs = new Set(atStake.entries.map((entry) => entry.driver.ref));
    render({ ...atStake, grid: atStake.grid.filter((entry) => refs.has(entry.driver.ref)) });
    expect(screen.queryByText(/No headline record is in reach/)).toBeNull();
  });

  it('says so when no driver has one', () => {
    render({ ...atStake, entries: [] });
    expect(screen.queryByRole('list')).toBeNull();
    expect(
      screen.getByText('No headline record is in reach for anybody on the grid.'),
    ).toBeTruthy();
  });

  it('says the line-up is last season’s when the next race opens a new one', () => {
    render({ ...atStake, race: { ...race, year: 2027, round: 1, date: '2027-03-07' } });
    expect(screen.getByText(/The 2027 line-ups are not in the archive yet\./)).toBeTruthy();
  });

  it('says what a pole counts and where partial data starts, once each', () => {
    render();
    expect(screen.getAllByText(/before any grid penalty/)).toHaveLength(1);
    expect(screen.getAllByText('Qualifying records are complete from 2003.')).toHaveLength(1);
  });

  it('says neither where no pole is at stake', () => {
    render(only('albon'));
    expect(screen.queryByText(/before any grid penalty/)).toBeNull();
    expect(screen.queryByText(/complete from 2003/)).toBeNull();
  });
});

describe('between seasons', () => {
  it('is one sentence, and names the calendar it waits for', () => {
    render({ race: null, grid: [], entries: [] });
    expect(screen.getByRole('heading', { level: 2, name: 'At stake next' })).toBeTruthy();
    expect(
      screen.getByText(
        'There is no next race in the archive yet. The stakes return when the 2027 calendar arrives.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });
});
