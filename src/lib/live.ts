/**
 * Composes FastAPI responses into the shape the UI was originally written
 * against (the `mock` object). One hook → drop-in replacement.
 *
 * Falls back to mock data when backend is unreachable, so the UI never goes
 * blank if FastAPI is restarting.
 */
import { useEffect, useMemo, useState } from "react";
import { useToday, useLast7Days, type BackendScheduleBlock } from "@/lib/api";
import { mock, type ScheduleItem, type ScheduleStatus } from "@/lib/mock";

const CAL_COLOR: Record<string, string> = {
  "lịch học": "#10B981",
  "công việc": "#3B82F6",
  "thể thao": "#F59E0B",
  "cá nhân": "#A78BFA",
  Family: "#EF4444",
  primary: "#A78BFA",
};

function blockStatus(start: string, end: string, now: Date): ScheduleStatus {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const s = sh * 60 + sm;
  const e = eh * 60 + em;
  if (nowMin >= e) return "past";
  if (nowMin >= s) return "current";
  return "future";
}

function mapSchedule(blocks: BackendScheduleBlock[], now: Date): ScheduleItem[] {
  return blocks.map((b) => ({
    start: b.start,
    end: b.end,
    title: b.title,
    color: CAL_COLOR[b.calendar] ?? "#A78BFA",
    status: blockStatus(b.start, b.end, now),
    event_id: b.event_id ?? null,
    calendar: b.calendar,
    calendar_id: b.calendar_id ?? null,
  }));
}

// Re-apply the time-dependent `status` to already-mapped schedule items.
// Cheap enough to run every 30s tick without rebuilding the whole model.
function restatusSchedule(items: ScheduleItem[], now: Date): ScheduleItem[] {
  return items.map((item) => {
    const status = blockStatus(item.start, item.end, now);
    return status === item.status ? item : { ...item, status };
  });
}

function deltaPct(today: number | null, prev: number | null): number {
  if (today == null || prev == null || prev === 0) return 0;
  return Math.round(((today - prev) / prev) * 100);
}

function deltaAbs(today: number | null, prev: number | null): number {
  if (today == null || prev == null) return 0;
  return Math.round(today - prev);
}

function recoveryScore(
  hrv: number | null,
  rhr: number | null,
  sleep: number | null,
  hrvBase = 45,
  rhrBase = 60,
): number {
  if (hrv == null && rhr == null && sleep == null) return 0;
  let score = 0;
  let n = 0;
  if (hrv != null) {
    score += Math.max(0, Math.min(100, 50 + (hrv - hrvBase) * 1.5));
    n++;
  }
  if (rhr != null) {
    score += Math.max(0, Math.min(100, 50 + (rhrBase - rhr) * 3));
    n++;
  }
  if (sleep != null) {
    score += Math.max(0, Math.min(100, sleep * 12.5));
    n++;
  }
  return n > 0 ? Math.round(score / n) : 0;
}

function recoveryState(score: number): "optimal" | "caution" | "strain" {
  if (score >= 70) return "optimal";
  if (score >= 45) return "caution";
  return "strain";
}

function fmtGreetingDate(d: Date): string {
  const weekday = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"][
    d.getDay()
  ];
  return `${weekday} ${d.getDate()} tháng ${d.getMonth() + 1}`;
}

function fmtTime(d: Date): string {
  return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
}

function fmt7dayLabel(iso: string): string {
  const d = new Date(iso);
  const month = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ][d.getMonth()];
  return `${month} ${d.getDate()}`;
}

export function useLiveData() {
  const today = useToday();
  const last7 = useLast7Days();
  // Independent 30-second ticker so past/current/future statuses flip in real
  // time without waiting for the next /api/today refetch.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);
  const now = useMemo(() => {
    void tick;
    return new Date();
  }, [tick]);

  // Heavy model: rebuilt ONLY when the underlying data (or error) changes, not
  // on every 30s tick. Schedule statuses + greeting are recomputed cheaply in
  // the time memo below, so the `now` used here is just a transient seed.
  const model = useMemo(() => {
    const now = new Date();
    if (!today.data || !last7.data) {
      // Empty shell instead of mock — avoids the cosmetic flash where mock
      // values (HRV 58, score 87, greeting "08:45 · Thứ Ba 26 tháng 5",
      // and a fake schedule) briefly appear then swap to real values.
      return {
        ...mock,
        _loading: true,
        _error: today.error || last7.error,
        date: now.toISOString().slice(0, 10),
        health_data_date: now.toISOString().slice(0, 10),
        health_no_data: false,
        greeting_time: fmtTime(now),
        greeting_date: fmtGreetingDate(now),
        recovery_score: 0,
        recovery_state: "caution" as const,
        schedule: [],
        schedule_footer: "",
        streak_days: 0,
        streak_total: 7,
        streak_last7: [],
        health: {
          ...mock.health,
          sleep_hours: 0,
          hrv_ms: 0,
          hrv_delta_pct: 0,
          rhr_bpm: 0,
          rhr_delta_bpm: 0,
          steps: 0,
          exercise_min: 0,
        },
      };
    }

    const t = today.data;
    const w = last7.data;
    const len = w.dates.length;
    const lastIdx = len - 1;
    const prevIdx = len - 2;

    const hrv = t.health.hrv_ms;
    const rhr = t.health.rhr_bpm;
    const sleep = t.health.sleep_hours;
    const hrvPrev = prevIdx >= 0 ? w.hrv_ms[prevIdx] : null;
    const rhrPrev = prevIdx >= 0 ? w.rhr_bpm[prevIdx] : null;

    const score = recoveryScore(hrv, rhr, sleep);

    // Dashboard requests today-only data (no fallback to older days). When today
    // has no real activity yet, flag it so the card shows a "no data" state
    // rather than zeros that could be mistaken for real readings.
    const healthNoData =
      hrv == null &&
      rhr == null &&
      t.health.steps == null &&
      t.health.exercise_min == null &&
      t.health.active_energy_kj == null;

    return {
      ...mock,
      _loading: false,
      _error: null,
      date: t.date,
      health_data_date: t.date,
      health_no_data: healthNoData,
      greeting_time: fmtTime(now),
      greeting_date: fmtGreetingDate(now),
      recovery_score: score,
      recovery_state: recoveryState(score),
      health: {
        sleep_hours: sleep ?? 0,
        hrv_ms: hrv ?? 0,
        hrv_delta_pct: deltaPct(hrv, hrvPrev),
        rhr_bpm: rhr ?? 0,
        rhr_delta_bpm: deltaAbs(rhr, rhrPrev),
        steps: t.health.steps ?? 0,
        exercise_min: t.health.exercise_min ?? 0,
        active_energy_kj: t.health.active_energy_kj,
        basal_energy_kj: t.health.basal_energy_kj,
        spo2_pct: t.health.spo2_pct,
        resp_rate: t.health.resp_rate,
        walking_hr_avg: t.health.walking_hr_avg,
        flights_climbed: t.health.flights_climbed,
        stand_min: t.health.stand_min,
        vo2_max: t.health.vo2_max,
        wrist_temp_c: t.health.wrist_temp_c,
        walking_speed_kmh: t.health.walking_speed_kmh,
        walking_step_length_cm: t.health.walking_step_length_cm,
        walking_asymmetry_pct: t.health.walking_asymmetry_pct,
        walking_double_support_pct: t.health.walking_double_support_pct,
        stair_speed_up_ms: t.health.stair_speed_up_ms,
        stair_speed_down_ms: t.health.stair_speed_down_ms,
        env_audio_db: t.health.env_audio_db,
        physical_effort: t.health.physical_effort,
      },
      health_7day: {
        dates: w.dates.map(fmt7dayLabel),
        sleep: w.sleep_hours,
        hrv: w.hrv_ms,
        rhr: w.rhr_bpm,
        steps: w.steps,
        exercise_min: w.exercise_min,
        active_energy_kj: w.active_energy_kj,
        basal_energy_kj: w.basal_energy_kj,
        spo2_pct: w.spo2_pct,
        resp_rate: w.resp_rate,
        walking_hr_avg: w.walking_hr_avg,
        flights_climbed: w.flights_climbed,
        stand_min: w.stand_min,
        vo2_max: w.vo2_max,
        wrist_temp_c: w.wrist_temp_c,
        walking_speed_kmh: w.walking_speed_kmh,
        walking_step_length_cm: w.walking_step_length_cm,
        walking_asymmetry_pct: w.walking_asymmetry_pct,
        walking_double_support_pct: w.walking_double_support_pct,
        stair_speed_up_ms: w.stair_speed_up_ms,
        stair_speed_down_ms: w.stair_speed_down_ms,
        env_audio_db: w.env_audio_db,
        physical_effort: w.physical_effort,
      },
      schedule: mapSchedule(t.schedule, now),
      schedule_footer:
        t.schedule.length > 0
          ? `${t.schedule.length} blocks · ${t.study_today ?? "—"}`
          : "Calendar trống — gõ /morning để lập lịch",
      streak_days: t.streak?.current_days ?? 0,
      streak_total: t.streak?.window ?? 7,
      streak_last7: t.streak?.last7_active ?? [],
      _insight: t.insight,
    };
  }, [today.data, last7.data, today.error, last7.error]);

  // Time-derived overlay: recomputed on every 30s tick, but only touches the
  // fields that actually depend on the wall clock (greeting + schedule status).
  // The heavy `model` above is reused as-is, so health/transactions/etc. don't
  // re-render just because the minute changed.
  return useMemo(
    () => ({
      ...model,
      greeting_time: fmtTime(now),
      greeting_date: fmtGreetingDate(now),
      schedule: restatusSchedule(model.schedule, now),
    }),
    [model, now],
  );
}
