import type { CSSProperties } from 'react';
import { cssVar } from '@/lib/entityColor';
import { REIGN_BAR_ATTR, REIGN_CAP_ATTR, REIGN_HERO_BAR_ATTR } from '@/lib/motion/records';

/**
 * **`ReignTrack`** — how long a record stood, drawn against the whole archive. `DESIGN_SYSTEM.md`
 * §7.20, §6.6.7.
 *
 * One row of the 1950 → latest-race axis, and on it three marks:
 *
 *  - **the rail** — a 1px `--border-strong` hairline the full width of the archive. It is the
 *    denominator: a 73-year reign is drawn against 76 years of Formula 1, and the reader sees that
 *    it covers nearly all of it without being told.
 *  - **the reign** — from the year the record was set to the race that ended it. **Solid** when a
 *    holder's mark stood (`reign`); **outlined** when what stood was an *absence* — nobody did it
 *    for N years (`gap`), or nobody ever had (`first`). Solid and outline are the monochrome
 *    system's two weights (§3.6.1), so the distinction needs no colour and survives every CVD
 *    simulation by construction. A record that still **stands** (`standing`) is a reign with no
 *    end: solid, and run into the cap with no gap between them.
 *  - **the cap** — a short vertical bar at the right edge, in the **new** holder's identity colour.
 *    It is where the reign ended — or, for a standing record, who holds it now — and the only hue on the track: colour beside a name (the
 *    holder is named directly above it), which is the one role §3.3a.1 lets a brand colour have.
 *
 * And, for a windowed record, **the unrecorded span** — a hatch from 1950 to the window's start.
 * Rule 2 of the brief, drawn: *youngest since 2004* is a claim about the archive to the right of
 * the hatch, and the hatch is what the record cannot see.
 *
 * **Every position is a percentage of the track, and that is correct rather than the CR-007 bug.**
 * The spotlight defect was a `%` where a pixel offset from the pointer was meant. Here the track is
 * the containing block and a reign's start *is* a fraction of the archive; a pixel figure would
 * have to be re-measured on every resize. `records.css.test.ts` asserts the track is `relative`
 * and carries no horizontal padding, which is what makes the percentages mean what they say.
 *
 * `aria-hidden`: the row that owns it states the reign in words.
 */

export interface ReignTrackProps {
  /** 0…1 along the archive axis, or `null` for a reign the record cannot draw. */
  start: number | null;
  mode: 'reign' | 'gap' | 'first' | 'standing';
  /** 0…1 — where a windowed record's coverage begins. `null` = the whole archive is recorded. */
  unrecordedUntil?: number | null;
  size: 'hero' | 'row';
  /**
   * The race that would end this reign has not been run. The bar stops short and the last 12px to
   * the cap are dashed. A modifier and not a mode: a reign and an absence can both be at stake.
   */
  threatened?: boolean;
  /** `--team-*` / `--ramp-*` identity token for the cap. `null` draws it in `--accent-mark`. */
  identity?: string | null;
}

export function ReignTrack({
  start,
  mode,
  unrecordedUntil = null,
  size,
  threatened = false,
  identity = null,
}: ReignTrackProps) {
  const style = {
    ...(start === null ? {} : { '--reign-start': `${String(start * 100)}%` }),
    ...(unrecordedUntil === null
      ? {}
      : { '--reign-unrecorded': `${String(unrecordedUntil * 100)}%` }),
    ...(identity === null ? {} : { '--identity': cssVar(identity) }),
  } as CSSProperties;

  return (
    <span
      className="reign-track"
      data-size={size}
      data-threatened={threatened ? 'true' : undefined}
      style={style}
      aria-hidden="true"
    >
      <span className="reign-rail" />
      {unrecordedUntil !== null && unrecordedUntil > 0 && <span className="reign-unrecorded" />}
      {start !== null && (
        <span
          className="reign-bar"
          data-mode={mode}
          data-motion={size === 'hero' ? REIGN_HERO_BAR_ATTR : REIGN_BAR_ATTR}
        />
      )}
      {threatened && start !== null && <span className="reign-open" />}
      <span className="reign-cap" data-motion={REIGN_CAP_ATTR} />
    </span>
  );
}
