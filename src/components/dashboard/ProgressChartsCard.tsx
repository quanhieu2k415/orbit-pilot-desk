import { useEffect, useState } from "react";
import { LineChart as LineChartIcon, Loader2, TrendingUp } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  useBodyweightSeries,
  useStrengthExercises,
  useStrengthProgress,
} from "@/lib/api";

const TOOLTIP_STYLE = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  fontSize: 11,
} as const;

function ChartFrame({ children }: { children: React.ReactElement }) {
  return (
    <div className="h-40 w-full">
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

function StrengthProgress() {
  const { data: exercises, isLoading } = useStrengthExercises();
  const [selected, setSelected] = useState<string | null>(null);

  // Default to the first exercise once the list loads.
  useEffect(() => {
    if (!selected && exercises && exercises.length > 0) setSelected(exercises[0]);
  }, [exercises, selected]);

  const { data: progress, isLoading: loadingProgress } = useStrengthProgress(selected);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-3 text-[12px] text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald" /> Đang tải…
      </div>
    );
  }
  if (!exercises || exercises.length === 0) {
    return (
      <p className="py-2 text-[12px] text-muted-foreground">
        Chưa có dữ liệu tạ. Log buổi tập ở “Nhật ký tạ” để xem đường e1RM tăng dần.
      </p>
    );
  }

  const data =
    progress?.points.map((p) => ({
      date: p.performed_on.slice(5),
      e1rm: p.best_e1rm,
    })) ?? [];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-medium text-foreground">e1RM theo bài</span>
        <select
          value={selected ?? ""}
          onChange={(e) => setSelected(e.target.value)}
          className="h-7 max-w-[55%] cursor-pointer truncate rounded border border-border bg-background px-1.5 text-[11px] text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-emerald/50"
        >
          {exercises.map((ex) => (
            <option key={ex} value={ex}>
              {ex}
            </option>
          ))}
        </select>
      </div>
      {loadingProgress ? (
        <div className="flex items-center gap-2 py-6 text-[12px] text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald" /> Đang tải…
        </div>
      ) : data.length < 2 ? (
        <p className="py-4 text-[12px] text-muted-foreground">
          Cần ≥2 buổi cùng bài để vẽ đường tiến triển.
        </p>
      ) : (
        <ChartFrame>
          <LineChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: -18 }}>
            <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 9, fill: "var(--tertiary)" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 9, fill: "var(--tertiary)" }}
              axisLine={false}
              tickLine={false}
              width={36}
              domain={["dataMin - 5", "dataMax + 5"]}
            />
            <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "var(--muted-foreground)" }} />
            <Line
              type="monotone"
              dataKey="e1rm"
              stroke="var(--violet)"
              strokeWidth={2}
              dot={{ r: 2, fill: "var(--violet)" }}
              activeDot={{ r: 4 }}
            />
          </LineChart>
        </ChartFrame>
      )}
    </div>
  );
}

function BodyweightProgress() {
  const { data: weights, isLoading } = useBodyweightSeries();

  if (isLoading) return null;
  if (!weights || weights.length < 2) {
    return (
      <p className="py-2 text-[12px] text-muted-foreground">
        Ghi cân nặng ở thẻ “Dinh dưỡng” mỗi ngày để theo dõi đường cân nặng (bulk nên tăng
        ~0.25–0.5%/tuần).
      </p>
    );
  }
  const data = weights.map((w) => ({ date: w.date.slice(5), kg: w.weight_kg }));
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[12px] font-medium text-foreground">Cân nặng</span>
      <ChartFrame>
        <LineChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 9, fill: "var(--tertiary)" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 9, fill: "var(--tertiary)" }}
            axisLine={false}
            tickLine={false}
            width={36}
            domain={["dataMin - 1", "dataMax + 1"]}
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "var(--muted-foreground)" }} />
          <Line
            type="monotone"
            dataKey="kg"
            stroke="var(--emerald)"
            strokeWidth={2}
            dot={{ r: 2, fill: "var(--emerald)" }}
            activeDot={{ r: 4 }}
          />
        </LineChart>
      </ChartFrame>
    </div>
  );
}

export function ProgressChartsCard() {
  return (
    <section
      aria-labelledby="progress-charts-heading"
      className="bp-fade-up relative overflow-hidden rounded-[16px] border border-border bg-card p-5"
    >
      <div
        id="progress-charts-heading"
        className="mb-3 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.10em] text-tertiary"
      >
        <TrendingUp className="h-3.5 w-3.5 text-violet" aria-hidden="true" />
        Tiến triển
      </div>
      <div className="flex flex-col gap-5">
        <StrengthProgress />
        <div className="border-t border-border/60" />
        <BodyweightProgress />
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-[10px] text-tertiary">
        <LineChartIcon className="h-3 w-3" aria-hidden="true" />
        Mạnh lên (e1RM) + cân nặng đi đúng hướng = đang tiến bộ.
      </div>
    </section>
  );
}
