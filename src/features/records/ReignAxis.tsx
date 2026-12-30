import { type CSSProperties, useMemo } from 'react';
import { archiveTicks, axisPosition } from './presenters';
import type { RecordRace } from './types';

/**
 * One axis for every track on the page. Both tick sets are rendered and the narrow one is chosen by
 * CSS at 768px — a media query in JS would draw the wrong set for one frame and, in jsdom, always.
 */
export function ReignAxis({ asOf }: { asOf: RecordRace }) {
  const ticks = useMemo(() => {
    const full = archiveTicks(asOf, false);
    const compact = archiveTicks(asOf, true);
    const years = [...new Set([...full, ...compact].map((tick) => tick.year))].sort(
      (a, b) => a - b,
    );
    return years.map((year) => ({
      year,
      at: year === asOf.year ? 1 : axisPosition(year, asOf),
      isNow: year === asOf.year,
      full: full.some((tick) => tick.year === year),
      compact: compact.some((tick) => tick.year === year),
    }));
  }, [asOf]);

  return (
    <span className="reign-axis" aria-hidden="true">
      {ticks.map((tick) => (
        <span
          key={tick.year}
          className="reign-tick t-mono"
          data-now={tick.isNow ? 'true' : 'false'}
          data-full={tick.full ? 'true' : 'false'}
          data-compact={tick.compact ? 'true' : 'false'}
          data-edge={tick.at === 0 ? 'start' : tick.isNow ? 'end' : 'mid'}
          style={{ '--at': `${String(tick.at * 100)}%` } as CSSProperties}
        >
          {tick.year}
        </span>
      ))}
    </span>
  );
}
