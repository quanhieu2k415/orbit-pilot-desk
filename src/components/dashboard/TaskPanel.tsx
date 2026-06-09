import { FormEvent, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, ListTodo, Loader2, Plus, RefreshCw } from "lucide-react";
import { useCompleteTask, useCreateTask, useTasks, type BackendTask } from "@/lib/api";
import { cn } from "@/lib/utils";

function taskTitle(task: BackendTask): string {
  if (typeof task.title === "string" && task.title.trim()) return task.title.trim();
  return "Task không có tiêu đề";
}

function statusTone(status?: string | null): string {
  if (status === "done") return "text-emerald";
  if (status === "in_progress") return "text-amber";
  if (status === "blocked") return "text-red";
  return "text-muted-foreground";
}

export function TaskPanel() {
  const tasksQuery = useTasks();
  const createMutation = useCreateTask();
  const completeMutation = useCompleteTask();
  const [title, setTitle] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);

  const result = tasksQuery.data;
  const tasks = useMemo(() => (result?.available ? result.tasks : []), [result]);
  const openTasks = useMemo(() => tasks.filter((task) => task.status !== "done"), [tasks]);
  const doneCount = tasks.length - openTasks.length;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    setCreateError(null);
    createMutation.mutate(clean, {
      onSuccess: () => setTitle(""),
      onError: (err) => {
        setCreateError(
          err instanceof Error && err.message.includes("404")
            ? "Backend chưa hỗ trợ tạo task."
            : "Không tạo được task.",
        );
      },
    });
  };

  return (
    <div className="rounded-[14px] border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
          <ListTodo className="h-3 w-3" />
          Tasks
        </div>
        <button
          type="button"
          aria-label="Làm mới tasks"
          title="Làm mới"
          onClick={() => tasksQuery.refetch()}
          disabled={tasksQuery.isFetching}
          className="rounded p-1 text-tertiary transition hover:bg-background hover:text-foreground disabled:opacity-40"
        >
          <RefreshCw className={cn("h-3 w-3", tasksQuery.isFetching && "animate-spin")} />
        </button>
      </div>

      {result?.available && (
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Stat label="Mở" value={openTasks.length} tone="text-foreground" />
          <Stat label="Xong" value={doneCount} tone="text-emerald" />
          <Stat label="Tổng" value={tasks.length} tone="text-muted-foreground" />
        </div>
      )}

      {result?.available && result.summary && (
        <p className="mt-3 rounded-md border border-border bg-background/40 px-3 py-2 text-[11px] leading-snug text-muted-foreground">
          {result.summary}
        </p>
      )}

      {tasksQuery.isLoading ? (
        <div className="mt-3 flex items-center gap-2 text-[11px] text-tertiary">
          <Loader2 className="h-3 w-3 animate-spin" />
          Đang tải task...
        </div>
      ) : !result?.available ? (
        <div className="mt-3 flex items-start gap-2 rounded-md border border-dashed border-border bg-background/50 px-3 py-2 text-[11px] leading-relaxed text-tertiary">
          <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
          <span>
            {result?.status === 404
              ? "Task API chưa có. Panel đang chờ /api/tasks."
              : (result?.message ?? "Task API chưa sẵn sàng.")}
          </span>
        </div>
      ) : openTasks.length === 0 ? (
        <div className="mt-3 rounded-md border border-dashed border-border bg-background/50 px-3 py-2 text-[11px] leading-relaxed text-tertiary">
          Không có task mở.
        </div>
      ) : (
        <ul className="bp-scroll mt-3 flex max-h-[190px] flex-col gap-1.5 overflow-y-auto pr-1">
          {openTasks.slice(0, 6).map((task) => (
            <li
              key={task.id}
              className="rounded-md border border-border bg-background/35 px-2 py-1.5"
            >
              <div className="flex items-start gap-2">
                <button
                  type="button"
                  onClick={() => completeMutation.mutate(String(task.id))}
                  disabled={completeMutation.isPending}
                  title="Đánh dấu hoàn thành"
                  aria-label={`Đánh dấu hoàn thành: ${taskTitle(task)}`}
                  className="group/done mt-0.5 inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded transition-colors hover:bg-emerald/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CheckCircle2
                    className={cn(
                      "h-3.5 w-3.5 transition-colors group-hover/done:text-emerald",
                      statusTone(task.status),
                    )}
                  />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="line-clamp-2 text-[11px] leading-snug text-foreground">
                    {taskTitle(task)}
                  </div>
                  {task.status && (
                    <div className="mt-0.5 font-mono text-[10px] text-tertiary">{task.status}</div>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form
        onSubmit={onSubmit}
        className="mt-3 flex items-center gap-1.5 border-t border-border pt-3"
      >
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Thêm task nhanh"
          className="min-w-0 flex-1 rounded-md border border-border bg-background/40 px-2 py-1.5 text-[11px] text-foreground outline-none placeholder:text-tertiary focus:border-border-strong"
        />
        <button
          type="submit"
          aria-label="Thêm task"
          disabled={!title.trim() || createMutation.isPending}
          className="rounded-md border border-border bg-background/50 p-1.5 text-muted-foreground transition hover:bg-background hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
        >
          {createMutation.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
        </button>
      </form>
      {createError && <div className="mt-2 text-[10px] text-amber">{createError}</div>}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-md border border-border bg-background/35 px-2 py-1.5">
      <div className="text-[10px] text-tertiary">{label}</div>
      <div className={cn("font-mono text-[13px] tabular-nums", tone)}>{value}</div>
    </div>
  );
}
