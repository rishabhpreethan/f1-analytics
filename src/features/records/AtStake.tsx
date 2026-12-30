import { type CSSProperties, useId, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ReignTrack } from '@/components/charts/ReignTrack';
import { EntityPortrait } from '@/components/entity/EntityPortrait';
import { Button } from '@/components/ui/Button';
import { CreditLine } from '@/features/credits/CreditLine';
import { photographFor } from '@/features/credits/imagery';
import { identityToken } from '@/lib/entityColor';
import { formatIsoDate } from '@/lib/format';
import { useReignReveal } from '@/lib/motion/records';
import {
  axisPosition,
  capitalise,
  countedClaim,
  heldByLine,
  measureNote,
  noNextRace,
  noteSentence,
  quietLine,
  raceTitle,
  reignOf,
  stakeCards,
  stakesLead,
  type StakeCard,
} from './presenters';
import type { RecordEvent, RecordRace, RecordsPayload } from './types';

/**
 * **What is at stake at the next race** — `DESIGN_SYSTEM.md` §6.6.7.3. The page's only surface that
 * looks forward: one plate a driver, each result they could get, and the biggest record it would
 * take. The engine is asked, not a list: every line is what it would announce if that result came
 * in.
 *
 * Between seasons there is no next race, and the section is one sentence.
 */

const CARDS_BEFORE_DISCLOSURE = 8;

export interface AtStakeProps {
  atStake: RecordsPayload['atStake'];
  asOf: RecordRace;
}

export function AtStake({ atStake, asOf }: AtStakeProps) {
  const headingId = useId();
  const [expanded, setExpanded] = useState(false);
  const { race, entries } = atStake;
  const cards = useMemo(() => stakeCards(entries), [entries]);
  /* The dataset, never the disclosure: a plate a reader reveals is drawn, not grown (G-29). */
  const { scope } = useReignReveal<HTMLElement>([asOf.year, asOf.round, cards.length]);
  const shown = expanded ? cards : cards.slice(0, CARDS_BEFORE_DISCLOSURE);

  if (race === null) {
    return (
      <section className="records-stakes" aria-labelledby={headingId} ref={scope}>
        <header className="records-section-head">
          <h2 className="records-section-title" id={headingId}>
            At stake next
          </h2>
          <p className="records-lead">{noNextRace(asOf)}</p>
        </header>
      </section>
    );
  }

  const quiet = quietLine(atStake);
  const records = shown.flatMap((card) => card.lines.map((line) => line.record));
  const notes = [
    ...new Set(
      records.flatMap((record) => [
        record.coverage === null ? null : noteSentence(record.coverage.note),
        measureNote(record),
      ]),
    ),
  ].filter((note) => note !== null);

  return (
    <section className="records-stakes" aria-labelledby={headingId} ref={scope}>
      <header className="records-section-head">
        <h2 className="records-section-title" id={headingId}>
          {`At stake at ${raceTitle(race)}`}
        </h2>
        {cards.length > 0 && (
          <p className="records-lead">{stakesLead(race, asOf, formatIsoDate(race.date))}</p>
        )}
      </header>

      {shown.length > 0 && (
        <ul className="stake-wall">
          {shown.map((card) => (
            <StakePlate key={card.driver.ref} card={card} race={race} asOf={asOf} />
          ))}
        </ul>
      )}

      {cards.length > shown.length && (
        <Button
          className="reign-more"
          onClick={() => {
            setExpanded(true);
          }}
        >
          {`Show all ${String(cards.length)} drivers`}
        </Button>
      )}

      {quiet !== null && <p className="records-note">{quiet}</p>}
      {notes.map((note) => (
        <p key={note} className="records-note">
          {note}
        </p>
      ))}
    </section>
  );
}

function StakePlate({ card, race, asOf }: { card: StakeCard; race: RecordRace; asOf: RecordRace }) {
  const { driver, team, lines } = card;
  return (
    <li className="stake-card">
      <EntityPortrait
        kind="driver"
        shape="band"
        name={driver.name}
        reference={driver.ref}
        teamReference={team.ref}
      />
      <div className="stake-body">
        <h3 className="stake-driver">
          <Link className="reign-holder-link" to={`/drivers/${driver.ref}`}>
            {driver.name}
          </Link>
        </h3>
        {lines.map(({ label, record }) => (
          <div className="stake-line" key={label}>
            <p className="stake-outcome">{label}</p>
            <p className="reign-row-claim">{`${capitalise(countedClaim(record, race))}.`}</p>
            <StakeReign record={record} race={race} asOf={asOf} />
          </div>
        ))}
        <CreditLine images={[photographFor(driver.ref)]} />
      </div>
    </li>
  );
}

/** Who holds it and the reign it would end. Nothing for something nobody has done. */
function StakeReign({
  record,
  race,
  asOf,
}: {
  record: RecordEvent;
  race: RecordRace;
  asOf: RecordRace;
}) {
  const held = heldByLine(record);
  const reign = reignOf(record, race);
  if (reign.start === null || reign.startYear === null) return null;
  const start = axisPosition(reign.start, asOf);
  return (
    <>
      {held !== null && <p className="reign-row-meta">{held}</p>}
      <div
        className="reign-row-plot"
        style={{ '--reign-start': `${String(start * 100)}%` } as CSSProperties}
      >
        <span
          className="reign-row-year t-mono"
          data-flip={start > 0.85 ? 'true' : 'false'}
          aria-hidden="true"
        >
          {reign.startYear}
        </span>
        <ReignTrack
          size="row"
          start={start}
          mode={reign.mode}
          threatened
          unrecordedUntil={
            record.coverage === null ? null : axisPosition(record.coverage.since, asOf)
          }
          identity={identityToken(record.team.ref)}
        />
      </div>
    </>
  );
}
