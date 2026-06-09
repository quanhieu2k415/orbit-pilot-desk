import { useQuery } from "@tanstack/react-query";
import { BarChart3 } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import {
  fetchCompletionByCategory,
  fetchCompletionLast7,
  type BackendCompletionCategory,
  type BackendCompletionDay,
} from "@/lib/api";
import { useLiveData } from "@/lib/live";

const REFETCH = 60_000;

interface HealthWeek {
  steps: (number | null)[];
  sleep: (number | null)[];
  exercise_min: (number | null)[];
}

function sumNonNull(arr: (number | null)[]): number {
  return arr.reduce<number>((acc, v) => acc + (v ?? 0), 0);
}

function avgNonNull(arr: (number | null)[]): number | null {
  const vals = arr.filter((v): v is number => v != null);
  if (vals.length === 0) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function dayLabel(date: string): string {
  // "2026-05-29" → "29/5"
  const parts = date.split("-");
  if (parts.length !== 3) return date;
  return `${Number(parts[2])}/${Number(parts[1])}`;
}

export function AnalyticsPanel() {
  const live = useLiveData() as { health_7day?: HealthWeek };
  const week = live.health_7day;

  const last7Q = useQuery({
    queryKey: ["completion-last7"],
    queryFn: fetchCompletionLast7,
    refetchInterval: REFETCH,
  });
  const catQ = useQuery({
    queryKey: ["completion-by-category"],
    queryFn: fetchCompletionByCategory,
    refetchInterval: REFETCH,
  });

  const days: BackendCompletionDay[] = last7Q.data?.days ?? [];
  const totalPlanned = days.reduce((a, d) => a + d.planned, 0);
  const totalCompleted = days.reduce((a, d) => a + d.completed, 0);
  const rate = totalPlanned > 0 ? Math.round((totalCompleted / totalPlanned) * 100) : null;
  const chartData = days.map((d) => ({
    label: dayLabel(d.date),
    planned: d.planned,
    completed: d.completed,
  }));

  const categories: BackendCompletionCategory[] = (catQ.data?.categories ?? [])
    .filter((c) => c.total > 0)
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 6);

  const stepsTotal = week ? sumNonNull(week.steps) : 0;
  const sleepAvg = week ? avgNonNull(week.sleep) : null;
  const exerciseTotal = week ? sumNonNull(week.exercise_min) : 0;

  // Hide the whole panel when every data source is empty — better than a
  // mostly-blank "Báo cáo tuần" card that just nags about /morning + /evening.
  // Spending data isn't wired yet, so it never counts toward "has data".
  const hasWorkData = totalPlanned > 0;
  const hasCategories = categories.length > 0;
  const hasPhysicalData =
    Boolean(week) && (stepsTotal > 0 || sleepAvg != null || exerciseTotal > 0);
  // Still loading: don't flicker null while queries settle.
  const stillLoading = last7Q.isLoading || catQ.isLoading;
  if (!stillLoading && !hasWorkData && !hasCategories && !hasPhysicalData) {
    return null;
  }
  const showPhysical = hasPhysicalData;

  return (
    <div className="bp-fade-up flex flex-col gap-4 rounded-[14px] border border-border bg-card p-5">
      <div className="flex items-center gap-2">
        <BarChart3 size={15} className="text-violet" aria-hidden="true" />
        <h3 className="text-[13px] font-semibold text-foreground">Báo cáo tuần</h3>
      </div>

      {/* --- Hiệu suất công việc --- */}
      <section className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
            Hiệu suất công việc · 7 ngày
          </span>
          {rate != null && (
            <span className="font-mono tabular-nums text-[12px] font-semibold text-foreground">
              {rate}% hoàn thành
            </span>
          )}
        </div>

        {totalPlanned === 0 ? (
          <p className="rounded-[10px] border border-dashed border-border px-3 py-4 text-center text-[11px] text-muted-foreground">
            Chưa có block nào được lên lịch tuần này. Dùng{" "}
            <span className="text-foreground">/morning</span> để lập lịch và đánh dấu hoàn thành ở{" "}
            <span className="text-foreground">/evening</span> để theo dõi.
          </p>
        ) : (
          <>
            <div className="h-28 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 9, fill: "var(--tertiary, #888)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--card-hover)" }}
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      fontSize: 11,
                    }}
                    labelStyle={{ color: "var(--foreground)" }}
                  />
                  <Bar
                    dataKey="planned"
                    name="Đã lên lịch"
                    fill="var(--violet)"
                    fillOpacity={0.25}
                    radius={[3, 3, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="completed"
                    name="Hoàn thành"
                    fill="var(--emerald)"
                    radius={[3, 3, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex items-center gap-4 text-[10px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-[2px] bg-emerald" />
                Hoàn thành
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-[2px] bg-violet/30" />
                Đã lên lịch
              </span>
            </div>
          </>
        )}
      </section>

      {/* --- Theo hạng mục --- */}
      {categories.length > 0 && (
        <section className="flex flex-col gap-2">
          <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
            Tỉ lệ hoàn thành theo hạng mục
          </span>
          <div className="flex flex-col gap-1.5">
            {categories.map((c) => (
              <div key={c.category} className="flex flex-col gap-0.5">
                <div className="flex items-baseline justify-between text-[11px]">
                  <span className="text-foreground">{c.category}</span>
                  <span className="font-mono tabular-nums text-muted-foreground">
                    {Math.round(c.rate * 100)}% · {c.completed}/{c.total}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full rounded-full bg-emerald transition-[width] duration-500"
                    style={{ width: `${Math.round(c.rate * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* --- Thể chất tuần này --- */}
      {showPhysical && (
        <section className="flex flex-col gap-2">
          <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
            Thể chất · 7 ngày
          </span>
          <div className="grid grid-cols-3 gap-2">
            <StatMini label="Tổng bước" value={stepsTotal.toLocaleString("vi-VN")} />
            <StatMini label="Ngủ TB" value={sleepAvg != null ? `${sleepAvg.toFixed(1)}h` : "—"} />
            <StatMini label="Vận động" value={`${Math.round(exerciseTotal)}′`} />
          </div>
        </section>
      )}

      <p className="text-[10px] leading-relaxed text-tertiary">
        Theo dõi chi tiêu sẽ có khi kết nối nguồn dữ liệu tài chính.
      </p>
    </div>
  );
}

function StatMini({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-[10px] border border-border bg-background/40 p-2.5">
      <span className="text-[9px] font-medium uppercase tracking-[0.06em] text-tertiary">
        {label}
      </span>
      <span className="font-mono tabular-nums text-[15px] font-semibold leading-none text-foreground">
        {value}
      </span>
    </div>
  );
}
