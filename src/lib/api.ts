import { type ErrorCode, apiErrorSchema } from '@schemas/error';
import type { ZodType } from 'zod';

/**
 * The only way this application talks to its server.
 *
 * The `path` parameter is typed `/api/${string}`, so an absolute URL is a **compile
 * error** rather than something review has to catch. That is DL-2 (no third-party
 * network call on any request path) enforced by the type system, and `connect-src
 * 'self'` enforces the same rule again in the browser.
 *
 * TanStack Query owns retries. The one second request here is not a retry of a failure: see `apiGet`.
 */

export type ApiRequestErrorCode = ErrorCode | 'NETWORK' | 'MALFORMED';

export class ApiRequestError extends Error {
  constructor(
    readonly code: ApiRequestErrorCode,
    readonly status: number | null,
    message: string,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

/**
 * Errors that will not resolve by asking again.
 *
 * A retry is only ever worth making when the same request could plausibly succeed. None
 * of these can: a missing database will still be missing (on a fresh clone it will never
 * resolve, and retrying only delays the designed state that says what to do about it), a
 * year the dataset does not hold will still not be held, and a malformed parameter is
 * malformed in the URL rather than in the network.
 *
 * Centralised here rather than repeated per hook because the failure of getting it wrong
 * is invisible — a retried 404 looks identical to a slow one, and the reader waits twice
 * as long for the same answer.
 */
export function isTerminalApiError(error: ApiRequestError): boolean {
  return (
    error.code === 'DATABASE_UNAVAILABLE' ||
    error.code === 'NOT_FOUND' ||
    error.code === 'INVALID_PARAM'
  );
}

async function readJson(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return undefined;
  }
}

async function getJson(path: `/api/${string}`, cache: RequestCache): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(path, { headers: { Accept: 'application/json' }, cache });
  } catch {
    throw new ApiRequestError('NETWORK', null, 'The request could not be completed.');
  }

  if (!res.ok) {
    const envelope = apiErrorSchema.safeParse(await readJson(res));
    if (envelope.success) {
      throw new ApiRequestError(envelope.data.error.code, res.status, envelope.data.error.message);
    }
    throw new ApiRequestError(
      'MALFORMED',
      res.status,
      'The server returned an unexpected response.',
    );
  }
  return readJson(res);
}

export async function apiGet<T>(path: `/api/${string}`, schema: ZodType<T>): Promise<T> {
  const parsed = schema.safeParse(await getJson(path, 'default'));
  if (parsed.success) return parsed.data;

  /*
   * The browser keeps a response for an hour, so its copy can be from before a release that changed
   * this shape. One more request goes past that copy. "Try again" alone would read it again.
   */
  const fresh = schema.safeParse(await getJson(path, 'reload'));
  if (fresh.success) return fresh.data;

  // A response that does not match its own schema is an error, not something to
  // render. Half-rendering a drifted payload is how a wrong number reaches a reader.
  throw new ApiRequestError('MALFORMED', 200, 'The server returned an unexpected response.');
}
