/**
 * Single source of truth for which health metrics we surface, how to format
 * them, and which tier (visibility) they belong to.
 *
 * MetricGrid reads this to lay out the cards; MetricDetailDialog reads it to
 * render baselines + units. Adding a new metric = adding one row here +
 * exposing the field in api.ts / backend.
 */

export type MetricKey =
  // Tier 1 — always visible
  | "sleep"
  | "hrv"
  | "rhr"
  | "steps"
  // Tier 2 — under expand
  | "active_energy"
  | "exercise"
  | "spo2"
  | "resp_rate"
  | "walking_hr"
  | "flights"
  | "stand"
  | "basal_energy"
  // Tier 3
  | "vo2_max"
  | "wrist_temp"
  | "walking_speed"
  | "stair_up"
  | "walking_asymmetry"
  | "env_audio";

export type MetricTier = 1 | 2 | 3;

export interface MetricMeta {
  key: MetricKey;
  label: string;
  unit: string;
  color: string;
  tier: MetricTier;
  /** Field name on `useLiveData().health` */
  todayField: string;
  /** Field name on `useLiveData().health_7day` (parallel array) */
  seriesField: string;
  /** Decimal places for display */
  decimals?: number;
  /** Optional reference line on the detail chart */
  baseline?: number;
  baselineLabel?: string;
}

export const METRICS: MetricMeta[] = [
  // ── Tier 1 ────────────────────────────────────────────────────────────────
  {
    key: "sleep",
    label: "Sleep",
    unit: "h",
    color: "var(--blue)",
    tier: 1,
    todayField: "sleep_hours",
    seriesField: "sleep",
    decimals: 1,
    baseline: 7,
    baselineLabel: "Target 7h",
  },
  {
    key: "hrv",
    label: "HRV",
    unit: "ms",
    color: "var(--emerald)",
    tier: 1,
    todayField: "hrv_ms",
    seriesField: "hrv",
    decimals: 0,
    baseline: 45,
    baselineLabel: "Baseline 45ms",
  },
  {
    key: "rhr",
    label: "RHR",
    unit: "bpm",
    color: "var(--emerald)",
    tier: 1,
    todayField: "rhr_bpm",
    seriesField: "rhr",
    decimals: 0,
    baseline: 60,
    baselineLabel: "Baseline 60bpm",
  },
  {
    key: "steps",
    label: "Steps",
    unit: "",
    color: "var(--amber)",
    tier: 1,
    todayField: "steps",
    seriesField: "steps",
    decimals: 0,
    baseline: 8000,
    baselineLabel: "Target 8k",
  },

  // ── Tier 2 ────────────────────────────────────────────────────────────────
  {
    key: "active_energy",
    label: "Active Cal",
    unit: "kJ",
    color: "var(--amber)",
    tier: 2,
    todayField: "active_energy_kj",
    seriesField: "active_energy_kj",
    decimals: 0,
  },
  {
    key: "exercise",
    label: "Exercise",
    unit: "min",
    color: "var(--amber)",
    tier: 2,
    todayField: "exercise_min",
    seriesField: "exercise_min",
    decimals: 0,
    baseline: 30,
    baselineLabel: "Target 30m",
  },
  {
    key: "spo2",
    label: "SpO2",
    unit: "%",
    color: "var(--blue)",
    tier: 2,
    todayField: "spo2_pct",
    seriesField: "spo2_pct",
    decimals: 0,
    baseline: 95,
    baselineLabel: "Normal ≥95%",
  },
  {
    key: "resp_rate",
    label: "Resp Rate",
    unit: "br/m",
    color: "var(--blue)",
    tier: 2,
    todayField: "resp_rate",
    seriesField: "resp_rate",
    decimals: 1,
    baseline: 14,
    baselineLabel: "Baseline 14",
  },
  {
    key: "walking_hr",
    label: "Walking HR",
    unit: "bpm",
    color: "var(--emerald)",
    tier: 2,
    todayField: "walking_hr_avg",
    seriesField: "walking_hr_avg",
    decimals: 0,
  },
  {
    key: "flights",
    label: "Flights",
    unit: "",
    color: "var(--amber)",
    tier: 2,
    todayField: "flights_climbed",
    seriesField: "flights_climbed",
    decimals: 0,
  },
  {
    key: "stand",
    label: "Stand",
    unit: "min",
    color: "var(--amber)",
    tier: 2,
    todayField: "stand_min",
    seriesField: "stand_min",
    decimals: 0,
  },
  {
    key: "basal_energy",
    label: "Basal Cal",
    unit: "kJ",
    color: "var(--amber)",
    tier: 2,
    todayField: "basal_energy_kj",
    seriesField: "basal_energy_kj",
    decimals: 0,
  },

  // ── Tier 3 ────────────────────────────────────────────────────────────────
  {
    key: "vo2_max",
    label: "VO2 Max",
    unit: "ml/kg·m",
    color: "var(--emerald)",
    tier: 3,
    todayField: "vo2_max",
    seriesField: "vo2_max",
    decimals: 1,
  },
  {
    key: "wrist_temp",
    label: "Wrist Temp",
    unit: "°C",
    color: "var(--blue)",
    tier: 3,
    todayField: "wrist_temp_c",
    seriesField: "wrist_temp_c",
    decimals: 2,
  },
  {
    key: "walking_speed",
    label: "Walk Speed",
    unit: "km/h",
    color: "var(--amber)",
    tier: 3,
    todayField: "walking_speed_kmh",
    seriesField: "walking_speed_kmh",
    decimals: 1,
  },
  {
    key: "stair_up",
    label: "Stair Up",
    unit: "m/s",
    color: "var(--amber)",
    tier: 3,
    todayField: "stair_speed_up_ms",
    seriesField: "stair_speed_up_ms",
    decimals: 2,
  },
  {
    key: "walking_asymmetry",
    label: "Walk Asym",
    unit: "%",
    color: "var(--amber)",
    tier: 3,
    todayField: "walking_asymmetry_pct",
    seriesField: "walking_asymmetry_pct",
    decimals: 1,
  },
  {
    key: "env_audio",
    label: "Env Audio",
    unit: "dB",
    color: "var(--blue)",
    tier: 3,
    todayField: "env_audio_db",
    seriesField: "env_audio_db",
    decimals: 0,
  },
];

export const METRIC_BY_KEY: Record<MetricKey, MetricMeta> = Object.fromEntries(
  METRICS.map((m) => [m.key, m]),
) as Record<MetricKey, MetricMeta>;

export function metricsByTier(tier: MetricTier): MetricMeta[] {
  return METRICS.filter((m) => m.tier === tier);
}

export function formatMetric(v: number | null | undefined, meta: MetricMeta): string {
  if (v == null || Number.isNaN(v)) return "—";
  const dec = meta.decimals ?? 0;
  const num =
    meta.unit === "" || meta.unit === "%"
      ? v.toLocaleString(undefined, { maximumFractionDigits: dec })
      : v.toFixed(dec);
  return meta.unit
    ? `${num}${meta.unit === "%" || meta.unit.startsWith("°") ? meta.unit : ` ${meta.unit}`}`
    : num;
}
