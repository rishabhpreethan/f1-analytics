import type { DriverPace } from '@schemas/driverPace';
import { BarChart, type PlotState } from '@/components/charts';
import { Button } from '@/components/ui/Button';
import { SeasonRail } from '@/components/ui/SeasonRail';

/** A driver's race pace, and the season it is shown for. The route owns the fetch. */
export interface RacePace {
  /** The driver's seasons with lap times, newest first. */
  years: readonly number[];
  /** Null when there are none. */
  year: number | null;
  onYear: (year: number) => void;
  /** May still be the last season's while the next one loads; it names its own year. */
  data: DriverPace | null;
  failed: boolean;
  onRetry: () => void;
  /** Why there is nothing to show, when lap times begin after this career ended. */
  notice: string | null;
}

const signed = (value: number) =>
  Math.abs(value) < 0.05 ? '0.0' : `${value > 0 ? '+' : '−'}${Math.abs(value).toFixed(1)}`;

/** **DR-9** — the driver's race pace against the field, by race. `DESIGN_SYSTEM.md` §6.6.2.4a. */
export function DriverRacePace({
  years,
  year,
  onYear,
  data,
  failed,
  onRetry,
  notice,
  pending,
}: RacePace & { pending: boolean }) {
  const races = data?.races ?? [];
  const skipped = data?.tooFewLaps ?? 0;

  let state: PlotState = 'ready';
  if (notice !== null) state = 'no-coverage';
  else if (failed) state = 'error';
  else if (pending || (year !== null && data === null)) state = 'loading';
  else if (races.length === 0) state = 'empty';

  return (
    <section className="season-section" aria-labelledby="driver-pace-title">
      <div>
        <p className="season-eyebrow">
          <span className="accent-rule" aria-hidden="true" />
          Speed
        </p>
        <h2 id="driver-pace-title" className="t-display-sm text-ink-primary mt-3">
          Race pace
        </h2>
      </div>

      <div className="season-panel entity-chart-panel">
        {year !== null && years.length > 1 && (
          <SeasonRail name="driver-pace-season" years={years} year={year} onYear={onYear} />
        )}

        <BarChart
          data={races.map((race) => ({
            key: String(race.round),
            label: race.name.replace(' Grand Prix', ''),
            value: race.percent,
            teamReference: race.teamRef,
          }))}
          orientation="row"
          title={
            data === null
              ? 'Pace against the field'
              : `Pace against the field, ${String(data.year)}`
          }
          {...(races.length === 0
            ? {}
            : { subtitle: `${String(races.length)} ${races.length === 1 ? 'race' : 'races'}` })}
          valueTitle="Against the field (%)"
          categoryTitle="Grand Prix"
          formatValue={signed}
          state={state}
          stateCopy={{
            body:
              notice ??
              (state === 'error'
                ? 'The lap times could not be loaded.'
                : year === null
                  ? 'There are no lap times for this career.'
                  : 'This driver did not run enough clean laps in any race that season.'),
            ...(state === 'error' ? { action: <Button onClick={onRetry}>Try again</Button> } : {}),
          }}
          notes={
            skipped === 0
              ? []
              : [
                  `${String(skipped)} ${skipped === 1 ? 'race is' : 'races are'} not shown: under half the distance was run at normal speed, usually because the driver retired.`,
                ]
          }
          ariaLabel="How much quicker or slower than the middle of the field this driver lapped, in each race of the season."
          caption="The driver’s typical lap against the typical driver’s, in the same race. Above zero is quicker. Lap 1, pit stops and safety-car laps are left out: only laps within 7% of the driver’s own typical lap count."
        />
      </div>
    </section>
  );
}
