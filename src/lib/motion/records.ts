import { gsap, ScrollTrigger } from './gsap';
import { staggerAmount } from './scroll';
import { dur, ease, stagger } from './tokens';
import { useMotion, type MotionHandle } from './useMotion';

/**
 * The record book's motion — `DESIGN_SYSTEM.md` §4.6.2 **G-35** and **G-36**, §6.6.7.
 *
 * **G-35 — a reign reaches back.** The opener's single gesture. Every bar on the page is anchored
 * at *now* — the latest race — and grows back into the past to the year the record was set, so the
 * motion is the claim: *this is how far back it reached*. Three tracks in one timeline:
 *
 *   1. the identity **cap** drops first (`scaleY 0 → 1` about its centre, `dur.fast`,
 *      `ease.enter`) — the reign ends before the reader is shown how long it was;
 *   2. the hero **bar** grows from the right (`scaleX 0 → 1`, `transformOrigin: 'right'`,
 *      `dur.reveal`, `ease.mech`) while the **figure counts up** on the same duration and the same
 *      ease, so the number is the length of the bar at every frame rather than a second animation
 *      beside it;
 *   3. the **start pin** — `1953 · Alberto Ascari` — fades in as the bar arrives at it, and the
 *      list's bars grow on G-27's terms (`dur.chart`, `ease.mech`, `stagger.bar` through
 *      `staggerAmount`), all from the right.
 *
 * `'right'` is not a preference. A record's reign is anchored at the race that ended it, the same
 * reason `CoverageRuler`'s windows grow from now into the past (§4.6.2 G-31's note); a bar growing
 * left-to-right would say the record was *set* at the moment of the animation, which is the
 * opposite fact.
 *
 * Total: 0.08 + 0.72 = **0.80s** for the hero, inside §4.2's 1100ms first-paint entrance budget;
 * the list continues past it on G-27's chart-mount licence, which is not an interaction path.
 *
 * **No `ScrollTrigger`** (§4.6.1 rule 2) — the hero is the first thing under the masthead.
 * **Deps identify the dataset** — the race — never the "show all" disclosure: rows revealed by a
 * reader are drawn at full length immediately (G-29), never grown while being read.
 *
 * **Reduced motion: not created.** Authored `from` (MR-2), so every bar is at its full extent, the
 * figure reads its final value and the pin is visible from frame one.
 */

export const REIGN_CAP_ATTR = 'reign-cap';
export const REIGN_HERO_BAR_ATTR = 'reign-hero-bar';
export const REIGN_PIN_ATTR = 'reign-pin';
export const REIGN_BAR_ATTR = 'reign-bar';
export const REIGN_COUNT_ATTR = 'data-reign-count';

const sel = (value: string) => `[data-motion="${value}"]`;

/** The cap, bar and count share a start; the bar starts a beat after the cap has landed. */
export const REIGN_BAR_DELAY = 0.08;

/** A list's bars reaching back from now — G-27's terms, from the right. */
const reignGrowth = (count: number) => ({
  scaleX: 0,
  transformOrigin: 'right',
  duration: dur.chart,
  ease: ease.mech,
  stagger: {
    each: stagger.bar.each,
    from: stagger.bar.from,
    amount: staggerAmount(count, stagger.bar.each),
  },
});

export function useReignMount<T extends HTMLElement = HTMLElement>(
  deps: React.DependencyList,
): MotionHandle<T> {
  return useMotion<T>({
    deps,
    animate: ({ q, tl }) => {
      const caps = q(sel(REIGN_CAP_ATTR));
      const hero = q(sel(REIGN_HERO_BAR_ATTR));
      const pins = q(sel(REIGN_PIN_ATTR));
      const bars = q(sel(REIGN_BAR_ATTR));
      const counts = q(`[${REIGN_COUNT_ATTR}]`);
      if (caps.length + hero.length + bars.length + counts.length === 0) return undefined;

      if (caps.length > 0) {
        tl.from(
          caps,
          { scaleY: 0, transformOrigin: 'center', duration: dur.fast, ease: ease.enter },
          0,
        );
      }

      if (hero.length > 0) {
        tl.from(
          hero,
          { scaleX: 0, transformOrigin: 'right', duration: dur.reveal, ease: ease.mech },
          REIGN_BAR_DELAY,
        );
      }

      for (const element of counts) {
        const target = Number(element.getAttribute(REIGN_COUNT_ATTR));
        if (!Number.isFinite(target)) continue;
        const decimals = (element.textContent ?? '').includes('.') ? 1 : 0;
        const proxy = { value: 0 };
        tl.to(
          proxy,
          {
            value: target,
            // Starts with the cap and ends with the bar, so the first frame already counts and
            // the number and the bar arrive together. Not delayed: a delayed `to` would show the
            // final value for 80ms and then jump to 0.
            duration: REIGN_BAR_DELAY + dur.reveal,
            ease: ease.mech,
            onUpdate: () => {
              // Written straight to the DOM, never through React state (R-G5), and safe only
              // because the figure is tabular (§2.4) — a proportional figure would reflow.
              element.textContent = proxy.value.toFixed(decimals);
            },
            onComplete: () => {
              element.textContent = target.toFixed(decimals);
            },
          },
          0,
        );
      }

      if (pins.length > 0) {
        tl.from(
          pins,
          { opacity: 0, duration: dur.fast, ease: ease.enter },
          REIGN_BAR_DELAY + dur.reveal - dur.fast,
        );
      }

      if (bars.length > 0) {
        tl.from(bars, reignGrowth(bars.length), REIGN_BAR_DELAY + dur.base);
      }

      return undefined;
    },
  });
}

/**
 * **G-35 below the fold — the records still standing.** The list's bars and caps on G-35's terms,
 * started when the section scrolls in rather than on mount: this list is a screen or more down, so
 * a mount animation would be over before anybody saw it (§4.6.1 rule 2 bars a trigger only from
 * what is on screen at first paint). `'top 88%'`, once, as `useAxisAnchoredBars`.
 *
 * Still from the right. These reigns have not ended, so *now* is where every one of them touches.
 */
export function useStandingReigns<T extends HTMLElement = HTMLElement>(
  deps: React.DependencyList,
): MotionHandle<T> {
  return useMotion<T>({
    deps,
    animate: ({ root, q, tl }) => {
      const caps = q(sel(REIGN_CAP_ATTR));
      const bars = q(sel(REIGN_BAR_ATTR));
      if (bars.length === 0) return undefined;

      tl.from(
        caps,
        { scaleY: 0, transformOrigin: 'center', duration: dur.fast, ease: ease.enter },
        0,
      );
      tl.from(bars, reignGrowth(bars.length), REIGN_BAR_DELAY);
      ScrollTrigger.create({ trigger: root, start: 'top 88%', once: true, animation: tl });
      return undefined;
    },
  });
}

/**
 * **G-36 — the reign readout.** G-30 applied to a reign: a 1px rule follows the pointer across the
 * hero's track and a label reads the year under it and how old the record was there —
 * *1974 · 21 years in*. **It snaps; it never follows**, for G-30's reason: a readout that lagged
 * would be reporting the wrong year. `quickSetter` writes the transform with no tween, which is also
 * why it lives outside the reduced-motion gate — there is no motion in it for `reduce` to stop.
 *
 * The rule and its label are one element, so one setter moves both.
 */
export function reignReadout(element: HTMLElement | null): (x: number) => void {
  if (element === null) return () => undefined;
  const setX = gsap.quickSetter(element, 'x', 'px') as (value: number) => void;
  return (x) => {
    setX(x);
  };
}
