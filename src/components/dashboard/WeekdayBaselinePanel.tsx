import { useState } from "react";
import { CalendarDays, Loader2 } from "lucide-react";
import { useWeekdayBaseline } from "@/lib/api";
import { cn } from "@/lib/utils";

type MetricKey = "hrv_ms" | "sleep_hours" | "steps";

interface MetricDef {
  key: MetricKey;
  label: string;
  fmt: (v: number) => string;
}

const METRICS: MetricDef[] = [
  { key: "hrv_ms", label: "HRV", fmt: (v) => `${Math.round(v)} ms` },
  { key: "sleep_hours", label: "Ngủ", fmt: (v) => `${v.toFixed(1)} h` },
  { key: "steps", label: "Bước", fmt: (v) => Math.round(v).toLocaleString("vi-VN") },
];

const WEEKDAY_LABEL: Record<string, string> = {
  Mon: "T2",
  Tue: "T3",
  Wed: "T4",
  Thu: "T5",
  Fri: "T6",
  Sat: "T7",
  Sun: "CN",
};

const LOW_N = 2; // weekdays with n_days <= this are dimmed (too few samples)

export function WeekdayBaselinePanel() {
  const { data, isLoading, error } = useWeekdayBaseline();
  const [metric, setMetric] = useState<MetricKey>("hrv_ms");
  const def = METRICS.find((m) => m.key === metric)!;

  const rows = (data?.weekdays ?? []).map((d) => {
    const stat = d.metrics[metric];
    return {
      weekday: d.weekday,
      median: stat?.median ?? null,
      n: stat?.n ?? 0,
    };
  });

  const maxMedian = Math.max(...rows.map((r) => r.median ?? 0), 1);

  return (
    <div className="bp-fade-up flex flex-col gap-3 rounded-[14px] border border-border bg-card p-4">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarDays size={15} className="text-violet" aria-hidden="true" />
          <h3 className="text-[13px] font-semibold text-foreground">Nền theo thứ</h3>
        </div>
        <div className="flex items-center gap-1" role="tablist" aria-label="Chọn chỉ số">
          {METRICS.map((m) => (
            <button
              key={m.key}
              type="button"
              role="tab"
              aria-selected={metric === m.key}
              onClick={() => setMetric(m.key)}
              className={cn(
                "cursor-pointer rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40",
                metric === m.key
                  ? "bg-foreground/[0.08] text-foreground"
                  : "text-tertiary hover:text-foreground",
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      </header>

      {error && (
        <div className="rounded-md border border-rose-400/30 bg-rose-400/5 px-3 py-2 text-[11px] text-rose-200">
          {(error as Error).message}
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-6 text-[11px] text-tertiary">
          <Loader2 className="mr-2 h-3 w-3 animate-spin" /> Đang tải…
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-md border border-dashed border-border bg-background/30 px-3 py-3 text-[11px] leading-relaxed text-tertiary">
          Chưa đủ dữ liệu theo thứ.
        </p>
      ) : (
        <div className="flex flex-col gap-1">
          {rows.map((r) => {
            const low = r.n <= LOW_N || r.median === null;
            const pct = r.median !== null ? Math.min((r.median / maxMedian) * 100, 100) : 0;
            return (
              <div
                key={r.weekday}
                className="flex items-center gap-2 text-[11px]"
                title={low ? `n=${r.n}, ít dữ liệu` : `n=${r.n}`}
              >
                <span className="w-6 shrink-0 text-[10px] font-medium text-tertiary">
                  {WEEKDAY_LABEL[r.weekday] ?? r.weekday}
                </span>
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-foreground/[0.06]">
                  <div
                    className={cn(
                      "h-full rounded-full transition-[width] duration-500",
                      low ? "bg-foreground/20" : "bg-violet",
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span
                  className={cn(
                    "w-16 shrink-0 text-right font-mono tabular-nums",
                    low ? "text-tertiary" : "text-foreground",
                  )}
                >
                  {r.median !== null ? def.fmt(r.median) : "—"}
                </span>
                <span className="w-7 shrink-0 text-right font-mono text-[9px] tabular-nums text-tertiary">
                  n{r.n}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
