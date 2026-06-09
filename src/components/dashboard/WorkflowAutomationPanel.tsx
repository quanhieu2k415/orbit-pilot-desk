import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bot, Loader2, Play, Plus, Power, RefreshCw, Workflow } from "lucide-react";
import {
  createWorkflowRule,
  patchWorkflowRule,
  runEnabledWorkflows,
  runWorkflowRule,
  useWorkflowStatus,
  type WorkflowRule,
} from "@/lib/api";
import { cn } from "@/lib/utils";

const DEFAULT_RULE = {
  name: "Email cần xử lý hôm nay → task",
  enabled: true,
  filter: { urgency: "today" },
  action: {
    project: "inbox",
    priority: "high" as const,
    title_template: "Email follow-up: {subject}",
    notes_template: "{summary}\n\nFrom: {from}\nAction: {action_hint}",
  },
};

export function WorkflowAutomationPanel() {
  const workflow = useWorkflowStatus();
  const qc = useQueryClient();
  const rules = workflow.data?.rules ?? [];
  const summary = workflow.data?.summary;

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["workflow-status"] });
    qc.invalidateQueries({ queryKey: ["tasks"] });
    qc.invalidateQueries({ queryKey: ["assistant-readiness"] });
  };

  const createMutation = useMutation({
    mutationFn: () => createWorkflowRule(DEFAULT_RULE),
    onSuccess: invalidate,
  });
  const runAllMutation = useMutation({
    mutationFn: () => runEnabledWorkflows(false),
    onSuccess: invalidate,
  });
  const runRuleMutation = useMutation({
    mutationFn: (id: string) => runWorkflowRule(id, false),
    onSuccess: invalidate,
  });
  const toggleMutation = useMutation({
    mutationFn: (rule: WorkflowRule) => patchWorkflowRule(rule.id, { enabled: !rule.enabled }),
    onSuccess: invalidate,
  });

  const busy =
    createMutation.isPending ||
    runAllMutation.isPending ||
    runRuleMutation.isPending ||
    toggleMutation.isPending ||
    workflow.isFetching;

  return (
    <div className="rounded-[14px] border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
            <Workflow className="h-3 w-3" />
            Workflow automation
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            {summary
              ? `${summary.rules_enabled}/${summary.rules_total} rule bật · ${
                  summary.scheduler_running ? "auto-run đang chạy" : "auto-run tắt"
                }`
              : "Đang kiểm tra automation engine"}
          </div>
        </div>
        <button
          type="button"
          aria-label="Làm mới workflow"
          title="Làm mới"
          onClick={() => workflow.refetch()}
          disabled={busy}
          className="rounded p-1 text-tertiary transition hover:bg-background hover:text-foreground disabled:opacity-40"
        >
          {workflow.isFetching ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {rules.length === 0 ? (
        <div className="mt-3 flex flex-col gap-2">
          <div className="rounded-md border border-border bg-background/35 px-2 py-1.5 text-[11px] leading-relaxed text-muted-foreground">
            Chưa có rule. Tạo rule đầu tiên xong hệ thống sẽ tự chạy mỗi{" "}
            {summary?.scheduler_interval_seconds ?? 120}s.
          </div>
          <button
            type="button"
            onClick={() => createMutation.mutate()}
            disabled={busy}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-border bg-background/50 px-3 py-2 text-[11px] text-muted-foreground transition hover:bg-background hover:text-foreground disabled:opacity-50"
          >
            {createMutation.isPending ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Plus className="h-3 w-3" />
            )}
            Tạo rule email hôm nay → task
          </button>
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-1.5 text-[10px] text-tertiary">
            <div className="rounded-md border border-border bg-background/30 px-2 py-1">
              Task tạo:{" "}
              <span className="font-mono text-muted-foreground">
                {summary?.executions_total ?? 0}
              </span>
            </div>
            <div className="rounded-md border border-border bg-background/30 px-2 py-1">
              Chu kỳ:{" "}
              <span className="font-mono text-muted-foreground">
                {summary?.scheduler_interval_seconds ?? 120}s
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => runAllMutation.mutate()}
            disabled={busy || (summary?.rules_enabled ?? 0) === 0}
            className="flex items-center justify-center gap-1.5 rounded-md border border-border bg-background/40 px-2 py-1.5 text-[11px] text-muted-foreground transition hover:bg-background hover:text-foreground disabled:opacity-40"
          >
            {runAllMutation.isPending ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Play className="h-3 w-3" />
            )}
            Chạy rule đang bật
          </button>
          <ul className="flex flex-col gap-1.5">
            {rules.slice(0, 4).map((rule) => (
              <RuleRow
                key={rule.id}
                rule={rule}
                running={runRuleMutation.isPending && runRuleMutation.variables === rule.id}
                toggling={toggleMutation.isPending && toggleMutation.variables?.id === rule.id}
                onRun={() => runRuleMutation.mutate(rule.id)}
                onToggle={() => toggleMutation.mutate(rule)}
              />
            ))}
          </ul>
        </div>
      )}

      {(createMutation.error || runAllMutation.error || runRuleMutation.error) && (
        <div className="mt-2 rounded-md border border-red/25 bg-red/10 px-2 py-1.5 text-[11px] text-red">
          {(createMutation.error || runAllMutation.error || runRuleMutation.error) instanceof Error
            ? (createMutation.error || runAllMutation.error || runRuleMutation.error)?.message
            : "Workflow lỗi."}
        </div>
      )}
    </div>
  );
}

function RuleRow({
  rule,
  running,
  toggling,
  onRun,
  onToggle,
}: {
  rule: WorkflowRule;
  running: boolean;
  toggling: boolean;
  onRun: () => void;
  onToggle: () => void;
}) {
  return (
    <li className="rounded-md border border-border bg-background/35 px-2 py-1.5">
      <div className="flex items-start gap-2">
        <Bot
          className={cn(
            "mt-0.5 h-3.5 w-3.5 shrink-0",
            rule.enabled ? "text-emerald" : "text-tertiary",
          )}
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[11px] font-medium text-foreground">{rule.name}</div>
          <div className="mt-0.5 truncate font-mono text-[10px] text-tertiary">
            {rule.filter.urgency ?? rule.filter.category ?? "all email"} → {rule.action.project}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-label="Bật tắt rule"
            title={rule.enabled ? "Tắt rule" : "Bật rule"}
            onClick={onToggle}
            disabled={toggling}
            className="rounded p-0.5 text-tertiary transition hover:bg-background hover:text-foreground disabled:opacity-40"
          >
            {toggling ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Power className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            aria-label="Chạy rule"
            title="Chạy rule"
            onClick={onRun}
            disabled={running || !rule.enabled}
            className="rounded p-0.5 text-tertiary transition hover:bg-background hover:text-foreground disabled:opacity-40"
          >
            {running ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </li>
  );
}
