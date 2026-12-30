import type {
  RecordEvent,
  RecordRace,
  RecordRef,
  RecordScope,
  RecordStake,
  RecordsPayload,
  RecordValue,
  StandingRecord,
} from './types';

type RaceRef = RecordRace;
type Ref = RecordRef;

/**
 * **The record engine publishes fields; this file writes the sentence.** `DESIGN_SYSTEM.md`
 * §6.6.7.2. Pure, no React, and the most heavily tested file in the feature, because every
 * defect it can have is silent: a sentence that is grammatical and false.
 *
 * Three rules, from the brief, and each has a test named after it:
 *
 *  1. **A sentence a person would say.** Not `nationality at circuit: Italian @ Circuit de
 *     Spa-Francorchamps` — *the first Italian to win at Spa since Alberto Ascari in 1953*.
 *  2. **Never overclaim a windowed record.** When `coverage` is non-null the window is part of the
 *     claim. "Ever" is only ever printed when `coverage` is `null`; a windowed record says
 *     `since 2004` in the sentence itself, never only in a footnote.
 *  3. **State what is excluded.** `excludedNote` is the one sentence about the drivers with no
 *     recorded birth date, and it is attached wherever an age record appears.
 */

/* ========================================================================= the vocabulary */

interface Achievement {
  /** The infinitive with its default object, used when no place qualifies it. */
  bare: string;
  /** The infinitive that takes a place after it: `to win` + ` at Spa`. */
  placed: string;
  /** The plural noun for `most`: `wins`, `pole positions`. */
  plural: string;
}

/*
 * The contract's five (`recordAchievementSchema`). **No `front-row`** — withdrawn by the engine,
 * because a 1950s front row held three or four cars — and **no points of any kind**, because a
 * "most points" record would be a sum across 24 scoring systems (trap 4).
 */
const ACHIEVEMENTS: Record<string, Achievement> = {
  win: { bare: 'to win a Grand Prix', placed: 'to win', plural: 'wins' },
  podium: {
    bare: 'to finish on the podium',
    placed: 'to finish on the podium',
    plural: 'podium finishes',
  },
  pole: { bare: 'to take pole position', placed: 'to take pole', plural: 'pole positions' },
  'fastest-lap': {
    bare: 'to set a fastest lap',
    placed: 'to set the fastest lap',
    plural: 'fastest laps',
  },
  start: { bare: 'to start a Grand Prix', placed: 'to start', plural: 'Grand Prix starts' },
};

/**
 * An achievement the vocabulary does not know is said plainly rather than dropped: the engine can
 * learn a new dimension before this file does, and a row that vanished would hide a record.
 */
function achievementFor(key: string): Achievement {
  const known = ACHIEVEMENTS[key];
  if (known !== undefined) return known;
  const words = key.replace(/[-_]+/g, ' ');
  return { bare: `to record a ${words}`, placed: `to record a ${words}`, plural: `${words}s` };
}

/**
 * **The name a fan says.** Nobody says *"the first Italian to win at Circuit de Spa-Francorchamps"*.
 * The calendar's circuits plus the venues a record is likely to name; anything else falls back to
 * the archive's own name, which is long but never wrong.
 *
 * ⚠ This is presentation, so it lives here — but a `shortName` published by the engine would be
 * the better home for it, and is requested.
 */
const CIRCUIT_SHORT: Record<string, string> = {
  spa: 'Spa',
  hungaroring: 'the Hungaroring',
  monza: 'Monza',
  silverstone: 'Silverstone',
  monaco: 'Monaco',
  albert_park: 'Albert Park',
  shanghai: 'Shanghai',
  suzuka: 'Suzuka',
  bahrain: 'Bahrain',
  jeddah: 'Jeddah',
  miami: 'Miami',
  villeneuve: 'Montreal',
  catalunya: 'Barcelona',
  red_bull_ring: 'the Red Bull Ring',
  zandvoort: 'Zandvoort',
  madring: 'Madring',
  baku: 'Baku',
  marina_bay: 'Marina Bay',
  americas: 'the Circuit of the Americas',
  rodriguez: 'Mexico City',
  interlagos: 'Interlagos',
  vegas: 'Las Vegas',
  losail: 'Losail',
  yas_marina: 'Yas Marina',
  imola: 'Imola',
  nurburgring: 'the Nürburgring',
  hockenheimring: 'Hockenheim',
  istanbul: 'Istanbul Park',
  sepang: 'Sepang',
  ricard: 'Paul Ricard',
  portimao: 'Portimão',
  mugello: 'Mugello',
  indianapolis: 'Indianapolis',
  kyalami: 'Kyalami',
  magny_cours: 'Magny-Cours',
  brands_hatch: 'Brands Hatch',
  watkins_glen: 'Watkins Glen',
  estoril: 'Estoril',
  jerez: 'Jerez',
  reims: 'Reims',
  zolder: 'Zolder',
  adelaide: 'Adelaide',
};

export function circuitShort(circuit: Ref): string {
  return CIRCUIT_SHORT[circuit.ref] ?? circuit.name;
}

/**
 * The engine's `coverage.note` — `qualifying records are complete from 2003` — as a sentence on its
 * own line. Capitalised and closed, never reworded: the wording is the engine's claim.
 */
export function noteSentence(note: string): string {
  const trimmed = note.trim();
  return capitalise(/[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`);
}

/** `the Hungaroring` → `The Hungaroring`, for the start of a line. */
export function capitalise(text: string): string {
  return text.length === 0 ? text : `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

/* ================================================================================ the parts */

/**
 * Who the record is among: `Italian driver`, or `driver` when the scope names no nationality.
 * Always with the noun, because half the archive's demonyms are adjectives — *the first French to
 * take pole* and *the youngest Dutch ever to win* are not English.
 */
function subjectOf(scope: RecordScope): string {
  return scope.nationality === undefined ? 'driver' : `${scope.nationality} driver`;
}

/** Where, or for whom: ` for Mercedes at Spa`. Empty for an unplaced scope. */
function placeOf(scope: RecordScope): string {
  const team = scope.team === undefined ? '' : ` for ${scope.team.name}`;
  const circuit = scope.circuit === undefined ? '' : ` at ${circuitShort(scope.circuit)}`;
  return `${team}${circuit}`;
}

function verbOf(event: RecordEvent): string {
  const achievement = achievementFor(event.achievement);
  const place = placeOf(event.scope);
  return place === '' ? achievement.bare : `${achievement.placed}${place}`;
}

/** `2009-08-30` → 2009. Tolerates a bare year. */
export function yearOf(iso: string): number {
  return Number(iso.slice(0, 4));
}

/**
 * `19 years, 328 days` when the engine states the exact age; `19.9` years otherwise — fewer words,
 * never a day count derived from a fraction (a fraction cannot be turned back into days without
 * the birth date, so a derived count would be a precise-looking guess).
 */
export function formatAge(value: RecordValue): string | null {
  if (value.ageParts !== undefined) {
    const { years, days } = value.ageParts;
    return `${String(years)} ${years === 1 ? 'year' : 'years'}, ${String(days)} ${days === 1 ? 'day' : 'days'}`;
  }
  if (value.age !== undefined) return `${(Math.floor(value.age * 10) / 10).toFixed(1)} years`;
  return null;
}

const isAgeKind = (event: RecordEvent) => event.kind === 'youngest' || event.kind === 'oldest';

/* ================================================================================ the claim */

/**
 * **The claim, in lower case, without the holder** — `the first Italian to win at Spa since
 * Alberto Ascari in 1953`. The surface sets the holder's name above it, so the claim is written
 * to follow a name and a dash, and `capitalise` makes it a line of its own.
 */
export function recordClaim(event: RecordEvent, asOf?: Pick<RaceRef, 'year'>): string {
  const subject = subjectOf(event.scope);
  const verb = verbOf(event);
  const window = event.coverage === null ? '' : ` since ${String(event.coverage.since)}`;
  /* Rule 2. "Ever" is a claim about the whole archive, so it is printed only when the record is
   * one. A windowed record carries its window inside the sentence instead. */
  const ever = event.coverage === null ? ' ever' : '';

  switch (event.kind) {
    case 'youngest':
    case 'oldest': {
      const age = formatAge(event.value);
      return `the ${event.kind} ${subject}${ever} ${verb}${window}${age === null ? '' : `, aged ${age}`}`;
    }
    case 'first-ever':
      return event.coverage === null
        ? `the first ${subject} ever ${verb}`
        : `the first ${subject} ${verb} in the record since ${String(event.coverage.since)}`;
    case 'first-since': {
      if (event.displaced !== null) {
        const { holder, since } = event.displaced;
        /* The last to do it can be the driver themselves: *the first Thai driver … since Alexander
         * Albon* is true of Albon and absurd. The year is the fact that is left. */
        const by = holder.ref === event.holder.ref ? '' : `${holder.name} in `;
        return `the first ${subject} ${verb} since ${by}${String(yearOf(since))}`;
      }
      if (event.gapYears !== undefined && asOf !== undefined) {
        return `the first ${subject} ${verb} since ${String(asOf.year - event.gapYears)}`;
      }
      return `the first ${subject} ${verb} in ${String(event.gapYears ?? 'many')} years`;
    }
    case 'most':
      return `the most ${mostNoun(event)} by any ${subject}${window}`;
    case 'equal': {
      const base = `the most ${mostNoun(event)} by any ${subject}${window}`;
      return event.displaced === null
        ? `level on ${base}`
        : `level with ${event.displaced.holder.name} for ${base}`;
    }
  }
}

function mostNoun(event: RecordEvent): string {
  const achievement = achievementFor(event.achievement);
  const place = placeOf(event.scope);
  /* `Grand Prix starts at Spa` reads as tautology; a placed start is just a start. */
  const noun = event.achievement === 'start' && place !== '' ? 'starts' : achievement.plural;
  return `${noun}${place}`;
}

/** The full sentence, for an accessible name or a share string. */
export function recordSentence(event: RecordEvent, asOf?: Pick<RaceRef, 'year'>): string {
  return `${event.holder.name} — ${recordClaim(event, asOf)}.`;
}

/**
 * The line under a claim that names what was taken and from whom — for the kinds whose claim does
 * not already name them. A `first-since` sentence names its predecessor, so it gets no second line.
 */
export function displacedLine(event: RecordEvent): string | null {
  const displaced = event.displaced;
  if (displaced === null || event.kind === 'first-since') return null;
  const year = String(yearOf(displaced.since));
  if (isAgeKind(event)) {
    const age = formatAge(displaced.value);
    return `Previously ${displaced.holder.name}, ${age === null ? '' : `aged ${age}, `}in ${year}.`;
  }
  if (displaced.value.count !== undefined) {
    return `Previously ${displaced.holder.name}, with ${String(displaced.value.count)}, since ${year}.`;
  }
  return `Previously ${displaced.holder.name}, since ${year}.`;
}

/**
 * Rule 3. One sentence, and it states the number rather than "some drivers": a reader can only
 * weigh an exclusion they can size.
 */
export function excludedNote(count: number): string | null {
  if (count <= 0) return null;
  return `${String(count)} ${count === 1 ? 'driver has' : 'drivers have'} no recorded date of birth, so no youngest or oldest record can include them.`;
}

export function hasAgeRecord(events: readonly RecordEvent[]): boolean {
  return events.some(isAgeKind);
}

/* ================================================================================ the reign */

/**
 * **What a record's bar draws.** Three modes, because three different facts end in a record:
 *
 *  - `reign` — a holder's mark stood from `since` until this race. The bar is that reign.
 *  - `gap` — a first-since with no named predecessor: nobody did it for `gapYears`.
 *  - `first` — nobody ever had. **No bar**: the contract carries no year the scope opened, and a
 *    bar from 1950 would claim a scope — Miami, Cadillac — existed in 1950. The figure says
 *    `1st ever` instead. (`racesWithout` could caption it; a later phase.)
 */
export interface Reign {
  mode: 'reign' | 'gap' | 'first';
  /** Fractional year the bar starts at, or `null` for an undrawable `first`. */
  start: number | null;
  /** The year printed at the bar's start. */
  startYear: number | null;
  /** The figure — how long it stood. `null` for an undrawable `first`. */
  years: number | null;
  /** The predecessor, when there is one. */
  holder: RecordRef | null;
}

export function reignOf(event: RecordEvent, asOf: Pick<RaceRef, 'year'>): Reign {
  if (event.displaced !== null) {
    return {
      mode: 'reign',
      start: fractionalYear(event.displaced.since),
      startYear: yearOf(event.displaced.since),
      years: event.displaced.stoodYears,
      holder: event.displaced.holder,
    };
  }
  if (event.kind === 'first-since' && event.gapYears !== undefined) {
    const startYear = asOf.year - event.gapYears;
    return { mode: 'gap', start: startYear, startYear, years: event.gapYears, holder: null };
  }
  return { mode: 'first', start: null, startYear: null, years: null, holder: null };
}

/**
 * **How long, said the way a record book says it.** `73 years`, `16.8 years`, `7 months`, `12 days`.
 *
 * ⚠ **Always rounded down, never to nearest.** A record that stood 55.8 years has not stood 56;
 * the figure is a claim and the floor is the only rounding that cannot overclaim it. Whole years
 * from 20 up, because a tenth of a year means nothing next to seven decades; a tenth below 20,
 * because 16.8 and 16.1 are different stories.
 */
export function formatReign(years: number): { figure: string; unit: string } {
  if (years >= 20) {
    const whole = Math.floor(years);
    return { figure: String(whole), unit: 'years' };
  }
  if (years >= 1) {
    const tenth = Math.floor(years * 10) / 10;
    const figure = Number.isInteger(tenth) ? String(tenth) : tenth.toFixed(1);
    return { figure, unit: tenth === 1 ? 'year' : 'years' };
  }
  const months = Math.floor(years * 12);
  if (months >= 2) return { figure: String(months), unit: 'months' };
  const days = Math.max(0, Math.floor(years * 365.25));
  return { figure: String(days), unit: days === 1 ? 'day' : 'days' };
}

/* ================================================================================= the axis */

/** The archive's first season. The axis is the whole archive, so a reign is measured against it. */
export const ARCHIVE_START = 1950;

/** `2026-07-19` → 2026.546. A bare year is the start of that year. */
export function fractionalYear(iso: string): number {
  const match = /^(\d{4})(?:-(\d{2})-(\d{2}))?/.exec(iso);
  if (match === null) return Number.NaN;
  const year = Number(match[1]);
  if (match[2] === undefined || match[3] === undefined) return year;
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  const at = Date.UTC(year, Number(match[2]) - 1, Number(match[3]));
  return year + (at - start) / (end - start);
}

/**
 * Where on the archive axis a fractional year sits, 0…1. The right end is **the latest race**, not
 * the end of the year, so a reign that ended at this race touches the right edge exactly.
 */
export function axisPosition(year: number, asOf: Pick<RaceRef, 'date'>): number {
  const end = fractionalYear(asOf.date);
  const span = end - ARCHIVE_START;
  if (!(span > 0) || !Number.isFinite(year)) return 0;
  return Math.min(1, Math.max(0, (year - ARCHIVE_START) / span));
}

export interface AxisTick {
  year: number;
  /** 0…1 along the axis. */
  at: number;
  /** The last tick is the latest race. */
  isNow: boolean;
}

/** Years a tick must keep from the end tick, so the two labels never touch. */
const END_CLEARANCE_YEARS = { full: 9, compact: 16 };

/**
 * Decades at full width; four ticks when compact (< 768px). The end tick is the one that matters,
 * so a tick too close to it is dropped. The clearance is set by the narrowest axis each set is
 * drawn on: 405px (the list at 1024) for decades, 212px (the list at 390) for the compact set.
 */
export function archiveTicks(asOf: Pick<RaceRef, 'date' | 'year'>, compact: boolean): AxisTick[] {
  const step = compact ? 25 : 10;
  const clearance = compact ? END_CLEARANCE_YEARS.compact : END_CLEARANCE_YEARS.full;
  const ticks: AxisTick[] = [];
  for (let year = ARCHIVE_START; year <= asOf.year - clearance; year += step) {
    ticks.push({ year, at: axisPosition(year, asOf), isNow: false });
  }
  ticks.push({ year: asOf.year, at: 1, isNow: true });
  return ticks;
}

/* ============================================================================ the page's words */

/** `the Belgian Grand Prix`. */
export function raceTitle(race: Pick<RaceRef, 'name'>): string {
  return `the ${race.name}`;
}

export interface LatestCounts {
  distinct: number;
  shown: number;
}

/**
 * The lead under the title — the news, in one sentence. Counted from the payload, never typed.
 *
 * **The count is `distinct`, not the length of the list.** The engine folds implied duplicates
 * (a youngest win is also a youngest podium) and then cuts the list at a significance threshold;
 * "7 records fell" when 41 did would understate the race, and "41" when 120 cells moved would
 * count one fact three times. `distinct` is the honest number, and `cutNote` says what the list
 * left out.
 */
export function latestLead(
  events: readonly RecordEvent[],
  race: RaceRef,
  counts?: LatestCounts,
): string {
  const where = capitalise(circuitShort(race.circuit));
  const total = counts?.distinct ?? events.length;
  if (total === 0) return `Nothing in the record book moved at ${where}.`;
  const count = `${String(total)} ${total === 1 ? 'record' : 'records'} fell at ${where}.`;
  const longest = Math.max(
    ...events.map((event) => reignOf(event, race).years ?? Number.NEGATIVE_INFINITY),
  );
  if (!Number.isFinite(longest)) return count;
  const { figure, unit } = formatReign(longest);
  return `${count} The oldest of them had stood for ${figure} ${unit}.`;
}

/** What the threshold left out, said once under the list. `null` when nothing was cut. */
export function cutNote(counts: LatestCounts): string | null {
  const hidden = counts.distinct - counts.shown;
  if (hidden <= 0) return null;
  return `These are the ${String(counts.shown)} that clear the engine\u2019s significance threshold. ${String(hidden)} smaller ${hidden === 1 ? 'record' : 'records'} from the same race ${hidden === 1 ? 'is' : 'are'} not shown.`;
}

/** Most significant first — the engine's order, made explicit so a payload's order is not trusted. */
export function rankLatest(events: readonly RecordEvent[]): RecordEvent[] {
  return [...events].sort((a, b) => b.significance - a.significance);
}

/* ============================================================================ still standing */

/** Longest-held first — the payload's order, made explicit so it is not trusted. */
export function rankStanding(records: readonly StandingRecord[]): StandingRecord[] {
  return [...records].sort((a, b) => a.race.date.localeCompare(b.race.date));
}

/**
 * The claim, with the number a tally stands at. An age is already in `recordClaim`; a `most` is
 * only a claim about somebody until the count is beside it.
 */
export function countedClaim(record: RecordEvent, asOf?: Pick<RaceRef, 'year'>): string {
  const claim = recordClaim(record, asOf);
  /* A no-break space: at 390px `…since 2004: 70` left the number alone on the second line. */
  return record.value.count === undefined ? claim : `${claim}:\u00a0${String(record.value.count)}`;
}

/** How long the holder has had it, to the latest race. Floored by `formatReign`. */
export function heldYears(record: StandingRecord, asOf: Pick<RaceRef, 'date'>): number {
  return Math.max(0, fractionalYear(asOf.date) - fractionalYear(record.race.date));
}

/** `Prost, Senna and Clark`. Everyone, always: a list cut short would hide a name. */
function listNames(people: readonly Ref[]): string {
  const names = people.map((person) => person.name);
  const last = names.pop() ?? '';
  return names.length === 0 ? last : `${names.join(', ')} and ${last}`;
}

/**
 * `held since 1951`, and everyone level with the holder.
 *
 * ⚠ **"Held since", never "set in".** The race on a standing record is when the holder first took
 * it and the value is what it stands at today, and the two are usually different days: Fagioli took
 * the oldest podium in May 1950 and was 53 years, 22 days in July 1951.
 */
export function heldSince(record: StandingRecord): string {
  const since = `held since ${String(yearOf(record.race.date))}`;
  if (record.coHolders.length === 0) return since;
  return `${since}, level with ${listNames(record.coHolders)}`;
}

export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${String(n)}${suffix}`;
}

/** `null` for a tally that has only ever been shared: nobody has held it, so nobody is first. */
export function holderOrder(record: StandingRecord): string | null {
  return record.lineageLength === 0 ? null : `${ordinal(record.lineageLength)} holder`;
}

/**
 * What the archive counts, where the sport counts something else. A pole here is the fastest
 * driver in qualifying; the official one goes to whoever is given first place on the grid. At
 * Monaco in 2012 those were Schumacher and Webber, and Hamilton's total is 108 here against an
 * official 105. Printed in the row, because a footnote is read after the claim is believed.
 */
export function measureNote(record: Pick<RecordEvent, 'achievement'>): string | null {
  return record.achievement === 'pole'
    ? 'A pole here counts the fastest driver in qualifying, before any grid penalty, so it can differ from the official record.'
    : null;
}

export function standingLead(
  records: readonly StandingRecord[],
  asOf: Pick<RaceRef, 'date'>,
): string {
  const one = records.length === 1;
  const { figure, unit } = formatReign(Math.max(...records.map((r) => heldYears(r, asOf))));
  return `${String(records.length)} all-time ${one ? 'record as it stands' : 'records as they stand'} today. The longest-held has not changed hands for ${figure} ${unit}.`;
}

/* ================================================================================ at stake */

type Outcome = RecordStake['outcome'];

/**
 * The condition, in the order a fan ranks them. **No "if he wins"**: the archive holds no pronoun
 * for anybody, and *if Albon wins* needs a surname this product never derives (*Zhou Guanyu*).
 */
const OUTCOME_LABEL: Record<Outcome, string> = {
  win: 'With a win',
  pole: 'With pole',
  podium: 'With a podium',
};
const OUTCOMES: readonly Outcome[] = ['win', 'pole', 'podium'];

export interface StakeCard {
  driver: Ref;
  team: Ref;
  /** One line per result, in `OUTCOMES` order: the most significant record that result would take. */
  lines: { label: string; record: RecordEvent }[];
}

/** One card per driver with something at stake, the driver with the most significant one first. */
export function stakeCards(entries: readonly RecordStake[]): StakeCard[] {
  const ranked = [...entries].sort((a, b) => b.record.significance - a.record.significance);
  const drivers = [...new Set(ranked.map((entry) => entry.driver.ref))];
  return drivers.flatMap((ref) => {
    const own = ranked.filter((entry) => entry.driver.ref === ref);
    const [first] = own;
    if (first === undefined) return [];
    const lines = OUTCOMES.flatMap((outcome) => {
      const best = own.find((entry) => entry.outcome === outcome);
      return best === undefined ? [] : [{ label: OUTCOME_LABEL[outcome], record: best.record }];
    });
    return [{ driver: first.driver, team: first.record.team, lines }];
  });
}

/**
 * Who holds it now — for a claim that does not already name them. `displacedLine` says *Previously*,
 * which is the past tense of a race that has not been run.
 */
export function heldByLine(record: RecordEvent): string | null {
  const holder = record.displaced;
  if (holder === null || record.kind === 'first-since' || record.kind === 'equal') return null;
  const base = `Held by ${holder.holder.name} since ${String(yearOf(holder.since))}`;
  const age = formatAge(holder.value);
  if (age !== null) return `${base}, aged ${age}.`;
  return holder.value.count === undefined
    ? `${base}.`
    : `${base}, with ${String(holder.value.count)}.`;
}

/**
 * ⚠ The stakes are judged on whoever was entered in the last race run. At a season's first race
 * that is the previous year's grid, and somebody on it may have moved or left, so it is said.
 */
export function stakesLead(race: RaceRef, asOf: RaceRef, date: string): string {
  const lead = `The biggest record each driver would take with a win, pole or a podium on ${date}, judged on the line-up at ${circuitShort(asOf.circuit)}.`;
  return race.year === asOf.year
    ? lead
    : `${lead} The ${String(race.year)} line-ups are not in the archive yet.`;
}

/**
 * The drivers with no card. **"No headline record", not "nothing in the record book"**: the engine
 * cuts at a significance threshold, so a smaller record can be in reach of any of them.
 */
export function quietLine(stakes: RecordsPayload['atStake']): string | null {
  const staked = new Set(stakes.entries.map((entry) => entry.driver.ref));
  if (staked.size === 0) return 'No headline record is in reach for anybody on the grid.';
  const quiet = stakes.grid.map((entry) => entry.driver).filter((d) => !staked.has(d.ref));
  return quiet.length === 0 ? null : `No headline record is in reach for ${listNames(quiet)}.`;
}

export function noNextRace(asOf: Pick<RaceRef, 'year'>): string {
  return `There is no next race in the archive yet. The stakes return when the ${String(asOf.year + 1)} calendar arrives.`;
}
