export type ScheduleStatus = "past" | "current" | "future";

export interface ScheduleItem {
  start: string;
  end: string;
  title: string;
  color: string;
  status: ScheduleStatus;
  event_id?: string | null;
  calendar?: string | null;
  calendar_id?: string | null;
}

export interface ReadToolBreadcrumb {
  tool: string;
  summary: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  readBreadcrumbs?: ReadToolBreadcrumb[];
}

export interface ChatHistoryItem {
  id: string;
  title: string;
  timestamp: string;
  preview: string;
}

export const mock = {
  user: { name: "Quan", timezone: "Asia/Ho_Chi_Minh" },
  date: "2026-05-26",
  greeting_time: "08:45",
  greeting_date: "Thứ Ba 26 tháng 5",
  weather: { temp_c: 28, icon: "🌤" },
  recovery_score: 87,
  recovery_state: "optimal" as "optimal" | "caution" | "strain",
  health: {
    sleep_hours: 6.2,
    hrv_ms: 58.4,
    hrv_delta_pct: 12,
    rhr_bpm: 49,
    rhr_delta_bpm: -14,
    steps: 335,
    exercise_min: 5,
    // Tier 2/3 — only populated from backend; mock defaults to null
    active_energy_kj: null as number | null,
    basal_energy_kj: null as number | null,
    spo2_pct: null as number | null,
    resp_rate: null as number | null,
    walking_hr_avg: null as number | null,
    flights_climbed: null as number | null,
    stand_min: null as number | null,
    vo2_max: null as number | null,
    wrist_temp_c: null as number | null,
    walking_speed_kmh: null as number | null,
    walking_step_length_cm: null as number | null,
    walking_asymmetry_pct: null as number | null,
    walking_double_support_pct: null as number | null,
    stair_speed_up_ms: null as number | null,
    stair_speed_down_ms: null as number | null,
    env_audio_db: null as number | null,
    physical_effort: null as number | null,
  },
  health_7day: {
    dates: ["May 20", "May 21", "May 22", "May 23", "May 24", "May 25", "May 26"],
    sleep: [6.5, 7.2, 5.8, 5.7, null, null, 6.2] as (number | null)[],
    hrv: [null, null, 34.3, 50.1, 53.3, 42.3, 58.4] as (number | null)[],
    rhr: [62, 60, 65, 58, 63, 63, 49] as (number | null)[],
    steps: [1628, 2127, 1958, 8507, 2178, 2765, 335] as (number | null)[],
    exercise_min: [] as (number | null)[],
    active_energy_kj: [] as (number | null)[],
    basal_energy_kj: [] as (number | null)[],
    spo2_pct: [] as (number | null)[],
    resp_rate: [] as (number | null)[],
    walking_hr_avg: [] as (number | null)[],
    flights_climbed: [] as (number | null)[],
    stand_min: [] as (number | null)[],
    vo2_max: [] as (number | null)[],
    wrist_temp_c: [] as (number | null)[],
    walking_speed_kmh: [] as (number | null)[],
    walking_step_length_cm: [] as (number | null)[],
    walking_asymmetry_pct: [] as (number | null)[],
    walking_double_support_pct: [] as (number | null)[],
    stair_speed_up_ms: [] as (number | null)[],
    stair_speed_down_ms: [] as (number | null)[],
    env_audio_db: [] as (number | null)[],
    physical_effort: [] as (number | null)[],
  },
  schedule: [
    {
      start: "08:30",
      end: "10:15",
      title: "🍳 Ăn sáng + grocery",
      color: "#A78BFA",
      status: "past",
    },
    {
      start: "10:30",
      end: "12:00",
      title: "🎯 Python Module 2",
      color: "#10B981",
      status: "current",
    },
    { start: "12:00", end: "13:00", title: "🍱 Ăn trưa", color: "#A78BFA", status: "future" },
    { start: "13:30", end: "14:30", title: "🏃 Walk", color: "#F59E0B", status: "future" },
    { start: "15:30", end: "17:00", title: "🎯 Học code", color: "#10B981", status: "future" },
    { start: "17:00", end: "19:00", title: "🏋️ Gym", color: "#F59E0B", status: "future" },
    { start: "19:30", end: "20:30", title: "🎯 Học tiếng Anh", color: "#10B981", status: "future" },
    {
      start: "21:30",
      end: "22:00",
      title: "✓ Evening reflection",
      color: "#A78BFA",
      status: "future",
    },
  ] as ScheduleItem[],
  schedule_footer: "Deep work: 5h30 · Movement: 2h",
  streak_days: 1,
  streak_total: 7,
  streak_last7: [] as boolean[],
  chat_history: [
    {
      id: "today",
      title: "Lịch hôm nay",
      timestamp: "2026-05-26T08:15:00+07:00",
      preview: "Recovery cao...",
    },
    {
      id: "y",
      title: "Phân tích HRV tuần",
      timestamp: "2026-05-25T21:30:00+07:00",
      preview: "7 ngày qua...",
    },
    {
      id: "d2",
      title: "Capture: ý tưởng app",
      timestamp: "2026-05-24T11:00:00+07:00",
      preview: "Note saved...",
    },
  ] as ChatHistoryItem[],
  current_chat_id: "today",
  current_chat_messages: [
    {
      role: "assistant",
      content:
        "Chào buổi sáng Quan ☀️\n\nRecovery hôm nay rất tốt — HRV **58 ms** (+38% so với hôm qua), RHR giảm xuống **49 bpm**. Cơ thể sẵn sàng cho ngày làm việc nặng.\n\nGợi ý:\n- Tận dụng peak buổi chiều cho deep work\n- Gym 17h có thể tập full intensity\n- Walk 13:30 vẫn nên giữ (steps hôm qua hơi thấp)",
    },
    { role: "user", content: "Tóm tắt lịch chiều giúp tôi" },
    {
      role: "assistant",
      content:
        "Chiều của bạn:\n\n- **13:30–14:30** 🏃 Walk — light cardio, bù steps\n- **15:30–17:00** 🎯 Học code — deep work block chính\n- **17:00–19:00** 🏋️ Gym — full intensity OK với recovery hôm nay\n\nKhoảng trống duy nhất: **14:30–15:30** (1h). Bạn muốn dùng cho gì?",
    },
  ] as ChatMessage[],
  suggestions: ["Tóm tắt lịch chiều", "Phân tích sức khoẻ", "Lên kế hoạch tuần", "Capture ý tưởng"],
};
