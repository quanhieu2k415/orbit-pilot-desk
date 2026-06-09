import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ClipboardCheck,
  Loader2,
  Play,
  ShieldAlert,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  AGENT_ACTIONS_STORAGE_KEY,
  executeAgentAction,
  type StoredAgentActionSummary,
} from "@/lib/api";
import { cn } from "@/lib/utils";

const TOOL_LABEL: Record<string, string> = {
  save_memory: "Lưu memory",
  create_task: "Tạo task",
  create_reminder: "Tạo reminder",
  capture_note: "Ghi note",
  cal_create_event: "Tạo lịch",
  cal_update_event: "Sửa lịch",
  cal_delete_event: "Xoá lịch",
  journal_log: "Ghi journal",
};
const AGENT_ACTIONS_CHANGED_EVENT = "buddy-agent-actions-changed";

function loadActions(): StoredAgentActionSummary[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(AGENT_ACTIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is StoredAgentActionSummary =>
      Boolean(item && typeof item === "object" && "action_id" in item && "tool_name" in item),
    );
  } catch {
    return [];
  }
}

function saveActions(actions: StoredAgentActionSummary[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(AGENT_ACTIONS_STORAGE_KEY, JSON.stringify(actions));
  window.dispatchEvent(new Event(AGENT_ACTIONS_CHANGED_EVENT));
}

function riskClass(risk: string) {
  switch (risk) {
    case "destructive":
      return "border-red/30 bg-red/10 text-red";
    case "high":
      return "border-amber/30 bg-amber/10 text-amber";
    case "moderate":
      return "border-blue/30 bg-blue/10 text-blue";
    default:
      return "border-emerald/30 bg-emerald/10 text-emerald";
  }
}

function payloadText(payload: Record<string, unknown> | undefined, key: string) {
  const value = payload?.[key];
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function buildPayloadRows(action: StoredAgentActionSummary) {
  const payload = action.payload;
  const rows: Array<{ label: string; value: string }> = [];
  const add = (label: string, value: string) => {
    if (value) rows.push({ label, value });
  };

  add("Title", payloadText(payload, "title") || payloadText(payload, "text"));

  const start =
    payloadText(payload, "start") ||
    payloadText(payload, "due") ||
    payloadText(payload, "due_date");
  const end = payloadText(payload, "end");
  add("Time", end ? `${start} → ${end}` : start);

  add("Calendar", payloadText(payload, "calendar") || payloadText(payload, "list_name"));

  if (action.tool_name === "create_task") {
    add("Project", payloadText(payload, "project"));
    add("Priority", payloadText(payload, "priority"));
  }

  return rows;
}

const INVALIDATE_KEYS = [
  "tasks",
  "memories",
  "today",
  "last7",
  "calendars",
  "episodes-summary",
  "notifications",
  "personal-context",
  "workflow-status",
  "assistant-readiness",
];

export function ActionReviewPanel() {
  const [actions, setActions] = useState<StoredAgentActionSummary[]>([]);
  const [mounted, setMounted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bulkRunning, setBulkRunning] = useState(false);
  const queryClient = useQueryClient();
  const pending = useMemo(() => actions.filter((action) => action.requires_approval), [actions]);

  const dismissAction = (id: string) => {
    const next = actions.filter((action) => action.action_id !== id);
    setActions(next);
    saveActions(next);
  };

  const invalidateAfterAction = () => {
    for (const key of INVALIDATE_KEYS) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  };

  const executeMutation = useMutation({
    mutationFn: (action: StoredAgentActionSummary) => executeAgentAction(action),
    onSuccess: (_result, action) => {
      dismissAction(action.action_id);
      setError(null);
      invalidateAfterAction();
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Không execute được action.");
    },
  });

  const approveAll = async () => {
    if (bulkRunning || pending.length === 0) return;
    setBulkRunning(true);
    setError(null);
    let remaining = actions;
    const failures: string[] = [];
    // Sequential, not parallel: calendar writes hit the same OAuth + Google API
    // and we want deterministic ordering; a failure shouldn't abort the rest.
    for (const action of pending) {
      try {
        await executeAgentAction(action);
        remaining = remaining.filter((a) => a.action_id !== action.action_id);
        setActions(remaining);
        saveActions(remaining);
      } catch {
        failures.push(TOOL_LABEL[action.tool_name] ?? action.tool_name);
      }
    }
    invalidateAfterAction();
    if (failures.length) setError(`Lỗi khi chạy: ${failures.join(", ")}. Thử lại từng cái.`);
    setBulkRunning(false);
  };

  useEffect(() => {
    setMounted(true);
    setActions(loadActions());
    // Event-driven instead of polling: same-tab writes dispatch
    // AGENT_ACTIONS_CHANGED_EVENT, cross-tab writes fire `storage`, and a
    // window refocus re-syncs. This replaces the old 4s setInterval poll.
    const refresh = () => setActions(loadActions());
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener(AGENT_ACTIONS_CHANGED_EVENT, refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(AGENT_ACTIONS_CHANGED_EVENT, refresh);
    };
  }, []);

  const clearAll = () => {
    const next = actions.filter((action) => !action.requires_approval);
    setActions(next);
    saveActions(next);
  };

  return (
    <div className="rounded-[14px] border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
          <ClipboardCheck className="h-3 w-3" />
          Duyệt hành động
        </div>
        {pending.length > 0 && (
          <div className="flex items-center gap-1.5">
            {pending.length > 1 && (
              <button
                type="button"
                onClick={approveAll}
                disabled={bulkRunning || executeMutation.isPending}
                className="flex items-center gap-1 rounded-md bg-emerald px-2 py-0.5 text-[10px] font-medium text-background transition hover:bg-emerald/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {bulkRunning ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Play className="h-3 w-3" />
                )}
                Duyệt tất cả ({pending.length})
              </button>
            )}
            <button
              type="button"
              onClick={clearAll}
              disabled={bulkRunning}
              className="flex items-center gap-1 rounded-md border border-border bg-background/40 px-1.5 py-0.5 text-[10px] text-muted-foreground transition hover:bg-background hover:text-foreground disabled:opacity-40"
            >
              <Trash2 className="h-3 w-3" />
              Dọn
            </button>
          </div>
        )}
      </div>

      <div className="mt-3 flex items-start gap-2 rounded-md border border-amber/20 bg-amber/5 px-3 py-2 text-[11px] leading-snug text-amber">
        <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0" />
        <span>Chỉ bấm duyệt khi payload đúng. Calendar delete là destructive.</span>
      </div>
      {error && (
        <div className="mt-2 rounded-md border border-red/25 bg-red/10 px-2 py-1.5 text-[11px] text-red">
          {error}
        </div>
      )}

      {pending.length === 0 ? (
        <div className="mt-3 rounded-md border border-dashed border-border bg-background/50 px-3 py-2 text-[11px] leading-relaxed text-tertiary">
          {mounted
            ? "Chưa có action proposal đang chờ. Khi chat tạo draft hành động, nó sẽ hiện ở đây."
            : "Đang kiểm tra action proposal..."}
        </div>
      ) : (
        <ul className="bp-scroll mt-3 flex max-h-[220px] flex-col gap-1.5 overflow-y-auto pr-1">
          {pending.slice(0, 6).map((action) => (
            <li
              key={action.action_id}
              className="rounded-md border border-border bg-background/35 px-2 py-1.5"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] font-medium text-foreground">
                      {TOOL_LABEL[action.tool_name] ?? action.tool_name}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px]",
                        riskClass(action.risk_tier),
                      )}
                    >
                      {action.risk_tier}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                    {action.reason}
                  </p>
                  {buildPayloadRows(action).length > 0 && (
                    <dl className="mt-2 grid gap-1 rounded border border-border/70 bg-card/50 p-2 text-[10px] leading-snug">
                      {buildPayloadRows(action).map((row) => (
                        <div key={row.label} className="grid grid-cols-[48px_minmax(0,1fr)] gap-2">
                          <dt className="text-tertiary">{row.label}</dt>
                          <dd className="truncate text-foreground" title={row.value}>
                            {row.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {action.payload_fields.length > 0 && (
                    <div className="mt-1 truncate text-[10px] text-tertiary">
                      Payload: {action.payload_fields.join(", ")}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-stretch gap-1">
                  <button
                    type="button"
                    aria-label="Duyệt và thực thi"
                    title="Duyệt và thực thi"
                    onClick={() => executeMutation.mutate(action)}
                    disabled={executeMutation.isPending || bulkRunning || !action.payload}
                    className="inline-flex items-center justify-center gap-1 rounded-md bg-emerald px-2 py-1 text-[10px] font-medium text-background transition hover:bg-emerald/90 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {executeMutation.isPending &&
                    executeMutation.variables?.action_id === action.action_id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    Duyệt / Chạy
                  </button>
                  <button
                    type="button"
                    aria-label="Bỏ qua action proposal"
                    title="Bỏ qua, không chạy action"
                    onClick={() => dismissAction(action.action_id)}
                    className="inline-flex items-center justify-center gap-1 rounded-md border border-border bg-background/50 px-2 py-1 text-[10px] font-medium text-tertiary transition hover:bg-background hover:text-foreground"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Bỏ qua
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
