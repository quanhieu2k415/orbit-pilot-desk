import { AlertCircle, CalendarClock, Loader2, Repeat } from "lucide-react";
import { useRecurring, type RecurringCadence, type RecurringItem } from "@/lib/api";
import { cn } from "@/lib/utils";

const CADENCE_LABEL: Record<RecurringCadence, string> = {
  weekly: "Tuần",
  monthly: "Tháng",
  yearly: "Năm",
};

const CADENCE_STYLES: Record<RecurringCadence, string> = {
  weekly: "bg-violet/15 text-violet",
  monthly: "bg-emerald-400/15 text-emerald-400",
  yearly: "bg-amber-400/15 text-amber-400",
};

function formatVnd(n: number): string {
  return n.toLocaleString("vi-VN") + " ₫";
}

function dueLabel(days: number): { text: string; cls: string } {
  if (days < 0) {
    return { text: `Quá hạn ${Math.abs(Math.round(days))} ngày`, cls: "text-rose-400" };
  }
  if (days < 1) return { text: "Hôm nay", cls: "text-amber-400" };
  if (days < 3) return { text: `${Math.round(days)} ngày nữa`, cls: "text-amber-400" };
  if (days < 7) return { text: `${Math.round(days)} ngày nữa`, cls: "text-foreground" };
  return { text: `${Math.round(days)} ngày nữa`, cls: "text-tertiary" };
}

function RecurringRow({ item }: { item: RecurringItem }) {
  const due = dueLabel(item.days_until_next);
  const confidencePct = Math.round(item.confidence * 100);
  return (
    <div className="flex flex-col gap-1.5 rounded-md border border-border bg-background/40 px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="min-w-0 flex-1 truncate text-[12px] font-medium text-foreground"
            title={item.merchant_sample}
          >
            {item.merchant_norm}
          </span>
          <span
            className={cn(
              "shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide",
              CADENCE_STYLES[item.cadence],
            )}
          >
            {CADENCE_LABEL[item.cadence]}
          </span>
        </div>
        <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-foreground">
          {formatVnd(item.amount_median)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2 text-[10px] text-tertiary">
        <span className={cn("inline-flex items-center gap-1", due.cls)}>
          <CalendarClock className="h-3 w-3" aria-hidden="true" />
          {due.text}
        </span>
        <span className="font-mono tabular-nums">
          {item.n_occurrences}× · tin cậy {confidencePct}%
        </span>
      </div>
    </div>
  );
}

export function RecurringPanel() {
  const { data, isLoading, error } = useRecurring();
  const items = data?.items ?? [];
  const summary = data?.summary;

  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-card p-4">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Repeat className="h-4 w-4 text-violet" aria-hidden="true" />
          <h3 className="text-[13px] font-semibold text-foreground">Subscription & hoá đơn</h3>
        </div>
        {summary && summary.n_total > 0 && (
          <span className="font-mono text-[11px] tabular-nums text-tertiary">
            ~{formatVnd(summary.projected_monthly)}/tháng
          </span>
        )}
      </header>

      {error && (
        <div className="rounded-md border border-rose-400/30 bg-rose-400/5 px-3 py-2 text-[11px] text-rose-200">
          {(error as Error).message}
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-6 text-[11px] text-tertiary">
          <Loader2 className="mr-2 h-3 w-3 animate-spin" /> Đang quét…
        </div>
      ) : items.length === 0 ? (
        <div className="space-y-1.5 rounded-md border border-dashed border-border bg-background/30 px-3 py-3 text-[11px] leading-relaxed text-tertiary">
          <div className="flex items-center gap-1.5 text-foreground">
            <AlertCircle className="h-3 w-3 text-tertiary" aria-hidden="true" />
            <span className="text-[11px] font-medium">Chưa phát hiện subscription nào</span>
          </div>
          <p>
            Cần ≥3 lần thanh toán cùng merchant + cùng số tiền + cách nhau ~1 tháng (hoặc ~1 tuần / năm)
            để được flag. Càng nhiều data Gmail càng chính xác.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((it) => (
            <RecurringRow key={`${it.merchant_norm}-${it.amount_median}`} item={it} />
          ))}
        </div>
      )}
    </div>
  );
}
