import { useMemo } from "react";
import { Loader2, Network } from "lucide-react";
import { useHealthCorrelations, type CorrelationPair } from "@/lib/api";
import { cn } from "@/lib/utils";

const VAR_LABEL: Record<string, string> = {
  hrv_ms: "HRV",
  rhr_bpm: "Nhịp nghỉ",
  sleep_hours: "Ngủ",
  steps: "Bước",
  active_energy_kj: "Năng lượng",
  exercise_min: "Tập",
  net_spend: "Chi tiêu",
  mood: "Tâm trạng",
  energy: "NL",
};

function varLabel(v: string): string {
  return VAR_LABEL[v] ?? v;
}

// Static class strings (Tailwind cannot see dynamically-built class names).
const POS_BG = ["bg-emerald-500/15", "bg-emerald-500/30", "bg-emerald-500/55"];
const NEG_BG = ["bg-rose-500/15", "bg-rose-500/30", "bg-rose-500/55"];

/**
 * Map a Pearson r to a Tailwind background class.
 * Negative → rose, positive → emerald, |r| → opacity intensity.
 * Unreliable (n<10) cells are handled separately (grayed/hatched).
 */
function cellBg(r: number): string {
  const mag = Math.min(Math.abs(r), 1);
  // Bucket magnitude into 4 levels so faint correlations read as faint.
  if (mag < 0.2) return "bg-foreground/[0.04]";
  const idx = mag < 0.4 ? 0 : mag < 0.6 ? 1 : 2;
  return r < 0 ? NEG_BG[idx] : POS_BG[idx];
}

// CSS diagonal hatch for unreliable cells — not color-only, also dimmed text.
const HATCH_STYLE: React.CSSProperties = {
  backgroundImage:
    "repeating-linear-gradient(45deg, transparent, transparent 3px, rgba(255,255,255,0.07) 3px, rgba(255,255,255,0.07) 4px)",
};

function fmtR(r: number): string {
  // "-0.38" → "−.38"  (compact, drops leading 0)
  const sign = r < 0 ? "−" : "";
  const abs = Math.abs(r).toFixed(2).replace(/^0/, "");
  return `${sign}${abs}`;
}

interface Cell {
  pair: CorrelationPair | null;
  self: boolean;
}

export function CorrelationMatrixPanel() {
  const { data, isLoading, error } = useHealthCorrelations(30);

  const { variables, lookup } = useMemo(() => {
    const vars = data?.variables ?? [];
    const map = new Map<string, CorrelationPair>();
    for (const p of data?.pairs ?? []) {
      map.set(`${p.var_a}|${p.var_b}`, p);
      map.set(`${p.var_b}|${p.var_a}`, p);
    }
    return { variables: vars, lookup: map };
  }, [data]);

  const cellFor = (a: string, b: string): Cell => {
    if (a === b) return { pair: null, self: true };
    return { pair: lookup.get(`${a}|${b}`) ?? null, self: false };
  };

  return (
    <div className="bp-fade-up flex flex-col gap-3 rounded-[14px] border border-border bg-card p-4">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Network size={15} className="text-violet" aria-hidden="true" />
          <h3 className="text-[13px] font-semibold text-foreground">Tương quan tín hiệu</h3>
        </div>
        {data && (
          <span className="font-mono text-[10px] tabular-nums text-tertiary">
            {data.window_days} ngày
          </span>
        )}
      </header>

      {error && (
        <div className="rounded-md border border-rose-400/30 bg-rose-400/5 px-3 py-2 text-[11px] text-rose-200">
          {(error as Error).message}
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-6 text-[11px] text-tertiary">
          <Loader2 className="mr-2 h-3 w-3 animate-spin" /> Đang tải…
        </div>
      ) : variables.length === 0 ? (
        <p className="rounded-md border border-dashed border-border bg-background/30 px-3 py-3 text-[11px] leading-relaxed text-tertiary">
          Chưa đủ dữ liệu để tính tương quan.
        </p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full table-fixed border-separate border-spacing-[2px]" role="grid">
              <thead>
                <tr>
                  <th className="w-16 sm:w-24" aria-hidden />
                  {variables.map((v) => (
                    <th
                      key={v}
                      scope="col"
                      className="h-8 align-bottom text-[9px] font-medium text-tertiary sm:h-10 sm:text-[10px] lg:text-[11px]"
                      title={v}
                    >
                      <span className="block -rotate-45 whitespace-nowrap leading-none">
                        {varLabel(v)}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {variables.map((rowVar) => (
                  <tr key={rowVar}>
                    <th
                      scope="row"
                      className="pr-1 text-right text-[9px] font-medium text-tertiary sm:pr-2 sm:text-[11px] lg:text-[13px]"
                      title={rowVar}
                    >
                      {varLabel(rowVar)}
                    </th>
                    {variables.map((colVar) => {
                      const { pair, self } = cellFor(rowVar, colVar);
                      if (self) {
                        return (
                          <td
                            key={colVar}
                            className="h-9 rounded-[3px] bg-foreground/[0.08] sm:h-11 lg:h-16"
                            aria-hidden
                          />
                        );
                      }
                      if (!pair) {
                        return (
                          <td
                            key={colVar}
                            className="h-9 rounded-[3px] bg-foreground/[0.02] text-center text-[8px] text-tertiary/40 sm:h-11 lg:h-16"
                            aria-label={`${varLabel(rowVar)} và ${varLabel(colVar)}: không có dữ liệu`}
                          >
                            ·
                          </td>
                        );
                      }
                      const reliable = pair.reliable;
                      const aria = `${varLabel(rowVar)} và ${varLabel(colVar)}: r ${fmtR(
                        pair.r,
                      )}, n=${pair.n}${reliable ? "" : ", chưa đủ dữ liệu"}`;
                      const title = reliable
                        ? `r=${pair.r.toFixed(2)} · n=${pair.n}`
                        : `n=${pair.n}, chưa đủ dữ liệu`;
                      return (
                        <td
                          key={colVar}
                          title={title}
                          aria-label={aria}
                          style={reliable ? undefined : HATCH_STYLE}
                          className={cn(
                            "h-9 rounded-[3px] text-center align-middle font-mono text-[9px] tabular-nums sm:h-11 sm:text-[11px] lg:h-16 lg:text-[13px]",
                            reliable
                              ? cn(cellBg(pair.r), "text-foreground/90")
                              : "bg-foreground/[0.04] text-tertiary/60",
                          )}
                        >
                          {fmtR(pair.r)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] text-tertiary">
            <span className="flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-emerald-500/55" />
              Cùng chiều (+)
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-rose-500/55" />
              Ngược chiều (−)
            </span>
            <span className="flex items-center gap-1">
              <span
                style={HATCH_STYLE}
                className="inline-block h-2.5 w-2.5 rounded-[2px] bg-foreground/[0.06]"
              />
              Chưa đủ dữ liệu (n&lt;10)
            </span>
          </div>
        </>
      )}
    </div>
  );
}
