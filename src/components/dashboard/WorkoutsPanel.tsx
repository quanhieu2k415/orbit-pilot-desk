import { Dumbbell, Flame, Footprints, MapPin, Mountain } from "lucide-react";
import { useWorkoutsLast7, type WorkoutSession } from "@/lib/api";

const dayLabel = (iso: string): string => {
  const d = new Date(iso + "T00:00:00");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const ms = today.getTime() - d.getTime();
  const days = Math.round(ms / 86_400_000);
  if (days === 0) return "Hôm nay";
  if (days === 1) return "Hôm qua";
  return d.toLocaleDateString("vi-VN", { weekday: "short", day: "2-digit", month: "2-digit" });
};

const timeLabel = (iso: string): string =>
  new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

// Relative "x phút trước" — coarse to dodge useless re-renders every second.
const relativeLabel = (iso: string | null | undefined): string | null => {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  const sec = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (sec < 60) return "vừa xong";
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} phút trước`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr} giờ trước`;
  const days = Math.round(hr / 24);
  return `${days} ngày trước`;
};

const formatNumber = (n: number, decimals = 0): string =>
  n.toLocaleString("vi-VN", { maximumFractionDigits: decimals });

// METs scale: <3 light, 3-6 moderate, 6+ vigorous (per Compendium of Physical Activities).
const metsLabel = (mets: number | null): { text: string; tone: string } | null => {
  if (mets == null) return null;
  if (mets < 3) return { text: "Nhẹ", tone: "text-sky" };
  if (mets < 6) return { text: "Vừa", tone: "text-emerald" };
  return { text: "Cao", tone: "text-amber" };
};

export function WorkoutsPanel() {
  const q = useWorkoutsLast7();
  const data = q.data;

  if (!data) {
    const msg = q.isLoading
      ? "Đang tải…"
      : q.isError
        ? "Không kết nối được backend."
        : "Chưa có dữ liệu workout.";
    return (
      <div className="bp-fade-up flex flex-col gap-3 rounded-[14px] border border-border bg-card p-5">
        <div className="flex items-center gap-2">
          <Dumbbell size={15} className="text-emerald" aria-hidden="true" />
          <h3 className="text-[13px] font-semibold text-foreground">Tập luyện 7 ngày</h3>
        </div>
        <p className={`text-[11px] ${q.isError ? "text-amber" : "text-muted-foreground"}`}>{msg}</p>
      </div>
    );
  }

  const { sessions, summary } = data;
  const syncedRel = relativeLabel(data.last_synced_at);
  const syncedAbs = data.last_synced_at
    ? new Date(data.last_synced_at).toLocaleString("vi-VN")
    : undefined;

  return (
    <div className="bp-fade-up flex flex-col gap-3 rounded-[14px] border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Dumbbell size={15} className="text-emerald" aria-hidden="true" />
          <h3 className="text-[13px] font-semibold text-foreground">Tập luyện 7 ngày</h3>
        </div>
        {syncedRel && (
          <span
            className="text-[10px] text-tertiary"
            title={syncedAbs ? `Workout mới nhất: ${syncedAbs}` : undefined}
          >
            ↻ {syncedRel}
          </span>
        )}
      </div>

      {/* Headline */}
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-mono tabular-nums text-[18px] font-semibold text-foreground">
          {summary.n_sessions}
        </span>
        <span className="text-[11px] text-muted-foreground">session</span>
        <span className="text-[10px] text-tertiary">·</span>
        <span className="font-mono tabular-nums text-[13px] text-foreground">
          {formatNumber(summary.total_duration_min)}
        </span>
        <span className="text-[11px] text-muted-foreground">min</span>
        <span className="text-[10px] text-tertiary">·</span>
        <span className="font-mono tabular-nums text-[13px] text-foreground">
          {formatNumber(summary.total_active_energy_kj)}
        </span>
        <span className="text-[11px] text-muted-foreground">kJ</span>
        {summary.total_distance_km != null && (
          <>
            <span className="text-[10px] text-tertiary">·</span>
            <span className="font-mono tabular-nums text-[13px] text-foreground">
              {formatNumber(summary.total_distance_km, 1)}
            </span>
            <span className="text-[11px] text-muted-foreground">km</span>
          </>
        )}
      </div>

      {/* Active-day strip — ●●○●●●○ */}
      <div className="flex items-center gap-1.5" aria-label="Ngày có tập trong 7 ngày qua">
        {summary.active_days.map((active, i) => (
          <span
            key={summary.dates[i] ?? i}
            title={summary.dates[i]}
            className={`h-2 w-2 rounded-full ${active ? "bg-emerald" : "bg-border"}`}
            aria-hidden="true"
          />
        ))}
        <span className="ml-1 text-[10px] text-tertiary">
          {summary.n_active_days}/{summary.active_days.length} ngày
        </span>
      </div>

      {/* By name breakdown — only when ≥2 types to avoid noise */}
      {Object.keys(summary.by_name).length >= 2 && (
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(summary.by_name)
            .sort((a, b) => b[1] - a[1])
            .map(([name, n]) => (
              <span
                key={name}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5 text-[10px] text-muted-foreground"
              >
                {name} <span className="font-mono tabular-nums text-foreground">{n}</span>
              </span>
            ))}
        </div>
      )}

      {/* Session list */}
      {sessions.length === 0 ? (
        <p className="text-[11px] text-muted-foreground">
          Chưa có session nào trong 7 ngày — nghỉ nhiều rồi đó.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {sessions.map((s) => (
            <SessionRow key={s.id} session={s} />
          ))}
        </ul>
      )}
    </div>
  );
}

function SessionRow({ session: s }: { session: WorkoutSession }) {
  const mets = metsLabel(s.mets);
  return (
    <li className="flex flex-col gap-1 rounded-[10px] border border-border/60 bg-background/40 px-3 py-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col leading-tight">
          <span className="text-[12px] font-medium text-foreground">{s.name}</span>
          <span className="text-[10px] text-tertiary">
            {dayLabel(s.date)} · {timeLabel(s.start)}
          </span>
        </div>
        {mets && (
          <span className={`shrink-0 text-[10px] font-semibold ${mets.tone}`}>
            METs {s.mets!.toFixed(1)} · {mets.text}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-muted-foreground">
        <span className="font-mono tabular-nums text-foreground">{s.duration_min} min</span>
        {s.active_energy_kj != null && (
          <span className="inline-flex items-center gap-1">
            <Flame size={10} aria-hidden="true" />
            {formatNumber(s.active_energy_kj)} kJ
          </span>
        )}
        {s.total_distance_km != null && (
          <span className="inline-flex items-center gap-1">
            <Footprints size={10} aria-hidden="true" />
            {formatNumber(s.total_distance_km, 2)} km
          </span>
        )}
        {s.avg_speed_kmh != null && (
          <span className="font-mono tabular-nums">
            ⌀ {s.avg_speed_kmh.toFixed(1)} km/h
          </span>
        )}
        {s.elevation_up_m != null && s.elevation_up_m > 0 && (
          <span className="inline-flex items-center gap-1">
            <Mountain size={10} aria-hidden="true" />
            {formatNumber(s.elevation_up_m)} m
          </span>
        )}
        {s.location && (
          <span className="inline-flex items-center gap-1">
            <MapPin size={10} aria-hidden="true" />
            {s.location}
          </span>
        )}
      </div>
    </li>
  );
}
