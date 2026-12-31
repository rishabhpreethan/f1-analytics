// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import COMPARE_CSS from '@/styles/compare.css?raw';
import { SeasonRail } from './SeasonRail';

afterEach(cleanup);

describe('SeasonRail', () => {
  it('offers the years in the order given and reports the one chosen', async () => {
    const onYear = vi.fn();
    render(<SeasonRail name="season" years={[2026, 2025]} year={2026} onYear={onYear} />);
    const years = screen.getAllByRole<HTMLInputElement>('radio');
    expect(years.map((radio) => [radio.value, radio.checked])).toEqual([
      ['2026', true],
      ['2025', false],
    ]);
    await userEvent.click(screen.getByRole('radio', { name: '2025' }));
    expect(onYear).toHaveBeenCalledWith(2025);
  });

  /* Seen in Chrome: without it the hidden radios of a 25-season rail were placed against the page,
   * not their year, and the compare page scrolled sideways to 1245px on a 390px screen. */
  it('keeps each hidden radio inside its own year', () => {
    const year = /\.lens-year \{([^}]*)\}/.exec(COMPARE_CSS)?.[1];
    expect(year).toMatch(/position: relative;/);
    expect(/\.lens-year input \{([^}]*)\}/.exec(COMPARE_CSS)?.[1]).toMatch(/position: absolute;/);
  });
});
