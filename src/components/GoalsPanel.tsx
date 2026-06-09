import { useState } from "react";
import { Check, Loader2, PiggyBank, Plus, Trash2, X } from "lucide-react";
import {
  useContributeGoal,
  useCreateGoal,
  useDeleteGoal,
  useGoals,
  type GoalRow,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const QUICK_CONTRIB: { label: string; delta: number }[] = [
  { label: "+100k", delta: 100_000 },
  { label: "+500k", delta: 500_000 },
  { label: "+1M", delta: 1_000_000 },
];

function formatVnd(n: number): string {
  return n.toLocaleString("vi-VN") + " ₫";
}

function deadlineLabel(days: number | null, deadline: string | null): string | null {
  if (!deadline) return null;
  if (days === null) return deadline;
  if (days < 0) return `Quá hạn ${-days} ngày`;
  if (days === 0) return "Hết hạn hôm nay";
  if (days < 30) return `Còn ${days} ngày`;
  if (days < 365) return `Còn ~${Math.round(days / 30)} tháng`;
  return `Còn ~${(days / 365).toFixed(1)} năm`;
}

function deadlineColor(days: number | null): string {
  if (days === null) return "text-tertiary";
  if (days < 0) return "text-rose-400";
  if (days < 14) return "text-amber-400";
  return "text-tertiary";
}

function progressColor(pct: number, days: number | null): string {
  if (pct >= 1) return "bg-emerald-500";
  if (days !== null && days < 0 && pct < 1) return "bg-rose-500";
  if (pct >= 0.75) return "bg-emerald-500";
  if (pct >= 0.4) return "bg-amber-500";
  return "bg-violet-500";
}

function GoalCard({ goal }: { goal: GoalRow }) {
  const contribute = useContributeGoal();
  const del = useDeleteGoal();
  const [customOpen, setCustomOpen] = useState(false);
  const [draft, setDraft] = useState("");

  const submitCustom = () => {
    const n = Number(draft.replace(/[^\d-]/g, ""));
    if (!n) return;
    contribute.mutate(
      { id: goal.id, delta: n },
      {
        onSuccess: () => {
          setDraft("");
          setCustomOpen(false);
        },
      },
    );
  };

  const pct = Math.min(Math.max(goal.pct, 0), 1);
  const dLabel = deadlineLabel(goal.days_until_deadline, goal.deadline);
  const dColor = deadlineColor(goal.days_until_deadline);
  const barColor = progressColor(goal.pct, goal.days_until_deadline);
  const done = goal.pct >= 1;

  return (
    <div className="flex flex-col gap-2 rounded-md border border-border bg-background/40 px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[12px] font-medium text-foreground" title={goal.name}>
              {goal.name}
            </span>
            {done && (
              <span className="rounded bg-emerald-400/15 px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-emerald-300">
                Hoàn thành
              </span>
            )}
          </div>
          {dLabel && (
            <span className={cn("text-[10px] font-medium tabular-nums", dColor)}>{dLabel}</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            if (confirm(`Xoá goal "${goal.name}"?`)) {
              del.mutate(goal.id);
            }
          }}
          disabled={del.isPending}
          className="cursor-pointer rounded p-1 text-tertiary transition-colors hover:bg-foreground/[0.04] hover:text-rose-400 disabled:cursor-not-allowed disabled:opacity-50"
          title="Xoá goal"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/[0.06]">
        <div
          className={cn("h-full transition-all duration-300", barColor)}
          style={{ width: `${pct * 100}%` }}
        />
      </div>

      <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-tertiary">
        <span>
          <span className="font-semibold text-foreground">{formatVnd(goal.current_amount)}</span>
          <span> / {formatVnd(goal.target_amount)}</span>
        </span>
        <span className={cn("font-semibold", done ? "text-emerald-400" : "text-foreground")}>
          {Math.round(goal.pct * 100)}%
        </span>
      </div>

      {!done && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {QUICK_CONTRIB.map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => contribute.mutate({ id: goal.id, delta: q.delta })}
              disabled={contribute.isPending}
              className="cursor-pointer rounded border border-border bg-background/60 px-2 py-1 text-[10px] font-medium tabular-nums text-foreground transition-colors hover:bg-emerald-400/10 hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {q.label}
            </button>
          ))}
          {!customOpen ? (
            <button
              type="button"
              onClick={() => setCustomOpen(true)}
              className="cursor-pointer rounded border border-dashed border-border px-2 py-1 text-[10px] text-tertiary transition-colors hover:bg-foreground/[0.04] hover:text-foreground"
            >
              Khác…
            </button>
          ) : (
            <>
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") submitCustom();
                  if (e.key === "Escape") {
                    setCustomOpen(false);
                    setDraft("");
                  }
                }}
                placeholder="vd 250000 (âm để rút)"
                className="h-7 w-36 text-[11px]"
                autoFocus
                inputMode="numeric"
              />
              <button
                type="button"
                onClick={submitCustom}
                disabled={contribute.isPending || !draft}
                className="cursor-pointer rounded p-1 text-emerald-400 transition-colors hover:bg-emerald-400/10 disabled:cursor-not-allowed disabled:opacity-50"
                title="Ghi nhận"
              >
                {contribute.isPending ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Check className="h-3 w-3" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCustomOpen(false);
                  setDraft("");
                }}
                className="cursor-pointer rounded p-1 text-tertiary transition-colors hover:bg-foreground/[0.04] hover:text-foreground"
                title="Huỷ"
              >
                <X className="h-3 w-3" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function AddGoalForm() {
  const create = useCreateGoal();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [deadline, setDeadline] = useState("");

  const submit = () => {
    const n = name.trim();
    const t = Number(target.replace(/[^\d]/g, ""));
    if (!n || !t || t <= 0) return;
    create.mutate(
      {
        name: n,
        target_amount: t,
        deadline: deadline ? deadline : null,
      },
      {
        onSuccess: () => {
          setName("");
          setTarget("");
          setDeadline("");
          setOpen(false);
        },
      },
    );
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-dashed border-border bg-background/30 px-3 py-2 text-[11px] text-tertiary transition-colors hover:border-foreground/30 hover:bg-background/50 hover:text-foreground"
      >
        <Plus className="h-3 w-3" />
        Thêm mục tiêu mới
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-dashed border-border bg-background/30 px-3 py-2">
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Tên mục tiêu (vd MacBook M5)"
        className="h-7 text-[11px]"
        autoFocus
      />
      <div className="flex items-center gap-2">
        <Input
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          placeholder="Mục tiêu (VND)"
          className="h-7 flex-1 text-[11px]"
          inputMode="numeric"
        />
        <Input
          type="date"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
          placeholder="Deadline"
          className="h-7 flex-1 text-[11px]"
        />
      </div>
      <div className="flex items-center justify-end gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setOpen(false);
            setName("");
            setTarget("");
            setDeadline("");
          }}
          className="h-7 cursor-pointer"
        >
          Huỷ
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={submit}
          disabled={!name.trim() || !target || create.isPending}
          className="h-7 cursor-pointer"
        >
          {create.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : "Tạo"}
        </Button>
      </div>
    </div>
  );
}

export function GoalsPanel() {
  const { data, isLoading, error } = useGoals();
  const goals = data?.goals ?? [];

  const totalTarget = goals.reduce((s, g) => s + g.target_amount, 0);
  const totalCurrent = goals.reduce((s, g) => s + g.current_amount, 0);
  const overallPct = totalTarget > 0 ? totalCurrent / totalTarget : 0;

  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-card p-4">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PiggyBank className="h-4 w-4 text-violet-400" />
          <h3 className="text-[13px] font-semibold text-foreground">Mục tiêu tiết kiệm</h3>
        </div>
        {goals.length > 0 && (
          <span className="font-mono text-[11px] tabular-nums text-tertiary">
            {Math.round(overallPct * 100)}% · {goals.length} goal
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
          <Loader2 className="mr-2 h-3 w-3 animate-spin" /> Đang tải…
        </div>
      ) : goals.length === 0 ? (
        <p className="rounded-md border border-dashed border-border bg-background/30 px-3 py-3 text-[11px] leading-relaxed text-tertiary">
          Chưa có mục tiêu nào. Đặt mục tiêu đầu tiên — quỹ khẩn cấp, MacBook, du lịch…
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {goals.map((g) => (
            <GoalCard key={g.id} goal={g} />
          ))}
        </div>
      )}

      <AddGoalForm />
    </div>
  );
}
