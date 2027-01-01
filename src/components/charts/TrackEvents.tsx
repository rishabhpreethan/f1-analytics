import { useId } from 'react';
import { fmtCoord } from './geometry';
import type { PlotArea } from './geometry';
import type { TrackEvent } from './types';

/**
 * **What stopped or slowed the whole field, drawn on any chart with laps along the bottom** (§6.6.1).
 *
 * A red flag is a line down the plot with a flag over it. Slow laps are hatched and never filled,
 * because they are worked out from lap times and not recorded, with a strip over the plot for the
 * charts whose bars cover the hatching. `TrackEventsKey` says both in words
 * with their laps, so nothing here depends on telling a colour or a pattern apart.
 */

/** Room over the plot for the flags. A lap chart keeps it even with no event, so it never jumps. */
export const FLAG_LANE = 16;

const FLAG = 'M 0 0 H 11 L 8 3.5 L 11 7 H 0 Z';

function Hatch({ id }: { id: string }) {
  return (
    <pattern
      id={id}
      width="6"
      height="6"
      patternTransform="rotate(45)"
      patternUnits="userSpaceOnUse"
    >
      <line className="chart-hatch-line" data-weight="strong" x1="0" y1="0" x2="0" y2="6" />
    </pattern>
  );
}

export interface TrackEventsProps {
  events: readonly TrackEvent[];
  plot: PlotArea;
  /** Lap to pixels from the plot's left edge. */
  scale: (lap: number) => number;
}

export function TrackEvents({ events, plot, scale }: TrackEventsProps) {
  const hatchId = useId().replace(/:/g, '');
  if (events.length === 0) return null;

  const inside = (x: number) => plot.left + Math.min(Math.max(x, 0), plot.innerWidth);
  const bottom = plot.top + plot.innerHeight;

  return (
    <g aria-hidden="true">
      <defs>
        <Hatch id={hatchId} />
      </defs>
      {events.map((event) => {
        if (event.kind === 'slow') {
          /* A lap's point is in the middle of its hatching, so the two are read together. */
          const left = inside(scale(event.from - 0.5));
          const width = Math.max(2, inside(scale(event.to + 0.5)) - left);
          return (
            <g key={event.key}>
              <rect
                className="chart-band"
                x={left}
                y={plot.top}
                width={width}
                height={plot.innerHeight}
                fill={`url(#${hatchId})`}
              />
              <rect
                className="chart-slow-strip"
                x={left}
                y={plot.top - 6}
                width={width}
                height={4}
              />
            </g>
          );
        }
        const x = inside(scale(event.from));
        const flips = x + 12 > plot.width;
        return (
          <g key={event.key} className="chart-red-flag">
            <line x1={x} x2={x} y1={plot.top - FLAG_LANE + 2} y2={bottom} />
            <path
              d={FLAG}
              transform={`translate(${fmtCoord(x)} ${fmtCoord(plot.top - FLAG_LANE + 2)})${flips ? ' scale(-1 1)' : ''}`}
            />
          </g>
        );
      })}
    </g>
  );
}

const range = ({ from, to }: TrackEvent) =>
  from === to ? String(from) : `${String(from)}–${String(to)}`;

function lapList(events: readonly TrackEvent[]): string {
  const laps = events.map(range);
  const last = laps.pop() ?? '';
  const many = laps.length > 0 || last.includes('–');
  return `${many ? 'laps' : 'lap'} ${laps.length > 0 ? `${laps.join(', ')} and ` : ''}${last}`;
}

export function TrackEventsKey({ events }: { events: readonly TrackEvent[] }) {
  const hatchId = useId().replace(/:/g, '');
  const redFlags = events.filter((event) => event.kind === 'redFlag');
  const slow = events.filter((event) => event.kind === 'slow');
  if (events.length === 0) return null;

  return (
    <ul className="chart-legend">
      {redFlags.length > 0 && (
        <li className="chart-legend-item">
          <svg className="chart-event-key chart-red-flag" viewBox="0 0 14 14" aria-hidden="true">
            <line x1="1.5" x2="1.5" y1="1" y2="14" />
            <path d={FLAG} transform="translate(1.5 1)" />
          </svg>
          {`Red flag: ${redFlags.some((flag) => flag.isApproximate === true) ? 'about ' : ''}${lapList(redFlags)}`}
        </li>
      )}
      {slow.length > 0 && (
        <li className="chart-legend-item">
          <svg className="chart-event-key" viewBox="0 0 14 14" aria-hidden="true">
            <defs>
              <Hatch id={hatchId} />
            </defs>
            <rect className="chart-band" y="5" width="14" height="9" fill={`url(#${hatchId})`} />
            <rect className="chart-slow-strip" width="14" height="4" />
          </svg>
          {`Likely safety car or virtual safety car: ${lapList(slow)}`}
        </li>
      )}
    </ul>
  );
}
