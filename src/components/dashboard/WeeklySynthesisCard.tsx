/**
 * WeeklySynthesisCard — 7-day AI narrative summary for the right sidebar.
 *
 * Pulls episode counts + journal entries from the backend and renders either
 * a "not enough data" placeholder or a templated mock narrative until the
 * backend LLM endpoint ships.
 */
import { useQuery } from "@tanstack/react-query";
import { Sparkles, Calendar } from "lucide-react";
import {
  fetchEpisodesSummary,
  fetchJournalLast7,
  type BackendEpisode,
  type BackendEpisodeSummary,
  type BackendJournalSnapshot,
} from "@/lib/api";

const MIN_MORNING = 3;
const MIN_EVENING = 3;

interface Synthesis {
  morningCount: number;
  eveningCount: number;
  driftCount: number;
  topDrift: BackendEpisode | null;
  moodAvg: number | null;
  energyAvg: number | null;
  journalDays: number;
}

function summarize(episodes: BackendEpisodeSummary, journal: BackendJournalSnapshot[]): Synthesis {
  const moods = journal.map((j) => j.mood).filter((m): m is number => typeof m === "number");
  const energies = journal.map((j) => j.energy).filter((e): e is number => typeof e === "number");
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return {
    morningCount: episodes.by_kind.morning_plan ?? 0,
    eveningCount: episodes.by_kind.evening_review ?? 0,
    driftCount: episodes.by_kind.drift ?? 0,
    topDrift: episodes.recent_drifts[0] ?? null,
    moodAvg: avg(moods),
    energyAvg: avg(energies),
    journalDays: journal.length,
  };
}

// TODO: replace with backend LLM call (POST /api/memory/synthesis/weekly).
function buildNarrative(s: Synthesis): string {
  const parts: string[] = [];
  parts.push(
    `Tuần qua bạn đã log ${s.morningCount} buổi sáng và ${s.eveningCount} buổi tối — nhịp khá đều.`,
  );
  if (s.moodAvg !== null) {
    const mood = s.moodAvg.toFixed(1);
    const energy = s.energyAvg !== null ? s.energyAvg.toFixed(1) : "—";
    parts.push(`Mood trung bình ${mood}/5, energy ${energy}/5 trên ${s.journalDays} ngày journal.`);
  }
  if (s.driftCount > 0 && s.topDrift) {
    parts.push(`Có ${s.driftCount} drift; gần nhất: "${s.topDrift.content.slice(0, 80)}".`);
  } else {
    parts.push("Không có drift đáng kể — kế hoạch khớp thực tế.");
  }
  return parts.join(" ");
}

export function WeeklySynthesisCard() {
  const epQ = useQuery({
    queryKey: ["episodes-summary", 7],
    queryFn: () => fetchEpisodesSummary(7),
    refetchInterval: 5 * 60_000,
    retry: 4,
    retryDelay: (attempt) => Math.min(500 * 2 ** attempt, 4000),
  });
  const jQ = useQuery({
    queryKey: ["journal-last7"],
    queryFn: fetchJournalLast7,
    refetchInterval: 5 * 60_000,
    retry: 4,
    retryDelay: (attempt) => Math.min(500 * 2 ** attempt, 4000),
  });

  const isLoading = epQ.isLoading || jQ.isLoading;
  const isError = Boolean(epQ.error || jQ.error);

  if (isLoading) {
    return (
      <Shell>
        <div className="mt-3 text-[11px] text-tertiary">Đang tải...</div>
      </Shell>
    );
  }
  if (isError || !epQ.data || !jQ.data) {
    return (
      <Shell>
        <div className="mt-3 text-[11px] text-tertiary">Backend chưa khởi động hoặc lỗi.</div>
      </Shell>
    );
  }

  const s = summarize(epQ.data, jQ.data.entries);
  const hasEnough = s.morningCount >= MIN_MORNING && s.eveningCount >= MIN_EVENING;

  return (
    <Shell>
      <div className="mt-3 flex items-baseline gap-2">
        <div className="font-mono text-2xl font-semibold tabular-nums text-foreground">
          {s.morningCount + s.eveningCount}
        </div>
        <div className="text-[11px] text-tertiary">
          phiên · {s.morningCount} sáng / {s.eveningCount} tối
        </div>
      </div>

      {hasEnough ? (
        <div className="mt-3 rounded-md border border-violet/20 bg-violet/5 px-3 py-2.5">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-violet">
            <Sparkles className="h-3 w-3" />
            AI tóm tắt tuần
          </div>
          {/* TODO: replace with backend LLM call. */}
          <p className="text-[12px] leading-relaxed text-foreground">{buildNarrative(s)}</p>
        </div>
      ) : (
        <div className="mt-3 rounded-md border border-dashed border-border bg-background/50 px-3 py-2 text-[11px] leading-relaxed text-tertiary">
          Chưa có đủ data — chạy <span className="font-mono text-foreground">/morning</span> +{" "}
          <span className="font-mono text-foreground">/evening</span> 7 ngày để AI viết tuần. (cần ≥
          {MIN_MORNING} sáng + ≥{MIN_EVENING} tối — hiện {s.morningCount}/{s.eveningCount})
        </div>
      )}

      {(s.moodAvg !== null || s.driftCount > 0) && (
        <div className="mt-3 flex items-center gap-3 border-t border-border pt-3 text-[11px] text-muted-foreground">
          {s.moodAvg !== null && <Stat label="Mood" value={`${s.moodAvg.toFixed(1)}/5`} />}
          {s.energyAvg !== null && <Stat label="Energy" value={`${s.energyAvg.toFixed(1)}/5`} />}
          {s.driftCount > 0 && <Stat label="Drift" value={String(s.driftCount)} />}
        </div>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-[14px] border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
          <Sparkles className="h-3 w-3" />
          Tổng kết tuần
        </div>
        <Calendar className="h-3 w-3 text-tertiary" />
      </div>
      {children}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-1">
      <span className="text-[10px] uppercase tracking-[0.06em] text-tertiary">{label}</span>
      <span className="font-mono tabular-nums text-foreground">{value}</span>
    </div>
  );
}
