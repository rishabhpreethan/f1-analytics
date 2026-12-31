import type { Driver } from '@schemas/driver';
import { BarChart } from '@/components/charts';
import { Retirements } from '@/components/entity/Retirements';
import { reliabilityBySeason } from './breakdown';

const percent = (value: number) => `${String(Math.round(value))}%`;

/** **DR-8** — how often the driver retired, and why. `DESIGN_SYSTEM.md` §6.6.2.4a. */
export function DriverReliability({
  driver,
  pending,
}: {
  driver: Driver | null;
  pending: boolean;
}) {
  const seasons = reliabilityBySeason(driver?.races ?? []);
  const starts = driver?.totals.starts ?? 0;
  const dnfs = driver?.totals.dnfs ?? 0;

  return (
    <Retirements causes={driver?.totals.dnfCauses} pending={pending}>
      <BarChart
        data={seasons.map((season) => ({
          key: String(season.year),
          label: String(season.year),
          value: (season.retirements / season.starts) * 100,
          teamReference: season.teamRef,
        }))}
        orientation="row"
        title="Retirement rate"
        {...(starts === 0
          ? {}
          : {
              subtitle: `${String(dnfs)} of ${String(starts)} Grands Prix · ${percent((dnfs / starts) * 100)}`,
            })}
        valueTitle="Share of starts (%)"
        categoryTitle="Season"
        formatValue={percent}
        state={pending ? 'loading' : seasons.length === 0 ? 'empty' : 'ready'}
        stateCopy={{ body: 'This driver never started a Grand Prix.' }}
        ariaLabel="The share of each season’s starts that ended in retirement."
        caption="Grands Prix that ended in retirement, as a share of those started. Sprints are not counted here."
      />
    </Retirements>
  );
}
