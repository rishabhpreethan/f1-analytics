import '@/styles/records.css';
import { Link } from 'react-router';
import { DataUnavailableState } from '@/components/ui/DataUnavailableState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { formatIsoDate } from '@/lib/format';
import { AtStake } from './AtStake';
import { LatestRecords } from './LatestRecords';
import { latestLead, raceTitle } from './presenters';
import { StandingRecords } from './StandingRecords';
import type { RecordsPayload } from './types';

/**
 * **`/records`** — a live view onto the record engine. F8, `DESIGN_SYSTEM.md` §6.6.7.
 *
 * Four plans for this page were rejected, and they shared one flaw: **a human chose the records in
 * advance.** A fixed list cannot catch the records Antonelli has actually been breaking, because
 * nobody thought to list them. The engine is given dimensions — achievements, superlatives, scopes
 * — and finds every record any race breaks; when a race is appended to the archive the page has
 * news in it without anyone editing anything. So the page is written like a front page, not a
 * reference table: a dateline, a lead, and the story.
 *
 * ---
 *
 * **The stylesheet is imported here, not from `index.css`, and that is deliberate.** Vite emits a
 * CSS file per lazy chunk, and this module is reached only through `/records`' lazy route, so the
 * record book's styles load with the route instead of blocking first paint on every other page.
 * Render-blocking CSS is the binding budget (86.1% of 25 KB on `main`); this is the first surface
 * that costs it nothing. `check:budget` counts only what the built `index.html` links, which is
 * what makes the claim checkable rather than asserted.
 *
 * **Props, not a hook** (`ARCHITECTURE.md` §3): the route owns the fetch and this is a pure
 * function of what it is handed, tested against a fixture with no network.
 */

export interface RecordsPageProps {
  data: RecordsPayload | null;
  pending: boolean;
  error: { code: string; message?: string } | null;
  onRetry: () => void;
}

export function RecordsPage({ data, pending, error, onRetry }: RecordsPageProps) {
  if (error?.code === 'DATABASE_UNAVAILABLE') {
    return (
      <div className="records">
        <h1 className="sr-only">Records</h1>
        <DataUnavailableState />
      </div>
    );
  }

  if (error !== null) {
    return (
      <div className="records">
        <h1 className="sr-only">Records</h1>
        <ErrorState
          title="The record book could not be loaded"
          detail={
            error.message ??
            'The request for the record book failed. Trying again usually works; if it does not, the code below says why.'
          }
          code={error.code}
          onRetry={onRetry}
        />
      </div>
    );
  }

  if (pending || data === null) return <RecordsSkeleton />;

  const { asOf } = data;

  return (
    <div className="records">
      <header className="records-masthead">
        <p className="season-eyebrow">
          <span className="accent-rule" aria-hidden="true" />
          The record book · rewritten after every race
        </p>
        <h1 className="records-title">{`After ${raceTitle(asOf)}`}</h1>
        <p className="records-dateline t-mono">
          <Link
            className="records-dateline-link"
            to={`/seasons/${String(asOf.year)}/races/${String(asOf.round)}`}
          >
            {`${String(asOf.year)} · Round ${String(asOf.round)}`}
          </Link>
          <span>{formatIsoDate(asOf.date)}</span>
        </p>
        <p className="records-lead">{latestLead(data.latest, asOf, data.latestCounts)}</p>
      </header>

      <LatestRecords
        events={data.latest}
        asOf={asOf}
        excludedNoBirthDate={data.excludedNoBirthDate}
        counts={data.latestCounts}
      />

      <AtStake atStake={data.atStake} asOf={asOf} />

      <StandingRecords
        records={data.standing}
        asOf={asOf}
        excludedNoBirthDate={data.excludedNoBirthDate}
      />
    </div>
  );
}

/**
 * The real geometry (§7.5): a title, the hero's figure and track, four rows — so nothing moves when
 * the payload lands. **Never animated in** (§4.6.1 rule 1).
 */
function RecordsSkeleton() {
  return (
    <div className="records" aria-busy="true">
      <h1 className="sr-only">Records</h1>
      <header className="records-masthead">
        <LoadingState label="Loading the record book" className="skeleton-records-title" />
        <LoadingState announce={false} className="skeleton-records-lead" />
      </header>
      <div className="reign-hero" data-skeleton="true">
        <LoadingState announce={false} className="skeleton-records-claim" />
        <LoadingState announce={false} className="skeleton-records-track" />
      </div>
      <div className="reign-list-panel" data-skeleton="true">
        {Array.from({ length: 4 }, (_, row) => (
          <LoadingState key={row} announce={false} className="skeleton-records-row" />
        ))}
      </div>
    </div>
  );
}
