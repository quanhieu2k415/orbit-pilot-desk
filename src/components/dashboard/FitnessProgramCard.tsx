import {
  CalendarDays,
  Dumbbell,
  Loader2,
  RefreshCw,
  Sparkles,
  Timer,
  TriangleAlert,
} from "lucide-react";
import {
  useFitnessProgram,
  useGenerateFitnessProgram,
  type FitnessProgram,
  type ProgramDay,
} from "@/lib/api";

function ExerciseRow({
  name,
  sets,
  reps,
  rest_sec,
  notes,
}: FitnessProgram["days"][number]["exercises"][number]) {
  const scheme = [sets, reps].filter(Boolean).join("×");
  return (
    <li className="flex flex-col gap-0.5 border-t border-border/60 py-1.5 first:border-t-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-medium leading-snug text-foreground">{name}</span>
        <span className="shrink-0 text-[11px] tabular-nums text-tertiary">
          {scheme}
          {rest_sec ? ` · ${rest_sec}s` : ""}
        </span>
      </div>
      {notes && <p className="text-[11px] leading-snug text-muted-foreground">{notes}</p>}
    </li>
  );
}

function DayBlock({ day }: { day: ProgramDay }) {
  return (
    <div className="rounded-md border border-border bg-background/40 p-3">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-foreground">{day.label}</span>
        {day.focus && (
          <span className="shrink-0 text-[10px] uppercase tracking-wide text-tertiary">
            {day.focus}
          </span>
        )}
      </div>
      {day.exercises.length > 0 && (
        <ul className="flex flex-col">
          {day.exercises.map((ex, i) => (
            <ExerciseRow key={`${ex.name}-${i}`} {...ex} />
          ))}
        </ul>
      )}
    </div>
  );
}

function NoteLine({ label, text }: { label: string; text: string }) {
  if (!text) return null;
  return (
    <p className="text-[12px] leading-snug text-muted-foreground">
      <span className="font-medium text-foreground">{label}: </span>
      {text}
    </p>
  );
}

function GenerateButton({
  pending,
  onClick,
  label,
}: {
  pending: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-emerald/40 bg-emerald/15 px-3 text-[12px] font-semibold text-emerald transition-colors duration-200 hover:bg-emerald/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/60 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Đang tạo… (~1 phút)
        </>
      ) : (
        <>
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          {label}
        </>
      )}
    </button>
  );
}

export function FitnessProgramCard() {
  const { data: program, isLoading } = useFitnessProgram();
  const generate = useGenerateFitnessProgram();

  const hasProgram = program && !program.stub && program.days.length > 0;

  return (
    <section
      aria-labelledby="fitness-program-heading"
      className="bp-fade-up relative overflow-hidden rounded-[16px] border border-border bg-card p-5"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div
          id="fitness-program-heading"
          className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.10em] text-tertiary"
        >
          <CalendarDays className="h-3.5 w-3.5 text-emerald" aria-hidden="true" />
          Lịch tập tuần
        </div>
        {hasProgram && (
          <button
            type="button"
            onClick={() => generate.mutate()}
            disabled={generate.isPending}
            aria-label="Tạo lại lịch tập"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-tertiary transition-colors duration-200 hover:bg-card-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald/50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {generate.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-4 text-[13px] text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-emerald" aria-hidden="true" />
          Đang tải lịch…
        </div>
      ) : !hasProgram ? (
        <div className="flex flex-col items-start gap-3 py-2">
          <div className="flex items-start gap-2.5">
            <Dumbbell className="mt-0.5 h-4 w-4 shrink-0 text-emerald" aria-hidden="true" />
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              Chưa có lịch tập. Tạo lịch tuần dựa trên hồ sơ cơ thể của bạn — coach sẽ chọn
              split tối ưu, tránh dồn vai phải, nhấn nhóm cơ yếu cho V-taper.
            </p>
          </div>
          {generate.isError && (
            <p className="text-[12px] text-red">Tạo lịch lỗi — thử lại.</p>
          )}
          <GenerateButton
            pending={generate.isPending}
            onClick={() => generate.mutate()}
            label="Tạo lịch tập"
          />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div>
            <h3 className="text-[15px] font-semibold text-foreground">{program.split_name}</h3>
            {program.rationale && (
              <p className="mt-1 text-[12px] leading-snug text-muted-foreground">
                {program.rationale}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            {program.days.map((day, i) => (
              <DayBlock key={`${day.label}-${i}`} day={day} />
            ))}
          </div>

          {(program.weekly_volume_note ||
            program.progression ||
            program.deload_note ||
            program.conditioning_note ||
            program.nutrition_note) && (
            <div className="flex flex-col gap-1.5 rounded-md border border-border bg-background/30 p-3">
              <NoteLine label="Khối lượng" text={program.weekly_volume_note} />
              <NoteLine label="Tăng tải" text={program.progression} />
              <NoteLine label="Deload" text={program.deload_note} />
              <NoteLine label="Cardio/võ" text={program.conditioning_note} />
              <NoteLine label="Dinh dưỡng" text={program.nutrition_note} />
            </div>
          )}

          {program.caveats.length > 0 && (
            <ul className="flex flex-col gap-2">
              {program.caveats.map((c, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 rounded-md border border-amber/25 bg-amber/[0.06] px-3 py-2 text-[12px] leading-snug text-foreground"
                >
                  <TriangleAlert
                    className="mt-0.5 h-3 w-3 shrink-0 text-amber"
                    aria-hidden="true"
                  />
                  <span className="flex-1">{c}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center gap-1.5 text-[10px] text-tertiary">
            <Timer className="h-3 w-3" aria-hidden="true" />
            Cập nhật {program.generated_at ? program.generated_at.slice(0, 10) : "—"} · bấm ↻
            để tạo lại sau khi sửa hồ sơ
          </div>
        </div>
      )}
    </section>
  );
}
