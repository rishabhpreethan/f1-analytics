import { describe, expect, it } from 'vitest';
import PAGE from '../features/records/RecordsPage.tsx?raw';
import INDEX_CSS from './index.css?raw';
import RECORDS_CSS from './records.css?raw';
import TOKENS_CSS from './tokens.css?raw';

/**
 * The invariants of the record book's stylesheet (`DESIGN_SYSTEM.md` §6.6.7, §7.20).
 *
 * **Vitest replaces every CSS import with `''` unless the file is listed in `vite.config.ts`'s
 * `test.css.include`** — `records.css` is, as of F8 — and removing the entry would not fail loudly,
 * so the first test asserts the input is real.
 *
 * jsdom performs no layout, so nothing here proves the bar is where it should be on screen. What it
 * proves is every rule whose violation renders wrongly while throwing nothing: a horizontal padding
 * that would shift every percentage off its axis, a flex parent where a grid was meant, a token
 * that does not exist, and the stylesheet drifting back into the render-blocking bundle.
 */

const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

const CSS = strip(RECORDS_CSS);
const TOKENS = strip(TOKENS_CSS);
const INDEX = strip(INDEX_CSS);

/** Every rule body for an exact selector (or selector list), brace-balanced. */
function bodies(selector: string): string[] {
  const found: string[] = [];
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*');
  const needle = new RegExp(`(^|[},{])\\s*${escaped}\\s*\\{`, 'g');
  let match: RegExpExecArray | null;
  while ((match = needle.exec(CSS)) !== null) {
    const open = match.index + match[0].length - 1;
    let depth = 0;
    for (let i = open; i < CSS.length; i += 1) {
      if (CSS[i] === '{') depth += 1;
      else if (CSS[i] === '}') {
        depth -= 1;
        if (depth === 0) {
          found.push(CSS.slice(open + 1, i));
          break;
        }
      }
    }
  }
  return found;
}
const body = (selector: string) => bodies(selector).join('\n');

describe('the input', () => {
  it('is the real file, not an empty stand-in', () => {
    expect(CSS.length).toBeGreaterThan(5000);
    expect(body('.reign-track')).toMatch(/position:\s*relative/);
  });
});

describe('the stylesheet loads with the route, never before first paint', () => {
  it('is NOT imported by index.css — that would put it in the render-blocking budget', () => {
    expect(INDEX).not.toMatch(/records\.css/);
  });

  it('IS imported by the records page, so Vite emits it with the lazy chunk', () => {
    expect(PAGE).toMatch(/^import '@\/styles\/records\.css';/m);
  });
});

describe('the one geometric idea — percentages of a padless track', () => {
  it.each(['.reign-plot', '.reign-track', '.reign-row-plot', '.reign-axis', '.reign-list-axis'])(
    '%s carries no horizontal padding, so every % lands on the axis under it',
    (selector) => {
      const rules = body(selector);
      expect(rules).not.toBe('');
      expect(rules).not.toMatch(/padding(-inline|-left|-right)?\s*:/);
    },
  );

  it.each(['.reign-plot', '.reign-track', '.reign-row-plot', '.reign-axis'])(
    '%s is a containing block',
    (selector) => {
      expect(body(selector)).toMatch(/position:\s*relative/);
    },
  );

  it('the bar starts at its fraction and is anchored at the right, clear of the cap', () => {
    const bar = body('.reign-bar');
    expect(bar).toMatch(/left:\s*var\(--reign-start,\s*0%\)/);
    expect(bar).toMatch(/right:\s*calc\(var\(--reign-cap-w\)\s*\+\s*var\(--reign-gap\)\)/);
    expect(bar).toMatch(/min-width:\s*3px/);
  });

  it('the bar is rounded at its free end only — square where it meets its anchor', () => {
    expect(body('.reign-bar')).toMatch(
      /border-radius:\s*var\(--radius-sm\) 0 0 var\(--radius-sm\)/,
    );
  });

  it('an absence is drawn in outline, a reign in fill', () => {
    const outline = body(".reign-bar[data-mode='gap'],\n  .reign-bar[data-mode='first']");
    expect(outline).toMatch(/background-color:\s*transparent/);
    expect(outline).toMatch(/border:\s*var\(--size-rule\) solid var\(--accent-mark\)/);
  });

  it('a record still standing runs into the cap — the 2px gap means a reign ended', () => {
    const standing = body(".reign-bar[data-mode='standing']");
    expect(standing).toMatch(/right:\s*var\(--reign-cap-w\);/);
    expect(standing).not.toMatch(/--reign-gap/);
  });

  it('a threatened reign stops short, and the dashes fill exactly what it left', () => {
    expect(body(".reign-track[data-threatened='true']")).toMatch(/--reign-open-w:\s*12px/);
    expect(body(".reign-track[data-threatened='true'] .reign-bar")).toMatch(
      /right:\s*calc\(var\(--reign-cap-w\) \+ var\(--reign-gap\) \+ var\(--reign-open-w\)\)/,
    );
    const open = body('.reign-open');
    expect(open).toMatch(/right:\s*calc\(var\(--reign-cap-w\) \+ var\(--reign-gap\)\)/);
    /* Never before the reign: one younger than 12px is dashed from its own start. */
    expect(open).toMatch(/left:\s*max\(\s*var\(--reign-start, 0%\)/);
    expect(open).not.toMatch(/width:/);
  });

  it('the cap takes the identity colour and falls back to the pole ink', () => {
    expect(body('.reign-cap')).toMatch(/var\(--identity,\s*var\(--accent-mark\)\)/);
  });

  it('the pin and the row year sit at the same fraction as the bar', () => {
    expect(body('.reign-pin')).toMatch(/left:\s*var\(--reign-start,\s*0\)/);
    expect(body('.reign-row-year')).toMatch(/left:\s*var\(--reign-start,\s*0%\)/);
  });
});

describe('the list — one grid for the head and every row', () => {
  it('declares the columns ONCE for both, at each width', () => {
    const shared = bodies('.reign-list-head,\n  .reign-row');
    expect(shared).toHaveLength(2);
    for (const rule of shared) expect(rule).toMatch(/grid-template-columns:/);
    expect(body('.reign-list-head')).not.toMatch(/grid-template-columns/);
  });

  it('is a grid, never a flex parent — grid-area inside flex is silently ignored (CR-007)', () => {
    expect(bodies('.reign-list-head,\n  .reign-row')[0]).toMatch(/display:\s*grid/);
    expect(body('.reign-row-plot')).toMatch(/grid-area:\s*plot/);
    expect(body('.reign-list-axis')).toMatch(/grid-area:\s*axis/);
  });

  it('dims the other reigns while one is pointed at — a state, not a tween', () => {
    expect(CSS).toMatch(
      /\.reign-list:has\(\.reign-row:hover\) \.reign-row:not\(:hover\) \.reign-bar\s*\{\s*opacity:\s*0\.32/,
    );
  });
});

describe('the axis and the readout', () => {
  it('shows the compact ticks below 768 and the decades above', () => {
    expect(body(".reign-tick[data-compact='true']")).toMatch(/display:\s*(block|none)/);
    expect(CSS).toMatch(
      /@media \(min-width: 48rem\)\s*\{\s*\.reign-tick\[data-compact='true'\]\s*\{\s*display:\s*none;\s*\}\s*\.reign-tick\[data-full='true'\]\s*\{\s*display:\s*block;/,
    );
  });

  it('the readout is absent on a coarse pointer — a drag on a phone is a scroll', () => {
    expect(CSS).toMatch(/@media \(pointer: coarse\)\s*\{\s*\.reign-readout\s*\{\s*display:\s*none/);
  });
});

describe('the type scale (§2.3)', () => {
  it('never sizes type fluidly', () => {
    expect(CSS).not.toMatch(/clamp\(|\d+vw/);
  });

  it('uses --display-3xl only for the reign figure', () => {
    const uses = [...CSS.matchAll(/([^{}]+)\{[^{}]*--text-display-3xl\b[^{}]*\}/g)].map((m) =>
      (m[1] ?? '').trim(),
    );
    expect(uses.length).toBeGreaterThan(0);
    for (const selector of uses) expect(selector).toBe('.reign-figure-value');
  });

  it('the counted figure is tabular, so it cannot reflow while it counts', () => {
    expect(body('.reign-figure-value')).toMatch(/font-variant-numeric:\s*tabular-nums/);
  });
});

describe('tokens', () => {
  it('every var() resolves to a declared token or a property this surface sets', () => {
    const local = new Set([
      '--at',
      '--identity',
      '--reign-start',
      '--reign-unrecorded',
      '--spacing',
      '--reign-h',
      '--reign-over',
    ]);
    const used = new Set([...CSS.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1] ?? ''));
    for (const name of used) {
      if (local.has(name)) continue;
      const declared = TOKENS.includes(`${name}:`) || CSS.includes(`${name}:`);
      expect(declared, `${name} is not declared`).toBe(true);
    }
  });

  it('never holds a literal colour', () => {
    expect(CSS).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|oklch\(/i);
  });
});
