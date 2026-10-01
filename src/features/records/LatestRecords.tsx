import {
  type CSSProperties,
  type PointerEvent,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router';
import { ReignTrack } from '@/components/charts/ReignTrack';
import { EntityPortrait } from '@/components/entity/EntityPortrait';
import { Button } from '@/components/ui/Button';
import { CreditLine } from '@/features/credits/CreditLine';
import { photographFor } from '@/features/credits/imagery';
import { identityToken } from '@/lib/entityColor';
import {
  REIGN_COUNT_ATTR,
  REIGN_PIN_ATTR,
  reignReadout,
  useReignMount,
} from '@/lib/motion/records';
import {
  ARCHIVE_START,
  archiveTicks,
  axisPosition,
  capitalise,
  circuitShort,
  cutNote,
  displacedLine,
  excludedNote,
  formatReign,
  fractionalYear,
  hasAgeRecord,
  noteSentence,
  rankLatest,
  recordClaim,
  reignOf,
  type LatestCounts,
  type Reign,
} from './presenters';
import type { RecordEvent, RecordRace } from './types';

type RaceRef = RecordRace;

/**
 * **What the last race changed** — the opener of `/records`. `DESIGN_SYSTEM.md` §6.6.7.1.
 *
 * Not a leaderboard and not a search box: **the news**. The most recent race's records, ranked, and
 * the visual hero is the one fact a leaderboard can never show — **how long the record it ended
 * had stood**. A 73-year reign ending is the most dramatic fact on the page, so it is drawn at the
 * width of the page against the whole archive: Ascari's 1953 sits 4.5% in from the left edge of
 * Formula 1, and the bar runs from there to Sunday.
 *
 * The device is borrowed from the New York Times' *One Race, Every Medalist Ever* (Quealy and
 * Roberts, 2012): put every era on **one physical axis**, so the newest result is measured against
 * all of history by distance rather than by a number the reader has to weigh. Here the axis is the
 * archive and the distance is a reign.
 *
 * **Every bar on the page shares the hero's axis**, so the list below it reads as a skyline of
 * reigns that all end at the same right edge — the race — and reach back different distances.
 */

const ROWS_BEFORE_DISCLOSURE = 8;

export interface LatestRecordsProps {
  events: readonly RecordEvent[];
  asOf: RaceRef;
  excludedNoBirthDate: number;
  /** How the engine cut the list — `distinct` before the threshold, `shown` after. */
  counts: LatestCounts;
}

export function LatestRecords({ events, asOf, excludedNoBirthDate, counts }: LatestRecordsProps) {
  const headingId = useId();
  const ranked = useMemo(() => rankLatest(events), [events]);
  const [hero, ...rest] = ranked;
  const [expanded, setExpanded] = useState(false);
  const shown = expanded || rest.length <= ROWS_BEFORE_DISCLOSURE ? rest : rest.slice(0, 6);
  const where = capitalise(circuitShort(asOf.circuit));

  /* The dataset, never the disclosure: rows a reader reveals are drawn, not grown (G-29). */
  const { scope } = useReignMount<HTMLElement>([asOf.year, asOf.round, ranked.length]);
  const note = hasAgeRecord(ranked) ? excludedNote(excludedNoBirthDate) : null;
  const cut = cutNote(counts);

  return (
    <section className="records-latest" aria-labelledby={headingId} ref={scope}>
      <h2 className="sr-only" id={headingId}>
        {`What the ${asOf.name} changed`}
      </h2>

      {hero === undefined ? (
        <div className="reign-hero" data-empty="true">
          {counts.distinct === 0 ? (
            <>
              <p className="reign-hero-claim">Nothing in the record book moved at {where}.</p>
              <p className="records-note">
                Every record that stood before the race is still standing. The engine checks every
                result against every record it knows; this race broke none of them.
              </p>
            </>
          ) : (
            <>
              <p className="reign-hero-claim">
                {`${String(counts.distinct)} small ${counts.distinct === 1 ? 'record' : 'records'} changed hands at ${where}, and none of them is a headline.`}
              </p>
              <p className="records-note">
                Each one is a record in a narrow scope — a nationality at one circuit, a team at one
                track — below the significance the engine asks of a record before this page leads
                with it.
              </p>
            </>
          )}
        </div>
      ) : (
        <ReignHero event={hero} asOf={asOf} />
      )}

      {rest.length > 0 && (
        <div className="reign-list-panel">
          <p className="season-eyebrow">
            <span className="accent-rule" aria-hidden="true" />
            {`Everything else that fell at ${where}`}
          </p>

          <div className="reign-list-head" aria-hidden="true">
            <span className="reign-list-axis">
              <ReignAxis asOf={asOf} />
            </span>
          </div>

          <ol className="reign-list">
            {shown.map((event) => (
              <ReignRow key={event.id} event={event} asOf={asOf} />
            ))}
          </ol>

          {rest.length > shown.length && (
            <Button
              className="reign-more"
              onClick={() => {
                setExpanded(true);
              }}
            >
              {`Show all ${String(rest.length + 1)} records from ${where}`}
            </Button>
          )}
        </div>
      )}

      {cut !== null && <p className="records-note">{cut}</p>}
      {note !== null && <p className="records-note">{note}</p>}
    </section>
  );
}

/* ================================================================================== the hero */

function figureOf(event: RecordEvent, reign: Reign) {
  if (reign.years === null) {
    return {
      figure: '1st',
      unit: event.coverage === null ? 'ever' : `since ${String(event.coverage.since)}`,
      numeric: false,
    };
  }
  return { ...formatReign(reign.years), numeric: true };
}

function figureLabel(reign: Reign): string {
  if (reign.mode === 'reign') return 'The record had stood for';
  if (reign.mode === 'gap') return 'Nobody had done it for';
  return reign.years === null ? 'Nobody had done it' : 'Nobody had done it in';
}

function ReignHero({ event, asOf }: { event: RecordEvent; asOf: RaceRef }) {
  const claimId = useId();
  const reign = reignOf(event, asOf);
  const start = reign.start === null ? null : axisPosition(reign.start, asOf);
  const { figure, unit, numeric } = figureOf(event, reign);
  const second = displacedLine(event);
  const team = event.team;

  const plot = useRef<HTMLDivElement | null>(null);
  const readout = useRef<HTMLSpanElement | null>(null);
  const label = useRef<HTMLSpanElement | null>(null);
  const setX = useRef<((x: number) => void) | null>(null);

  /*
   * G-36. The pointer's year, and — inside the reign — how old the record was there. Written to the
   * DOM directly so a pointer move is not a React render. Mouse and pen only: a finger dragging
   * across a phone is a scroll, and hijacking it would trap the page.
   */
  const onMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'touch') return;
      const element = plot.current;
      const out = readout.current;
      const text = label.current;
      if (element === null || out === null || text === null) return;
      const rect = element.getBoundingClientRect();
      /* §1.0: an unmeasured plot is not a plot of width 0 — draw nothing rather than divide by it. */
      if (!(rect.width > 0)) return;
      const x = Math.min(rect.width, Math.max(0, e.clientX - rect.left));
      const fraction = x / rect.width;
      const year = ARCHIVE_START + fraction * (fractionalYear(asOf.date) - ARCHIVE_START);
      const inside = reign.start !== null && year >= reign.start;
      const age = inside && reign.start !== null ? formatReign(year - reign.start) : null;
      text.textContent =
        age === null
          ? String(Math.floor(year))
          : `${String(Math.floor(year))} · ${age.figure} ${age.unit} in`;
      out.dataset['active'] = 'true';
      out.dataset['side'] = fraction > 0.72 ? 'left' : 'right';
      setX.current ??= reignReadout(out);
      setX.current(x);
    },
    [asOf.date, reign.start],
  );

  const onLeave = useCallback(() => {
    if (readout.current !== null) readout.current.dataset['active'] = 'false';
  }, []);

  return (
    <article className="reign-hero" aria-labelledby={claimId}>
      <div className="reign-hero-head">
        <div className="reign-hero-who">
          <EntityPortrait
            kind="driver"
            name={event.holder.name}
            reference={event.holder.ref}
            teamReference={team.ref}
          />
          <div className="reign-hero-words">
            <p className="reign-hero-holder">
              <Link className="reign-holder-link" to={`/drivers/${event.holder.ref}`}>
                {event.holder.name}
              </Link>
            </p>
            <h3 className="reign-hero-claim" id={claimId}>
              {`${capitalise(recordClaim(event, asOf))}.`}
            </h3>
            {second !== null && <p className="reign-hero-second">{second}</p>}
            {event.coverage !== null && (
              <p className="reign-window">{noteSentence(event.coverage.note)}</p>
            )}
            {/* CC BY asks for the photographer's name as visible text beside the photograph
             * (§7.18.1). Renders nothing for a holder with no portrait. */}
            <CreditLine images={[photographFor(event.holder.ref)]} />
          </div>
        </div>

        <p className="reign-figure">
          <span className="reign-figure-label">{figureLabel(reign)}</span>
          <span className="reign-figure-row">
            <span
              className="reign-figure-value"
              {...(numeric ? { [REIGN_COUNT_ATTR]: figure } : {})}
            >
              {figure}
            </span>
            <span className="reign-figure-unit">{unit}</span>
          </span>
        </p>
      </div>

      <div
        className="reign-plot"
        ref={plot}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        style={
          (start === null ? {} : { '--reign-start': `${String(start * 100)}%` }) as CSSProperties
        }
      >
        {reign.startYear !== null && start !== null && (
          <span
            className="reign-pin"
            data-motion={REIGN_PIN_ATTR}
            data-flip={start > 0.6 ? 'true' : 'false'}
            aria-hidden="true"
          >
            <span className="reign-pin-year t-mono">{reign.startYear}</span>
            <span className="reign-pin-name">
              {reign.holder?.name ??
                (reign.mode === 'gap' ? 'the last time' : 'the first race here')}
            </span>
          </span>
        )}
        <ReignTrack
          size="hero"
          start={start}
          mode={reign.mode}
          unrecordedUntil={
            event.coverage === null ? null : axisPosition(event.coverage.since, asOf)
          }
          identity={identityToken(team.ref)}
        />
        <ReignAxis asOf={asOf} />
        <span className="reign-readout" ref={readout} data-active="false" aria-hidden="true">
          <span className="reign-readout-label t-mono" ref={label} />
        </span>
      </div>
    </article>
  );
}

/* ================================================================================== the rows */

function ReignRow({ event, asOf }: { event: RecordEvent; asOf: RaceRef }) {
  const reign = reignOf(event, asOf);
  const start = reign.start === null ? null : axisPosition(reign.start, asOf);
  const { figure, unit } = figureOf(event, reign);
  const second = displacedLine(event);
  const team = event.team;

  return (
    <li className="reign-row">
      <div className="reign-row-text">
        <p className="reign-row-claim">{`${capitalise(recordClaim(event, asOf))}.`}</p>
        <p className="reign-row-meta">
          <Link className="reign-holder-link" to={`/drivers/${event.holder.ref}`}>
            {event.holder.name}
          </Link>
          {second !== null && <span>{` · ${second}`}</span>}
        </p>
        {event.coverage !== null && (
          <p className="reign-window">{noteSentence(event.coverage.note)}</p>
        )}
      </div>

      <div
        className="reign-row-plot"
        style={
          (start === null ? {} : { '--reign-start': `${String(start * 100)}%` }) as CSSProperties
        }
      >
        {reign.startYear !== null && start !== null && (
          <span
            className="reign-row-year t-mono"
            data-flip={start > 0.85 ? 'true' : 'false'}
            aria-hidden="true"
          >
            {reign.startYear}
          </span>
        )}
        <ReignTrack
          size="row"
          start={start}
          mode={reign.mode}
          unrecordedUntil={
            event.coverage === null ? null : axisPosition(event.coverage.since, asOf)
          }
          identity={identityToken(team.ref)}
        />
      </div>

      <p className="reign-row-figure">
        <span className="reign-row-value t-mono">{figure}</span>
        <span className="reign-row-unit">{unit}</span>
      </p>
    </li>
  );
}

/* ================================================================================== the axis */

/**
 * One axis for every track on the page. Both tick sets are rendered and the narrow one is chosen by
 * CSS at 768px — a media query in JS would draw the wrong set for one frame and, in jsdom, always.
 */
function ReignAxis({ asOf }: { asOf: RaceRef }) {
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
  const where = circuitShort(asOf.circuit);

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
          {tick.isNow ? `${capitalise(where)} ${String(tick.year)}` : tick.year}
        </span>
      ))}
    </span>
  );
}
