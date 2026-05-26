import { useCountUp } from "@/hooks/useCountUp";
import { mock } from "@/lib/mock";
import { ArrowDown, ArrowUp } from "lucide-react";

export function RecoveryCard() {
  const score = mock.recovery_score;
  const display = useCountUp(score, 600);
  const stateColor =
    mock.recovery_state === "optimal"
      ? "var(--emerald)"
      : mock.recovery_state === "caution"
        ? "var(--amber)"
        : "var(--red)";

  const r = 34;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, score) / 100) * c;

  return (
    <div
      className="bp-fade-up flex items-center gap-4 rounded-[14px] border border-border bg-card p-5"
      role="group"
      aria-label={`Recovery score ${score}, ${mock.recovery_state}`}
    >
      <div className="relative h-20 w-20 shrink-0">
        <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="5"
          />
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="none"
            stroke={stateColor}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            style={{ transition: "stroke-dashoffset 600ms ease-out" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono tabular-nums text-[28px] font-semibold leading-none text-foreground">
            {Math.round(display)}
          </span>
          <span className="mt-1 text-[9px] font-medium uppercase tracking-[0.1em] text-tertiary">
            Recovery
          </span>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-[12px]">
        <StatRow label="HRV" value={`${mock.health.hrv_ms} ms`} delta={`+${mock.health.hrv_delta_pct}%`} up positive />
        <StatRow
          label="RHR"
          value={`${mock.health.rhr_bpm} bpm`}
          delta={`${mock.health.rhr_delta_bpm}`}
          up={false}
          positive
        />
        <StatRow label="Sleep" value={`${mock.health.sleep_hours} h`} />
      </div>
    </div>
  );
}

function StatRow({
  label,
  value,
  delta,
  up,
  positive,
}: {
  label: string;
  value: string;
  delta?: string;
  up?: boolean;
  positive?: boolean;
}) {
  const color = positive ? "text-emerald" : "text-red";
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-baseline gap-1.5">
        <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">{label}</span>
        <span className="font-mono tabular-nums text-[13px] text-foreground">{value}</span>
      </div>
      {delta !== undefined && (
        <span className={`flex items-center gap-0.5 font-mono text-[11px] ${color}`}>
          {up ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
          {delta}
        </span>
      )}
    </div>
  );
}
