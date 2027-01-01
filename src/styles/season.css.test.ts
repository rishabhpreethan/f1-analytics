import { describe, expect, it } from 'vitest';
import SEASON_CSS from './season.css?raw';

/**
 * **The results tables on a phone, asserted as text** — the pattern `records.css.test.ts` uses.
 *
 * Nothing here lays a table out, so nothing here knows that one fits. That was measured in Chrome at
 * 360 and 390px. What this decides is that the three declarations which make it fit are still there:
 * one `white-space: nowrap` on every cell pushed the race page's Points column 65px off a phone.
 */

if (SEASON_CSS.trim().length === 0) {
  throw new Error('season.css resolved to the empty string: see vite.config.ts test.css.include.');
}

const CSS = SEASON_CSS.replace(/\/\*[\s\S]*?\*\//g, '');

/** The stylesheet without its `@media` blocks: what a phone gets. */
const PHONE = CSS.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');

const bodies = (selector: string) =>
  [...PHONE.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((rule) =>
      (rule[1] ?? '')
        .split(',')
        .map((part) => part.trim())
        .includes(selector),
    )
    .map((rule) => rule[2] ?? '')
    .join('\n');

describe('§5.3 — a results table fits a phone', () => {
  it('lets a name wrap', () => {
    expect(bodies('.standings-table td')).toContain('padding');
    expect(bodies('.standings-table td')).not.toContain('nowrap');
    expect(bodies('.standings-position')).not.toContain('nowrap');
  });

  it('keeps a column heading on one line', () => {
    expect(bodies('.standings-table thead th')).toContain('white-space: nowrap');
  });

  it('drops the code beside a full name, with the columns it drops', () => {
    expect(bodies('.standings-optional')).toContain('display: none');
    expect(bodies('.standings-code')).toContain('display: none');
  });
});
