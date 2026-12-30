// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  Object.defineProperty(globalThis, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (media: string) => ({
      matches: false,
      media,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
});

import { gsap, ScrollTrigger } from './gsap';
import {
  REIGN_BAR_ATTR,
  REIGN_BAR_DELAY,
  REIGN_CAP_ATTR,
  REIGN_HERO_BAR_ATTR,
  REIGN_PIN_ATTR,
  reignReadout,
  useReignMount,
  useStandingReigns,
} from './records';
import { dur, ease } from './tokens';

/**
 * G-35 and G-36 (`DESIGN_SYSTEM.md` §4.6.2). jsdom has no compositing, so nothing here proves the
 * bar *looks* like it reaches back from the right edge — that is named in the hand-off. What is
 * decidable from the tween objects is asserted: which property, from which origin, at which
 * duration and ease, and that under `reduce` **no tween exists at all**.
 */

function stubMedia(trueFor: string) {
  vi.stubGlobal('matchMedia', (media: string) => ({
    matches: media.includes(trueFor),
    media,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }));
}

function Reigns({ count = '73' }: { count?: string }) {
  const { scope } = useReignMount<HTMLDivElement>(['2026-10']);
  return (
    <div ref={scope}>
      <span data-motion={REIGN_CAP_ATTR} />
      <span data-motion={REIGN_HERO_BAR_ATTR} />
      <span data-motion={REIGN_PIN_ATTR} />
      <span data-reign-count={count}>{count}</span>
      <span data-motion={REIGN_BAR_ATTR} />
      <span data-motion={REIGN_BAR_ATTR} />
    </div>
  );
}

const tweens = () =>
  gsap.globalTimeline
    .getChildren(true, false, true)
    .flatMap((child) => (child as gsap.core.Timeline).getChildren?.(true, true, false) ?? []);

const tweenOf = (attr: string) =>
  tweens().find((tween) =>
    (tween as gsap.core.Tween)
      .targets<Element>()
      .some((target) => target instanceof Element && target.getAttribute('data-motion') === attr),
  );

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  gsap.globalTimeline.clear();
});

describe('G-35 — a reign reaches back', () => {
  it('creates NO tween at all under prefers-reduced-motion: reduce', () => {
    stubMedia('reduce');
    const before = gsap.globalTimeline.getChildren(true, true, true).length;
    render(<Reigns />);
    expect(gsap.globalTimeline.getChildren(true, true, true).length).toBe(before);
  });

  it('grows the hero bar from the RIGHT — the race that ended it — on scaleX', () => {
    stubMedia('no-preference');
    render(<Reigns />);
    const hero = tweenOf(REIGN_HERO_BAR_ATTR);
    expect(hero?.vars.transformOrigin).toBe('right');
    expect(hero?.vars.scaleX).toBe(0);
    expect(hero?.duration()).toBe(dur.reveal);
    expect(hero?.vars.ease).toBe(ease.mech);
    expect(hero?.startTime()).toBeCloseTo(REIGN_BAR_DELAY, 6);
  });

  it('drops the cap first, about its centre', () => {
    stubMedia('no-preference');
    render(<Reigns />);
    const cap = tweenOf(REIGN_CAP_ATTR);
    expect(cap?.vars.scaleY).toBe(0);
    expect(cap?.vars.transformOrigin).toBe('center');
    expect(cap?.startTime()).toBe(0);
  });

  it('grows the list bars from the right on G-27 terms', () => {
    stubMedia('no-preference');
    render(<Reigns />);
    const rows = tweenOf(REIGN_BAR_ATTR);
    expect(rows?.vars.transformOrigin).toBe('right');
    // `vars.duration`, not `duration()` — a staggered tween's duration includes its stagger amount.
    expect(rows?.vars.duration).toBe(dur.chart);
    expect(rows?.vars.ease).toBe(ease.mech);
  });

  it('counts the figure on the same ease, ending with the bar — the number IS the bar', () => {
    stubMedia('no-preference');
    render(<Reigns />);
    const count = tweens().find((tween) => 'value' in (tween.vars as object));
    expect(count?.vars.ease).toBe(ease.mech);
    expect((count?.startTime() ?? 0) + (count?.duration() ?? 0)).toBeCloseTo(
      REIGN_BAR_DELAY + dur.reveal,
      6,
    );
  });

  it('keeps the hero inside the 1100ms first-paint entrance budget (§4.2)', () => {
    expect(REIGN_BAR_DELAY + dur.reveal).toBeLessThanOrEqual(1.1);
    expect(dur.reveal).toBeLessThanOrEqual(0.9);
  });

  it('the rendered figure is already the final value (MR-2) — the tween only counts up to it', () => {
    stubMedia('reduce');
    const { container } = render(<Reigns count="16.8" />);
    expect(container.querySelector('[data-reign-count]')?.textContent).toBe('16.8');
  });
});

describe('G-35 below the fold — the records still standing', () => {
  function Standing({ rows = 2 }: { rows?: number }) {
    const { scope } = useStandingReigns<HTMLDivElement>([rows]);
    return (
      <div ref={scope}>
        {Array.from({ length: rows }, (_, i) => (
          <span key={i}>
            <span data-motion={REIGN_BAR_ATTR} />
            <span data-motion={REIGN_CAP_ATTR} />
          </span>
        ))}
      </div>
    );
  }

  it('waits for the section to scroll in, once, and grows from the right', () => {
    stubMedia('no-preference');
    const before = ScrollTrigger.getAll().length;
    render(<Standing />);
    const [trigger] = ScrollTrigger.getAll().slice(before);
    expect(trigger?.vars).toMatchObject({ start: 'top 88%', once: true });
    const bars = tweenOf(REIGN_BAR_ATTR);
    expect(bars?.vars.scaleX).toBe(0);
    expect(bars?.vars.transformOrigin).toBe('right');
    expect(bars?.vars.duration).toBe(dur.chart);
  });

  it('creates nothing under reduced motion, so every bar is at its full length', () => {
    stubMedia('reduce');
    const before = ScrollTrigger.getAll().length;
    render(<Standing />);
    expect(ScrollTrigger.getAll()).toHaveLength(before);
    expect(tweenOf(REIGN_BAR_ATTR)).toBeUndefined();
  });

  it('creates no trigger for a section with no rows', () => {
    stubMedia('no-preference');
    const before = ScrollTrigger.getAll().length;
    render(<Standing rows={0} />);
    expect(ScrollTrigger.getAll()).toHaveLength(before);
  });
});

describe('G-36 — the readout snaps, it never follows', () => {
  it('adds no tween when it moves', () => {
    document.body.innerHTML = '<span id="r"></span>';
    const move = reignReadout(document.getElementById('r'));
    const before = gsap.globalTimeline.getChildren(true, true, true).length;
    move(120);
    expect(gsap.globalTimeline.getChildren(true, true, true).length).toBe(before);
    expect(document.getElementById('r')?.style.transform).toMatch(/120px/);
  });

  it('survives a null element — the first render, before the ref attaches', () => {
    expect(() => {
      reignReadout(null)(10);
    }).not.toThrow();
  });
});
