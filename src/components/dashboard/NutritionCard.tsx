import { useEffect, useState } from "react";
import { Check, Flame, Loader2, Utensils } from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";
import {
  useLogNutrition,
  useNutritionSummary,
  type NutritionDay,
  type NutritionTargets,
} from "@/lib/api";

function pct(value: number, target: number): number {
  if (!target) return 0;
  return Math.max(0, Math.min(100, Math.round((value / target) * 100)));
}

function Bar2({
  label,
  value,
  target,
  unit,
  color,
  hint,
}: {
  label: string;
  value: number | null;
  target: number | null;
  unit: string;
  color: string;
  hint?: string;
}) {
  const v = value ?? 0;
  const filled = target ? pct(v, target) : 0;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between text-[12px]">
        <span className="font-medium text-foreground">{label}</span>
        <span className="tabular-nums text-muted-foreground">
          {value == null ? "—" : Math.round(v)}
          {target ? ` / ${target}` : ""} {unit}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-background/60">
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{ width: `${filled}%`, backgroundColor: color }}
        />
      </div>
      {hint && <span className="text-[10px] text-tertiary">{hint}</span>}
    </div>
  );
}

function Trend({ recent }: { recent: NutritionDay[] }) {
  // recent is newest-first; chart oldest→newest.
  const data = [...recent]
    .reverse()
    .filter((d) => d.calories_kcal != null)
    .map((d) => ({ day: d.date.slice(5), kcal: d.calories_kcal as number }));
  if (data.length < 2) return null;
  return (
    <div className="h-20 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
          <XAxis
            dataKey="day"
            tick={{ fontSize: 9, fill: "var(--tertiary)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 11,
            }}
            labelStyle={{ color: "var(--muted-foreground)" }}
          />
          <Bar dataKey="kcal" radius={[3, 3, 0, 0]}>
            {data.map((_, i) => (
              <Cell key={i} fill="var(--emerald)" />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const INPUT_CLS =
  "h-8 w-full rounded border border-border bg-background px-2 text-[12px] text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-emerald/50";
const LABEL_CLS = "text-[10px] font-medium uppercase tracking-wide text-tertiary";

function proteinHint(t: NutritionTargets): string {
  if (t.protein_g.length === 2) return `mục tiêu ${t.protein_g[0]}–${t.protein_g[1]} g`;
  return "";
}

export function NutritionCard() {
  const { data: summary, isLoading } = useNutritionSummary();
  const log = useLogNutrition();

  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [weight, setWeight] = useState("");
  const [seeded, setSeeded] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  // Seed the form once from today's log if it exists.
  useEffect(() => {
    if (summary && !seeded) {
      const t = summary.today;
      if (t) {
        setCalories(t.calories_kcal != null ? String(t.calories_kcal) : "");
        setProtein(t.protein_g != null ? String(t.protein_g) : "");
        setWeight(t.weight_kg != null ? String(t.weight_kg) : "");
      }
      setSeeded(true);
    }
  }, [summary, seeded]);

  useEffect(() => {
    if (!justSaved) return;
    const id = setTimeout(() => setJustSaved(false), 2500);
    return () => clearTimeout(id);
  }, [justSaved]);

  const numOrNull = (s: string): number | null => {
    const t = s.trim();
    if (t === "") return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    log.mutate(
      {
        calories_kcal: numOrNull(calories),
        protein_g: numOrNull(protein),
        weight_kg: numOrNull(weight),
      },
      { onSuccess: () => setJustSaved(true) },
    );
  };

  const targets = summary?.targets;
  const today = summary?.today;
  const proteinMid =
    targets && targets.protein_g.length === 2
      ? Math.round((targets.protein_g[0] + targets.protein_g[1]) / 2)
      : null;

  return (
    <section
      aria-labelledby="nutrition-heading"
      className="bp-fade-up relative overflow-hidden rounded-[16px] border border-border bg-card p-5"
    >
      <div
        id="nutrition-heading"
        className="mb-3 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.10em] text-tertiary"
      >
        <Utensils className="h-3.5 w-3.5 text-emerald" aria-hidden="true" />
        Dinh dưỡng hôm nay
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-4 text-[13px] text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-emerald" aria-hidden="true" />
          Đang tải…
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3">
            <Bar2
              label="Calo"
              value={today?.calories_kcal ?? null}
              target={targets?.calories_kcal ?? null}
              unit="kcal"
              color="var(--amber)"
              hint={targets?.basis}
            />
            <Bar2
              label="Protein"
              value={today?.protein_g ?? null}
              target={proteinMid}
              unit="g"
              color="var(--emerald)"
              hint={targets ? proteinHint(targets) : undefined}
            />
          </div>

          {summary && <Trend recent={summary.recent} />}

          <form onSubmit={handleSubmit} className="flex flex-col gap-2">
            <div className="grid grid-cols-3 gap-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="nut-cal" className={LABEL_CLS}>
                  <Flame className="mr-0.5 inline h-3 w-3 text-amber" /> Calo
                </label>
                <input
                  id="nut-cal"
                  type="number"
                  inputMode="numeric"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  placeholder="kcal"
                  className={INPUT_CLS}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="nut-pro" className={LABEL_CLS}>
                  Protein
                </label>
                <input
                  id="nut-pro"
                  type="number"
                  inputMode="numeric"
                  value={protein}
                  onChange={(e) => setProtein(e.target.value)}
                  placeholder="g"
                  className={INPUT_CLS}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="nut-wt" className={LABEL_CLS}>
                  Cân nặng
                </label>
                <input
                  id="nut-wt"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  placeholder="kg"
                  className={INPUT_CLS}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={log.isPending}
                className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-emerald-500 px-3 text-[12px] font-semibold text-white transition-colors hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {log.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                Lưu hôm nay
              </button>
              {justSaved && (
                <span className="text-[11px] font-medium text-emerald-400">✓ Đã lưu</span>
              )}
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
