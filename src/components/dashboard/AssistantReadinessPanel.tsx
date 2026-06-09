import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bell,
  Brain,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  HeartPulse,
  ListTodo,
  Loader2,
  RefreshCw,
  Server,
} from "lucide-react";
import {
  AGENT_ACTIONS_STORAGE_KEY,
  useAssistantReadiness,
  useNotifications,
  usePersonalContext,
  useSystemStatus,
  useTasks,
  type StoredAgentActionSummary,
} from "@/lib/api";
import { cn } from "@/lib/utils";

const AGENT_ACTIONS_CHANGED_EVENT = "buddy-agent-actions-changed";

type CheckTone = "good" | "warn" | "bad" | "loading";

interface ReadinessCheck {
  id: string;
  label: string;
  detail: string;
  points: number;
  max: number;
  tone: CheckTone;
  icon: typeof CheckCircle2;
}

function loadPendingActions(): StoredAgentActionSummary[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(AGENT_ACTIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is StoredAgentActionSummary =>
      Boolean(
        item &&
        typeof item === "object" &&
        "action_id" in item &&
        "tool_name" in item &&
        (item as StoredAgentActionSummary).requires_approval,
      ),
    );
  } catch {
    return [];
  }
}

function formatAge(hours: number | null | undefined): string {
  if (typeof hours !== "number" || !Number.isFinite(hours)) return "không rõ tuổi dữ liệu";
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}p`;
  if (hours < 24) return `${Math.round(hours)}h`;
  return `${Math.round(hours / 24)}d`;
}

function toneFor(points: number, max: number, loading = false): CheckTone {
  if (loading) return "loading";
  if (points >= max) return "good";
  if (points > 0) return "warn";
  return "bad";
}

function statusText(score: number): string {
  if (score >= 85) return "Sẵn sàng cao";
  if (score >= 65) return "Dùng được";
  if (score >= 40) return "Thiếu tín hiệu";
  return "Cần kiểm tra";
}

function pointsForStatus(status: "pass" | "warn" | "fail", weight: number): number {
  if (status === "pass") return weight;
  if (status === "warn") return Math.floor(weight / 2);
  return 0;
}

function toneForStatus(status: "pass" | "warn" | "fail"): CheckTone {
  if (status === "pass") return "good";
  if (status === "warn") return "warn";
  return "bad";
}

function iconForCheck(id: string): typeof CheckCircle2 {
  if (id === "backend") return Server;
  if (id === "health") return HeartPulse;
  if (id === "calendar") return CalendarClock;
  if (id === "tasks") return ListTodo;
  if (id === "personal_context") return Brain;
  if (id === "notifications") return Bell;
  if (id === "automation") return ClipboardCheck;
  return CheckCircle2;
}

export function AssistantReadinessPanel() {
  const readiness = useAssistantReadiness();
  const system = useSystemStatus();
  const tasks = useTasks();
  const context = usePersonalContext();
  const notifications = useNotifications();
  const [pendingActions, setPendingActions] = useState<StoredAgentActionSummary[]>([]);

  useEffect(() => {
    const refresh = () => setPendingActions(loadPendingActions());
    refresh();
    const interval = window.setInterval(refresh, 4000);
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener(AGENT_ACTIONS_CHANGED_EVENT, refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(AGENT_ACTIONS_CHANGED_EVENT, refresh);
    };
  }, []);

  const checks = useMemo<ReadinessCheck[]>(() => {
    if (readiness.data?.available) {
      const backendChecks = readiness.data.data.checks.map((check) => ({
        id: check.id,
        label: check.label,
        detail: check.detail,
        points: pointsForStatus(check.status, check.weight),
        max: check.weight,
        tone: toneForStatus(check.status),
        icon: iconForCheck(check.id),
      }));
      const approvalPoints =
        pendingActions.length === 0
          ? 10
          : pendingActions.length <= 2
            ? 6
            : pendingActions.length <= 5
              ? 3
              : 0;
      return [
        ...backendChecks,
        {
          id: "approvals",
          label: "Pending approvals",
          detail:
            pendingActions.length === 0
              ? "không chờ duyệt"
              : `${pendingActions.length} action cần duyệt`,
          points: approvalPoints,
          max: 10,
          tone: toneFor(approvalPoints, 10),
          icon: ClipboardCheck,
        },
      ];
    }

    const systemData = system.data?.available ? system.data.data : null;
    const backendOk = Boolean(systemData?.backend === "ok");
    const health = systemData?.health;
    const scheduleCache = systemData?.calendar.schedule_cache;
    const taskResult = tasks.data;
    const contextResult = context.data;
    const notificationCount = notifications.data?.notifications.length ?? 0;

    const backendPoints = backendOk ? 20 : 0;
    const healthPoints = health?.fresh ? 20 : health?.available ? 10 : 0;
    const calendarPoints = scheduleCache?.fresh
      ? 15
      : scheduleCache?.available || scheduleCache?.refresh_in_flight
        ? 8
        : 0;
    const tasksPoints = taskResult?.available ? 15 : tasks.isLoading ? 0 : 0;
    const contextPoints = contextResult?.available ? 10 : context.isLoading ? 0 : 0;
    const notificationsPoints = notifications.data
      ? 10
      : notifications.isLoading
        ? 0
        : notifications.error
          ? 0
          : 0;
    const approvalPoints =
      pendingActions.length === 0
        ? 10
        : pendingActions.length <= 2
          ? 6
          : pendingActions.length <= 5
            ? 3
            : 0;

    return [
      {
        id: "backend",
        label: "Backend",
        detail: backendOk
          ? `online ${systemData?.timestamp ? systemData.timestamp.slice(11, 19) : ""}`.trim()
          : system.data && !system.data.available
            ? system.data.message
            : "đang kiểm tra",
        points: backendPoints,
        max: 20,
        tone: toneFor(backendPoints, 20, system.isLoading),
        icon: Server,
      },
      {
        id: "health",
        label: "Health freshness",
        detail: health?.fresh
          ? `fresh, ${formatAge(health.age_hours)}`
          : health?.available
            ? `stale, ${formatAge(health.age_hours)}`
            : (health?.message ?? health?.error ?? "chưa có export"),
        points: healthPoints,
        max: 20,
        tone: toneFor(healthPoints, 20, system.isLoading),
        icon: HeartPulse,
      },
      {
        id: "calendar",
        label: "Calendar cache",
        detail: scheduleCache?.fresh
          ? `${scheduleCache.entries} block cached`
          : scheduleCache?.refresh_in_flight
            ? "đang refresh cache"
            : scheduleCache?.available
              ? `${scheduleCache.entries} block stale`
              : "chưa có cache hôm nay",
        points: calendarPoints,
        max: 15,
        tone: toneFor(calendarPoints, 15, system.isLoading),
        icon: CalendarClock,
      },
      {
        id: "tasks",
        label: "Tasks API",
        detail: taskResult?.available
          ? (taskResult.summary ?? `${taskResult.tasks.length} task`)
          : (taskResult?.message ?? "đang kiểm tra"),
        points: tasksPoints,
        max: 15,
        tone: toneFor(tasksPoints, 15, tasks.isLoading),
        icon: ListTodo,
      },
      {
        id: "context",
        label: "Personal context",
        detail: contextResult?.available
          ? "context pack sẵn sàng"
          : (contextResult?.message ?? "đang kiểm tra"),
        points: contextPoints,
        max: 10,
        tone: toneFor(contextPoints, 10, context.isLoading),
        icon: Brain,
      },
      {
        id: "notifications",
        label: "Notifications",
        detail: notifications.data
          ? `${notificationCount} active`
          : notifications.error
            ? "notification API lỗi"
            : "đang kiểm tra",
        points: notificationsPoints,
        max: 10,
        tone: toneFor(notificationsPoints, 10, notifications.isLoading),
        icon: Bell,
      },
      {
        id: "approvals",
        label: "Pending approvals",
        detail:
          pendingActions.length === 0
            ? "không chờ duyệt"
            : `${pendingActions.length} action cần duyệt`,
        points: approvalPoints,
        max: 10,
        tone: toneFor(approvalPoints, 10),
        icon: ClipboardCheck,
      },
    ];
  }, [
    context.data,
    context.isLoading,
    notifications.data,
    notifications.error,
    notifications.isLoading,
    pendingActions.length,
    readiness.data,
    system.data,
    system.isLoading,
    tasks.data,
    tasks.isLoading,
  ]);

  const pendingPenalty =
    pendingActions.length === 0
      ? 0
      : pendingActions.length <= 2
        ? 3
        : pendingActions.length <= 5
          ? 6
          : 10;
  const score = readiness.data?.available
    ? Math.max(0, readiness.data.data.score - pendingPenalty)
    : Math.round(checks.reduce((total, check) => total + check.points, 0));
  const activeIssues = checks.filter((check) => check.points < check.max).length;
  const loading =
    readiness.isFetching ||
    system.isFetching ||
    tasks.isFetching ||
    context.isFetching ||
    notifications.isFetching;

  return (
    <div className="rounded-[14px] border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
            <Brain className="h-3 w-3" />
            Assistant readiness
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-[30px] font-semibold leading-none tabular-nums text-foreground">
              {score}%
            </span>
            <span className="text-[11px] text-muted-foreground">{statusText(score)}</span>
          </div>
        </div>
        <button
          type="button"
          aria-label="Refresh assistant readiness"
          title="Làm mới readiness"
          onClick={() => {
            system.refetch();
            readiness.refetch();
            tasks.refetch();
            context.refetch();
            notifications.refetch();
            setPendingActions(loadPendingActions());
          }}
          disabled={loading}
          className="rounded p-1 text-tertiary transition hover:bg-background hover:text-foreground disabled:opacity-40"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-background">
        <div
          className={cn(
            "h-full rounded-full transition-all",
            score >= 85
              ? "bg-emerald"
              : score >= 65
                ? "bg-sky-400"
                : score >= 40
                  ? "bg-amber"
                  : "bg-red",
          )}
          style={{ width: `${score}%` }}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-1.5">
        {checks.map((check) => (
          <ReadinessCheckItem key={check.id} check={check} />
        ))}
      </div>

      <div className="mt-3 flex items-center gap-1.5 rounded-md border border-border bg-background/35 px-2 py-1.5 text-[10px] text-tertiary">
        {activeIssues === 0 ? (
          <CheckCircle2 className="h-3 w-3 text-emerald" />
        ) : (
          <AlertCircle className="h-3 w-3 text-amber" />
        )}
        <span>
          {activeIssues === 0
            ? "Đủ tín hiệu để assistant đọc/nghĩ/hành động."
            : `${activeIssues} check đang làm giảm độ sẵn sàng.`}
        </span>
      </div>
    </div>
  );
}

function ReadinessCheckItem({ check }: { check: ReadinessCheck }) {
  const Icon = check.icon;
  return (
    <div className="min-w-0 rounded-md border border-border bg-background/35 px-2 py-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Icon
            className={cn(
              "h-3 w-3 shrink-0",
              check.tone === "good" && "text-emerald",
              check.tone === "warn" && "text-amber",
              check.tone === "bad" && "text-red",
              check.tone === "loading" && "text-tertiary",
            )}
          />
          <span className="truncate text-[10px] font-medium text-foreground">{check.label}</span>
        </div>
        <span className="shrink-0 font-mono text-[10px] tabular-nums text-tertiary">
          {check.points}/{check.max}
        </span>
      </div>
      <div className="mt-1 truncate text-[10px] text-tertiary" title={check.detail}>
        {check.detail}
      </div>
    </div>
  );
}
