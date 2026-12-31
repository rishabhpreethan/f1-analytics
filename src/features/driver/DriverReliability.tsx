import type { Driver } from '@schemas/driver';
import { BarChart } from '@/components/charts';
import { StatTiles } from '@/components/entity/StatTiles';
import { causeTiles, reliabilityBySeason } from './breakdown';

const NO_CAUSES = { mechanical: 0, accident: 0, driver: 0, unrecorded: 0 };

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
  const causes = driver?.totals.dnfCauses ?? NO_CAUSES;

  return (
    <section className="season-section" aria-labelledby="driver-reliability-title">
      <div>
        <p className="season-eyebrow">
          <span className="accent-rule" aria-hidden="true" />
          Reliability
        </p>
        <h2 id="driver-reliability-title" className="t-display-sm text-ink-primary mt-3">
          Retirements, and why
        </h2>
      </div>

      <StatTiles
        ariaLabel="Retirements by cause"
        pending={pending}
        tiles={causeTiles(causes)}
        notes={
          causes.unrecorded === 0
            ? []
            : [
                {
                  key: 'unrecorded',
                  text: 'The data gives no reason for these. Since 2023 it gives almost none, so a recent crash and a recent engine failure look the same in it.',
                },
              ]
        }
      />

      <div className="season-panel entity-chart-panel">
        <BarChart
          data={seasons.map((season) => ({
            key: String(season.year),
            label: String(season.year),
            value: (season.retirements / season.starts) * 100,
            teamReference: season.teamRef,
          }))}
          orientation="row"
          title="Retirement rate"
          subtitle={
            starts === 0
              ? 'No starts'
              : `${String(dnfs)} of ${String(starts)} Grands Prix · ${percent((dnfs / starts) * 100)}`
          }
          valueTitle="Share of starts (%)"
          categoryTitle="Season"
          formatValue={percent}
          state={pending ? 'loading' : seasons.length === 0 ? 'empty' : 'ready'}
          stateCopy={{ body: 'This driver never started a Grand Prix.' }}
          ariaLabel="The share of each season’s starts that ended in retirement."
          caption="Grands Prix that ended in retirement, as a share of those started. Sprints are not counted here."
        />
      </div>
    </section>
  );
}
