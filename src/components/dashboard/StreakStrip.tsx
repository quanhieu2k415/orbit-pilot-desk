import { mock } from "@/lib/mock";

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

export function StreakStrip() {
  const filled = mock.streak_days;
  const total = mock.streak_total;

  // Build last 7 days ending today. JS getDay(): 0=Sun..6=Sat → map to Mon-first index.
  const today = new Date(mock.date + "T00:00:00+07:00");
  const days = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (6 - i));
    const jsDay = d.getDay();
    const idx = (jsDay + 6) % 7; // 0=Mon..6=Sun
    return { date: d, label: WEEKDAYS[idx], dateNum: d.getDate(), isToday: i === 6 };
  });

  // Last 7 days are all "hit" because current streak (12) >= 7.
  const last7Hit = days.map((_, i) => filled >= 7 - i);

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
        {days.map((d, i) => {
          const hit = last7Hit[i];
          return (
            <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
              <div
                className={[
                  "grid h-7 w-full place-items-center rounded-md border text-[10px] font-mono tabular-nums transition",
                  hit
                    ? "border-transparent text-background"
                    : "border-border bg-transparent text-tertiary",
                  d.isToday && !hit ? "border-border-strong text-foreground" : "",
                ].join(" ")}
                style={hit ? { background: "var(--emerald)" } : undefined}
                title={d.date.toLocaleDateString("vi-VN")}
              >
                {hit ? "✓" : d.dateNum}
              </div>
              <span
                className={[
                  "text-[9px] uppercase tracking-wider",
                  d.isToday ? "text-foreground" : "text-tertiary",
                ].join(" ")}
              >
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
