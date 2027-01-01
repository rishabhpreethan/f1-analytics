// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { META_REAL } from '@schemas/meta.fixture';
import {
  laps2026Fixture,
  practice2026Fixture,
  race1988Fixture,
  race2026Fixture,
  stints2026Fixture,
} from '@schemas/race.fixture';
import type { RacePractice as RacePracticePayload } from '@schemas/race';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RaceDeepDive } from '@/routes/RaceDeepDive';
import { RacePractice } from './RacePractice';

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

/**
 * Practice is closed until it is clicked (Rishabh, 2026-12-31). The first half checks that on the
 * assembled page, against the requests it makes; the second half checks what opens.
 *
 * jsdom opens a `<details>` on a click and fires `toggle`, and does no layout: how it looks, open or
 * closed, is not tested here.
 */

const PRACTICE_PATH = '/api/seasons/2026/races/1/practice';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** The whole page, with every request answered and recorded. */
function openPage(path: string, practiceStatus = 200) {
  const asked: string[] = [];
  const answers: Record<string, unknown> = {
    '/api/meta': META_REAL,
    '/api/seasons/2026/races/1': race2026Fixture,
    '/api/seasons/2026/races/1/laps': laps2026Fixture,
    '/api/seasons/2026/races/1/stints': stints2026Fixture,
    [PRACTICE_PATH]: practice2026Fixture,
    '/api/seasons/1988/races/1': race1988Fixture,
  };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      asked.push(url);
      const failed = url === PRACTICE_PATH && practiceStatus !== 200;
      const body = failed ? { error: { code: 'INTERNAL', message: 'x' } } : answers[url];
      return Promise.resolve(
        new Response(JSON.stringify(body), {
          status: failed ? practiceStatus : 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    }),
  );
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } })}
    >
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/seasons/:year/races/:round" element={<RaceDeepDive />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return asked;
}

describe('practice on the race page', () => {
  it('is one closed line, and asks for nothing until it is clicked', async () => {
    const asked = openPage('/seasons/2026/races/1');
    const line = await screen.findByText('Practice sessions');
    expect(line.closest('details')?.open).toBe(false);
    await waitFor(() => {
      expect(asked).toContain('/api/seasons/2026/races/1/stints');
    });
    expect(asked).not.toContain(PRACTICE_PATH);

    fireEvent.click(line);
    expect(await screen.findByRole('table', { name: /Practice 1/ })).toBeTruthy();
    expect(line.closest('details')?.open).toBe(true);
    expect(asked.filter((url) => url === PRACTICE_PATH)).toHaveLength(1);
  });

  it('closes again on a second click, and does not ask twice', async () => {
    const asked = openPage('/seasons/2026/races/1');
    const line = await screen.findByText('Practice sessions');
    fireEvent.click(line);
    await screen.findByRole('table', { name: /Practice 1/ });
    fireEvent.click(line);
    await waitFor(() => {
      expect(line.closest('details')?.open).toBe(false);
    });
    fireEvent.click(line);
    await waitFor(() => {
      expect(line.closest('details')?.open).toBe(true);
    });
    expect(asked.filter((url) => url === PRACTICE_PATH)).toHaveLength(1);
  });

  it('is not there at all on a race with no practice laps', async () => {
    openPage('/seasons/1988/races/1');
    await screen.findByText('Classification');
    expect(screen.queryByText('Practice sessions')).toBeNull();
  });

  it('says so inside the section when the request fails, and leaves the page alone', async () => {
    openPage('/seasons/2026/races/1', 500);
    fireEvent.click(await screen.findByText('Practice sessions'));
    expect(await screen.findByText('Practice could not load')).toBeTruthy();
    expect(screen.getByText('Classification')).toBeTruthy();
  });
});

const show = (practice: RacePracticePayload = practice2026Fixture) =>
  render(
    <MemoryRouter>
      <RacePractice
        practice={practice}
        errorCode={null}
        open
        onToggle={() => undefined}
        onRetry={() => undefined}
      />
    </MemoryRouter>,
  );

const rowsOf = (name: RegExp) =>
  within(screen.getByRole('table', { name }))
    .getAllByRole('row')
    .slice(1)
    .map((tr) =>
      within(tr)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    );

describe('RacePractice — what opens', () => {
  it('shows the first session: driver, fastest lap, gap and laps', () => {
    show();
    const [first, second] = rowsOf(/Practice 1/);
    expect(first?.[0]).toContain('Charles Leclerc');
    expect(first?.slice(1)).toEqual(['1:20.267', '—', '33']);
    expect(second?.slice(1)).toEqual(['1:20.736', '+0.469', '30']);
  });

  it('changes session with a button, and says which one is showing', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Practice 3' }));
    expect(screen.getByRole('button', { name: 'Practice 3', pressed: true })).toBeTruthy();
    expect(rowsOf(/Practice 3/)[0]?.[1]).toBe('1:19.053');
    expect(screen.queryByRole('table', { name: /Practice 1/ })).toBeNull();
  });

  it('says “No time” for a driver who set none, never a zero', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Practice 3' }));
    const sainz = rowsOf(/Practice 3/).find((cells) => cells[0]?.includes('Sainz'));
    expect(sainz?.slice(1)).toEqual(['No time', '—', '1']);
  });

  it('names a session that is not in the data, and opens on one that is', () => {
    show({
      ...practice2026Fixture,
      sessions: practice2026Fixture.sessions.map((s) =>
        s.type === 'FP1' ? { ...s, results: [] } : s,
      ),
    });
    expect(screen.getByRole('table', { name: /Practice 2/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Practice 1' })).toBeNull();
    expect(screen.getByText(/Practice 1 is missing from the data/)).toBeTruthy();
  });

  it('has no buttons on a sprint weekend, which has one session', () => {
    show({ ...practice2026Fixture, sessions: practice2026Fixture.sessions.slice(0, 1) });
    expect(screen.getByRole('table', { name: /Practice 1/ })).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});
