import { mock } from "@/lib/mock";

const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

// Parse YYYY-MM-DD without timezone games so SSR and client agree.
function parseISODate(s: string): { y: number; m: number; d: number } {
  const [y, m, d] = s.split("-").map(Number);
  return { y, m, d };
}

// Zeller-free: use UTC Date which is deterministic across runtimes.
function weekdayIndex(y: number, m: number, d: number): number {
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function shiftDate(y: number, m: number, d: number, deltaDays: number) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

export function StreakStrip() {
  const filled = mock.streak_days;
  const total = mock.streak_total;

  const today = parseISODate(mock.date);

  // 7 columns: today = day 1 on the LEFT, then tomorrow, day after, ...
  const days = Array.from({ length: 7 }).map((_, i) => {
    const { y, m, d } = shiftDate(today.y, today.m, today.d, i);
    return {
      label: WEEKDAYS[weekdayIndex(y, m, d)],
      dateNum: d,
      isToday: i === 0,
      // hit if within current streak window (today counts as day 1)
      hit: i < filled,
    };
  });

  return (
    <div className="bp-fade-up flex flex-col gap-3 rounded-[14px] border border-border bg-card p-4">
      <div className="flex items-baseline justify-between">
        <div className="flex items-baseline gap-2">
          <span className="text-[18px] leading-none">🔥</span>
          <span className="font-mono text-[18px] leading-none tabular-nums text-foreground">
            {filled}
          </span>
          <span className="text-[11px] uppercase tracking-[0.08em] text-tertiary">
            ngày liên tiếp
          </span>
        </div>
        <span className="font-mono text-[10px] text-tertiary tabular-nums">
          {filled}/{total}
        </span>
      </div>

      <div className="flex items-end justify-between gap-1.5">
        {days.map((d, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
            <div
              className={[
                "grid h-7 w-full place-items-center rounded-md border text-[10px] font-mono tabular-nums transition",
                d.hit
                  ? "border-transparent text-background"
                  : "border-border bg-transparent text-tertiary",
                d.isToday
                  ? "ring-1 ring-foreground/40 ring-offset-1 ring-offset-card"
                  : "",
              ].join(" ")}
              style={d.hit ? { background: "var(--emerald)" } : undefined}
            >
              {d.hit ? "✓" : d.dateNum}
            </div>
            <span
              className={[
                "text-[9px] uppercase tracking-wider",
                d.isToday ? "text-foreground" : "text-tertiary",
              ].join(" ")}
            >
              {d.isToday ? "Hôm nay" : d.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
