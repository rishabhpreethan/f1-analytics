import { useLayoutEffect, useRef } from 'react';
import { gsap } from './gsap';
/**
 * `staggerAmount` is imported rather than re-derived. Duplicating it would be the obvious shortcut
 * and would be exactly the drift a "defined once" token set exists to prevent (§4.3).
 */
import { staggerAmount } from './scroll';
import { dur, ease, stagger } from './tokens';
import { useMotion, type MotionHandle } from './useMotion';

/**
 * **Chart motion — G-27, G-28 and G-30** (`DESIGN_SYSTEM.md` §4.6.2).
 *
 * Here rather than in the chart components because `gsap` may only be imported inside
 * `src/lib/motion/**` (`ARCHITECTURE.md` §10 #21, chokepoint 2). What the components pass in is
 * geometry they already computed; nothing in this file measures the DOM.
 *
 * **G-29 has no code, and that is the point.** A chart does not animate on a data update. Marks
 * are re-rendered at their new positions in one frame, because a chart that re-animates while
 * someone is reading it is a defect (§4.2). The only exception is a deliberate user action that
 * changes the entity set or the scope, which may cross-fade the mark layer — `crossFadeMarks`
 * below — and never re-runs G-27 or G-28.
 */

/** The selector G-27 grows. A bar without it does not animate, which is a correct resting state. */
export const CHART_BAR = '[data-motion="chart-bar"]';

/** The `data-motion` value G-28 wipes, and the selector for it. Both exported so a component
 * writes the attribute from the same constant the hook queries — a hand-typed pair that drifts is
 * a chart whose reveal silently never runs. */
export const CHART_REVEAL_ATTR = 'chart-reveal';
export const CHART_REVEAL = `[data-motion="${CHART_REVEAL_ATTR}"]`;

/** The `data-motion` value G-27 grows. */
export const CHART_BAR_ATTR = 'chart-bar';

export interface ChartMountOptions {
  /**
   * `column` grows from the baseline upward, `row` from the left edge rightward. The origin is
   * **the axis, never the mark's own centre**: a bar that grows from its middle is not reporting a
   * magnitude, it is decorating one.
   */
  orientation?: 'column' | 'row';
  /**
   * The axis anchor in the SVG's own user coordinates — `[x, y]`. For columns, y is the baseline;
   * for rows, x is the category axis. Handed to GSAP as `svgOrigin`, which is exact, rather than
   * letting it derive an origin from `getBBox()` — and `getBBox` does not exist in jsdom at all,
   * so a bbox-derived origin would be untestable as well as approximate.
   */
  origin: readonly [number, number];
  /**
   * The plot area's left edge and width, for G-28's clip rect. The reveal is anchored to the
   * **plot area**, not to the data's bounding box — see the `clipPathUnits` note below.
   */
  reveal?: { x: number; width: number };
  /** Re-runs the mount when this changes. A chart's identity, never its data. */
  deps?: React.DependencyList;
}

/**
 * **G-27 + G-28 — the chart mount, as one timeline.**
 *
 * G-27: each bar `scaleY: 0 → 1` (or `scaleX` for a horizontal bar) anchored at the axis,
 * `dur.chart`, `ease.mech` — `circ.out`, the one "mechanical" curve, and this is what it exists
 * for — staggered `stagger.bar` through `amount` so a long chart stays inside its budget. A
 * 12-bar chart totals 12 × 60 + 400 = **1120ms**, which is outside the 400ms interaction ceiling
 * and legal only because **a chart mount is not an interaction path**.
 *
 * G-28: one tween for the whole mark layer, on the `<rect>` inside its `<clipPath>` —
 * `scaleX: 0 → 1` from the plot area's left edge, `dur.chart`, `ease.none`. Constant rate, because
 * a reveal that eased would imply the *time axis* was accelerating. Markers appear as the edge
 * passes them, for free, with no per-marker tween.
 *
 * **Why not `strokeDashoffset`**, which is the usual way to draw a line: it needs
 * `getTotalLength()` per path and reveals at constant *arc* speed, so a steep segment of a
 * lap-time trace crawls while a flat one races — the reveal would report gradient rather than
 * time. It also animates a non-transform property. The clip rect is a transform, triggers no
 * layout, is exact against the plot area, and one tween covers every mark type at once.
 *
 * Authored as `from`/`fromTo` (MR-2): under reduced motion no tween is created and the chart is
 * simply drawn — bars at full length in the DOM from frame one, the clip rect at `scaleX: 1`.
 */
export function useChartMount<T extends HTMLElement = HTMLDivElement>(
  options: ChartMountOptions,
): MotionHandle<T> {
  const { orientation = 'column', origin, reveal, deps } = options;

  return useMotion<T>({
    ...(deps === undefined ? {} : { deps }),
    animate: ({ q, tl }) => {
      const bars = q(CHART_BAR);
      if (bars.length > 0) {
        tl.from(
          bars,
          {
            ...(orientation === 'column' ? { scaleY: 0 } : { scaleX: 0 }),
            svgOrigin: `${String(origin[0])} ${String(origin[1])}`,
            duration: dur.chart,
            ease: ease.mech,
            stagger: {
              each: stagger.bar.each,
              from: stagger.bar.from,
              amount: staggerAmount(bars.length, stagger.bar.each),
            },
          },
          0,
        );
      }

      const revealRect = q(CHART_REVEAL);
      if (revealRect.length > 0 && reveal !== undefined) {
        tl.fromTo(
          revealRect,
          { scaleX: 0 },
          {
            scaleX: 1,
            svgOrigin: `${String(reveal.x)} 0`,
            /* The origin is set while the mask is squashed to nothing. By default GSAP then shifts it
             * left to "keep it in place", and it hides the end of every line for good. */
            smoothOrigin: false,
            duration: dur.chart,
            ease: ease.none,
          },
          0,
        );
      }

      return undefined;
    },
  });
}

export interface ChartReadout {
  /** Move the crosshair. **No tween** — see below. */
  crosshair: (x: number) => void;
  /** Move the tooltip. Also untweened. */
  tooltip: (x: number, y: number) => void;
}

/**
 * **G-30 — the crosshair and tooltip readout snap; they never follow.**
 *
 * `quickSetter` writes the transform with **no tween at all**. `m.pointer`'s 600ms catch-up exists
 * for decoration — the magnetic CTA, the atmosphere lamp, the card tilt — and a *value readout*
 * that lagged behind the cursor would be misreporting which lap the reader is pointing at. That is
 * not a stylistic preference; it is the difference between a chart and a toy.
 *
 * Created outside `useMotion`'s reduced-motion gate on purpose: position was never tweened, so
 * there is nothing here for `reduce` to stop. `fadeTooltipIn` is likewise opacity-only, and §4.4
 * rule 1 keeps a 140ms crossfade outside the guard.
 */
export function chartReadout(
  crosshair: SVGElement | null,
  tooltip: HTMLElement | null,
): ChartReadout {
  const setCrosshair = crosshair === null ? null : gsap.quickSetter(crosshair, 'x', 'px');
  const setTooltipX = tooltip === null ? null : gsap.quickSetter(tooltip, 'x', 'px');
  const setTooltipY = tooltip === null ? null : gsap.quickSetter(tooltip, 'y', 'px');

  return {
    crosshair: (x) => {
      setCrosshair?.(x);
    },
    tooltip: (x, y) => {
      setTooltipX?.(x);
      setTooltipY?.(y);
    },
  };
}

/**
 * G-30's only motion: the tooltip's **arrival**, once per entry into the plot area — not per
 * pointer move. Opacity only.
 */
export function fadeTooltipIn(tooltip: HTMLElement): gsap.core.Tween {
  return gsap.fromTo(
    tooltip,
    { opacity: 0 },
    { opacity: 1, duration: dur.fast, ease: ease.enter, overwrite: 'auto' },
  );
}

/**
 * The crosshair and tooltip of one chart, placed **after** they are drawn.
 *
 * Both exist only while a point is being read, so the event that shows them cannot place them: the
 * refs are still empty, and they stayed in the corner until a second event. A layout effect runs
 * once they are in the page and before the browser paints. It runs on every render, so a resize or
 * a taller tooltip moves them too.
 */
export function useChartReadout(
  at: { crosshair: number; tooltip: { x: number; y: number } } | null,
): {
  crosshairRef: React.RefObject<SVGLineElement | null>;
  tooltipRef: React.RefObject<HTMLDivElement | null>;
} {
  const crosshairRef = useRef<SVGLineElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const shownRef = useRef(false);

  useLayoutEffect(() => {
    const tooltip = tooltipRef.current;
    if (at !== null) {
      const readout = chartReadout(crosshairRef.current, tooltip);
      readout.crosshair(at.crosshair);
      readout.tooltip(at.tooltip.x, at.tooltip.y);
    }
    if (tooltip !== null && !shownRef.current) fadeTooltipIn(tooltip);
    shownRef.current = tooltip !== null;
  });

  return { crosshairRef, tooltipRef };
}

/**
 * **G-29's single exception.** A deliberate user action — changing the entity set, changing the
 * scope — may cross-fade the mark layer. Never a re-run of G-27 or G-28, and never on a query
 * result arriving on its own.
 */
export function crossFadeMarks(layer: SVGElement): gsap.core.Tween {
  return gsap.fromTo(
    layer,
    { opacity: 0 },
    { opacity: 1, duration: dur.fast, ease: ease.enter, overwrite: 'auto' },
  );
}

/** The `data-motion` value the career ribbon grows. Written by the component, queried here. */
export const RIBBON_CELL_ATTR = 'ribbon-cell';
export const RIBBON_CELL = `[data-motion="${RIBBON_CELL_ATTR}"]`;

/**
 * **G-27 for `CareerRibbon`** (`DESIGN_SYSTEM.md` §7.9.3).
 *
 * The same motion as a bar chart's mount and deliberately so — a ribbon cell *is* a data mark
 * growing from an axis — with one difference that is not cosmetic: the ribbon is **HTML, not SVG**,
 * so the anchor is CSS `transformOrigin: "center bottom"` rather than `svgOrigin`. `svgOrigin` is
 * silently ignored on an HTML element, which would leave every cell growing from its own centre —
 * the "decorating a magnitude rather than reporting one" failure §4.6.2 names, and one that would
 * look plausible enough to ship.
 *
 * Authored as `from` (MR-2): under reduced motion no tween exists and every cell is at full height
 * in the DOM from frame one.
 */
export function useRibbonMount<T extends HTMLElement = HTMLDivElement>(
  deps: React.DependencyList,
): MotionHandle<T> {
  return useMotion<T>({
    deps,
    animate: ({ q, tl }) => {
      const cells = q(RIBBON_CELL);
      if (cells.length === 0) return undefined;
      tl.from(cells, {
        scaleY: 0,
        transformOrigin: 'center bottom',
        duration: dur.chart,
        ease: ease.mech,
        stagger: {
          each: stagger.bar.each,
          from: stagger.bar.from,
          amount: staggerAmount(cells.length, stagger.bar.each),
        },
      });
      return undefined;
    },
  });
}

/* ------------------------------------------------------ G-33, the finishing strip (F7) */

/** The mark G-33 brings in. Written by `FinishStrip`, queried here from the same constant. */
export const STRIP_DOT_ATTR = 'strip-dot';
export const STRIP_DOT = `[data-motion="${STRIP_DOT_ATTR}"]`;

/**
 * **G-33 — the finishing strip** (`DESIGN_SYSTEM.md` §4.6.2, §6.6.6.14 D).
 *
 * Neither G-27 nor G-28 fits, and the reason is worth stating because it is the test for whether a
 * new motion is warranted at all. **G-27 grows a mark from an axis**, which needs a mark with an
 * extent; a dot has none, and scaling one along an axis would invent a length the datum does not
 * have. **G-28 wipes a clip rect across a plot**, which is right for a continuous mark whose shape
 * is the reading; here the reading is a *scatter*, and a wipe would say the marks are one object.
 *
 * So: each dot arrives on its own, `scale: 0 → 1` about **its own centre** — which encodes nothing,
 * because a dot's size is not a value and its position never moves — staggered left to right, so
 * the season plays out in the order it was raced. `dur.fast` rather than `dur.chart`: twenty-two
 * marks at 400ms each would still be arriving after the eye had finished reading the row.
 *
 * Authored as `from` (MR-2), so under `reduce` no tween exists and every dot is at full size in the
 * DOM from the first frame.
 */
export function useStripMount<T extends HTMLElement = HTMLDivElement>(
  deps: React.DependencyList,
): MotionHandle<T> {
  return useMotion<T>({
    deps,
    animate: ({ q, tl }) => {
      const dots = q(STRIP_DOT);
      if (dots.length === 0) return undefined;
      tl.from(dots, {
        scale: 0,
        duration: dur.fast,
        ease: ease.enter,
        stagger: {
          each: stagger.bar.each,
          from: stagger.bar.from,
          amount: staggerAmount(dots.length, stagger.bar.each),
        },
      });
      return undefined;
    },
  });
}

/* ------------------------------------------------------- G-32, the lineage chain (F7) */

/** The three marks G-32 moves. Written by `LineageChain`, queried here from the same constants. */
export const CHAIN_LINK_ATTR = 'chain-link';
export const CHAIN_LINK = `[data-motion="${CHAIN_LINK_ATTR}"]`;
export const CHAIN_DROP_ATTR = 'chain-drop';
export const CHAIN_DROP = `[data-motion="${CHAIN_DROP_ATTR}"]`;
export const CHAIN_RUN_ATTR = 'chain-run';
export const CHAIN_RUN = `[data-motion="${CHAIN_RUN_ATTR}"]`;

/**
 * **G-32 — the lineage chain walks itself back through the archive** (`DESIGN_SYSTEM.md` §6.6.6.4).
 *
 * One timeline, three tracks, and every origin is the direction of travel rather than a mark's own
 * centre — G-27's rule applied to a mark that happens to be a span of years:
 *
 * - **Link capsules** grow `scaleX 0→1` from `transformOrigin: 'right'`. Right, not left: the
 *   chain reads from the present into the past, so each pairing extends *backwards* out of the one
 *   above it. A capsule growing left-to-right would run against the direction the connector
 *   arrives from and the staircase would stop reading as a walk.
 * - **Connector drops** grow `scaleY 0→1` from `'top'` — they leave the row above and land on this
 *   one.
 * - **Connector runs** grow `scaleX 0→1` from `'right'`, matching the capsule they lead into.
 *
 * The drops and runs are offset by **half a stagger step**, which is what interleaves them between
 * consecutive capsules: capsule *i* lands at `each × i`, and the connector into row *i* is the
 * `(i − 1)`-th element of its own array, so `each × (i − 1) + each / 2` puts it squarely between
 * the two. Without the offset all three tracks fire in lockstep and the chain arrives as a block.
 *
 * `dur.chart` / `ease.mech` for the capsules — the mechanical curve every data mark in this
 * product grows on — and `dur.fast` / `ease.enter` for the connectors, which are furniture rather
 * than data and should not compete with the marks for attention.
 *
 * **Not a `ScrollTrigger`.** §4.6.1 rule 2: a chain that is on screen at first paint would make
 * the trigger load-bearing for the content being visible at all. The chain is the page's centre,
 * so it is often the first thing under the verdict band.
 *
 * **Deps identify the chain, never the hovered link.** Hovering a link must not re-walk the chain
 * (G-29).
 *
 * Authored `from` (MR-2): under reduced motion no tween is created, and every capsule, drop and
 * run rests at its full, correct extent — the chain is simply *drawn* rather than walked.
 */
export function useChainWalk<T extends HTMLElement = HTMLElement>(
  deps: React.DependencyList,
): MotionHandle<T> {
  return useMotion<T>({
    deps,
    animate: ({ q, tl }) => {
      const links = q(CHAIN_LINK);
      if (links.length === 0) return undefined;
      const drops = q(CHAIN_DROP);
      const runs = q(CHAIN_RUN);
      const each = stagger.bar.each;
      const half = each / 2;

      tl.from(links, {
        scaleX: 0,
        transformOrigin: 'right',
        duration: dur.chart,
        ease: ease.mech,
        stagger: { each, from: stagger.bar.from, amount: staggerAmount(links.length, each) },
      });

      if (drops.length > 0) {
        tl.from(
          drops,
          {
            scaleY: 0,
            transformOrigin: 'top',
            duration: dur.fast,
            ease: ease.enter,
            stagger: { each, from: stagger.bar.from, amount: staggerAmount(drops.length, each) },
          },
          half,
        );
      }

      if (runs.length > 0) {
        tl.from(
          runs,
          {
            scaleX: 0,
            transformOrigin: 'right',
            duration: dur.fast,
            ease: ease.enter,
            stagger: { each, from: stagger.bar.from, amount: staggerAmount(runs.length, each) },
          },
          half,
        );
      }

      return undefined;
    },
  });
}
