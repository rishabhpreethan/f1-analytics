import { RecordsPage } from '@/features/records/RecordsPage';
import { useRecords, useRetryRecords } from '@/features/records/useRecords';

/**
 * `/records` — F8, the record book.
 *
 * **This is the feature boundary, so this is the only thing here that fetches**
 * (ARCHITECTURE.md §3). One hook in, plain values out; `RecordsPage` is a pure function of a
 * payload and is tested against a fixture with no network. No parameter, so there is no
 * invalid-reference state and no 404 — the route has the record book or it has an error.
 *
 * Only the error **code** crosses to the page, never a message (S-6): the page writes its own
 * copy, so nothing a response carried can reach the screen verbatim.
 */
export function Records() {
  const records = useRecords();
  const retry = useRetryRecords();

  return (
    <RecordsPage
      data={records.data ?? null}
      pending={records.data === undefined && records.error === null}
      error={records.error === null ? null : { code: records.error.code }}
      onRetry={retry}
    />
  );
}
