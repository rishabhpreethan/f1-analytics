import { describe, expect, it } from 'vitest';
import { retirementTiles } from './retirementTiles';

describe('retirementTiles', () => {
  it('always shows the car and accidents, and the other two only when they happened', () => {
    const labels = (driver: number, unrecorded: number) =>
      retirementTiles({ mechanical: 0, accident: 0, driver, unrecorded }).map((tile) => tile.label);
    expect(labels(0, 0)).toEqual(['Car trouble', 'Accidents']);
    expect(labels(1, 1)).toEqual([
      'Car trouble',
      'Accidents',
      'Driver unwell or hurt',
      'Cause not recorded',
    ]);
  });
});
