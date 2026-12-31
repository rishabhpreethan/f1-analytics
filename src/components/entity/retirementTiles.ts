import type { RetirementCauses } from '@schemas/entity';

/** The causes as tiles. A cause nobody had is left out, but the car and accidents always show. */
export function retirementTiles(causes: RetirementCauses) {
  const tiles = [
    { key: 'mechanical', label: 'Car trouble', value: causes.mechanical },
    { key: 'accident', label: 'Accidents', value: causes.accident },
    { key: 'driver', label: 'Driver unwell or hurt', value: causes.driver },
    {
      key: 'unrecorded',
      label: 'Cause not recorded',
      value: causes.unrecorded,
      note: 'unrecorded',
    },
  ];
  return tiles.filter(({ key, value }) => value > 0 || key === 'mechanical' || key === 'accident');
}
