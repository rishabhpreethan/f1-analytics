/**
 * The chart kit's public surface (`ARCHITECTURE.md` §4, `DESIGN_SYSTEM.md` §6).
 *
 * A barrel so a feature imports `@/components/charts` and gets the frame, the two chart forms and
 * the types — and so the internals (`geometry`, `ladder`, `Axis`) stay internals. A feature that
 * reaches for `geometry.ts` directly is laying a chart out by hand, which is the thing this kit
 * exists to make unnecessary.
 */

export { BarChart, type BarChartProps } from './BarChart';
export { ChartFrame, type ChartFrameProps } from './ChartFrame';
export { ChartLegend } from './ChartLegend';
export { BarTable, ScatterTable, SeriesTable, ShareTable, SpanTable } from './ChartTable';
export { LineChart, type LineChartProps } from './LineChart';
export { RankChart, type RankChartProps, type RankSeries } from './RankChart';
export { ShareChart, type ShareChartProps, type ShareRow, type ShareSegment } from './ShareChart';
export {
  ScatterChart,
  TREND_R2_FLOOR,
  type ScatterChartProps,
  type ScatterFit,
  type ScatterGroup,
} from './ScatterChart';
export { SpanChart, type Span, type SpanChartProps, type SpanRow } from './SpanChart';
export { COMPARISON_CAP } from './ladder';
export { OUTCOME_TONES } from './types';
export type {
  BarDatum,
  OutcomeTone,
  PlotState,
  SeriesInput,
  SeriesPoint,
  TrackEvent,
} from './types';
