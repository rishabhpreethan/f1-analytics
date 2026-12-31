import { type CSSProperties, useState } from 'react';
import { Link } from 'react-router';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { ChevronDown } from '@/components/ui/icons';
import { cssVar, identityToken } from '@/lib/entityColor';
import type { PracticeSession, PracticeType, RacePractice as Payload } from '@schemas/race';
import { PRACTICE_LABEL, selectPracticeRows } from './practice';

/**
 * Practice: one closed line at the end of the race page, and a results table once it is clicked.
 *
 * A `<details>`, so the keyboard, the screen reader and the browser's own find-in-page already know
 * what it is. `open` is the page's, because opening it is what asks for the data.
 */
export interface RacePracticeProps {
  /** Null until it has been opened and has arrived. */
  practice: Payload | null;
  errorCode: string | null;
  open: boolean;
  onToggle: (open: boolean) => void;
  onRetry: () => void;
}

export function RacePractice({ practice, errorCode, open, onToggle, onRetry }: RacePracticeProps) {
  return (
    <details
      className="season-panel race-practice"
      open={open}
      onToggle={(event) => {
        onToggle(event.currentTarget.open);
      }}
    >
      <summary>
        <h2 className="t-display-xs text-ink-primary">Practice sessions</h2>
        <ChevronDown size={16} />
      </summary>
      {errorCode !== null ? (
        <ErrorState
          title="Practice could not load"
          detail="It is a separate request from the rest of this page."
          code={errorCode}
          onRetry={onRetry}
        />
      ) : practice === null ? (
        <div className="standings-skeleton" role="status" aria-busy="true" aria-label="Practice">
          {Array.from({ length: 10 }, (_, index) => (
            <LoadingState announce={false} className="skeleton-standings-row" key={index} />
          ))}
        </div>
      ) : (
        <PracticeResults practice={practice} />
      )}
    </details>
  );
}

function PracticeResults({ practice }: { practice: Payload }) {
  const [chosen, setChosen] = useState<PracticeType | null>(null);

  const held = practice.sessions.filter((session) => session.results.length > 0);
  const missing = practice.sessions.filter((session) => session.results.length === 0);
  const showing = held.find((session) => session.type === chosen) ?? held[0];
  if (showing === undefined) return null;

  return (
    <>
      <div className="race-practice-head">
        {held.length > 1 && (
          <div className="season-select-field" role="group" aria-label="Practice session">
            {held.map(({ type }) => (
              <button
                key={type}
                type="button"
                className="season-entity-chip"
                aria-pressed={type === showing.type}
                onClick={() => {
                  setChosen(type);
                }}
              >
                {PRACTICE_LABEL[type]}
              </button>
            ))}
          </div>
        )}
        <p className="t-sm text-ink-tertiary">
          {missing.map(({ type }) => `${PRACTICE_LABEL[type]} is missing from the data. `)}
          Drivers are ordered by their best lap. Deleted laps don’t count.
        </p>
      </div>
      <PracticeTable session={showing} />
    </>
  );
}

function PracticeTable({ session }: { session: PracticeSession }) {
  return (
    <div className="standings-scroll">
      <table className="standings-table">
        <caption className="sr-only">
          {`${PRACTICE_LABEL[session.type]} — place, driver, team, best lap, gap and laps.`}
        </caption>
        <thead>
          <tr>
            <th scope="col">Pos</th>
            <th scope="col">Driver</th>
            <th scope="col" className="standings-num">
              Best lap
            </th>
            <th scope="col" className="standings-num standings-optional">
              Gap
            </th>
            <th scope="col" className="standings-num">
              Laps
            </th>
          </tr>
        </thead>
        <tbody>
          {selectPracticeRows(session).map((row) => (
            <tr
              key={row.driverRef}
              style={{ '--identity': cssVar(identityToken(row.teamRef)) } as CSSProperties}
            >
              <th scope="row" className="standings-position">
                {row.position}
              </th>
              <td>
                <Link className="entity-link" to={`/drivers/${row.driverRef}`}>
                  <span className="standings-name">{row.name}</span>
                </Link>
                <Link className="entity-link entity-link-quiet" to={`/teams/${row.teamRef}`}>
                  <span className="standings-team">{row.teamName}</span>
                </Link>
              </td>
              <td className="standings-num">{row.best}</td>
              <td className="standings-num standings-optional">{row.gap}</td>
              <td className="standings-num">{row.laps}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
