// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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

import { BarChart } from './BarChart';
import { LineChart } from './LineChart';
import type { BarDatum, PlotState, SeriesInput } from './types';

/**
 * **A chart is measured every time its plot appears, not only the first time.**
 *
 * The table replaces the plot in place (§6.5.5), so the measured element leaves the page and a
 * different one comes back. Seen in Chrome on every page with a chart: Chart → Table → Chart left
 * an empty grey box, because the old element had reported 0×0 and nobody measured the new one.
 *
 * jsdom has no layout and no `ResizeObserver`, so both are stood in for here. The stand-ins keep
 * the two behaviours the fault needs: an element outside the page measures 0×0, and an observer
 * reports an element it still watches when that element is removed.
 */

const WIDTH = 900;
const HEIGHT = 360;

class FakeResizeObserver {
  static live = new Set<FakeResizeObserver>();
  readonly nodes = new Set<Element>();
  constructor(private readonly callback: () => void) {
    FakeResizeObserver.live.add(this);
  }
  observe(node: Element) {
    this.nodes.add(node);
  }
  unobserve(node: Element) {
    this.nodes.delete(node);
  }
  disconnect() {
    this.nodes.clear();
    FakeResizeObserver.live.delete(this);
  }
  static deliver() {
    act(() => {
      for (const observer of FakeResizeObserver.live) observer.callback();
    });
  }
}

const SEASON: SeriesInput[] = [
  {
    reference: 'verstappen',
    teamReference: 'red_bull',
    label: 'Verstappen',
    points: [
      { x: 1, y: 25 },
      { x: 2, y: 43 },
    ],
  },
];

const RECORDS: BarDatum[] = [
  { key: 'hamilton', label: 'Hamilton', value: 105, teamReference: 'mercedes' },
  { key: 'schumacher', label: 'Schumacher', value: 91, teamReference: 'ferrari' },
];

const viewBox = (container: HTMLElement) =>
  container.querySelector('svg.chart-svg')?.getAttribute('viewBox');

const show = async (view: 'Chart' | 'Table') => {
  await userEvent.click(screen.getByRole('button', { name: view }));
  FakeResizeObserver.deliver();
};

let width = WIDTH;

beforeEach(() => {
  width = WIDTH;
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.isConnected ? new DOMRect(0, 0, width, HEIGHT) : new DOMRect(0, 0, 0, 0);
  });
});

afterEach(() => {
  cleanup();
  FakeResizeObserver.live.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const full = `0 0 ${String(WIDTH)} ${String(HEIGHT)}`;

describe('§6.5.5 — the chart comes back from its table', () => {
  it.each([
    ['a line chart', <LineChart key="l" series={SEASON} title="Points" ariaLabel="Points" />],
    [
      'a bar chart',
      <BarChart key="b" data={RECORDS} title="Wins" ariaLabel="Wins" valueTitle="Wins" />,
    ],
  ])('%s is drawn at full size again, every time', async (_name, chart) => {
    const { container } = render(chart);
    expect(viewBox(container)).toBe(full);

    for (let round = 0; round < 2; round += 1) {
      await show('Table');
      expect(viewBox(container)).toBeUndefined();
      await show('Chart');
      expect(viewBox(container)).toBe(full);
    }
  });

  it('follows the page when it was resized behind the table, and again afterwards', async () => {
    const { container } = render(<LineChart series={SEASON} title="Points" ariaLabel="Points" />);
    await show('Table');
    width = 390;
    await show('Chart');
    expect(viewBox(container)).toBe(`0 0 390 ${String(HEIGHT)}`);

    width = 700;
    FakeResizeObserver.deliver();
    expect(viewBox(container)).toBe(`0 0 700 ${String(HEIGHT)}`);
  });

  it('watches nothing while the table is open, or after the chart is gone', async () => {
    const { unmount } = render(<LineChart series={SEASON} title="Points" ariaLabel="Points" />);
    expect(FakeResizeObserver.live.size).toBe(1);
    await show('Table');
    expect(FakeResizeObserver.live.size).toBe(0);
    await show('Chart');
    expect(FakeResizeObserver.live.size).toBe(1);
    unmount();
    expect(FakeResizeObserver.live.size).toBe(0);
  });
});

describe('§6.5.3 — a plot that first appears after its chart', () => {
  it('is measured when an empty chart gets its data', () => {
    const chart = (state: PlotState) => (
      <LineChart series={SEASON} title="Points" ariaLabel="Points" state={state} />
    );
    const { container, rerender } = render(chart('empty'));
    expect(viewBox(container)).toBeUndefined();
    rerender(chart('ready'));
    FakeResizeObserver.deliver();
    expect(viewBox(container)).toBe(full);
  });
});
