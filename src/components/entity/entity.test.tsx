// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

import ENTITY_CSS from '@/styles/entity-page.css?raw';
import { CareerRibbon } from './CareerRibbon';
import { CircuitLocator } from './CircuitLocator';
import { EntityPortrait } from './EntityPortrait';
import { monogram, toDms } from './format';
import { RIBBON_FILL_FLOOR, buildRibbon, positionFill, ribbonLabels } from './ribbon';
import type { RibbonSeason } from './ribbon';

/**
 * **The three shared entity components, and what jsdom can decide about them.**
 *
 * Not: any height, width, position, or whether a cell is visible. jsdom performs no layout, so the
 * ribbon's 72px track, the locator's projection *on screen* and the portrait's box are all
 * unverified by construction and named as such in the hand-off.
 *
 * Yes: the arithmetic, and every place a value could silently become the wrong *kind* of value —
 * a fill of zero standing in for "did not race", a career whose gap years vanish, a coordinate that
 * rounds to sixty seconds, a monogram derived where the sport's own code exists. Each of those
 * renders something plausible and wrong, which is the class of defect this project keeps finding.
 */

const CAREER: RibbonSeason[] = [
  { year: 2007, position: 2 },
  { year: 2008, position: 1, champion: true },
  { year: 2009, position: 5 },
  /* 2010 and 2011 are deliberately absent from the input — a sabbatical, and the gap is the point. */
  { year: 2012, position: 4 },
  { year: 2013, position: null },
];

afterEach(cleanup);

describe('positionFill — §7.9.2, the fill is a rank and it is inverted', () => {
  it('gives P1 the full height, because in F1 up means faster', () => {
    expect(positionFill(1, 20)).toBe(1);
  });

  it('gives the entity’s own deepest season the floor, never zero', () => {
    // A zero-height fill is indistinguishable from `absent`, which is the §1.0 collapse.
    expect(positionFill(20, 20)).toBeCloseTo(RIBBON_FILL_FLOOR, 12);
    expect(positionFill(20, 20)).toBeGreaterThan(0);
  });

  it('scales against the entity’s own worst season, not the size of the grid', () => {
    /*
     * A title fight scaled to P26 would flatten four contenders into four near-identical stubs.
     * P4 of a P1–P4 career must be visibly shorter than P4 of a P1–P20 one, and taller than the
     * floor in the first case.
     */
    expect(positionFill(4, 4)).toBeCloseTo(RIBBON_FILL_FLOOR, 12);
    expect(positionFill(4, 20)).toBeGreaterThan(0.8);
  });

  it('returns full height when there is no range to spend, rather than dividing by zero', () => {
    // A career of exactly one ranked season. `(1-1)/(1-1)` is NaN, and a NaN height paints nothing.
    expect(positionFill(1, 1)).toBe(1);
    expect(Number.isNaN(positionFill(1, 1))).toBe(false);
  });

  it('clamps a position deeper than the reference instead of going negative', () => {
    expect(positionFill(40, 20)).toBeCloseTo(RIBBON_FILL_FLOOR, 12);
  });

  it('decreases monotonically as the position gets worse', () => {
    const fills = [1, 2, 3, 10, 20].map((p) => positionFill(p, 20));
    for (let i = 1; i < fills.length; i += 1) {
      expect(fills[i]).toBeLessThan(fills[i - 1] ?? 2);
    }
  });
});

describe('buildRibbon — a career is a span, not a list of seasons', () => {
  it('emits one cell per year across the whole span, gaps included', () => {
    const cells = buildRibbon(CAREER);
    expect(cells.map((c) => c.year)).toEqual([2007, 2008, 2009, 2010, 2011, 2012, 2013]);
  });

  it('marks the years the entity sat out as `absent`, so the hole in the career survives', () => {
    const cells = buildRibbon(CAREER);
    expect(cells.filter((c) => c.kind === 'absent').map((c) => c.year)).toEqual([2010, 2011]);
  });

  it('keeps `unranked` distinct from `absent` — contested with no position is not "did not race"', () => {
    const cells = buildRibbon(CAREER);
    expect(cells.find((c) => c.year === 2013)?.kind).toBe('unranked');
    expect(cells.find((c) => c.year === 2010)?.kind).toBe('absent');
  });

  it('reads the title from the payload and never derives one from a position', () => {
    /*
     * DR-2's "championships" is a count of titles, not a threshold. A season finishing P1 in a
     * *sprint* standing, or a season whose championship was decided by exclusion, is exactly the
     * case a derived rule gets wrong — so `champion` is carried, not computed.
     */
    const cells = buildRibbon([
      { year: 1950, position: 1, champion: false },
      { year: 1951, position: 1, champion: true },
    ]);
    expect(cells.map((c) => c.champion)).toEqual([false, true]);
  });

  it('returns nothing for an empty career rather than a zero-width strip', () => {
    expect(buildRibbon([])).toEqual([]);
  });

  it('gives a one-season P12 career the floor, not full height — the top of the scale is P1', () => {
    /*
     * **This assertion was written the other way round and the code was right.** The instinct is
     * that an entity's only season should fill its own strip, because there is "no range to spend".
     * There is: §6.3's position-axis rule — *"the minimum of a position axis is always P1, never
     * derived from the data"* — applies here too, and the ribbon follows it exactly. The top of the
     * scale is a championship; the bottom is the entity's own worst season.
     *
     * A driver who raced once and finished P12 gets a short cell, which is what happened. Filling
     * the strip would have paid a champion's mark to a midfielder for the sole reason that he has
     * no second season to be compared against.
     *
     * `positionFill(1, 1)` is the genuinely degenerate case — a career spent entirely at P1 — and
     * that one *is* full height, because the entity is at the top of the scale rather than at the
     * bottom of a scale with no length.
     */
    const cells = buildRibbon([{ year: 1961, position: 12 }]);
    expect(cells).toHaveLength(1);
    expect(cells[0]?.fill).toBeCloseTo(RIBBON_FILL_FLOOR, 12);
  });
});

describe('ribbonLabels — both ends always, then every fifth, and never two that touch', () => {
  const span = (first: number, last: number) =>
    [
      ...ribbonLabels(
        buildRibbon([
          { year: first, position: 1 },
          { year: last, position: 1 },
        ]),
      ),
    ].map(([year, text]) => `${String(year)}:${text}`);

  it('labels the first and last year of a career', () => {
    expect(span(2007, 2016)).toEqual(['2007:2007', '2010:2010', '2016:2016']);
  });

  it('leaves out a fifth year too close to an end', () => {
    // 2010 is two years from the start: 20px on a phone, for a label of 26px.
    expect(span(2008, 2026)).toEqual(['2008:2008', '2015:2015', '2020:2020', '2026:2026']);
    // The last label ends at its cell instead of starting there, so 2020 runs into 2024.
    expect(span(2008, 2024)).toEqual(['2008:2008', '2015:2015', '2024:2024']);
  });

  it('writes a career of two to five seasons as one label, on its first cell', () => {
    expect(span(2025, 2026)).toEqual(['2025:2025–26']);
    expect(span(2022, 2026)).toEqual(['2022:2022–26']);
    expect(span(2021, 2026)).toEqual(['2021:2021', '2026:2026']);
    expect(span(1999, 2000)).toEqual(['1999:1999–2000']);
  });

  it('labels a single season once', () => {
    expect(span(1961, 1961)).toEqual(['1961:1961']);
  });

  it('never prints one label over another, for every career from 1950 to 2030, at both widths', () => {
    const LABEL = 26; // measured in Chrome: four digits of the mono face at --text-2xs
    const touching: string[] = [];
    for (const { cell, gap } of [
      { cell: 8, gap: 2 },
      { cell: 14, gap: 3 },
    ]) {
      for (let first = 1950; first <= 2030; first += 1) {
        for (let last = first; last <= 2030; last += 1) {
          const years = span(first, last).map((label) => Number(label.slice(0, 4)));
          const starts = years.map((year) => {
            const left = (year - first) * (cell + gap);
            return year === last && last !== first ? left + cell - LABEL : left;
          });
          starts.forEach((start, i) => {
            const previous = starts[i - 1];
            if (previous !== undefined && start < previous + LABEL + 4) {
              touching.push(`${String(first)}–${String(last)} at ${String(cell)}px`);
            }
          });
        }
      }
    }
    expect(touching).toEqual([]);
  });
});

describe('CareerRibbon — the rendered strip', () => {
  it('writes the fill as a unitless custom property, so CSS owns the geometry', () => {
    const { container } = render(
      <CareerRibbon
        seasons={CAREER}
        ariaLabel="Championship position by season"
        measureLabel="Championship position"
      />,
    );
    const cells = [...container.querySelectorAll('.ribbon-cell')];
    expect(cells).toHaveLength(7);
    expect(cells[1]?.getAttribute('style')).toContain('--ribbon-fill: 1');
  });

  /* The years sat in a row of their own that did not scroll, so Ferrari's strip moved to the 2020s
   * on a phone and went on saying 1950. One scroller for both, and neither scrolls by itself. */
  it('scrolls the years with the cells they name', () => {
    const { container } = render(
      <CareerRibbon seasons={CAREER} ariaLabel="Career" measureLabel="Championship position" />,
    );
    const scroller = container.querySelector('.ribbon-scroll');
    expect(scroller?.querySelector('.ribbon-track')).not.toBeNull();
    expect(scroller?.querySelector('.ribbon-years')).not.toBeNull();

    const rules = [...ENTITY_CSS.matchAll(/([^{}]*)\{([^{}]*)\}/g)];
    const scrolls = rules
      .filter(([, , body]) => /overflow(-x)?:\s*(auto|scroll|hidden)/.test(body ?? ''))
      .map(([, selector]) => (selector ?? '').replace(/\/\*[\s\S]*?\*\//g, '').trim())
      .filter((selector) => selector.includes('.ribbon'));
    expect(scrolls).toEqual(['.ribbon-scroll']);
  });

  it('is one tab stop, not one per season', () => {
    const { container } = render(
      <CareerRibbon seasons={CAREER} ariaLabel="Career" measureLabel="Championship position" />,
    );
    // A 76-cell strip of focusable cells is a keyboard trap; §7.9.3 makes the track the tab stop.
    expect(container.querySelectorAll('[tabindex]')).toHaveLength(1);
    expect(container.querySelector('.ribbon-track')?.getAttribute('tabindex')).toBe('0');
  });

  it('steps the cursor with the arrow keys and announces the reading', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <CareerRibbon seasons={CAREER} ariaLabel="Career" measureLabel="Championship position" />,
    );
    const track = container.querySelector('.ribbon-track') as HTMLElement;
    track.focus();
    await user.keyboard('{ArrowRight}');
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toContain('2008');
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toContain(
      'Championship position P1',
    );
  });

  it('jumps to the ends with Home and End', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <CareerRibbon seasons={CAREER} ariaLabel="Career" measureLabel="Championship position" />,
    );
    (container.querySelector('.ribbon-track') as HTMLElement).focus();
    await user.keyboard('{End}');
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toContain('2013');
    await user.keyboard('{Home}');
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toContain('2007');
  });

  it('says what an absent year means rather than leaving the readout blank', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <CareerRibbon
        seasons={CAREER}
        ariaLabel="Career"
        measureLabel="Championship position"
        absentCopy="Did not race"
      />,
    );
    const cells = container.querySelectorAll('.ribbon-cell');
    await user.pointer({ target: cells[3] as Element });
    expect(screen.getByText('Did not race')).toBeTruthy();
  });

  it('reserves the readout line before anything is hovered, so nothing below it moves', () => {
    const { container } = render(
      <CareerRibbon seasons={CAREER} ariaLabel="Career" measureLabel="Championship position" />,
    );
    // A non-breaking space, not an empty string: an empty inline box collapses to zero height.
    expect(container.querySelector('.ribbon-readout')?.textContent).toBe(' ');
  });

  it('renders a skeleton that is the strip’s own geometry, not a slab', () => {
    const { container } = render(
      <CareerRibbon seasons={[]} ariaLabel="Career" measureLabel="Position" pending />,
    );
    expect(container.querySelectorAll('.ribbon-cell').length).toBeGreaterThan(0);
    expect(container.querySelector('.ribbon')?.getAttribute('aria-busy')).toBe('true');
  });
});

describe('EntityPortrait — §7.10, the permanent placeholder', () => {
  it('prefers the sport’s own code where one exists', () => {
    render(
      <EntityPortrait teamReference="mercedes" code="HAM" name="Lewis Hamilton" kind="driver" />,
    );
    expect(screen.getByText('HAM')).toBeTruthy();
  });

  it('falls back to a two-letter monogram, never a derived three-letter code', () => {
    /*
     * §6.5.4a: deriving a code invents a convention the data does not carry. Two letters in a box
     * is unmistakably a monogram and cannot be mistaken for `HAK`.
     */
    expect(monogram('Mika Häkkinen', 'driver')).toBe('HÄ');
    expect(monogram('Mika Häkkinen', 'driver')).toHaveLength(2);
  });

  it('takes a driver’s monogram from the surname, which is what a timing screen shows', () => {
    expect(monogram('Jean-Pierre Jarier', 'driver')).toBe('JA');
  });

  it('handles a mononym without reading past the end of the name', () => {
    expect(monogram('Moss', 'driver')).toBe('MO');
  });

  it('caps a team monogram at three initials, so a five-word name is not a word again', () => {
    expect(monogram('Scuderia Toro Rosso Honda', 'team')).toBe('STR');
    expect(monogram('Ferrari', 'team')).toBe('F');
  });

  it('never renders an empty mark for an empty name', () => {
    expect(monogram('   ', 'driver')).toBe('—');
  });

  it('paints the identity through a token and never a literal colour', () => {
    const { container } = render(
      <EntityPortrait teamReference="ferrari" code={null} name="Alberto Ascari" kind="driver" />,
    );
    expect(container.querySelector('.portrait')?.getAttribute('style')).toMatch(
      /--identity:\s*var\(--/,
    );
  });

  it('is hidden from assistive technology, because the name beside it already says this', () => {
    const { container } = render(
      <EntityPortrait teamReference={null} code={null} name="Jack Brabham" kind="driver" />,
    );
    expect(container.querySelector('.portrait')?.getAttribute('aria-hidden')).toBe('true');
  });
});

/**
 * **The photograph layer — §7.17.** 22 of 881 drivers have one, so every assertion here is written
 * against the *mixed* case rather than against the 22.
 *
 * jsdom loads no images, performs no layout and no compositing, so **nothing below sees a
 * photograph**: not the crop, not the aspect ratio, not whether a face survives `object-fit`. What
 * it can decide is which fill was chosen, what the browser was told to fetch, and whether the two
 * fills are the same shape — which is the whole of the mixed-state claim.
 */
describe('EntityPortrait — the photograph, §7.17', () => {
  it('renders a photograph for a driver who has one', () => {
    const { container } = render(
      <EntityPortrait
        teamReference="mercedes"
        code="HAM"
        name="Lewis Hamilton"
        kind="driver"
        reference="hamilton"
      />,
    );
    const img = container.querySelector('img.portrait-photo');
    expect(img?.getAttribute('src')).toBe('/assets/drivers/hamilton-320.webp');
    expect(container.querySelector('.portrait')?.getAttribute('data-filled')).toBe('photo');
  });

  it('offers both widths, so a 2× box resolves to the 640 without a second element', () => {
    const { container } = render(
      <EntityPortrait
        teamReference="mercedes"
        code="HAM"
        name="Lewis Hamilton"
        kind="driver"
        reference="hamilton"
      />,
    );
    const img = container.querySelector('img.portrait-photo');
    expect(img?.getAttribute('srcset')).toBe(
      '/assets/drivers/hamilton-320.webp 320w, /assets/drivers/hamilton-640.webp 640w',
    );
    expect(img?.getAttribute('sizes')).toBe('72px');
  });

  it('renders NO img at all for the 859 — never a request that 404s', () => {
    /*
     * The manifest is consulted before anything is rendered, and a path is never composed from a
     * reference. 859 composed paths on `/drivers` would be 859 failed requests in one paint, and
     * the browser's own broken-image glyph in every row.
     */
    const { container } = render(
      <EntityPortrait
        teamReference="mclaren"
        code={null}
        name="Ayrton Senna"
        kind="driver"
        reference="senna"
      />,
    );
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('SE')).toBeTruthy();
    expect(container.querySelector('.portrait')?.getAttribute('data-filled')).toBe('mark');
  });

  it('renders no img for a team, which has no photographs and passes no reference', () => {
    const { container } = render(
      <EntityPortrait teamReference="ferrari" code={null} name="Scuderia Ferrari" kind="team" />,
    );
    expect(container.querySelector('img')).toBeNull();
  });

  it('gives both fills the SAME shape — the whole of the mixed-state claim', () => {
    /*
     * `/compare?e=hamilton,senna` is two photographs' worth of layout with one photograph in it. If
     * the fills carried different geometry, the monogram bay would read as a bay that failed to
     * load. They differ in `data-filled` and in nothing else.
     */
    const { container: photographed } = render(
      <EntityPortrait
        teamReference="mercedes"
        code="HAM"
        name="Lewis Hamilton"
        kind="driver"
        reference="hamilton"
        shape="band"
      />,
    );
    const { container: monogrammed } = render(
      <EntityPortrait
        teamReference="mclaren"
        code={null}
        name="Ayrton Senna"
        kind="driver"
        reference="senna"
        shape="band"
      />,
    );
    const shapeOf = (root: HTMLElement) => {
      const node = root.querySelector('.portrait');
      return {
        className: node?.getAttribute('class'),
        shape: node?.getAttribute('data-shape'),
        kind: node?.getAttribute('data-kind'),
      };
    };
    expect(shapeOf(photographed)).toEqual(shapeOf(monogrammed));
    expect(shapeOf(photographed).shape).toBe('band');
  });

  it('lazy-loads by default and eagerly only where the portrait is the LCP candidate', () => {
    const { container: lazy } = render(
      <EntityPortrait
        teamReference="mercedes"
        code="HAM"
        name="Lewis Hamilton"
        kind="driver"
        reference="hamilton"
      />,
    );
    expect(lazy.querySelector('img')?.getAttribute('loading')).toBe('lazy');
    expect(lazy.querySelector('img')?.getAttribute('fetchpriority')).toBe('auto');

    const { container: eager } = render(
      <EntityPortrait
        teamReference="mercedes"
        code="HAM"
        name="Lewis Hamilton"
        kind="driver"
        reference="hamilton"
        priority
      />,
    );
    expect(eager.querySelector('img')?.getAttribute('loading')).toBe('eager');
    expect(eager.querySelector('img')?.getAttribute('fetchpriority')).toBe('high');
  });

  it('falls back to the monogram when a file that IS in the manifest fails to load', () => {
    /*
     * The manifest and the disk can disagree. What a reader must never get is the browser's
     * broken-image glyph, which reads as a fault in the page rather than as an absent photograph.
     */
    const { container } = render(
      <EntityPortrait
        teamReference="mercedes"
        code="HAM"
        name="Lewis Hamilton"
        kind="driver"
        reference="hamilton"
      />,
    );
    const img = container.querySelector('img.portrait-photo');
    if (img === null) throw new Error('expected a photograph to render first');
    fireEvent.error(img);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('.portrait-mark')?.textContent).toBe('HAM');
  });

  it('stays out of the accessibility tree, photograph and all', () => {
    const { container } = render(
      <EntityPortrait
        teamReference="mercedes"
        code="HAM"
        name="Lewis Hamilton"
        kind="driver"
        reference="hamilton"
      />,
    );
    expect(container.querySelector('.portrait')?.getAttribute('aria-hidden')).toBe('true');
    // An empty `alt` inside an `aria-hidden` container, not a described photograph: the name is
    // beside it, and attribution is §7.18's surface with its own accessible name.
    expect(container.querySelector('img')?.getAttribute('alt')).toBe('');
  });
});

describe('CircuitLocator — §7.11', () => {
  it('converts to DMS and never prints sixty seconds', () => {
    /*
     * `26.0332777…` rounds its seconds to 60, which is not a second — it is the next minute. Left
     * alone this prints `26°01′60″`, a real coordinate written the way no atlas would write it.
     */
    expect(toDms(26.033277, 'lat')).toBe('26°01′60″ N'.replace('01′60″', '02′00″'));
  });

  it('carries the hemisphere letter rather than a minus sign', () => {
    expect(toDms(-34.9272, 'lat')).toContain('S');
    expect(toDms(-7.6875, 'lon')).toContain('W');
    expect(toDms(50.5106, 'lon')).toContain('E');
  });

  it('rolls sixty minutes into the next degree', () => {
    expect(toDms(25.999999, 'lat')).toBe('26°00′00″ N');
  });

  it('projects with the identity map — x = lon + 180, y = 90 − lat', () => {
    const { container } = render(
      <CircuitLocator
        latitude={26.0325}
        longitude={50.5106}
        altitude={7}
        place="Bahrain International Circuit"
      />,
    );
    const pip = container.querySelector('.locator-pip');
    expect(Number(pip?.getAttribute('cx'))).toBeCloseTo(230.5106, 4);
    expect(Number(pip?.getAttribute('cy'))).toBeCloseTo(63.9675, 4);
  });

  it('renders a missing altitude as an absence and never as sea level', () => {
    // Printing `0 m` would state a fact about the venue the record does not carry.
    render(<CircuitLocator latitude={0} longitude={0} altitude={null} place="Somewhere" />);
    expect(screen.getByText('—')).toBeTruthy();
  });

  it('states the coordinates as text as well as drawing them', () => {
    render(
      <CircuitLocator
        latitude={-34.9272}
        longitude={138.617}
        altitude={58}
        place="Adelaide Street Circuit"
      />,
    );
    expect(screen.getByText('34.9272° S')).toBeTruthy();
    expect(screen.getByText('58 m')).toBeTruthy();
  });

  it('names the place and its position in the graphic’s accessible name', () => {
    const { container } = render(
      <CircuitLocator latitude={45.62} longitude={9.281} altitude={162} place="Monza" />,
    );
    expect(container.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe(
      'Monza — 45.6200° N, 9.2810° E',
    );
  });
});
