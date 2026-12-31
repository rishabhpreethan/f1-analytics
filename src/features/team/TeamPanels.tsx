import type { ReactNode } from 'react';
import type { Team } from '@schemas/team';
import { BarChart, LineChart } from '@/components/charts';
import { positionTicksWithin } from '@/components/charts/geometry';
import { Retirements } from '@/components/entity/Retirements';
import { pitCrewBars, seasonLine } from './presenters';

/** The team page's three deeper panels. `DESIGN_SYSTEM.md` §6.6.2.4b. */

interface PanelProps {
  team: Team | null;
  pending: boolean;
}

const percent = (value: number) => `${String(Math.round(value))}%`;
const place = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));
const signedSeconds = (value: number) =>
  Math.abs(value) < 0.005 ? '0.00' : `${value > 0 ? '+' : '−'}${Math.abs(value).toFixed(2)}`;

function Section({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="season-section" aria-labelledby={id}>
      <div>
        <p className="season-eyebrow">
          <span className="accent-rule" aria-hidden="true" />
          {eyebrow}
        </p>
        <h2 id={id} className="t-display-sm text-ink-primary mt-3">
          {title}
        </h2>
      </div>
      <div className="season-panel entity-chart-panel">{children}</div>
    </section>
  );
}

/** **CN-7** — where the team's cars started, season by season. */
export function TeamStartingPlace({ team, pending }: PanelProps) {
  const grids = team?.seasons.flatMap((season) => season.averageGrid ?? []) ?? [];
  const back = Math.max(2, Math.ceil(Math.max(0, ...grids)));

  return (
    <Section id="team-grid-title" eyebrow="Speed" title="Where the cars started">
      <LineChart
        directLabels={false}
        series={team === null ? [] : [seasonLine(team, (season) => season.averageGrid)]}
        title="Average starting place"
        xTitle="Season"
        yTitle="Place on the grid"
        formatY={place}
        invertY
        yDomain={[1, back]}
        yTickValues={positionTicksWithin(1, back)}
        state={pending ? 'loading' : grids.length === 0 ? 'empty' : 'ready'}
        stateCopy={{ body: 'None of this team’s cars started a Grand Prix from the grid.' }}
        ariaLabel="The average place on the starting grid of this team’s cars, by season."
        caption="The average over every car the team started, so higher is quicker. It is the place the car started from, after any penalties. Starts from the pit lane are left out. Grids have ranged from 10 cars to 34, so compare seasons far apart with care."
      />
    </Section>
  );
}

/** **CN-5** — how often the team's cars retired, and why. */
export function TeamReliability({ team, pending }: PanelProps) {
  const starts = team?.totals.starts ?? 0;
  const dnfs = Object.values(team?.totals.dnfCauses ?? {}).reduce((sum, n) => sum + n, 0);

  return (
    <Retirements causes={team?.totals.dnfCauses} pending={pending}>
      <LineChart
        directLabels={false}
        series={
          team === null
            ? []
            : [
                seasonLine(team, ({ starts: entered, dnfCauses }) =>
                  entered === 0
                    ? null
                    : (Object.values(dnfCauses).reduce((sum, n) => sum + n, 0) / entered) * 100,
                ),
              ]
        }
        title="Retirement rate"
        {...(starts === 0
          ? {}
          : {
              subtitle: `${String(dnfs)} of ${String(starts)} starts · ${percent((dnfs / starts) * 100)}`,
            })}
        xTitle="Season"
        yTitle="Share of starts (%)"
        formatY={percent}
        zeroBaseline
        state={pending ? 'loading' : starts === 0 ? 'empty' : 'ready'}
        stateCopy={{ body: 'None of this team’s cars started a Grand Prix.' }}
        ariaLabel="The share of this team’s starts that ended in retirement, by season."
        caption="Grands Prix that ended in retirement, as a share of those started. Each car counts, so two cars in one race are two starts. Sprints are not counted here."
      />
    </Retirements>
  );
}

/** **CN-6** — the team's pit stops against everybody's in the same races. */
export function TeamPitCrew({
  team,
  pending,
  notice,
}: PanelProps & {
  /** Why there is nothing to show, when the team left before stops were timed. */
  notice: string | null;
}) {
  const bars = team === null ? [] : pitCrewBars(team);

  return (
    <Section id="team-pit-title" eyebrow="The pit crew" title="Pit stops">
      <BarChart
        data={bars}
        orientation="row"
        title="Pit stops against the field"
        valueTitle="Against the race’s typical stop (seconds)"
        categoryTitle="Season"
        formatValue={signedSeconds}
        state={
          notice !== null
            ? 'no-coverage'
            : pending
              ? 'loading'
              : bars.length === 0
                ? 'empty'
                : 'ready'
        }
        stateCopy={{ body: notice ?? 'No pit stops are recorded for this team.' }}
        ariaLabel="How much quicker or slower than the typical stop this team’s pit stops were, by season, and where that ranked it."
        caption="Seconds gained on the typical stop in the same race. Above zero is quicker. The time is for the whole trip through the pit lane, not just the tyre change, so each stop is only compared with others in its own race."
        notes={
          bars.length === 0
            ? []
            : [
                'Stops over a minute are left out. Nine in ten of them are cars waiting for a stopped race to restart.',
              ]
        }
      />
    </Section>
  );
}
