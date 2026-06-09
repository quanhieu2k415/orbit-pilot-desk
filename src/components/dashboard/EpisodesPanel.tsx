import {
  Activity,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Heart,
  Moon,
  Sun,
  FileText,
} from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createEpisode, useEpisodesSummary, type EpisodeKind } from "@/lib/api";
import { cn } from "@/lib/utils";

const KIND_META: Record<EpisodeKind, { label: string; icon: typeof Sun; color: string }> = {
  morning_plan: { label: "Morning", icon: Sun, color: "text-amber-400" },
  evening_review: { label: "Evening", icon: Moon, color: "text-indigo-400" },
  completion: { label: "Done", icon: CheckCircle2, color: "text-emerald-400" },
  drift: { label: "Drift", icon: AlertTriangle, color: "text-rose-400" },
  health: { label: "Health", icon: Heart, color: "text-pink-400" },
  note: { label: "Note", icon: FileText, color: "text-muted-foreground" },
};

const ORDER: EpisodeKind[] = [
  "morning_plan",
  "evening_review",
  "completion",
  "drift",
  "health",
  "note",
];

function formatRelativeDate(dateStr: string): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(dateStr);
  const diff = Math.round((today.getTime() - d.getTime()) / 86400000);
  if (diff === 0) return "hôm nay";
  if (diff === 1) return "hôm qua";
  if (diff < 7) return `${diff}d trước`;
  return dateStr.slice(5); // MM-DD
}

export function EpisodesPanel() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useEpisodesSummary(7);
  const logEpisode = useMutation({
    mutationFn: (kind: "morning_plan" | "evening_review") =>
      createEpisode({
        kind,
        content:
          kind === "morning_plan"
            ? "Đã log phiên lập kế hoạch buổi sáng từ localhost."
            : "Đã log phiên review buổi tối từ localhost.",
        metadata: { source: "localhost_panel" },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["episodes-summary"] });
      qc.invalidateQueries({ queryKey: ["today"] });
    },
  });

  if (isLoading) {
    return (
      <div className="rounded-[14px] border border-border bg-card p-4">
        <Header />
        <div className="mt-3 text-[11px] text-tertiary">Đang tải...</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-[14px] border border-border bg-card p-4">
        <Header />
        <div className="mt-3 text-[11px] text-tertiary">Backend chưa khởi động hoặc lỗi.</div>
      </div>
    );
  }

  const maxCount = Math.max(1, ...ORDER.map((k) => data.by_kind[k] ?? 0));

  return (
    <div className="rounded-[14px] border border-border bg-card p-4">
      <Header />

      <div className="mt-3 flex items-baseline gap-2">
        <div className="font-mono text-2xl font-semibold tabular-nums text-foreground">
          {data.total}
        </div>
        <div className="text-[11px] text-tertiary">episodes · {data.days} ngày qua</div>
      </div>

      {data.total === 0 ? (
        <div className="mt-3 rounded-md border border-dashed border-border bg-background/50 px-3 py-2 text-[11px] leading-relaxed text-tertiary">
          Chưa có episode nào. Bấm log bên dưới để bắt đầu.
        </div>
      ) : (
        <ul className="mt-3 flex flex-col gap-1.5">
          {ORDER.map((kind) => {
            const count = data.by_kind[kind] ?? 0;
            if (count === 0) return null;
            const meta = KIND_META[kind];
            const Icon = meta.icon;
            const pct = (count / maxCount) * 100;
            return (
              <li key={kind} className="flex items-center gap-2">
                <Icon className={cn("h-3.5 w-3.5 shrink-0", meta.color)} />
                <span className="w-16 shrink-0 text-[11px] text-muted-foreground">
                  {meta.label}
                </span>
                <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-background">
                  <div
                    className={cn("absolute inset-y-0 left-0 rounded-full bg-violet/70")}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-6 shrink-0 text-right font-mono text-[11px] tabular-nums text-foreground">
                  {count}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-3">
        <button
          type="button"
          onClick={() => logEpisode.mutate("morning_plan")}
          disabled={logEpisode.isPending}
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2 text-[11px] text-muted-foreground transition hover:bg-card-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Sun className="h-3.5 w-3.5 text-amber-400" />
          Log sáng
        </button>
        <button
          type="button"
          onClick={() => logEpisode.mutate("evening_review")}
          disabled={logEpisode.isPending}
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2 text-[11px] text-muted-foreground transition hover:bg-card-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Moon className="h-3.5 w-3.5 text-indigo-400" />
          Log tối
        </button>
      </div>

      {logEpisode.isError && (
        <div className="mt-2 text-[11px] text-rose-400">Không log được. Kiểm tra backend.</div>
      )}

      {data.recent_drifts.length > 0 && (
        <div className="mt-4 border-t border-border pt-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-tertiary">
            <AlertTriangle className="h-3 w-3 text-rose-400" />
            Drifts gần đây
          </div>
          <ul className="flex flex-col gap-1">
            {data.recent_drifts.slice(0, 3).map((ep) => (
              <li key={ep.id} className="flex items-start gap-1.5 text-[11px] leading-snug">
                <span className="mt-0.5 font-mono text-[10px] text-tertiary">
                  {formatRelativeDate(ep.date)}
                </span>
                <span className="flex-1 text-muted-foreground">{ep.content}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Header() {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
        <Activity className="h-3 w-3" />
        Pattern 7d
      </div>
      <Calendar className="h-3 w-3 text-tertiary" />
    </div>
  );
}
