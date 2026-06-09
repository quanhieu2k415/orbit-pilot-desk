import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { useLiveData } from "@/lib/live";
import { MetricDetailDialog } from "./MetricDetailDialog";
import {
  METRICS,
  formatMetric,
  metricsByTier,
  type MetricKey,
  type MetricMeta,
} from "@/lib/metrics-registry";

const EXPANDED_KEY = "buddy.metrics.expanded.v1";

export function MetricGrid() {
  const d = useLiveData();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<MetricKey | null>(null);
  // Always start false to match SSR — TanStack Start has no localStorage on
  // the server, so reading it during useState init would cause a hydration
  // mismatch. Hydrate the real preference in useEffect after mount.
  const [expanded, setExpanded] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(EXPANDED_KEY) === "1") setExpanded(true);
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(EXPANDED_KEY, expanded ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [expanded, hydrated]);

  // Tier 1 always; Tier 2+3 shown when expanded. We deliberately show ALL of
  // them (not just ones with data) so users can see the full registry and
  // understand "—" means "no data today" rather than "feature missing".
  const tier1 = metricsByTier(1);
  const extras = METRICS.filter((m) => m.tier > 1);

  function openDetail(k: MetricKey) {
    setActive(k);
    setOpen(true);
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {tier1.map((m) => (
          <MetricMini key={m.key} meta={m} live={d} onClick={() => openDetail(m.key)} />
        ))}
        {expanded &&
          extras.map((m) => (
            <MetricMini key={m.key} meta={m} live={d} onClick={() => openDetail(m.key)} />
          ))}
      </div>

      {extras.length > 0 && (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-[10px] border border-border bg-card py-1.5 text-[11px] font-medium text-muted-foreground transition hover:border-foreground/20 hover:bg-card-hover hover:text-foreground"
        >
          <span>{expanded ? "Thu gọn" : `Xem thêm ${extras.length} chỉ số`}</span>
          <ChevronDown
            size={12}
            className={`transition-transform ${expanded ? "rotate-180" : ""}`}
          />
        </button>
      )}

      <MetricDetailDialog open={open} onOpenChange={setOpen} metric={active} />
    </>
  );
}

interface LiveShape {
  health: Record<string, number | null>;
  health_7day: Record<string, (number | null)[] | string[]>;
}

function MetricMini({
  meta,
  live,
  onClick,
}: {
  meta: MetricMeta;
  live: unknown;
  onClick: () => void;
}) {
  const d = live as LiveShape;
  const today = d.health?.[meta.todayField] ?? null;
  const series = (d.health_7day?.[meta.seriesField] ?? []) as (number | null)[];
  const cleaned = series.map((v, i) => ({ i, v: v ?? 0 })).filter((p) => series[p.i] != null);
  const id = `g-${meta.key}`;

  return (
    <button
      type="button"
      onClick={onClick}
      className="bp-fade-up flex flex-col gap-1.5 rounded-[10px] border border-border bg-card p-3 text-left transition hover:border-foreground/20 hover:bg-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/20"
    >
      <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
        {meta.label}
      </div>
      <div
        className={`font-mono tabular-nums text-[20px] font-semibold leading-none ${today == null ? "text-tertiary" : "text-foreground"}`}
      >
        {formatMetric(today, meta)}
      </div>
      <div className="h-6 w-full">
        {cleaned.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={cleaned} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={meta.color} stopOpacity={0.5} />
                  <stop offset="100%" stopColor={meta.color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="v"
                stroke={meta.color}
                strokeWidth={1.25}
                fill={`url(#${id})`}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : null}
      </div>
    </button>
  );
}
