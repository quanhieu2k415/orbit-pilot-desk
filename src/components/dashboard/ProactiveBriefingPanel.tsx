import { useCallback, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckSquare,
  Lightbulb,
  Loader2,
  RefreshCw,
  RotateCcw,
  X,
} from "lucide-react";
import { useProactiveBriefing, type ProactiveBriefingItem } from "@/lib/api";
import { cn } from "@/lib/utils";

// Briefing items are recomputed server-side every request (no backend dismiss),
// so we hide them client-side. The dismissed ids live in localStorage; since the
// data regenerates, an "un-hide all" affordance keeps a mistaken dismiss recoverable.
const DISMISSED_BRIEFING_KEY = "buddy.dismissedBriefing";

function readDismissedBriefing(): Set<string> {
  if (typeof localStorage === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(DISMISSED_BRIEFING_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x): x is string => typeof x === "string")) : new Set();
  } catch {
    return new Set();
  }
}

function writeDismissedBriefing(ids: Set<string>) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(DISMISSED_BRIEFING_KEY, JSON.stringify([...ids]));
  } catch {
    /* storage full / disabled — degrade to in-memory only */
  }
}

const SOURCE_LABEL: Record<string, string> = {
  tasks: "Tasks",
  notifications: "Notify",
  workflows: "Workflow",
  meetings: "Meeting",
  personal_context: "Context",
  weather: "Weather",
};

function severityClass(severity: ProactiveBriefingItem["severity"]) {
  if (severity === "critical") return "border-red/30 bg-red/10 text-red";
  if (severity === "warning") return "border-amber/30 bg-amber/10 text-amber";
  return "border-border bg-background/45 text-muted-foreground";
}

/** Scroll the schedule panel into view and focus it for keyboard users. */
function focusSchedulePanel() {
  if (typeof document === "undefined") return;
  const el = document.getElementById("schedule-panel");
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  // Focus after the scroll settles so screen readers land on the panel.
  window.setTimeout(() => el.focus({ preventScroll: true }), 320);
}

/**
 * Maps a backend `suggested_action` hint to a safe client-only behavior.
 * Returns null when there is no obvious safe mapping — in that case we render
 * the action as plain text instead of faking a button.
 * TODO: when a real execute endpoint ships, route server-side actions here
 * (e.g. POST /api/proactive/{id}/execute) instead of only local navigation.
 */
const CLIENT_ACTIONS: Record<string, { label: string; run: () => void }> = {
  review_calendar_weather: { label: "Xem lịch", run: focusSchedulePanel },
  review_outdoor_calendar: { label: "Xem lịch", run: focusSchedulePanel },
  replan_day_light: { label: "Xem lịch", run: focusSchedulePanel },
};

function BriefingItemRow({
  item,
  onDismiss,
}: {
  item: ProactiveBriefingItem;
  onDismiss: () => void;
}) {
  const mapped = item.suggested_action ? CLIENT_ACTIONS[item.suggested_action] : undefined;
  return (
    <li className={cn("rounded-md border px-2 py-1.5", severityClass(item.severity))}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[11px] font-medium text-foreground">{item.title}</div>
          <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug opacity-85">{item.detail}</p>
          {item.action &&
            (mapped ? (
              <button
                type="button"
                onClick={mapped.run}
                className="mt-1.5 inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-card/60 px-2 text-[10px] font-medium text-foreground transition-colors duration-200 hover:bg-card-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald/50"
                title={item.action}
              >
                <CalendarDays className="h-3 w-3" />
                {mapped.label}
              </button>
            ) : (
              // No safe client mapping — show the suggested action text, no fake button.
              <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-muted-foreground">
                {item.action}
              </p>
            ))}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="rounded border border-border/70 bg-card/50 px-1 py-0.5 text-[9px] uppercase tracking-[0.04em] text-tertiary">
            {SOURCE_LABEL[item.source] ?? item.source}
          </span>
          <button
            type="button"
            aria-label="Ẩn gợi ý"
            title="Ẩn gợi ý"
            onClick={onDismiss}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-tertiary transition-colors duration-200 hover:bg-card-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald/50"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </li>
  );
}

export function ProactiveBriefingPanel() {
  const briefing = useProactiveBriefing();
  const [dismissed, setDismissed] = useState<Set<string>>(readDismissedBriefing);

  const dismissItem = useCallback((id: string) => {
    setDismissed((prev) => {
      const next = new Set(prev);
      next.add(id);
      writeDismissedBriefing(next);
      return next;
    });
  }, []);

  const unhideAll = useCallback(() => {
    setDismissed(() => {
      const next = new Set<string>();
      writeDismissedBriefing(next);
      return next;
    });
  }, []);

  const data = briefing.data;
  const alerts = data?.alerts ?? [];
  const pending = data?.pending_actions ?? [];
  const suggestions = data?.suggestions ?? [];
  const allItems = [...alerts, ...pending, ...suggestions];
  const visibleItems = allItems.filter((item) => !dismissed.has(item.id));
  const topItems = visibleItems.slice(0, 5);
  const hiddenCount = allItems.length - visibleItems.length;

  return (
    <div className="rounded-[14px] border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
            <Lightbulb className="h-3 w-3" />
            Proactive briefing
          </div>
          <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] text-tertiary">
            <span className="inline-flex items-center gap-1 rounded border border-border bg-background/35 px-1.5 py-0.5">
              <AlertTriangle className="h-3 w-3" />
              {alerts.length}
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-border bg-background/35 px-1.5 py-0.5">
              <CheckSquare className="h-3 w-3" />
              {pending.length}
            </span>
            <span>{suggestions.length} gợi ý</span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={unhideAll}
              title="Hiện lại các gợi ý đã ẩn"
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-md px-2 text-[10px] font-medium text-tertiary transition-colors duration-200 hover:bg-card-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald/50"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Hiện lại đã ẩn ({hiddenCount})
            </button>
          )}
          <button
            type="button"
            aria-label="Làm mới briefing"
            title="Làm mới"
            onClick={() => briefing.refetch()}
            disabled={briefing.isFetching}
            className="rounded p-1 text-tertiary transition hover:bg-background hover:text-foreground disabled:opacity-40"
          >
            {briefing.isFetching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {briefing.isLoading ? (
        <div className="mt-3 text-[11px] text-tertiary">Đang tổng hợp...</div>
      ) : briefing.error ? (
        <div className="mt-3 rounded-md border border-red/25 bg-red/10 px-2 py-1.5 text-[11px] text-red">
          {briefing.error instanceof Error ? briefing.error.message : "Không tải được briefing."}
        </div>
      ) : topItems.length === 0 ? (
        <div className="mt-3 rounded-md border border-dashed border-border bg-background/50 px-3 py-2 text-[11px] leading-relaxed text-tertiary">
          Không có cảnh báo mới.
        </div>
      ) : (
        <ul className="mt-3 flex flex-col gap-1.5">
          {topItems.map((item) => (
            <BriefingItemRow key={item.id} item={item} onDismiss={() => dismissItem(item.id)} />
          ))}
        </ul>
      )}
    </div>
  );
}
