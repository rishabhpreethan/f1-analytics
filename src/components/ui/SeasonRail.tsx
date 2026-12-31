/**
 * The season chooser: every season on offer, on one rail.
 *
 * A real `<fieldset>` of radios, exactly as the index console's lens is (§7.13) — arrow-key roving,
 * `:checked`, the group's accessible name and form semantics all come from the platform, and the
 * alternative is thirty lines of keyboard code that has to be right. It is a rail rather than a
 * `<select>` because which seasons there are is itself worth seeing, and a closed menu hides that.
 */
export function SeasonRail({
  years,
  year,
  onYear,
  name,
}: {
  years: readonly number[];
  year: number;
  onYear: (year: number) => void;
  name: string;
}) {
  return (
    <fieldset className="lens-rail">
      <legend className="sr-only">Choose a season</legend>
      <div className="lens-rail-track">
        {years.map((candidate) => (
          <label className="lens-year" key={candidate}>
            <input
              type="radio"
              name={name}
              value={candidate}
              checked={candidate === year}
              onChange={() => {
                onYear(candidate);
              }}
            />
            <span className="t-mono">{candidate}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
