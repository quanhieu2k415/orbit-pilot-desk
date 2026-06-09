import { AlertCircle, Info, Loader2, RefreshCw, Sparkles, TriangleAlert } from "lucide-react";
import {
  useNudges,
  useRefreshNudges,
  type NudgeItem,
  type NudgeSeverity,
} from "@/lib/api";
import { cn } from "@/lib/utils";

const SEVERITY_META: Record<
  NudgeSeverity,
  { Icon: typeof Info; iconCls: string; cardCls: string; label: string }
> = {
  info: {
    Icon: Info,
    iconCls: "text-sky-400",
    cardCls: "border-sky-400/30 bg-sky-400/[0.04]",
    label: "Gợi ý",
  },
  warn: {
    Icon: TriangleAlert,
    iconCls: "text-amber-400",
    cardCls: "border-amber-400/30 bg-amber-400/[0.05]",
    label: "Lưu ý",
  },
  alert: {
    Icon: AlertCircle,
    iconCls: "text-rose-400",
    cardCls: "border-rose-400/40 bg-rose-400/[0.06]",
    label: "Cảnh báo",
  },
};

function formatRelativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const mins = Math.floor((now - then) / 60_000);
  if (mins < 1) return "vừa xong";
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return new Date(iso).toLocaleString("vi-VN");
}

function NudgeCard({ item }: { item: NudgeItem }) {
  const meta = SEVERITY_META[item.severity];
  const Icon = meta.Icon;
  return (
    <div className={cn("flex items-start gap-2.5 rounded-md border px-3 py-2.5", meta.cardCls)}>
      <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", meta.iconCls)} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-[12px] leading-relaxed text-foreground">{item.text}</p>
        <div className="flex items-center gap-2 text-[10px] text-tertiary">
          <span className={cn("font-semibold uppercase tracking-wide", meta.iconCls)}>
            {meta.label}
          </span>
          {item.category && (
            <>
              <span aria-hidden>·</span>
              <span className="font-mono">{item.category}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function NudgesPanel() {
  const { data, isLoading, error } = useNudges();
  const refresh = useRefreshNudges();
  const nudges = data?.nudges ?? [];

  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-card p-4">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-violet-400" />
          <h3 className="text-[13px] font-semibold text-foreground">AI gợi ý hành động</h3>
        </div>
        <div className="flex items-center gap-2">
          {data && (
            <span className="font-mono text-[10px] tabular-nums text-tertiary">
              {formatRelativeTime(data.generated_at)}
            </span>
          )}
          <button
            type="button"
            onClick={() => refresh.mutate()}
            disabled={refresh.isPending}
            className="cursor-pointer rounded p-1 text-tertiary transition-colors hover:bg-foreground/[0.04] hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
            title="Tạo lại nudges"
            aria-label="Tạo lại nudges"
          >
            <RefreshCw
              className={cn("h-3 w-3", refresh.isPending && "animate-spin")}
              aria-hidden="true"
            />
          </button>
        </div>
      </header>

      {error && (
        <div className="rounded-md border border-rose-400/30 bg-rose-400/5 px-3 py-2 text-[11px] text-rose-200">
          {(error as Error).message}
        </div>
      )}

      {isLoading || refresh.isPending ? (
        <div className="flex items-center justify-center py-6 text-[11px] text-tertiary">
          <Loader2 className="mr-2 h-3 w-3 animate-spin" /> Đang phân tích…
        </div>
      ) : nudges.length === 0 ? (
        <p className="rounded-md border border-dashed border-border bg-background/30 px-3 py-3 text-[11px] leading-relaxed text-tertiary">
          Không có gì đáng nói tuần này. Chi tiêu trong tầm kiểm soát.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {nudges.map((n, i) => (
            <NudgeCard key={`${n.severity}-${i}`} item={n} />
          ))}
        </div>
      )}

      {data && nudges.length > 0 && (
        <p className="text-[10px] text-tertiary">
          Dựa trên {data.n_facts.week_compare} so sánh tuần, {data.n_facts.budgets} ngân sách,{" "}
          {data.n_facts.recurring} subscription, {data.n_facts.anomalies} bất thường.
        </p>
      )}
    </div>
  );
}
