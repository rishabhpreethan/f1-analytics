import { Fragment, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { LoadingState } from '@/components/ui/LoadingState';

/** A driver's record with one team or at one circuit. */
export interface CareerRow {
  key: string;
  name: string;
  to: string;
  /** The spells it covers, such as `2003–2006` and `2008–2009`. */
  years?: readonly string[];
  starts: number;
  wins: number;
  podiums: number;
  /** Null when no race there ended in a classified finish. */
  best: number | null;
  average: number | null;
}

export interface CareerTableProps {
  rows: readonly CareerRow[];
  /** What a row is: "Team" or "Circuit". */
  rowTitle: string;
  caption: string;
  pending: boolean;
  /** Rows shown before the reader asks for the rest. */
  limit?: number;
}

/** One row per team or circuit, in the season tables' style. */
export function CareerTable({
  rows,
  rowTitle,
  caption,
  pending,
  limit = Infinity,
}: CareerTableProps) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? rows : rows.slice(0, limit);
  const withYears = rows.some((row) => row.years !== undefined);

  if (pending) {
    return (
      <div className="season-panel">
        <div className="standings-skeleton" role="status" aria-busy="true" aria-label={rowTitle}>
          {Array.from({ length: 4 }, (_, index) => (
            <LoadingState announce={false} className="skeleton-standings-row" key={index} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="season-panel">
        {rows.length === 0 ? (
          <p className="t-sm text-ink-tertiary p-4">No Grands Prix on record.</p>
        ) : (
          <div className="standings-scroll">
            <table className="standings-table career-table">
              <caption className="sr-only">{caption}</caption>
              <thead>
                <tr>
                  <th scope="col">{rowTitle}</th>
                  {withYears && <th scope="col">Seasons</th>}
                  <th scope="col" className="standings-num">
                    Starts
                  </th>
                  <th scope="col" className="standings-num">
                    Wins
                  </th>
                  <th scope="col" className="standings-num standings-optional">
                    Podiums
                  </th>
                  <th scope="col" className="standings-num standings-optional">
                    Best
                  </th>
                  <th scope="col" className="standings-num">
                    Avg<span className="sr-only"> finish</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => (
                  <tr key={row.key}>
                    <th scope="row">
                      <Link className="entity-link" to={row.to}>
                        {row.name}
                      </Link>
                    </th>
                    {withYears && (
                      <td className="t-mono">
                        {row.years?.map((spell, i) => (
                          <Fragment key={spell}>
                            {i > 0 && ', '}
                            <span className="whitespace-nowrap">{spell}</span>
                          </Fragment>
                        ))}
                      </td>
                    )}
                    <td className="standings-num">{row.starts}</td>
                    <td className="standings-num" data-zero={row.wins === 0}>
                      {row.wins}
                    </td>
                    <td className="standings-num standings-optional" data-zero={row.podiums === 0}>
                      {row.podiums}
                    </td>
                    <td className="standings-num standings-optional">
                      {row.best === null ? '—' : `P${String(row.best)}`}
                    </td>
                    <td className="standings-num">
                      {row.average === null ? '—' : row.average.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {rows.length > shown.length && (
        <Button
          className="reign-more"
          onClick={() => {
            setExpanded(true);
          }}
        >
          {`Show all ${String(rows.length)} ${rowTitle.toLowerCase()}s`}
        </Button>
      )}
    </>
  );
}
