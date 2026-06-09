import { useMemo, useState } from "react";
import { AlertCircle, Loader2, Lightbulb, Sparkles } from "lucide-react";
import { useAnalyzeTransactions, type AnalyzeCategoryRow } from "@/lib/api";
import { cn } from "@/lib/utils";
import { categoryStyle } from "./TransactionsPanel";

/* -------------------------------------------------------------------------- */
/* Date helpers                                                                */
/* -------------------------------------------------------------------------- */

const TZ = "Asia/Ho_Chi_Minh";

function currentYearMonth(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "1970";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  return `${y}-${m}`;
}

function monthRange(ym: string): { from: string; to: string } {
  // ym = "YYYY-MM"
  const [y, m] = ym.split("-").map(Number);
  const from = `${ym}-01`;
  // Last day of month
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const to = `${ym}-${String(last).padStart(2, "0")}`;
  return { from, to };
}

/** Build month options: last 6 months including current. */
function buildMonthOptions(): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  const now = new Date();
  for (let i = 0; i < 6; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: TZ,
      year: "numeric",
      month: "2-digit",
    }).formatToParts(d);
    const y = parts.find((p) => p.type === "year")?.value ?? "1970";
    const m = parts.find((p) => p.type === "month")?.value ?? "01";
    const value = `${y}-${m}`;
    out.push({ value, label: `Tháng ${m}/${y}` });
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Formatters                                                                  */
/* -------------------------------------------------------------------------- */

const vndFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

function formatVnd(n: number): string {
  return vndFormatter.format(n);
}

function formatPct(p: number): string {
  return `${p.toFixed(p < 10 ? 1 : 0)}%`;
}

/* -------------------------------------------------------------------------- */
/* Category colors                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Solid bar color per category. Matches the chip palette in TransactionsPanel
 * (via categoryStyle) so the same category looks visually identical in chips
 * and in the bar chart. The chip tints use bg-X/10 (soft) — bars need stronger
 * fills, so we keep a parallel map of /70 fills keyed by the same normalized
 * category name.
 */
const BAR_BY_CATEGORY: Record<string, string> = {
  food: "bg-orange-500/70",
  "ăn uống": "bg-orange-500/70",
  transport: "bg-sky-500/70",
  "đi lại": "bg-sky-500/70",
  shopping: "bg-violet-500/70",
  "mua sắm": "bg-violet-500/70",
  bills: "bg-amber-500/70",
  "hóa đơn": "bg-amber-500/70",
  "hoá đơn": "bg-amber-500/70",
  entertainment: "bg-rose-500/70",
  "giải trí": "bg-rose-500/70",
  investment: "bg-emerald-500/70",
  "đầu tư": "bg-emerald-500/70",
  transfer: "bg-foreground/30",
  "chuyển khoản": "bg-foreground/30",
  other: "bg-foreground/30",
  khác: "bg-foreground/30",
};

function barColorFor(name: string): string {
  return BAR_BY_CATEGORY[name.trim().toLowerCase()] ?? "bg-foreground/30";
}

/* -------------------------------------------------------------------------- */
/* Component                                                                   */
/* -------------------------------------------------------------------------- */

export function TransactionInsightsPanel() {
  const monthOptions = useMemo(() => buildMonthOptions(), []);
  const [month, setMonth] = useState<string>(() => currentYearMonth());

  const analyze = useAnalyzeTransactions();

  const onAnalyze = () => {
    const range = monthRange(month);
    analyze.mutate(range);
  };

  const data = analyze.data;

  return (
    <div className="rounded-[14px] border border-border bg-card p-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
          <Sparkles className="h-3 w-3" />
          <span className="truncate">AI phân tích chi tiêu</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Month picker */}
          <label className="sr-only" htmlFor="insights-month">
            Tháng
          </label>
          <select
            id="insights-month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            disabled={analyze.isPending}
            className={cn(
              "cursor-pointer rounded-md border border-border bg-background/40 px-2 py-1 text-[11px] text-foreground transition-colors",
              "hover:bg-background",
              "focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40",
              "disabled:cursor-not-allowed disabled:opacity-50",
            )}
          >
            {monthOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {/* Analyze button */}
          <button
            type="button"
            onClick={onAnalyze}
            disabled={analyze.isPending}
            className={cn(
              "flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border bg-foreground/10 px-2.5 py-1 text-[11px] text-foreground transition-colors",
              "hover:bg-foreground/15",
              "focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40",
              "disabled:cursor-not-allowed disabled:opacity-50",
            )}
          >
            {analyze.isPending ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Sparkles className="h-3 w-3" />
            )}
            <span>Phân tích</span>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="mt-4">
        {analyze.isPending ? (
          <LoadingSkeleton />
        ) : analyze.isError ? (
          <ErrorBox
            message={
              analyze.error instanceof Error
                ? analyze.error.message
                : "Không phân tích được. Thử lại."
            }
          />
        ) : data ? (
          <ResultView data={data} />
        ) : (
          <IdleState />
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Sub-views                                                                   */
/* -------------------------------------------------------------------------- */

function IdleState() {
  return (
    <div className="rounded-md border border-dashed border-border bg-background/50 px-3 py-4 text-center text-[11px] leading-relaxed text-tertiary">
      Chọn tháng và bấm <span className="text-foreground">Phân tích</span> để xem AI tổng hợp chi
      tiêu.
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-3" role="status" aria-label="Đang phân tích">
      <div className="text-[11px] text-tertiary">Đang phân tích…</div>
      <div className="grid grid-cols-2 gap-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className="h-12 animate-pulse rounded-md border border-border bg-background/40"
          />
        ))}
      </div>
      <div className="space-y-1.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-6 animate-pulse rounded bg-background/40" />
        ))}
      </div>
    </div>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-amber-400/30 bg-amber-400/5 px-3 py-2 text-[11px] leading-snug text-amber-200">
      <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
      <span className="flex-1">{message}</span>
    </div>
  );
}

function ResultView({
  data,
}: {
  data: NonNullable<ReturnType<typeof useAnalyzeTransactions>["data"]>;
}) {
  const { by_category, insights, suggestions, stats } = data;
  const hasData = (stats?.n ?? 0) > 0 && by_category.length > 0;

  if (!hasData) {
    return (
      <div className="rounded-md border border-dashed border-border bg-background/50 px-3 py-4 text-center text-[11px] leading-relaxed text-tertiary">
        Chưa có dữ liệu để phân tích. Hãy nhập category cho vài giao dịch trước.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Stats row — only 2 stats; total tx count is implicit in the bars */}
      <div className="grid grid-cols-2 gap-2">
        <StatBox label="Đã tiêu" value={formatVnd(stats.spent)} tone="text-red" />
        <StatBox label="Đã nhận" value={formatVnd(stats.received)} tone="text-emerald" />
      </div>

      {/* By category */}
      <CategoryBars rows={by_category} />

      {/* Insights */}
      {insights.length > 0 && (
        <section>
          <h3 className="text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
            Nhận xét
          </h3>
          <ul className="mt-1.5 space-y-1 text-[12px] leading-snug text-foreground">
            {insights.slice(0, 5).map((s, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-foreground/40" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Suggestions — soft tinted card, lighter accent, less alarmy */}
      {suggestions.length > 0 && (
        <section className="rounded-md border border-sky-500/15 bg-sky-500/5 px-3 py-2.5">
          <h3 className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-sky-600">
            <Lightbulb className="h-3 w-3" />
            <span>Gợi ý</span>
          </h3>
          <ul className="mt-1.5 space-y-1 text-[12px] leading-snug text-foreground">
            {suggestions.slice(0, 3).map((s, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-sky-500/60" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function StatBox({
  label,
  value,
  tone,
  mono = false,
}: {
  label: string;
  value: string;
  tone: string;
  mono?: boolean;
}) {
  return (
    <div className="rounded-md border border-border bg-background/40 px-3 py-2">
      <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
        {label}
      </div>
      <div
        className={cn(
          "mt-1 break-words text-[14px] font-semibold leading-tight tabular-nums",
          mono && "font-mono",
          tone,
        )}
        title={value}
      >
        {value}
      </div>
    </div>
  );
}

function CategoryBars({ rows }: { rows: AnalyzeCategoryRow[] }) {
  // Sort defensively by total_spent desc.
  const sorted = [...rows].sort((a, b) => b.total_spent - a.total_spent);
  const maxPct = Math.max(...sorted.map((r) => r.percent), 1);

  return (
    <section>
      <h3 className="text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
        Theo danh mục
      </h3>
      <ul className="mt-2 space-y-2.5">
        {sorted.map((row, i) => {
          const width = Math.max(2, (row.percent / maxPct) * 100);
          const bar = barColorFor(row.name);
          const chip = categoryStyle(row.name);
          return (
            <li key={`${row.name}-${i}`} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={cn("inline-block h-2 w-2 shrink-0 rounded-full", bar)}
                    aria-hidden
                  />
                  <span className="truncate text-foreground" title={row.name}>
                    {chip.label}
                  </span>
                  <span className="font-mono tabular-nums text-tertiary">
                    {formatPct(row.percent)}
                  </span>
                </span>
                <span className="shrink-0 whitespace-nowrap font-mono text-[11px] font-semibold tabular-nums text-foreground">
                  {formatVnd(row.total_spent)}
                </span>
              </div>
              <div
                className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/[0.06]"
                role="progressbar"
                aria-valuenow={Math.round(row.percent)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${chip.label} ${formatPct(row.percent)}`}
              >
                <div
                  className={cn("h-full rounded-full transition-all duration-300", bar)}
                  style={{ width: `${width}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
