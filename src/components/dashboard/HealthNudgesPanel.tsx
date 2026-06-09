import { Activity, Sparkles, TriangleAlert, Info, Bell, X, Trash2 } from "lucide-react";
import {
  useHealthNudges,
  useDismissNudge,
  useDismissAllNudges,
  type HealthNudge,
  type HealthNudgeSeverity,
} from "@/lib/api";

// Relative "x phút trước" — coarse to avoid per-second re-renders.
const relativeLabel = (iso: string | null | undefined): string | null => {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  const sec = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (sec < 60) return "vừa xong";
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} phút trước`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr} giờ trước`;
  const days = Math.round(hr / 24);
  return `${days} ngày trước`;
};

const SEVERITY: Record<
  HealthNudgeSeverity,
  { tone: string; ring: string; Icon: typeof Info }
> = {
  celebrate: { tone: "text-emerald", ring: "border-emerald/30 bg-emerald/[0.06]", Icon: Sparkles },
  alert: { tone: "text-rose-400", ring: "border-rose-400/30 bg-rose-400/[0.06]", Icon: TriangleAlert },
  warn: { tone: "text-amber", ring: "border-amber/30 bg-amber/[0.06]", Icon: TriangleAlert },
  info: { tone: "text-sky", ring: "border-border bg-background/40", Icon: Info },
};

export function HealthNudgesPanel() {
  const q = useHealthNudges(3);
  const dismissOne = useDismissNudge();
  const dismissAll = useDismissAllNudges();
  const data = q.data;

  if (!data) {
    const msg = q.isLoading
      ? "Đang tải…"
      : q.isError
        ? "Không kết nối được backend."
        : "Chưa có gợi ý.";
    return (
      <div className="bp-fade-up flex flex-col gap-3 rounded-[14px] border border-border bg-card p-5">
        <Header />
        <p className={`text-[11px] ${q.isError ? "text-amber" : "text-muted-foreground"}`}>{msg}</p>
      </div>
    );
  }

  const nudges = data.nudges;

  return (
    <div className="bp-fade-up flex flex-col gap-3 rounded-[14px] border border-border bg-card p-5">
      <Header
        count={nudges.length}
        onClearAll={nudges.length > 0 ? () => dismissAll.mutate(3) : undefined}
        clearing={dismissAll.isPending}
      />
      {nudges.length === 0 ? (
        <p className="text-[11px] text-muted-foreground">
          Không có cảnh báo nào 3 ngày qua — thể trạng ổn định.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {nudges.map((n) => (
            <NudgeRow
              key={`${n.date}-${n.rule_id}`}
              nudge={n}
              onDismiss={() => dismissOne.mutate({ date: n.date, rule_id: n.rule_id })}
              dismissing={dismissOne.isPending}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function Header({
  count,
  onClearAll,
  clearing,
}: {
  count?: number;
  onClearAll?: () => void;
  clearing?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <Activity size={15} className="text-emerald" aria-hidden="true" />
      <h3 className="text-[13px] font-semibold text-foreground">Gợi ý sức khoẻ</h3>
      {count != null && count > 0 && (
        <span className="inline-flex items-center gap-1 text-[10px] text-tertiary">
          <Bell size={10} aria-hidden="true" />
          {count}
        </span>
      )}
      {onClearAll && (
        <button
          type="button"
          onClick={onClearAll}
          disabled={clearing}
          className="ml-auto inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-card/60 px-2 text-[10px] font-medium text-tertiary transition-colors duration-200 hover:bg-card-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald/50 disabled:opacity-40"
        >
          <Trash2 size={11} aria-hidden="true" />
          Xoá tất cả
        </button>
      )}
    </div>
  );
}

function NudgeRow({
  nudge: n,
  onDismiss,
  dismissing,
}: {
  nudge: HealthNudge;
  onDismiss: () => void;
  dismissing: boolean;
}) {
  const s = SEVERITY[n.severity] ?? SEVERITY.info;
  const when = relativeLabel(n.fired_at);
  return (
    <li className={`flex flex-col gap-1 rounded-[10px] border px-3 py-2 ${s.ring}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <s.Icon size={12} className={`shrink-0 ${s.tone}`} aria-hidden="true" />
          <span className="text-[12px] font-medium text-foreground">{n.title}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {when && <span className="text-[10px] text-tertiary">{when}</span>}
          <button
            type="button"
            aria-label="Bỏ qua gợi ý"
            title="Bỏ qua gợi ý"
            onClick={onDismiss}
            disabled={dismissing}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-tertiary transition-colors duration-200 hover:bg-card-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald/50 disabled:opacity-40"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground">{n.message}</p>
    </li>
  );
}
