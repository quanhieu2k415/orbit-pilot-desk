import { useEffect, useRef } from "react";
import { Bell, Calendar, CheckCheck, Lightbulb, Moon, Target, ThumbsDown, X } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  dismissNotification,
  useNotifications,
  type BackendNotification,
  type DismissFeedback,
  type NotificationKind,
} from "@/lib/api";
import { useTts } from "@/lib/tts-context";
import { cn } from "@/lib/utils";

const KIND_META: Record<
  NotificationKind,
  {
    label: string;
    icon: typeof Bell;
    iconColor: string;
    accentBorder: string;
  }
> = {
  calendar_upcoming: {
    label: "Lịch",
    icon: Calendar,
    iconColor: "text-sky-400",
    accentBorder: "border-l-sky-400",
  },
  evening_overdue: {
    label: "Evening",
    icon: Moon,
    iconColor: "text-amber-400",
    accentBorder: "border-l-amber-400",
  },
  drift_block_start: {
    label: "Deep work",
    icon: Target,
    iconColor: "text-rose-400",
    accentBorder: "border-l-rose-400",
  },
  proactive_suggestion: {
    label: "Gợi ý",
    icon: Lightbulb,
    iconColor: "text-emerald-400",
    accentBorder: "border-l-emerald-400",
  },
};

function formatRelativeTime(iso: string): string {
  const created = new Date(iso);
  const diffSec = Math.max(0, Math.round((Date.now() - created.getTime()) / 1000));
  if (diffSec < 60) return "vừa xong";
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}p trước`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return `${diffH}h trước`;
  return iso.slice(11, 16); // HH:MM
}

export function NotificationsPanel() {
  const { data, isLoading, error } = useNotifications();
  const qc = useQueryClient();
  const tts = useTts();

  // Track previously-seen ids to detect new arrivals and trigger an audio chime.
  // Defer to useEffect so we never touch window/Notification during SSR/hydrate.
  const seenIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!data) return;
    const currentIds = new Set(data.notifications.map((n) => n.id));
    // First mount: don't speak — just record what's already there.
    if (seenIdsRef.current === null) {
      seenIdsRef.current = currentIds;
      return;
    }
    if (!tts.enabled) {
      seenIdsRef.current = currentIds;
      return;
    }
    const newOnes = data.notifications.filter((n) => !seenIdsRef.current!.has(n.id));
    if (newOnes.length > 0) {
      // Speak the first new notification's title; avoid spamming.
      tts.speak(newOnes[0].title);
    }
    seenIdsRef.current = currentIds;
  }, [data, tts]);

  // Single mutation handles both the plain X dismiss and feedback-rich dismiss.
  // `feedback` is optional, so dismissMutation.mutate({ id }) keeps current behavior.
  const dismissMutation = useMutation({
    mutationFn: ({ id, feedback }: { id: string; feedback?: DismissFeedback }) =>
      dismissNotification(id, feedback),
    onMutate: async ({ id }: { id: string; feedback?: DismissFeedback }) => {
      // Optimistically remove the card so the UI doesn't lag the 5s refetch.
      await qc.cancelQueries({ queryKey: ["notifications"] });
      const prev = qc.getQueryData<{ notifications: BackendNotification[] }>(["notifications"]);
      if (prev) {
        qc.setQueryData(["notifications"], {
          notifications: prev.notifications.filter((n) => n.id !== id),
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(["notifications"], ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const dismissAllMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      await Promise.all(ids.map((id) => dismissNotification(id)));
    },
    onMutate: async (ids: string[]) => {
      await qc.cancelQueries({ queryKey: ["notifications"] });
      const prev = qc.getQueryData<{ notifications: BackendNotification[] }>(["notifications"]);
      const ignore = new Set(ids);
      if (prev) {
        qc.setQueryData(["notifications"], {
          notifications: prev.notifications.filter((n) => !ignore.has(n.id)),
        });
      }
      return { prev };
    },
    onError: (_err, _ids, ctx) => {
      if (ctx?.prev) qc.setQueryData(["notifications"], ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  if (isLoading) {
    return (
      <div className="rounded-[14px] border border-border bg-card p-4">
        <Header count={null} onDismissAll={null} dismissingAll={false} />
        <div className="mt-3 text-[11px] text-tertiary">Đang tải...</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-[14px] border border-border bg-card p-4">
        <Header count={null} onDismissAll={null} dismissingAll={false} />
        <div className="mt-3 text-[11px] text-tertiary">Backend chưa khởi động hoặc lỗi.</div>
      </div>
    );
  }

  const items = data.notifications;

  return (
    <div className="rounded-[14px] border border-border bg-card p-4">
      <Header
        count={items.length}
        onDismissAll={
          items.length > 1 ? () => dismissAllMutation.mutate(items.map((n) => n.id)) : null
        }
        dismissingAll={dismissAllMutation.isPending}
      />

      {items.length === 0 ? (
        <div className="mt-3 rounded-md border border-dashed border-border bg-background/50 px-3 py-2 text-[11px] leading-relaxed text-tertiary">
          Chưa có thông báo nào. Yên tâm, AI sẽ ping khi cần.
        </div>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {items.map((n) => {
            const meta = KIND_META[n.kind];
            const Icon = meta.icon;
            const isProactive = n.kind === "proactive_suggestion";
            return (
              <li
                key={n.id}
                className={cn(
                  "group relative rounded-md border border-l-[2px] border-border bg-background/40 px-3 py-2",
                  meta.accentBorder,
                  isProactive &&
                    "border-emerald/30 bg-emerald/5 shadow-[0_0_0_1px_rgba(16,185,129,0.06)]",
                )}
              >
                <div className="flex items-start gap-2">
                  <Icon className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", meta.iconColor)} />
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        {isProactive && (
                          <span className="shrink-0 rounded border border-emerald/30 bg-emerald/10 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.08em] text-emerald">
                            Chủ động
                          </span>
                        )}
                        <span className="truncate text-[12px] font-medium text-foreground">
                          {n.title}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-tertiary">
                        {formatRelativeTime(n.created_at)}
                      </span>
                    </div>
                    <p className="text-[11px] leading-snug text-muted-foreground">{n.body}</p>
                    {isProactive && (
                      <div className="mt-1 text-[10px] leading-snug text-emerald/90">
                        Gợi ý từ AI, có thể bỏ qua bằng nút dismiss.
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    {/* Feedback-rich dismiss: tells the backend learning loop this
                        suggestion was unhelpful. Falls back to a plain dismiss if
                        the backend ignores the body. */}
                    <button
                      type="button"
                      aria-label="Đánh dấu không hữu ích và bỏ qua"
                      title="Không hữu ích"
                      onClick={() => dismissMutation.mutate({ id: n.id, feedback: "not_useful" })}
                      disabled={dismissMutation.isPending}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded text-tertiary opacity-0 transition-colors duration-200 hover:bg-amber/15 hover:text-amber group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber/50 disabled:opacity-30 [@media(hover:none)]:opacity-100"
                    >
                      <ThumbsDown className="h-3 w-3" />
                    </button>
                    {/* Plain quick-dismiss — unchanged behavior (no feedback body). */}
                    <button
                      type="button"
                      aria-label="Bỏ qua"
                      title="Bỏ qua"
                      onClick={() => dismissMutation.mutate({ id: n.id })}
                      disabled={dismissMutation.isPending}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded text-tertiary opacity-0 transition-colors duration-200 hover:bg-background hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-border disabled:opacity-30 [@media(hover:none)]:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Header({
  count,
  onDismissAll,
  dismissingAll,
}: {
  count: number | null;
  onDismissAll: (() => void) | null;
  dismissingAll: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
        <Bell className="h-3 w-3" />
        Thông báo
      </div>
      <div className="flex items-center gap-2">
        {count !== null && count > 0 && (
          <span className="font-mono text-[10px] tabular-nums text-tertiary">{count}</span>
        )}
        {onDismissAll && (
          <button
            type="button"
            onClick={onDismissAll}
            disabled={dismissingAll}
            aria-label="Đóng tất cả"
            title="Đóng tất cả"
            className={cn(
              "flex cursor-pointer items-center gap-1 rounded-md border border-border bg-background/40 px-1.5 py-0.5 text-[10px] text-muted-foreground transition-colors",
              "hover:bg-background hover:text-foreground",
              "disabled:cursor-not-allowed disabled:opacity-50",
            )}
          >
            <CheckCheck className="h-3 w-3" />
            <span>Đóng tất cả</span>
          </button>
        )}
      </div>
    </div>
  );
}
