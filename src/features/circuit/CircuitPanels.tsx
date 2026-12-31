import type { ReactNode } from 'react';
import type { Circuit } from '@schemas/circuit';
import type { CircuitOvertaking } from '@schemas/overtaking';
import { BarChart, type PlotState } from '@/components/charts';
import { Button } from '@/components/ui/Button';
import { ordinal } from '@/lib/ordinal';
import { overtakingBars, stopBars, usualStops } from './presenters';

/** The circuit page's three deeper panels. `DESIGN_SYSTEM.md` §6.6.2.4c. */

const percent = (value: number) => `${String(Math.round(value))}%`;
const signedPercent = (value: number) => {
  const whole = Math.round(value);
  return whole === 0 ? '0%' : `${whole > 0 ? '+' : '−'}${String(Math.abs(whole))}%`;
};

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

/** The circuit's passing record. The route owns the fetch: it is the only figure that reads laps. */
export interface Overtaking {
  data: CircuitOvertaking | null;
  failed: boolean;
  onRetry: () => void;
  /** Why there is nothing to show, when the last race here was before lap times. */
  notice: string | null;
}

function overtakingSummary({ index, rank, ranked, fewestRaces, races }: CircuitOvertaking): string {
  if (index === null) return 'No lap times';
  const change = Math.round((index - 1) * 100);
  const against =
    change === 0
      ? 'as much passing as the average race'
      : `${String(Math.abs(change))}% ${change > 0 ? 'more' : 'less'} passing than the average race`;
  return rank === null
    ? `${against} · too few races to rank (${String(races.length)}, and it takes ${String(fewestRaces)})`
    : `${ordinal(rank)} of ${String(ranked)} circuits · ${against}`;
}

/** **CI-4** — how much passing there is, race by race, against the same season's average. */
export function CircuitOvertakingPanel({
  data,
  failed,
  onRetry,
  notice,
  pending,
}: Overtaking & { pending: boolean }) {
  let state: PlotState = 'ready';
  if (notice !== null) state = 'no-coverage';
  else if (failed) state = 'error';
  else if (pending || data === null) state = 'loading';
  else if (data.races.length === 0) state = 'empty';

  return (
    <Section id="circuit-overtaking-title" eyebrow="The racing" title="Overtaking">
      <BarChart
        data={data === null ? [] : overtakingBars(data)}
        orientation="row"
        title="Passing against the season’s average race"
        {...(state === 'ready' && data !== null ? { subtitle: overtakingSummary(data) } : {})}
        valueTitle="More or less passing (%)"
        categoryTitle="Race"
        formatValue={signedPercent}
        state={state}
        stateCopy={{
          body:
            notice ??
            (state === 'error'
              ? 'The lap times could not be loaded.'
              : 'There are no lap times for this circuit.'),
          ...(state === 'error' ? { action: <Button onClick={onRetry}>Try again</Button> } : {}),
        }}
        ariaLabel="How much more or less passing there was in each race here than in the average race of the same season."
        caption="An estimate from lap times. A pass counts when two cars swap places from one lap to the next and both are at racing speed, so places gained through pit stops, retirements, safety cars and the start are left out. Each race is compared with its own season, because passing nearly doubled in 2011."
      />
    </Section>
  );
}

interface PanelProps {
  circuit: Circuit | null;
  pending: boolean;
}

/** **CI-5** — how often the pole sitter wins here, beside how often they win anywhere. */
export function CircuitFromPole({ circuit, pending }: PanelProps) {
  const { here, everywhere } = circuit?.fromPole ?? {
    here: { races: 0, wins: 0 },
    everywhere: { races: 0, wins: 0 },
  };
  const rate = ({ races, wins }: typeof here) => (races === 0 ? 0 : (wins / races) * 100);

  return (
    <Section id="circuit-pole-title" eyebrow="The start" title="Winning from pole">
      <BarChart
        data={[
          { key: 'here', label: 'Here', value: rate(here) },
          { key: 'everywhere', label: 'All circuits', value: rate(everywhere) },
        ]}
        orientation="row"
        title="Races won by the pole sitter"
        {...(here.races === 0
          ? {}
          : {
              subtitle: `${String(here.wins)} of ${String(here.races)} here · ${percent(rate(here))}`,
            })}
        valueTitle="Share of races (%)"
        categoryTitle="Where"
        formatValue={percent}
        state={pending ? 'loading' : here.races === 0 ? 'empty' : 'ready'}
        stateCopy={{ body: 'No Grand Prix has been run at this circuit yet.' }}
        ariaLabel="The share of races won by the driver who started from pole, at this circuit and at every circuit."
        caption={`Every Grand Prix since 1950. Across all circuits the pole sitter has won ${String(everywhere.wins)} of ${String(everywhere.races)}. With only a few races here, one result moves this a long way.`}
      />
    </Section>
  );
}

/** **CI-6** — the usual number of pit stops, race by race. */
export function CircuitStrategy({
  circuit,
  pending,
  notice,
}: PanelProps & {
  /** Why there is nothing to show, when the last race here was before stops were recorded. */
  notice: string | null;
}) {
  const bars = circuit === null ? [] : stopBars(circuit.races);

  return (
    <Section id="circuit-strategy-title" eyebrow="The strategy" title="Pit stops">
      <BarChart
        data={bars}
        orientation="row"
        title="The usual number of stops"
        {...(bars.length === 0 ? {} : { subtitle: usualStops(bars.map((bar) => bar.value)) })}
        valueTitle="Stops"
        categoryTitle="Race"
        formatValue={(value) => (Number.isInteger(value) ? String(value) : '')}
        state={
          notice !== null
            ? 'no-coverage'
            : pending
              ? 'loading'
              : bars.length === 0
                ? 'empty'
                : 'ready'
        }
        stateCopy={{ body: notice ?? 'No pit stops are recorded at this circuit.' }}
        ariaLabel="The number of pit stops most cars made in each race here."
        caption="What most of the classified cars did, or the lower number when two were equally common."
        notes={
          bars.some((bar) => bar.value === 0)
            ? [
                'No stops means most cars changed tyres while the race was stopped, which costs no time.',
              ]
            : []
        }
      />
    </Section>
  );
}
