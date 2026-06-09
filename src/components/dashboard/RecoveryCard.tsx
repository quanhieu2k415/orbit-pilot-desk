import { useCountUp } from "@/hooks/useCountUp";
import { useLiveData } from "@/lib/live";
import { ArrowDown, ArrowUp } from "lucide-react";

export function RecoveryCard() {
  const data = useLiveData();
  const score = data.recovery_score;
  const display = useCountUp(score, 600);
  const stateColor =
    data.recovery_state === "optimal"
      ? "var(--emerald)"
      : data.recovery_state === "caution"
        ? "var(--amber)"
        : "var(--red)";

  const r = 34;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, score) / 100) * c;

  return (
    <div
      className="bp-fade-up relative flex items-center gap-4 rounded-[14px] border border-border bg-card p-5"
      role="group"
      aria-label={`Recovery score ${score}, ${data.recovery_state}`}
    >
      {data.health_no_data && (
        <span
          className="absolute right-3 top-3 rounded-full border border-amber/30 bg-amber/[0.12] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.08em] text-amber"
          title="Chưa có dữ liệu sức khoẻ hôm nay — mở app Health Export trên iPhone để sync"
        >
          Chưa có dữ liệu hôm nay
        </span>
      )}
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
          <span
            className={`font-mono tabular-nums text-[28px] font-semibold leading-none ${data.health_no_data ? "text-tertiary" : "text-foreground"}`}
          >
            {data.health_no_data ? "—" : Math.round(display)}
          </span>
          <span className="mt-1 text-[9px] font-medium uppercase tracking-[0.1em] text-tertiary">
            Recovery
          </span>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-[12px]">
        <StatRow
          label="HRV"
          value={data.health_no_data && !data.health.hrv_ms ? "—" : `${Math.round(data.health.hrv_ms)} ms`}
          delta={data.health_no_data ? undefined : `${data.health.hrv_delta_pct >= 0 ? "+" : ""}${data.health.hrv_delta_pct}%`}
          up={data.health.hrv_delta_pct >= 0}
          positive={data.health.hrv_delta_pct >= 0}
        />
        <StatRow
          label="RHR"
          value={data.health_no_data && !data.health.rhr_bpm ? "—" : `${Math.round(data.health.rhr_bpm)} bpm`}
          delta={data.health_no_data ? undefined : `${data.health.rhr_delta_bpm}`}
          up={data.health.rhr_delta_bpm > 0}
          positive={data.health.rhr_delta_bpm <= 0}
        />
        <StatRow
          label="Sleep"
          value={data.health_no_data && !data.health.sleep_hours ? "—" : `${data.health.sleep_hours.toFixed(1)} h`}
        />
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
        <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
          {label}
        </span>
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
