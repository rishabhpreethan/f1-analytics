import { type UseQueryResult, useQuery, useQueryClient } from '@tanstack/react-query';
import { type RecordsPayload, recordsPayloadSchema } from '@schemas/records';
import { type ApiRequestError, apiGet, isTerminalApiError } from '@/lib/api';

/**
 * The only place `GET /api/records` is fetched (ARCHITECTURE.md §3). The engineer's file in
 * the designer's feature directory — the hook is the data boundary, the components are not.
 *
 * An hour's `staleTime`, matching the server's `Cache-Control` and its memo TTL, so the
 * three layers expire together: the record book changes when a race is added to the
 * archive and at no other time. No parameter, so nothing here can 404; a missing database
 * is terminal and shows its designed state at once, anything else earns one retry.
 */

export const recordsQueryKey = ['records'] as const;

const HOUR_MS = 3_600_000;

export function useRecords(): UseQueryResult<RecordsPayload, ApiRequestError> {
  return useQuery<RecordsPayload, ApiRequestError>({
    queryKey: recordsQueryKey,
    queryFn: () => apiGet('/api/records', recordsPayloadSchema),
    staleTime: HOUR_MS,
    retry: (failureCount, error) => !isTerminalApiError(error) && failureCount < 1,
  });
}

export function useRetryRecords(): () => void {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: recordsQueryKey });
  };
}
