import { AlertTriangle, Copy, Loader2, ShieldCheck, TrendingUp } from "lucide-react";
import { useAnomalies, type AnomalyItem, type AnomalyKind } from "@/lib/api";
import { cn } from "@/lib/utils";

const KIND_META: Record<AnomalyKind, { label: string; Icon: typeof TrendingUp; cls: string }> = {
  large: { label: "Bất thường", Icon: TrendingUp, cls: "text-rose-400" },
  double_charge: { label: "Trừ trùng", Icon: Copy, cls: "text-amber-400" },
};

function formatVnd(n: number): string {
  return n.toLocaleString("vi-VN") + " ₫";
}

function formatRelativeDay(ts: string): string {
  const then = new Date(ts).getTime();
  const now = Date.now();
  const days = Math.floor((now - then) / 86400000);
  if (days < 0) return "Tương lai";
  if (days === 0) return "Hôm nay";
  if (days === 1) return "Hôm qua";
  if (days < 7) return `${days} ngày trước`;
  if (days < 30) return `${Math.floor(days / 7)} tuần trước`;
  return new Date(ts).toLocaleDateString("vi-VN");
}

function AnomalyRow({ item }: { item: AnomalyItem }) {
  const meta = KIND_META[item.kind];
  const Icon = meta.Icon;
  return (
    <div className="flex flex-col gap-1.5 rounded-md border border-border bg-background/40 px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Icon className={cn("h-3.5 w-3.5 shrink-0", meta.cls)} aria-hidden="true" />
          <span
            className="min-w-0 flex-1 truncate text-[12px] font-medium text-foreground"
            title={item.merchant}
          >
            {item.merchant || "(không rõ merchant)"}
          </span>
        </div>
        <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-foreground">
          {formatVnd(item.amount)}
        </span>
      </div>
      <p className="text-[11px] leading-relaxed text-tertiary">{item.reason}</p>
      <div className="flex items-center justify-between gap-2 text-[10px] text-tertiary">
        <span className={cn("rounded px-1.5 py-0.5 font-semibold uppercase tracking-wide", meta.cls)}>
          {meta.label}
        </span>
        <span className="font-mono tabular-nums">{formatRelativeDay(item.ts)}</span>
      </div>
    </div>
  );
}

export function AnomaliesPanel() {
  const { data, isLoading, error } = useAnomalies();
  const items = data?.items ?? [];
  const summary = data?.summary;

  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-card p-4">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-rose-400" aria-hidden="true" />
          <h3 className="text-[13px] font-semibold text-foreground">Cảnh báo bất thường</h3>
        </div>
        {summary && summary.n_total > 0 && (
          <span className="font-mono text-[11px] tabular-nums text-tertiary">
            {summary.n_total} cảnh báo · 60 ngày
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
        <div className="flex items-center gap-2 rounded-md border border-dashed border-border bg-emerald-400/5 px-3 py-3 text-[11px] leading-relaxed text-emerald-300/80">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>Không có gì bất thường trong 60 ngày qua.</span>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((it) => (
            <AnomalyRow key={`${it.kind}-${it.tx_id}`} item={it} />
          ))}
        </div>
      )}
    </div>
  );
}
