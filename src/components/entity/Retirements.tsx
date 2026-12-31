import type { ReactNode } from 'react';
import type { RetirementCauses } from '@schemas/entity';
import { StatTiles } from './StatTiles';
import { retirementTiles } from './retirementTiles';

const NO_CAUSES: RetirementCauses = { mechanical: 0, accident: 0, driver: 0, unrecorded: 0 };

/** How often a driver or a team retired, and why: a tile per cause, then the chart by season. */
export function Retirements({
  causes = NO_CAUSES,
  pending,
  children,
}: {
  causes?: RetirementCauses | undefined;
  pending: boolean;
  /** The chart of the share of starts that ended in retirement. */
  children: ReactNode;
}) {
  return (
    <section className="season-section" aria-labelledby="retirements-title">
      <div>
        <p className="season-eyebrow">
          <span className="accent-rule" aria-hidden="true" />
          Reliability
        </p>
        <h2 id="retirements-title" className="t-display-sm text-ink-primary mt-3">
          Retirements, and why
        </h2>
      </div>

      <StatTiles
        ariaLabel="Retirements by cause"
        pending={pending}
        tiles={retirementTiles(causes)}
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

      <div className="season-panel entity-chart-panel">{children}</div>
    </section>
  );
}
