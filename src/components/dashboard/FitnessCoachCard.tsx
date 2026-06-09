import {
  Activity,
  Apple,
  Dumbbell,
  HeartPulse,
  Loader2,
  RefreshCw,
  TrendingUp,
  Triangle,
} from "lucide-react";
import {
  useFitnessCoach,
  useRefreshFitnessCoach,
  type CoachLiftNote,
  type FitnessCoach,
} from "@/lib/api";

/** Map the LLM's free-text readiness to a semantic badge tone. */
function readinessTone(readiness: string): {
  cls: string;
  label: string;
} {
  const r = readiness.toLowerCase();
  if (r.includes("sẵn sàng"))
    return { cls: "border-emerald/30 bg-emerald/10 text-emerald", label: readiness };
  if (r.includes("giảm tải"))
    return { cls: "border-amber/30 bg-amber/10 text-amber", label: readiness };
  if (r.includes("nghỉ"))
    return { cls: "border-red/30 bg-red/10 text-red", label: readiness };
  return { cls: "border-border bg-background/45 text-muted-foreground", label: readiness };
}

const LIFT_STATUS_TONE: Record<string, string> = {
  "tiến bộ": "border-emerald/30 bg-emerald/10 text-emerald",
  mới: "border-blue/30 bg-blue/10 text-blue",
  chững: "border-amber/30 bg-amber/10 text-amber",
  giảm: "border-red/30 bg-red/10 text-red",
};

function LiftRow({ lift }: { lift: CoachLiftNote }) {
  const tone =
    LIFT_STATUS_TONE[lift.status.toLowerCase()] ??
    "border-border bg-background/50 text-muted-foreground";
  return (
    <li className="rounded-md border border-border bg-background/40 px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium leading-snug text-foreground">
          {lift.exercise}
        </span>
        {lift.status && (
          <span
            className={`inline-flex h-5 shrink-0 items-center rounded-md border px-1.5 text-[10px] font-medium uppercase tracking-wide ${tone}`}
          >
            {lift.status}
          </span>
        )}
      </div>
      {lift.advice && (
        <p className="mt-1 text-[12px] leading-snug text-muted-foreground">{lift.advice}</p>
      )}
    </li>
  );
}

function NoteRow({
  icon: Icon,
  text,
}: {
  icon: typeof HeartPulse;
  text: string;
}) {
  if (!text) return null;
  return (
    <li className="flex items-start gap-2.5">
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-border bg-background/50 text-emerald">
        <Icon className="h-3 w-3" aria-hidden="true" />
      </span>
      <span className="flex-1 text-[13px] leading-snug text-foreground">{text}</span>
    </li>
  );
}

function CoachBody({ coach }: { coach: FitnessCoach }) {
  if (coach.stub) {
    return (
      <p className="text-[13px] leading-relaxed text-muted-foreground">{coach.assessment}</p>
    );
  }

  const tone = readinessTone(coach.readiness);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[14px] leading-relaxed text-foreground">{coach.assessment}</p>

      {coach.today_focus && (
        <div className="rounded-md border border-emerald/25 bg-emerald/[0.07] px-3 py-2.5">
          <div className="mb-1 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.10em] text-emerald">
            <Activity className="h-3 w-3" aria-hidden="true" />
            Buổi hôm nay
          </div>
          <p className="text-[13px] leading-snug text-foreground">{coach.today_focus}</p>
        </div>
      )}

      {(coach.recovery_note || coach.nutrition_note) && (
        <ul className="flex flex-col gap-2.5">
          <NoteRow icon={HeartPulse} text={coach.recovery_note} />
          <NoteRow icon={Apple} text={coach.nutrition_note} />
        </ul>
      )}

      {coach.per_lift.length > 0 && (
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.10em] text-tertiary">
            <TrendingUp className="h-3 w-3" aria-hidden="true" />
            Theo từng bài
          </div>
          <ul className="flex flex-col gap-2">
            {coach.per_lift.map((lift) => (
              <LiftRow key={lift.exercise} lift={lift} />
            ))}
          </ul>
        </div>
      )}

      {coach.watch_outs.length > 0 && (
        <ul className="flex flex-col gap-2">
          {coach.watch_outs.map((w, i) => (
            <li
              key={i}
              className="flex items-start gap-2 rounded-md border border-amber/25 bg-amber/[0.06] px-3 py-2 text-[12px] leading-snug text-foreground"
            >
              <Triangle
                className="mt-0.5 h-3 w-3 shrink-0 fill-amber/20 text-amber"
                aria-hidden="true"
              />
              <span className="flex-1">{w}</span>
            </li>
          ))}
        </ul>
      )}

      <span
        className={`inline-flex h-5 w-fit items-center rounded-md border px-1.5 text-[10px] font-medium uppercase tracking-wide ${tone.cls}`}
      >
        {tone.label}
      </span>
    </div>
  );
}

export function FitnessCoachCard() {
  const { data: coach, isLoading, isError } = useFitnessCoach();
  const refresh = useRefreshFitnessCoach();

  return (
    <section
      aria-labelledby="fitness-coach-heading"
      className="bp-fade-up relative overflow-hidden rounded-[16px] border border-emerald/25 bg-gradient-to-br from-emerald/[0.08] via-card to-card p-5 shadow-[0_1px_0_0_rgba(255,255,255,0.04)_inset]"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div
          id="fitness-coach-heading"
          className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.10em] text-tertiary"
        >
          <Dumbbell className="h-3.5 w-3.5 text-emerald" aria-hidden="true" />
          HLV thể chất
        </div>
        <button
          type="button"
          onClick={() => refresh.mutate()}
          disabled={refresh.isPending}
          aria-label="Làm mới lời khuyên tập luyện"
          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-tertiary transition-colors duration-200 hover:bg-card-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald/50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {refresh.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-4 text-[13px] text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-emerald" aria-hidden="true" />
          Đang phân tích buổi tập…
        </div>
      ) : isError || !coach ? (
        <p className="py-2 text-[13px] text-muted-foreground">
          Chưa lấy được lời khuyên — thử làm mới.
        </p>
      ) : (
        <CoachBody coach={coach} />
      )}
    </section>
  );
}
