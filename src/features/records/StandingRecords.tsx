import { type CSSProperties, useId, useMemo } from 'react';
import { Link } from 'react-router';
import { ReignTrack } from '@/components/charts/ReignTrack';
import { identityToken } from '@/lib/entityColor';
import { useStandingReigns } from '@/lib/motion/records';
import {
  axisPosition,
  capitalise,
  displacedLine,
  excludedNote,
  formatReign,
  fractionalYear,
  hasAgeRecord,
  heldSince,
  heldYears,
  holderOrder,
  measureNote,
  noteSentence,
  rankStanding,
  standingClaim,
  standingLead,
  yearOf,
} from './presenters';
import { ReignAxis } from './ReignAxis';
import type { RecordRace, StandingRecord } from './types';

/**
 * **The records still standing** — `DESIGN_SYSTEM.md` §6.6.7.4. Every all-time youngest, oldest and
 * most, longest-held first, on the same archive axis as the race's news above it. Sorted by the date
 * each was taken, the list falls into two eras by itself: a few bars that cross the whole page from
 * the 1950s, and a cluster at the right edge.
 */

export interface StandingRecordsProps {
  records: readonly StandingRecord[];
  asOf: RecordRace;
  excludedNoBirthDate: number;
}

export function StandingRecords({ records, asOf, excludedNoBirthDate }: StandingRecordsProps) {
  const headingId = useId();
  const ranked = useMemo(() => rankStanding(records), [records]);
  const { scope } = useStandingReigns<HTMLElement>([asOf.year, asOf.round, ranked.length]);
  if (ranked.length === 0) return null;
  const note = hasAgeRecord(ranked) ? excludedNote(excludedNoBirthDate) : null;

  return (
    <section className="records-standing" aria-labelledby={headingId} ref={scope}>
      <header className="records-section-head">
        <h2 className="records-section-title" id={headingId}>
          Still standing
        </h2>
        <p className="records-lead">{standingLead(ranked, asOf)}</p>
      </header>

      <div className="reign-list-panel">
        <div className="reign-list-head" aria-hidden="true">
          <span className="reign-list-axis">
            <ReignAxis asOf={asOf} />
          </span>
        </div>
        <ol className="reign-list">
          {ranked.map((record) => (
            <StandingRow key={record.id} record={record} asOf={asOf} />
          ))}
        </ol>
      </div>

      {note !== null && <p className="records-note">{note}</p>}
    </section>
  );
}

function StandingRow({ record, asOf }: { record: StandingRecord; asOf: RecordRace }) {
  const start = axisPosition(fractionalYear(record.race.date), asOf);
  const { figure, unit } = formatReign(heldYears(record, asOf));
  const previous = displacedLine(record);
  const order = holderOrder(record);
  const measure = measureNote(record);

  return (
    <li className="reign-row">
      <div className="reign-row-text">
        <p className="reign-row-claim">{`${capitalise(standingClaim(record))}.`}</p>
        <p className="reign-row-meta">
          <Link className="reign-holder-link" to={`/drivers/${record.holder.ref}`}>
            {record.holder.name}
          </Link>
          <span>{` · ${heldSince(record)}`}</span>
          {previous !== null && <span>{` · ${previous}`}</span>}
        </p>
        {record.coverage !== null && (
          <p className="reign-window">{noteSentence(record.coverage.note)}</p>
        )}
        {measure !== null && <p className="reign-row-meta">{measure}</p>}
      </div>

      <div
        className="reign-row-plot"
        style={{ '--reign-start': `${String(start * 100)}%` } as CSSProperties}
      >
        <span
          className="reign-row-year t-mono"
          data-flip={start > 0.85 ? 'true' : 'false'}
          aria-hidden="true"
        >
          {yearOf(record.race.date)}
        </span>
        <ReignTrack
          size="row"
          start={start}
          mode="standing"
          unrecordedUntil={
            record.coverage === null ? null : axisPosition(record.coverage.since, asOf)
          }
          identity={identityToken(record.team.ref)}
        />
      </div>

      <div className="reign-row-held">
        <p className="reign-row-figure">
          <span className="reign-row-value t-mono">{figure}</span>
          <span className="reign-row-unit">{unit}</span>
        </p>
        {order !== null && <p className="reign-row-order">{order}</p>}
      </div>
    </li>
  );
}
