// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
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

import { LineChart } from './LineChart';
import { RankChart } from './RankChart';
import { ScatterChart } from './ScatterChart';
import { SpanChart } from './SpanChart';
import { TrackEventsKey } from './TrackEvents';
import type { TrackEvent } from './types';

const RED: TrackEvent = { key: 'red-2', kind: 'redFlag', from: 2, to: 2 };
const SLOW: TrackEvent = { key: 'slow-5', kind: 'slow', from: 5, to: 7 };
const LAPS = Array.from({ length: 11 }, (_, i) => i + 1);
const points = LAPS.map((lap) => ({ x: lap, y: lap }));
const car = { reference: 'leclerc', teamReference: 'ferrari', label: 'LEC' };
const words = { title: 'A chart', ariaLabel: 'A chart' };

type Events = readonly TrackEvent[] | undefined;
const given = (events: Events) => (events === undefined ? {} : { events });
const CHARTS: [string, (events: Events) => React.ReactNode][] = [
  [
    'position by lap',
    (e) => <RankChart series={[{ ...car, points }]} fieldSize={11} {...words} {...given(e)} />,
  ],
  ['lap times', (e) => <LineChart series={[{ ...car, points }]} {...words} {...given(e)} />],
  [
    'pace in a stint',
    (e) => <ScatterChart groups={[{ ...car, points }]} {...words} {...given(e)} />,
  ],
  [
    'stints',
    (e) => (
      <SpanChart
        rows={[{ ...car, spans: [{ key: 's', start: 1, end: 11 }] }]}
        measureTitle="Lap"
        {...words}
        {...given(e)}
      />
    ),
  ],
];

const draw = (node: React.ReactNode) => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 900, 360),
  );
  const view = render(node);
  vi.restoreAllMocks();
  return view.container;
};
const number = (node: Element | null | undefined, name: string) => Number(node?.getAttribute(name));
/** The plot's own box: the reveal mask has its left edge and width in every one of these charts. */
const plotOf = (container: HTMLElement) => {
  const mask = container.querySelector('clipPath rect');
  return { left: number(mask, 'x'), width: number(mask, 'width') };
};

afterEach(cleanup);

describe.each(CHARTS)('the whole field’s stoppages on a chart of %s', (_name, chart) => {
  it('draws a red flag as a line on its lap, with a flag over the plot', () => {
    const container = draw(chart([RED, SLOW]));
    const plot = plotOf(container);
    const line = container.querySelector(
      '.chart-plot .chart-red-flag line, svg .chart-red-flag line',
    );
    /* Lap 2 of laps 1 to 11 is a tenth of the way along. */
    expect(number(line, 'x1')).toBeCloseTo(plot.left + plot.width * 0.1, 0);
    expect(number(line, 'x2')).toBe(number(line, 'x1'));
    expect(container.querySelector('svg .chart-red-flag path')).toBeTruthy();
  });

  it('hatches slow laps, with each lap in the middle of its own hatching', () => {
    const container = draw(chart([RED, SLOW]));
    const plot = plotOf(container);
    const band = container.querySelector('.chart-svg .chart-band');
    expect(number(band, 'x')).toBeCloseTo(plot.left + plot.width * 0.35, 0);
    expect(number(band, 'width')).toBeCloseTo(plot.width * 0.3, 0);
    expect(band?.getAttribute('fill')).toMatch(/^url\(#/);
  });

  it('puts a strip over the slow laps too, where no row of bars can hide it', () => {
    const container = draw(chart([SLOW]));
    const band = container.querySelector('.chart-svg .chart-band');
    const strip = container.querySelector('.chart-svg .chart-slow-strip');
    expect(strip?.getAttribute('x')).toBe(band?.getAttribute('x'));
    expect(strip?.getAttribute('width')).toBe(band?.getAttribute('width'));
    expect(number(strip, 'y') + number(strip, 'height')).toBeLessThanOrEqual(number(band, 'y'));
  });

  it('says both in words, with the laps', () => {
    const text = draw(chart([RED, SLOW])).textContent;
    expect(text).toContain('Red flag: lap 2');
    expect(text).toContain('Likely safety car or virtual safety car: laps 5–7');
  });

  it('does not move the plot when the events arrive, and has no key without one', () => {
    const top = (container: HTMLElement) =>
      number(container.querySelector('.chart-hit, .chart-grid-line'), 'y');
    const empty = draw(chart([]));
    const before = top(empty);
    expect(empty.textContent).not.toMatch(/red flag|safety car/i);
    cleanup();
    expect(top(draw(chart([RED])))).toBe(before);
  });

  it('draws nothing on a chart that was not given any', () => {
    const container = draw(chart(undefined));
    expect(container.querySelectorAll('.chart-red-flag, .chart-band')).toHaveLength(0);
  });
});

describe('TrackEventsKey', () => {
  const key = (events: TrackEvent[]) =>
    render(<TrackEventsKey events={events} />).container.textContent;
  const red = (lap: number, isApproximate = false): TrackEvent => ({
    key: `red-${String(lap)}`,
    kind: 'redFlag',
    from: lap,
    to: lap,
    isApproximate,
  });

  it('lists three stoppages — Australia 2023', () => {
    expect(key([red(8), red(55), red(57)])).toBe('Red flag: laps 8, 55 and 57');
  });

  it('says "about" where the lap is read from lap times — Korea 2010', () => {
    expect(key([red(4, true)])).toBe('Red flag: about lap 4');
  });
});
