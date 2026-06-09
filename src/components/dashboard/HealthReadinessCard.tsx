import { useQuery } from "@tanstack/react-query";
import { Activity, CircleCheck, CircleDot, GraduationCap, Moon, TrendingDown, TrendingUp } from "lucide-react";
import { fetchHealthDaily, type BackendHealthSignal } from "@/lib/api";

const REFETCH = 60_000;

function readinessColor(readiness: string): string {
  switch (readiness) {
    case "Sẵn sàng":
      return "var(--emerald)";
    case "Bình thường":
      return "var(--blue)";
    case "Nên nghỉ":
      return "var(--amber)";
    default:
      return "var(--tertiary)"; // Đang học
  }
}

// Non-color cue: each readiness state gets a distinct icon shape so the badge
// is distinguishable without relying on color (colorblind accessibility).
function readinessIcon(readiness: string): typeof CircleDot {
  switch (readiness) {
    case "Sẵn sàng":
      return CircleCheck;
    case "Bình thường":
      return CircleDot;
    case "Nên nghỉ":
      return Moon;
    default:
      return GraduationCap; // Đang học
  }
}

export function HealthReadinessCard() {
  const q = useQuery({
    queryKey: ["health-daily"],
    queryFn: fetchHealthDaily,
    refetchInterval: REFETCH,
    retry: false,
  });

  const data = q.data;
  const color = data ? readinessColor(data.readiness) : "var(--tertiary)";
  const ReadinessIcon = data ? readinessIcon(data.readiness) : CircleDot;

  return (
    <div className="bp-fade-up flex flex-col gap-3 rounded-[14px] border border-border bg-card p-5">
      <div className="flex items-center gap-2">
        <Activity size={15} className="text-emerald" aria-hidden="true" />
        <h3 className="text-[13px] font-semibold text-foreground">Thể trạng hôm nay</h3>
      </div>

      {!data ? (
        <p className="text-[11px] text-muted-foreground">
          {q.isLoading ? "Đang tải…" : "Chưa có dữ liệu sức khoẻ."}
        </p>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
              style={{ color, background: "color-mix(in srgb, currentColor 14%, transparent)" }}
            >
              <ReadinessIcon size={12} className="shrink-0" aria-hidden="true" />
              {data.readiness}
            </span>
            {data.baseline_ready && (
              <span className="font-mono tabular-nums text-[13px] font-semibold text-foreground">
                {data.score}
                <span className="text-[10px] font-normal text-tertiary">/100</span>
              </span>
            )}
          </div>

          <p className="text-[11px] leading-relaxed text-muted-foreground">{data.summary}</p>

          {data.signals.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {data.signals.map((s) => (
                <SignalRow key={s.metric} signal={s} />
              ))}
            </ul>
          )}

          <p className="text-[9px] uppercase tracking-[0.08em] text-tertiary">
            So với baseline {data.sample_days} ngày của bạn
          </p>
        </>
      )}
    </div>
  );
}

function SignalRow({ signal }: { signal: BackendHealthSignal }) {
  const good = signal.severity === "good";
  const Icon = good ? TrendingUp : TrendingDown;
  return (
    <li className="flex items-start gap-2 text-[11px] leading-snug">
      <Icon
        size={13}
        className={`mt-0.5 shrink-0 ${good ? "text-emerald" : "text-amber"}`}
        aria-hidden="true"
      />
      <span className="text-foreground">{signal.note}</span>
    </li>
  );
}
