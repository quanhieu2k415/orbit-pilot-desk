import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { mock } from "@/lib/mock";

interface Card {
  label: string;
  value: string;
  data: (number | null)[];
  color: string;
}

const CARDS: Card[] = [
  { label: "Sleep", value: `${mock.health.sleep_hours}h`, data: mock.health_7day.sleep, color: "var(--blue)" },
  { label: "HRV", value: `${Math.round(mock.health.hrv_ms)}`, data: mock.health_7day.hrv, color: "var(--emerald)" },
  { label: "RHR", value: `${mock.health.rhr_bpm}`, data: mock.health_7day.rhr, color: "var(--emerald)" },
  { label: "Steps", value: `${mock.health.steps}`, data: mock.health_7day.steps, color: "var(--amber)" },
];

export function MetricGrid() {
  return (
    <div className="grid grid-cols-2 gap-2">
      {CARDS.map((c) => (
        <MetricMini key={c.label} {...c} />
      ))}
    </div>
  );
}

function MetricMini({ label, value, data, color }: Card) {
  const cleaned = data.map((v, i) => ({ i, v: v ?? 0 })).filter((p) => data[p.i] != null);
  const id = `g-${label.toLowerCase()}`;
  return (
    <div className="bp-fade-up flex flex-col gap-1.5 rounded-[10px] border border-border bg-card p-3">
      <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">{label}</div>
      <div className="font-mono tabular-nums text-[24px] font-semibold leading-none text-foreground">
        {value}
      </div>
      <div className="h-6 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={cleaned} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.5} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <Area
              type="monotone"
              dataKey="v"
              stroke={color}
              strokeWidth={1.25}
              fill={`url(#${id})`}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
