import { useState } from "react";
import { Check, Dumbbell, Loader2, RotateCw } from "lucide-react";
import { useTodaySession, useLogStrength, type ProgramExercise } from "@/lib/api";

/** First integer in a scheme like "3-4" / "8-12" → number, else fallback. */
function firstInt(s: string, fallback: number): number {
  const m = s.match(/\d+/);
  return m ? parseInt(m[0], 10) : fallback;
}

type RowState = { sets: string; reps: string; weight: string; done: boolean };

function ExerciseLogRow({ exercise }: { exercise: ProgramExercise }) {
  const log = useLogStrength();
  const [state, setState] = useState<RowState>({
    sets: String(firstInt(exercise.sets, 3)),
    reps: String(firstInt(exercise.reps, 8)),
    weight: "",
    done: false,
  });

  const set = (k: keyof RowState, v: string) => setState((p) => ({ ...p, [k]: v }));

  const canLog = state.weight.trim() !== "" && Number.isFinite(Number(state.weight));

  const handleLog = () => {
    const setCount = Math.max(1, firstInt(state.sets, 3));
    const reps = Math.max(1, firstInt(state.reps, 8));
    const weight = Number(state.weight);
    log.mutate(
      {
        exercise: exercise.name,
        sets: Array.from({ length: setCount }, () => ({ reps, weight })),
        notes: "từ lịch",
      },
      { onSuccess: () => setState((p) => ({ ...p, done: true })) },
    );
  };

  return (
    <li className="flex flex-col gap-1.5 border-t border-border/60 py-2 first:border-t-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-medium leading-snug text-foreground">
          {exercise.name}
        </span>
        <span className="shrink-0 text-[10px] uppercase tracking-wide text-tertiary">
          mục tiêu {exercise.sets}×{exercise.reps}
        </span>
      </div>
      {state.done ? (
        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-400">
          <Check className="h-3.5 w-3.5" /> Đã log
        </span>
      ) : (
        <div className="flex items-center gap-1.5">
          <input
            aria-label="sets"
            value={state.sets}
            onChange={(e) => set("sets", e.target.value)}
            inputMode="numeric"
            className="h-7 w-9 rounded border border-border bg-background px-1 text-center text-[12px] text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-emerald/50"
          />
          <span className="text-[11px] text-tertiary">×</span>
          <input
            aria-label="reps"
            value={state.reps}
            onChange={(e) => set("reps", e.target.value)}
            inputMode="numeric"
            className="h-7 w-9 rounded border border-border bg-background px-1 text-center text-[12px] text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-emerald/50"
          />
          <span className="text-[11px] text-tertiary">@</span>
          <input
            aria-label="kg"
            value={state.weight}
            onChange={(e) => set("weight", e.target.value)}
            inputMode="decimal"
            placeholder="kg"
            className="h-7 w-14 rounded border border-border bg-background px-2 text-[12px] text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-emerald/50"
          />
          <button
            type="button"
            onClick={handleLog}
            disabled={!canLog || log.isPending}
            className="ml-auto inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-emerald/40 bg-emerald/15 px-2.5 text-[11px] font-semibold text-emerald transition-colors hover:bg-emerald/25 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald/50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {log.isPending ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Check className="h-3 w-3" />
            )}
            Log
          </button>
        </div>
      )}
    </li>
  );
}

export function TodaySessionCard() {
  const { data, isLoading } = useTodaySession();
  const session = data?.session ?? null;

  return (
    <section
      aria-labelledby="today-session-heading"
      className="bp-fade-up relative overflow-hidden rounded-[16px] border border-emerald/25 bg-gradient-to-br from-emerald/[0.06] via-card to-card p-5"
    >
      <div
        id="today-session-heading"
        className="mb-3 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.10em] text-tertiary"
      >
        <Dumbbell className="h-3.5 w-3.5 text-emerald" aria-hidden="true" />
        Buổi hôm nay
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-3 text-[13px] text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-emerald" /> Đang tải…
        </div>
      ) : !data || !session ? (
        <p className="py-1 text-[13px] text-muted-foreground">
          {data?.note || "Chưa có lịch tập — tạo ở “Lịch tập tuần”."}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[14px] font-semibold text-foreground">{session.label}</span>
            <span
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald/30 px-2 py-0.5 text-[10px] font-medium text-emerald"
              title="Lịch xoay — chỉ tiến sang buổi kế khi bạn thực sự tập"
            >
              <RotateCw className="h-2.5 w-2.5" aria-hidden="true" />
              Buổi {data.cycle_position}/{data.cycle_length}
            </span>
          </div>
          {session.focus && (
            <span className="text-[10px] uppercase tracking-wide text-tertiary">
              {session.focus}
            </span>
          )}
          {data.done_today ? (
            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-400">
              <Check className="h-3.5 w-3.5" /> Đã tập hôm nay
            </span>
          ) : (
            <span className="text-[11px] leading-snug text-tertiary">
              Chưa tập — buổi này chờ bạn. Nghỉ hôm nay thì mai vẫn là buổi này (lịch tự dời).
            </span>
          )}
          <ul className="flex flex-col">
            {session.exercises.map((ex, i) => (
              <ExerciseLogRow key={`${ex.name}-${i}`} exercise={ex} />
            ))}
          </ul>
          <p className="mt-1 text-[10px] text-tertiary">
            Nhập tạ thực tế rồi bấm Log — set/rep điền sẵn theo lịch, sửa được.
          </p>
        </div>
      )}
    </section>
  );
}
