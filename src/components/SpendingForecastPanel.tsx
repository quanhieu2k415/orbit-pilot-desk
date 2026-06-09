import { Loader2, TrendingDown, TrendingUp, Minus, LineChart } from "lucide-react";
import {
  useSpendingForecast,
  type ForecastCategoryStatus,
  type ForecastDay,
  type ForecastTrend,
} from "@/lib/api";
import { cn } from "@/lib/utils";

function formatVnd(n: number): string {
  return Math.round(n).toLocaleString("vi-VN") + " ₫";
}

const CATEGORY_LABEL: Record<string, string> = {
  food: "Ăn uống",
  transport: "Đi lại",
  shopping: "Mua sắm",
  bills: "Hoá đơn",
  entertainment: "Giải trí",
  investment: "Đầu tư",
  transfer: "Chuyển khoản",
  other: "Khác",
};

function catLabel(c: string): string {
  return CATEGORY_LABEL[c] ?? c;
}

const STATUS_STYLES: Record<ForecastCategoryStatus, { text: string; dot: string; label: string }> = {
  on_track: { text: "text-emerald-400", dot: "bg-emerald-500", label: "Đúng hướng" },
  will_exceed: { text: "text-amber-400", dot: "bg-amber-500", label: "Sẽ vượt" },
  over: { text: "text-rose-400", dot: "bg-rose-500", label: "Đã vượt" },
  no_budget: { text: "text-tertiary", dot: "bg-foreground/30", label: "Chưa đặt cap" },
};

const TREND_META: Record<ForecastTrend, { label: string; cls: string; Icon: typeof TrendingUp }> = {
  decelerating: {
    label: "Giảm tốc",
    cls: "border-emerald-400/30 bg-emerald-400/[0.12] text-emerald-400",
    Icon: TrendingDown,
  },
  accelerating: {
    label: "Tăng tốc",
    cls: "border-rose-400/30 bg-rose-400/[0.12] text-rose-400",
    Icon: TrendingUp,
  },
  steady: {
    label: "Ổn định",
    cls: "border-border bg-foreground/[0.04] text-tertiary",
    Icon: Minus,
  },
};

function Sparkline({ daily }: { daily: ForecastDay[] }) {
  if (daily.length < 2) return null;
  const w = 240;
  const h = 36;
  const pad = 2;
  const values = daily.map((d) => d.spend);
  const max = Math.max(...values, 1);
  const stepX = (w - pad * 2) / (daily.length - 1);
  const points = daily
    .map((d, i) => {
      const x = pad + i * stepX;
      const y = h - pad - (d.spend / max) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="h-9 w-full"
      preserveAspectRatio="none"
      role="img"
      aria-label={`Chi tiêu hằng ngày trong ${daily.length} ngày`}
    >
      <polyline
        points={points}
        fill="none"
        stroke="var(--emerald)"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function SpendingForecastPanel() {
  const { data, isLoading, error } = useSpendingForecast();

  return (
    <div className="bp-fade-up flex flex-col gap-3 rounded-[14px] border border-border bg-card p-4">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <LineChart size={15} className="text-emerald" aria-hidden="true" />
          <h3 className="text-[13px] font-semibold text-foreground">Dự báo chi tiêu tháng</h3>
        </div>
        {data && (
          <div
            className={cn(
              "flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
              TREND_META[data.trend].cls,
            )}
          >
            {(() => {
              const I = TREND_META[data.trend].Icon;
              return <I className="h-3 w-3" aria-hidden="true" />;
            })()}
            {TREND_META[data.trend].label}
          </div>
        )}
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
      ) : !data ? null : (
        <>
          <div className="flex items-end justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
                Dự kiến cuối tháng
              </span>
              <span className="font-mono text-[22px] font-semibold leading-none tabular-nums text-foreground">
                {formatVnd(data.projected_month_end)}
              </span>
            </div>
            <div className="flex flex-col items-end gap-0.5 text-right">
              <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
                Đã chi (MTD)
              </span>
              <span className="font-mono text-[13px] tabular-nums text-foreground">
                {formatVnd(data.mtd_spend)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 font-mono text-[10px] tabular-nums text-tertiary">
            <span>{formatVnd(data.run_rate_per_day)}/ngày</span>
            <span>
              {data.days_elapsed}/{data.days_in_month} ngày · {data.month}
            </span>
          </div>

          <Sparkline daily={data.daily} />

          {data.categories.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {data.categories.map((c) => {
                const s = STATUS_STYLES[c.status];
                return (
                  <div
                    key={c.category}
                    className="flex items-center justify-between gap-2 rounded-md border border-border bg-background/40 px-2.5 py-1.5"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", s.dot)} aria-hidden />
                      <span className="truncate text-[12px] text-foreground">
                        {catLabel(c.category)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[10px] tabular-nums">
                      <span className="text-tertiary">
                        <span className="text-foreground">{formatVnd(c.mtd_spend)}</span>
                        {c.cap !== null && <span> / {formatVnd(c.cap)}</span>}
                      </span>
                      <span className={cn("font-semibold", s.text)}>{s.label}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <p className="text-[10px] leading-relaxed text-tertiary">
            <span className="font-medium uppercase tracking-wide">
              Độ tin cậy {data.confidence.level}
            </span>{" "}
            · {data.confidence.message}
          </p>
        </>
      )}
    </div>
  );
}
