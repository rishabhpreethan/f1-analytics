import { existsSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { app } from '../app';
import { invalidateMemo } from '../cache/memo';
import { DB_PATH } from '../config';
import { __resetDb } from '../db';
import { recordsPayloadSchema } from '../schemas/records';

const hasDatabase = existsSync(DB_PATH);

describe('GET /api/records — no input to validate (S-4)', () => {
  it('registers GET only — any other method is a 404', async () => {
    for (const method of ['POST', 'PUT', 'DELETE', 'PATCH']) {
      expect((await app.request('/api/records', { method })).status).toBe(404);
    }
  });
});

describe.skipIf(!hasDatabase)('GET /api/records — against the data', () => {
  afterAll(() => {
    invalidateMemo();
    __resetDb();
  });

  it('answers a payload matching its own schema, with Cache-Control', async () => {
    const res = await app.request('/api/records');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=3600');
    expect(recordsPayloadSchema.safeParse(await res.json()).success).toBe(true);
  });

  it('ignores a query string rather than interpreting it', async () => {
    const plain = await (await app.request('/api/records')).text();
    const noisy = await (await app.request("/api/records?limit=99999&sort=x'--")).text();
    expect(noisy).toBe(plain);
  });

  it('puts no path, stack or SQL in the body (S-6)', async () => {
    const body = await (await app.request('/api/records')).text();
    expect(body).not.toMatch(/SELECT |\/Users\/|at .*\.ts:\d+/);
  });
});
