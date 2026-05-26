import { mock } from "@/lib/mock";

export function StreakStrip() {
  const filled = mock.streak_days;
  const total = mock.streak_total;
  return (
    <div className="bp-fade-up flex flex-col gap-2 rounded-[10px] border border-border bg-card px-3 py-2.5">
      <div className="flex items-center justify-between text-[12px]">
        <span className="text-foreground">🔥 {filled} ngày liên tiếp</span>
        <span className="font-mono text-[10px] text-tertiary">streak</span>
      </div>
      <div className="flex items-center gap-1">
        {Array.from({ length: total }).map((_, i) => {
          const on = i >= total - filled;
          return (
            <span
              key={i}
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: on ? "var(--emerald)" : "rgba(255,255,255,0.08)" }}
            />
          );
        })}
      </div>
    </div>
  );
}
