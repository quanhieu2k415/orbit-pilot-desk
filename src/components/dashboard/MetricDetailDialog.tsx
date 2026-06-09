import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useLiveData } from "@/lib/live";
import { METRIC_BY_KEY, formatMetric, type MetricKey } from "@/lib/metrics-registry";

export type { MetricKey };

export interface MetricDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  metric: MetricKey | null;
}

function stats(arr: (number | null)[]) {
  const v = arr.filter((x): x is number => x != null && !isNaN(x));
  if (v.length === 0) return { min: 0, max: 0, avg: 0, n: 0 };
  const min = Math.min(...v);
  const max = Math.max(...v);
  const avg = v.reduce((a, b) => a + b, 0) / v.length;
  return { min, max, avg, n: v.length };
}

export function MetricDetailDialog({ open, onOpenChange, metric }: MetricDetailDialogProps) {
  const d = useLiveData();
  if (!metric) return null;

  const meta = METRIC_BY_KEY[metric];
  const seriesRaw =
    (d.health_7day as unknown as Record<string, (number | null)[]>)[meta.seriesField] ?? [];
  const series: (number | null)[] = Array.isArray(seriesRaw) ? seriesRaw : [];
  const dates = d.health_7day.dates;
  const s = stats(series);
  const data = dates.map((label: string, i: number) => ({ label, value: series[i] ?? null }));
  const id = `g-modal-${metric}`;
  const todayVal = series.length ? series[series.length - 1] : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="flex items-baseline gap-3">
            <span>{meta.label}</span>
            <span className="font-mono text-[14px] font-normal text-muted-foreground">
              7-day trend
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          <div className="grid grid-cols-4 gap-2">
            <Stat label="Today" value={formatMetric(todayVal, meta)} accent />
            <Stat label="Avg 7d" value={s.n ? formatMetric(s.avg, meta) : "—"} />
            <Stat label="Min" value={s.n ? formatMetric(s.min, meta) : "—"} />
            <Stat label="Max" value={s.n ? formatMetric(s.max, meta) : "—"} />
          </div>

          <div className="h-[200px] w-full">
            {s.n === 0 ? (
              <div className="flex h-full items-center justify-center rounded-md border border-dashed border-border text-[12px] text-muted-foreground">
                Chưa có dữ liệu 7 ngày cho chỉ số này.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                  <defs>
                    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={meta.color} stopOpacity={0.5} />
                      <stop offset="100%" stopColor={meta.color} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: "var(--tertiary)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "var(--tertiary)" }}
                    axisLine={false}
                    tickLine={false}
                    width={40}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    formatter={(v: number | string) =>
                      typeof v === "number" ? formatMetric(v, meta) : v
                    }
                  />
                  {meta.baseline != null && (
                    <ReferenceLine
                      y={meta.baseline}
                      stroke="var(--muted-foreground)"
                      strokeDasharray="4 4"
                      label={{
                        value: meta.baselineLabel,
                        fill: "var(--muted-foreground)",
                        fontSize: 10,
                        position: "insideTopRight",
                      }}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke={meta.color}
                    strokeWidth={1.5}
                    fill={`url(#${id})`}
                    connectNulls
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="rounded-md bg-card p-3 text-[12px] text-muted-foreground">
            {meta.baseline != null && todayVal != null && (
              <p>
                Hôm nay vs baseline:{" "}
                <strong className="text-foreground">
                  {formatMetric(todayVal - meta.baseline, meta)}
                </strong>{" "}
                ({todayVal >= meta.baseline ? "trên" : "dưới"} {meta.baselineLabel?.toLowerCase()}).
              </p>
            )}
            {s.n > 0 && todayVal != null && (
              <p>
                Hôm nay vs 7-day avg:{" "}
                <strong className="text-foreground">{formatMetric(todayVal - s.avg, meta)}</strong>.
              </p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-md border border-border bg-card p-2">
      <div className="text-[9px] font-medium uppercase tracking-[0.08em] text-tertiary">
        {label}
      </div>
      <div
        className={
          accent
            ? "font-mono tabular-nums text-[16px] font-semibold text-foreground"
            : "font-mono tabular-nums text-[14px] text-muted-foreground"
        }
      >
        {value}
      </div>
    </div>
  );
}
