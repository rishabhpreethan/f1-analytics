// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { CreditsProvider } from '@/features/credits/CreditsProvider';
import { carFor, logoFor } from '@/features/credits/imagery';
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

import type { Team, TeamSeason, TeamSeasonDriver } from '@schemas/team';
import SEASON_CSS from '@/styles/season.css?raw';
import { TeamPage } from './TeamPage';
import {
  mergeYears,
  pitCrewBars,
  seasonLine,
  teamLineupRows,
  teamRibbon,
  teamSplitRows,
} from './presenters';

/**
 * **The team page.** jsdom decides the seams, the copy and the arithmetic; it decides nothing about
 * layout, and the two charts' geometry is unverified by construction.
 *
 * The fixture spans the one boundary that matters on this surface: a **1957** season, before the
 * Constructors' Championship existed, beside a modern one.
 */

function driver(over: Partial<TeamSeasonDriver>): TeamSeasonDriver {
  return {
    driverRef: 'phil_hill',
    code: null,
    forename: 'Phil',
    surname: 'Hill',
    firstRound: 1,
    lastRound: 8,
    entries: 8,
    starts: 8,
    wins: 3,
    podiums: 5,
    bestFinish: 1,
    racePoints: 34,
    racePointsShare: 0.6,
    ...over,
  };
}

function season(over: Partial<TeamSeason>): TeamSeason {
  return {
    year: 1961,
    entries: 16,
    races: 8,
    wins: 5,
    podiums: 12,
    bestFinish: 1,
    points: 40,
    position: 1,
    championshipWins: 5,
    adjustment: 'none',
    hasTeamStandings: true,
    isSeasonComplete: true,
    isChampion: true,
    driverRacePointsTotal: 56,
    starts: 16,
    dnfCauses: { mechanical: 3, accident: 1, driver: 0, unrecorded: 0 },
    averageGrid: 3.5,
    pitStops: null,
    drivers: [driver({}), driver({ driverRef: 'von_trips', surname: 'von Trips', racePoints: 22 })],
    ...over,
  };
}

const TEAM: Team = {
  team: { ref: 'ferrari', name: 'Ferrari', nationality: 'Italian', countryCode: 'IT' },
  career: {
    firstSeason: 1957,
    lastSeason: 1961,
    seasonsEntered: 5,
    firstRace: null,
    lastRace: null,
  },
  totals: {
    races: 60,
    entries: 132,
    wins: 12,
    podiums: 40,
    driversUsed: 14,
    starts: 130,
    dnfCauses: { mechanical: 40, accident: 12, driver: 0, unrecorded: 0 },
    championships: 1,
  },
  seasons: [
    season({
      year: 1957,
      hasTeamStandings: false,
      position: null,
      points: null,
      championshipWins: null,
      isChampion: false,
      wins: 0,
      driverRacePointsTotal: 0,
      drivers: [driver({ racePoints: 0, wins: 0 })],
    }),
    season({ year: 1961 }),
  ],
};

function renderPage(over: Partial<Parameters<typeof TeamPage>[0]> = {}) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <CreditsProvider>
        <MemoryRouter>
          <TeamPage
            team={TEAM}
            pending={false}
            error={null}
            onRetry={() => undefined}
            pitStopNotice={null}
            {...over}
          />
        </MemoryRouter>
      </CreditsProvider>
    </QueryClientProvider>,
  );
}

afterEach(cleanup);

describe('the team imagery layer — §7.19, built 2026-09-12', () => {
  /*
   * ⚠ **jsdom loads no images and lays nothing out.** Nothing below sees the car: not whether it is
   * centred in its plate, not whether the white mark plate reads as a badge or as a hole on the
   * dark theme, not whether the two-column masthead balances at 1024. Those are Rishabh's to look
   * at. What is decidable here is the shape of the markup, the request behaviour, and the
   * attribution — and attribution is a legal question rather than a visual one.
   *
   * The fixture team is **Ferrari, which has a car and no mark** — a prancing horse is above the
   * threshold of originality and no free file exists. That is the common case of the seven-of-eleven
   * gap, so it is the one the default harness exercises.
   */
  const withRef = (ref: string, name: string) => ({
    ...TEAM,
    team: { ...TEAM.team, ref, name },
  });

  it('renders the car for a team that has one, lazily — the h1 is this page’s LCP candidate', () => {
    renderPage();
    const car = document.querySelector('.portrait[data-shape="plate"] img');
    expect(car?.getAttribute('src')).toBe('/assets/teams/ferrari-car-320.webp');
    expect(car?.getAttribute('loading')).toBe('lazy');
    // `alt=""`: the team's name is the `h1` beside it, and what a reader cannot get from the
    // picture — whose car, at which event — is the caption underneath, in text.
    expect(car?.getAttribute('alt')).toBe('');
  });

  it('discloses whose car it is, because the Ferrari plate is Hamilton’s', () => {
    /*
     * §7.17.4's rule carried over to the cars. A number 44 on the Ferrari page is a fact a reader
     * is owed rather than left to infer, and the event dates the livery.
     */
    renderPage();
    const car = carFor('ferrari');
    if (car === undefined) throw new Error('the fixture team left the manifest');
    expect(screen.getByText(car.title)).toBeTruthy();
    expect(car.title).toContain('Hamilton');
  });

  it('credits the photographer in visible text — CC BY-SA 4.0 asks for exactly that', () => {
    renderPage();
    const credit = screen.getByRole('button', { name: /Open the imagery credits/ });
    expect(credit.textContent).toContain('Lukas Raich');
    expect(credit.textContent).toContain('CC BY-SA 4.0');
  });

  it('renders no mark for a team that has none, and does not fall back to anything', () => {
    renderPage();
    expect(logoFor('ferrari')).toBeUndefined();
    expect(document.querySelector('.mark-plate')).toBeNull();
  });

  it('renders a mark beside the car where both exist, each with its own credit control', () => {
    /*
     * **One control per image, not per surface.** Williams' mark is CC BY-SA 4.0 in its own right,
     * so a single line crediting only the car would leave the other uncredited beside it.
     */
    renderPage({ team: withRef('mclaren', 'McLaren') });
    const mark = document.querySelector('.mark-plate img');
    expect(mark?.getAttribute('src')).toBe('/assets/teams/mclaren.svg');
    expect(mark?.getAttribute('alt')).toBe('');
    expect(mark?.getAttribute('aria-hidden')).toBe('true');
    // A mark ships as one file — a srcSet naming it twice would be a false claim about the asset.
    expect(mark?.hasAttribute('srcset')).toBe(false);

    const credits = screen.getAllByRole('button', { name: /Open the imagery credits/ });
    expect(credits).toHaveLength(2);
  });

  it('leaves the masthead in one column for the 203 teams with no imagery at all', () => {
    /*
     * ⚠ **The defect this exists to prevent, and one no rendering test can see.** A component that
     * returns `null` still arrives at its parent as a real element, so passing it unconditionally
     * would set the two-column attribute for all 214 teams and squeeze the name into `1fr` of
     * `1fr + 26rem` beside an empty column on 203 of them. jsdom lays nothing out; the predicate
     * that keeps the attribute off is what this asserts.
     */
    renderPage({ team: withRef('lotus', 'Team Lotus') });
    const head = document.querySelector('.entity-masthead-head');
    expect(head?.hasAttribute('data-aside')).toBe(false);
    expect(document.querySelector('.team-imagery')).toBeNull();
    expect(screen.queryByRole('button', { name: /Open the imagery credits/ })).toBeNull();
    // And the page is otherwise complete: the imagery is enrichment, never the shipping form.
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Team Lotus');
  });

  it('marks the head as two-column exactly when there is a second column', () => {
    renderPage();
    expect(document.querySelector('.entity-masthead-head')?.getAttribute('data-aside')).toBe(
      'true',
    );
  });
});

describe('mergeYears — a gap in a spell is real and must survive', () => {
  it('merges consecutive years into one run', () => {
    expect(mergeYears([2007, 2008, 2009])).toEqual([[2007, 2009]]);
  });

  it('keeps two spells apart — Räikkönen at Ferrari is the case', () => {
    /*
     * A merge that ignored the gap would draw 2007–2018 as one unbroken span and quietly delete
     * the six seasons he spent elsewhere. That is exactly what a bar-per-driver would have done,
     * and it is the reason CN-3 is a span chart.
     */
    expect(mergeYears([2007, 2008, 2009, 2014, 2015])).toEqual([
      [2007, 2009],
      [2014, 2015],
    ]);
  });

  it('is order- and duplicate-insensitive', () => {
    expect(mergeYears([2009, 2007, 2008, 2008])).toEqual([[2007, 2009]]);
  });

  it('returns nothing for no years, rather than a zero-width span', () => {
    expect(mergeYears([])).toEqual([]);
  });
});

describe('teamLineupRows — CN-3', () => {
  it('gives a single season a span of one season’s width, not zero', () => {
    /*
     * `[1974, 1974]` is a span of zero width and paints nothing. The axis is "start of season", so
     * a one-season spell runs `[1974, 1975)`.
     */
    const { rows } = teamLineupRows(TEAM, 24);
    const spans = rows.flatMap((row) => row.spans);
    expect(spans.every((span) => span.end > span.start)).toBe(true);
  });

  it('sorts by first season, never by success', () => {
    // Sorting by wins would encode rank in vertical position and repaint on any filter (§6.2).
    const { rows } = teamLineupRows(TEAM, 24);
    expect(rows[0]?.label).toBeDefined();
    const firsts = rows.map((row) => row.spans[0]?.start ?? 0);
    expect([...firsts].sort((a, b) => a - b)).toEqual(firsts);
  });

  it('reports the true driver count even when the plot is capped', () => {
    // A silently truncated roster would be a lie; the caller states the cap from `total`.
    const { rows, total } = teamLineupRows(TEAM, 1);
    expect(rows).toHaveLength(1);
    expect(total).toBe(2);
  });

  it('caps by starts, so the roster shown is who actually raced most', () => {
    const busy = {
      ...TEAM,
      seasons: [
        season({
          drivers: [
            driver({ driverRef: 'a', surname: 'Alpha', starts: 1 }),
            driver({ driverRef: 'b', surname: 'Bravo', starts: 40 }),
          ],
        }),
      ],
    };
    expect(teamLineupRows(busy, 1).rows[0]?.reference).toBe('b');
  });

  it('paints every row in the TEAM’s colour, never a per-driver one', () => {
    // On a team page the team is the identity; colouring drivers differently would imply an
    // encoding that does not exist (§6.6.2.6).
    const { rows } = teamLineupRows(TEAM, 24);
    expect(rows.every((row) => row.teamReference === 'ferrari')).toBe(true);
  });
});

describe('teamSplitRows — CN-4', () => {
  it('sends the raw race points and lets the chart normalise', () => {
    /*
     * §6.6.3 — the component owns the normalisation, because a caller free to pre-normalise is
     * free to send a row summing to 0.9 and nothing on screen would look wrong.
     */
    const rows = teamSplitRows(TEAM);
    expect(rows.find((r) => r.key === '1961')?.segments.map((s) => s.value)).toEqual([34, 22]);
  });

  it('labels a driver with no code by surname, never by a derived abbreviation', () => {
    // §6.5.4a — deriving `HIL` would invent a convention the sport never used for him.
    const rows = teamSplitRows(TEAM);
    expect(rows[0]?.segments[0]?.shortLabel).toBe('Hill');
  });

  it('orders newest season first', () => {
    expect(teamSplitRows(TEAM).map((r) => r.key)).toEqual(['1961', '1957']);
  });
});

describe('teamRibbon — the 1958 boundary is `unranked`, never `absent`', () => {
  it('passes a pre-1958 season through with a null position and its own explanation', () => {
    /*
     * `absent` means *did not race*. Ferrari raced in 1957; there was no Constructors'
     * Championship to place in. Collapsing the two would be §7.9's whole failure mode.
     */
    const cells = teamRibbon(TEAM.seasons);
    const first = cells.find((c) => c.year === 1957);
    expect(first?.position).toBeNull();
    expect(first?.detail).toContain('No Constructors’ Championship');
  });
});

describe('the page', () => {
  it('sets the team name as the one h1', () => {
    renderPage();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Ferrari');
  });

  it('links every driver it names to their driver page — §1.0a', () => {
    renderPage();
    expect(screen.getAllByRole('link', { name: 'Phil Hill' })[0]?.getAttribute('href')).toBe(
      '/drivers/phil_hill',
    );
  });

  it('links every season to its season hub page — §1.0a', () => {
    renderPage();
    expect(screen.getByRole('link', { name: '1961' }).getAttribute('href')).toBe('/seasons/1961');
  });

  it('says “No championship” for a pre-1958 season rather than an em-dash', () => {
    // An em-dash reads as missing data. The championship did not exist; that is a different sport,
    // not a gap in the record (§3.4.3).
    renderPage();
    expect(screen.getAllByText('No championship').length).toBeGreaterThan(0);
  });

  it('claims no lineage anywhere, because `base_team` holds zero rows', () => {
    renderPage({ team: null, error: { code: 'NOT_FOUND' } });
    expect(screen.getByText(/separate teams here, because the data holds no lineage/)).toBeTruthy();
  });

  it('states in the caption that a share is comparable across eras and points are not', () => {
    renderPage();
    expect(screen.getByText(/24 different points systems have been used/)).toBeTruthy();
  });

  it('keeps the masthead above a failure below it', () => {
    const { container } = renderPage({ team: null, error: { code: 'INTERNAL' } });
    expect(container.querySelector('.entity-masthead')).not.toBeNull();
  });
});

/**
 * **The console is part of the delivered artefact.** `/teams/ferrari` shipped sixteen React errors,
 * every one of them raised in the **loading** render — the state this page's own tests had never
 * exercised, because they all supply a resolved team. The lineup chart's fallback `[0, 1]` domain met
 * `String(Math.round(value))` and produced six ticks labelled `0, 0, 0, 1, 1, 1`, keyed by that label.
 *
 * Asserted as the property — *React raises no warning at all* — rather than as the four key names,
 * because the next duplicate key will not be those four.
 */
describe('the loading render is silent', () => {
  function consoleErrorsDuring(run: () => void): string[] {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      run();
      return spy.mock.calls.map((call) => String(call[0]));
    } finally {
      spy.mockRestore();
    }
  }

  it('raises no React warning while the payload is in flight', () => {
    expect(consoleErrorsDuring(() => renderPage({ team: null, pending: true }))).toEqual([]);
  });

  it('raises none with the team resolved either', () => {
    expect(consoleErrorsDuring(() => renderPage())).toEqual([]);
  });
});

describe('the deeper panels — CN-5, CN-6, CN-7', () => {
  const crew = { secondsGained: 0.48, stops: 65, rank: 1, teams: 10 };
  const region = (name: string) => screen.getByRole('region', { name });

  it('leaves a gap for a season the team sat out', () => {
    const line = seasonLine(
      { ...TEAM, seasons: [season({ year: 1957 }), season({ year: 1959, averageGrid: 8 })] },
      (row) => row.averageGrid,
    );
    expect(line.points).toEqual([
      { x: 1957, y: 3.5 },
      { x: 1958, y: null },
      { x: 1959, y: 8 },
    ]);
  });

  it('names each pit crew season with its rank, and skips seasons without one', () => {
    const bars = pitCrewBars({
      ...TEAM,
      seasons: [
        season({ year: 2010 }),
        season({ year: 2019, pitStops: crew }),
        season({ year: 2020, pitStops: { ...crew, secondsGained: -0.2, rank: 12, teams: 12 } }),
      ],
    });
    expect(bars.map((bar) => [bar.label, bar.value])).toEqual([
      ['2019 · 1st of 10', 0.48],
      ['2020 · 12th of 12', -0.2],
    ]);
  });

  it('gives the retirement rate over the whole history, with the causes above it', () => {
    renderPage();
    const panel = region('Retirements, and why');
    expect(panel.textContent).toContain('52 of 130 starts · 40%');
    expect(panel.textContent).toContain('Car trouble40');
  });

  it('explains a team that left before pit stops were timed', () => {
    renderPage({ pitStopNotice: 'Pit stops aren’t available for 1961.' });
    expect(region('Pit stops').textContent).toContain('Pit stops aren’t available for 1961.');
  });

  it('does not claim the team never started while it loads', () => {
    renderPage({ team: null, pending: true });
    expect(region('Retirements, and why').textContent).not.toContain('No starts');
  });

  it('does not repeat the team’s name beside its own line', () => {
    const { container } = renderPage();
    expect(container.querySelectorAll('.chart-direct-label')).toHaveLength(0);
  });

  /* Seen in Chrome on Simtek: a hidden "Not classified" was placed against the page, not the table,
   * and the whole page scrolled sideways to 901px on a 390px screen. */
  it('keeps the season table’s hidden labels inside its own scroll area', () => {
    expect(/\.standings-scroll \{([^}]*)\}/.exec(SEASON_CSS)?.[1]).toMatch(/position: relative;/);
  });
});
