import { Hono } from 'hono';
import { SEASON_CACHE_TTL_MS } from '../config';
import { apiError } from '../errors';
import { readRecords } from '../queries/records';
import { recordsPayloadSchema } from '../schemas/records';

/**
 * `GET /api/records` — F8. Thin by design (ARCHITECTURE.md §3): call one named query,
 * validate the payload on the way out, return.
 *
 * **S-4: there is no input.** No path parameter, no query parameter, no header that reaches
 * a statement; a query string is ignored rather than interpreted, which is the directory
 * routes' posture. Only `GET` is registered.
 *
 * **S-6:** a payload that fails its own schema is a 500 with a generic body; the issue list
 * goes to the server log only.
 *
 * **S-10:** the work behind this route is one parameterless whole-relation read of the race
 * classification (26,093 rows) plus 2003+ qualifying, memoised for the season TTL in
 * `queries/records.ts`. Nothing here reads `lap` or `pit_stop`, and no request can make the
 * work larger.
 */

const CACHE_CONTROL = `public, max-age=${String(Math.floor(SEASON_CACHE_TTL_MS / 1000))}`;

export const recordRoutes = new Hono();

recordRoutes.get('/records', (c) => {
  const parsed = recordsPayloadSchema.safeParse(readRecords());
  if (!parsed.success) {
    console.error('[api] /api/records response failed its own schema:', parsed.error.issues);
    throw apiError('INTERNAL');
  }
  c.header('Cache-Control', CACHE_CONTROL);
  return c.json(parsed.data);
});
