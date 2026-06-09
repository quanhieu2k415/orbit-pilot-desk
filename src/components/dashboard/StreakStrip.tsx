import { useLiveData } from "@/lib/live";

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
  const d = useLiveData();
  const filled = d.streak_days;
  const total = d.streak_total;
  const last7 = d.streak_last7;

  const today = parseISODate(d.date);

  // 7 columns: oldest on the LEFT, today on the RIGHT. last7 is oldest→newest
  // from the backend; if it isn't populated yet, fall back to painting the
  // last `filled` days (so a fresh client still shows the streak count).
  const days = Array.from({ length: 7 }).map((_, i) => {
    const offset = i - 6; // -6, -5, ..., 0
    const { y, m, d } = shiftDate(today.y, today.m, today.d, offset);
    const isToday = i === 6;
    const hit = last7.length === 7 ? last7[i] : 7 - i <= filled; // fallback: paint the rightmost `filled` cells
    return {
      label: WEEKDAYS[weekdayIndex(y, m, d)],
      dateNum: d,
      isToday,
      hit,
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
                d.isToday ? "ring-1 ring-foreground/40 ring-offset-1 ring-offset-card" : "",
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
