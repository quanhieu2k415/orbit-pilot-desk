import { useState, type FormEvent } from "react";
import { CheckCircle2, Circle, Flame, Plus, X } from "lucide-react";
import {
  useHabits,
  useToggleHabit,
  useCreateHabit,
  useDeleteHabit,
  type Habit,
} from "@/lib/api";

export function HabitsCard() {
  const { data, isLoading } = useHabits();
  const toggle = useToggleHabit();
  const create = useCreateHabit();
  const del = useDeleteHabit();
  const [name, setName] = useState("");

  const habits = data?.habits ?? [];

  function add(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    create.mutate({ name: n });
    setName("");
  }

  return (
    <div className="rounded-[14px] border border-border bg-card p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[13px] font-semibold text-foreground">Thói quen hôm nay</span>
        {data && data.total > 0 && (
          <span className="text-[12px] tabular-nums text-tertiary">
            {data.done_count}/{data.total}
          </span>
        )}
      </div>

      {isLoading ? (
        <p className="text-[12px] text-tertiary">Đang tải…</p>
      ) : habits.length === 0 ? (
        <p className="text-[12px] leading-snug text-tertiary">
          Chưa có thói quen. Thêm cái đầu tiên bên dưới.
        </p>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {habits.map((h) => (
            <HabitRow
              key={h.id}
              habit={h}
              onToggle={() => toggle.mutate(h.id)}
              onDelete={() => del.mutate(h.id)}
            />
          ))}
        </ul>
      )}

      <form onSubmit={add} className="mt-2 flex items-center gap-1.5">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Thêm thói quen…"
          maxLength={40}
          aria-label="Tên thói quen mới"
          className="h-9 flex-1 rounded-lg border border-border bg-background px-2.5 text-[13px] text-foreground placeholder:text-tertiary focus:outline-none focus:ring-1 focus:ring-violet/40"
        />
        <button
          type="submit"
          disabled={!name.trim() || create.isPending}
          aria-label="Thêm thói quen"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-violet text-background transition hover:bg-violet/90 disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}

function HabitRow({
  habit,
  onToggle,
  onDelete,
}: {
  habit: Habit;
  onToggle: () => void;
  onDelete: () => void;
}) {
  return (
    <li className="flex items-center gap-2">
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={habit.done_today}
        aria-label={`${habit.done_today ? "Bỏ tick" : "Tick"} ${habit.name}`}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-tertiary transition hover:bg-card-hover md:h-9 md:w-9"
      >
        {habit.done_today ? (
          <CheckCircle2 className="h-5 w-5 text-emerald" />
        ) : (
          <Circle className="h-5 w-5" />
        )}
      </button>

      <span
        className={`flex-1 truncate text-[13px] ${
          habit.done_today ? "text-tertiary line-through" : "text-foreground"
        }`}
      >
        {habit.emoji ? `${habit.emoji} ` : ""}
        {habit.name}
      </span>

      {habit.streak > 0 && (
        <span
          className="flex items-center gap-0.5 text-[11px] tabular-nums text-amber"
          title={`Chuỗi ${habit.streak} ngày`}
        >
          <Flame className="h-3 w-3" aria-hidden="true" />
          {habit.streak}
        </span>
      )}

      <div className="hidden items-center gap-0.5 sm:flex" aria-hidden="true">
        {habit.last7.map((d, i) => (
          <span
            key={i}
            className={`h-1.5 w-1.5 rounded-full ${d ? "bg-emerald" : "bg-border"}`}
          />
        ))}
      </div>

      <button
        type="button"
        onClick={onDelete}
        aria-label={`Xóa ${habit.name}`}
        className="grid h-11 w-7 shrink-0 place-items-center text-tertiary opacity-60 transition hover:text-red hover:opacity-100 md:h-9"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </li>
  );
}
