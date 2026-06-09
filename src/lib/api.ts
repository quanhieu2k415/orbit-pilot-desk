/**
 * Buddy Pilot backend client.
 *
 * Talks to FastAPI on http://127.0.0.1:8000 by default; override with
 * VITE_BACKEND_URL.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const BACKEND_URL =
  (typeof import.meta !== "undefined" &&
    (import.meta as { env?: { VITE_BACKEND_URL?: string } }).env?.VITE_BACKEND_URL) ||
  "http://127.0.0.1:8000";

export interface BackendHealth {
  // Tier 1
  sleep_hours: number | null;
  sleep_deep_hours: number | null;
  sleep_rem_hours: number | null;
  hrv_ms: number | null;
  rhr_bpm: number | null;
  steps: number | null;
  // Tier 2
  exercise_min: number | null;
  active_energy_kj: number | null;
  basal_energy_kj: number | null;
  spo2_pct: number | null;
  resp_rate: number | null;
  walking_hr_avg: number | null;
  flights_climbed: number | null;
  stand_min: number | null;
  // Tier 3
  vo2_max: number | null;
  wrist_temp_c: number | null;
  walking_speed_kmh: number | null;
  walking_step_length_cm: number | null;
  walking_asymmetry_pct: number | null;
  walking_double_support_pct: number | null;
  stair_speed_up_ms: number | null;
  stair_speed_down_ms: number | null;
  env_audio_db: number | null;
  physical_effort: number | null;
}

export interface BackendScheduleBlock {
  start: string;
  end: string;
  title: string;
  calendar: string;
  event_id?: string | null;
  calendar_id?: string | null;
}

export interface BackendJournalSnapshot {
  date: string;
  mood: number | null;
  energy: number | null;
  context: string | null;
  note: string | null;
}

export interface BackendStreak {
  current_days: number;
  window: number;
  last7_active: boolean[];
  last_active_date: string | null;
  today_active: boolean;
}

export interface BackendToday {
  date: string;
  health: BackendHealth;
  schedule: BackendScheduleBlock[];
  study_today: string | null;
  insight: string;
  journal: BackendJournalSnapshot | null;
  streak: BackendStreak | null;
}

export interface JournalUpsertPayload {
  mood?: number | null;
  energy?: number | null;
  context?: string | null;
  note?: string | null;
}

export const postJournal = (payload: JournalUpsertPayload) =>
  fetchJsonMethod<BackendJournalSnapshot>("/api/journal", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const fetchJournalLast7 = () =>
  fetchJson<{ entries: BackendJournalSnapshot[] }>("/api/journal/last7");

export interface BackendLast7 {
  dates: string[];
  // Tier 1
  sleep_hours: (number | null)[];
  hrv_ms: (number | null)[];
  rhr_bpm: (number | null)[];
  steps: (number | null)[];
  // Tier 2
  exercise_min: (number | null)[];
  active_energy_kj: (number | null)[];
  basal_energy_kj: (number | null)[];
  spo2_pct: (number | null)[];
  resp_rate: (number | null)[];
  walking_hr_avg: (number | null)[];
  flights_climbed: (number | null)[];
  stand_min: (number | null)[];
  // Tier 3
  vo2_max: (number | null)[];
  wrist_temp_c: (number | null)[];
  walking_speed_kmh: (number | null)[];
  walking_step_length_cm: (number | null)[];
  walking_asymmetry_pct: (number | null)[];
  walking_double_support_pct: (number | null)[];
  stair_speed_up_ms: (number | null)[];
  stair_speed_down_ms: (number | null)[];
  env_audio_db: (number | null)[];
  physical_effort: (number | null)[];
}

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BACKEND_URL}${path}`);
  if (!res.ok) throw new Error(`${path} → ${res.status}`);
  return (await res.json()) as T;
}

export const fetchToday = () => fetchJson<BackendToday>("/api/today");
export const fetchLast7Days = () => fetchJson<BackendLast7>("/api/health/last7days");

export interface BackendCompletionDay {
  date: string;
  planned: number;
  completed: number;
}
export interface BackendCompletionLast7 {
  days: BackendCompletionDay[];
}
export const fetchCompletionLast7 = () =>
  fetchJson<BackendCompletionLast7>("/api/completion/last7");

export interface BackendCompletionCategory {
  category: string;
  total: number;
  completed: number;
  rate: number;
}
export interface BackendCompletionByCategory {
  categories: BackendCompletionCategory[];
}
export const fetchCompletionByCategory = () =>
  fetchJson<BackendCompletionByCategory>("/api/completion/by_category");

// --- Health daily readiness vs personal baseline -----------------------------

export interface BackendHealthSignal {
  metric: string;
  label: string;
  value: number | null;
  baseline: number | null;
  delta_pct: number | null;
  severity: "good" | "warn";
  note: string;
}
export interface BackendHealthDaily {
  date: string;
  readiness: string;
  score: number;
  sample_days: number;
  baseline_ready: boolean;
  signals: BackendHealthSignal[];
  summary: string;
}
export const fetchHealthDaily = () => fetchJson<BackendHealthDaily>("/api/health/daily");

// --- System status API -------------------------------------------------------

export interface BackendHealthStatus {
  available: boolean;
  fresh: boolean;
  last_export_iso: string | null;
  age_hours: number | null;
  zip_path: string | null;
  message?: string;
  error?: string;
}

export interface BackendScheduleCacheStatus {
  date: string;
  available: boolean;
  fresh: boolean;
  stale: boolean;
  entries: number;
  fetched_at: string | null;
  refresh_in_flight: boolean;
  ttl_seconds: number;
}

export interface BackendSystemStatus {
  backend: string;
  timestamp: string;
  config: {
    frontend_origins?: string[];
    gcal_available?: boolean;
    gcal_background_scans_enabled?: boolean;
    gcal_schedule_calendars?: string[];
    gcal_schedule_cache_ttl_seconds?: number;
    [key: string]: unknown;
  };
  health: BackendHealthStatus;
  calendar: {
    background_scan_enabled?: boolean;
    schedule_cache?: BackendScheduleCacheStatus;
    [key: string]: unknown;
  };
}

export type BackendSystemStatusResult =
  | { available: true; status: number; data: BackendSystemStatus }
  | { available: false; status: number | null; message: string };

export async function fetchSystemStatus(): Promise<BackendSystemStatusResult> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/system/status`);
    if (!res.ok) {
      let message = `/api/system/status → ${res.status}`;
      try {
        const body = (await res.json()) as { detail?: string; message?: string };
        message = body.detail ?? body.message ?? message;
      } catch {
        /* response was not JSON */
      }
      return { available: false, status: res.status, message };
    }
    return {
      available: true,
      status: res.status,
      data: (await res.json()) as BackendSystemStatus,
    };
  } catch (err) {
    return {
      available: false,
      status: null,
      message: err instanceof Error ? err.message : "Không kết nối được backend status.",
    };
  }
}

export function useSystemStatus() {
  return useQuery({
    queryKey: ["system-status"],
    queryFn: fetchSystemStatus,
    refetchInterval: 10_000,
    retry: false,
  });
}

// --- Assistant readiness API ------------------------------------------------

export type BackendAssistantReadinessStatus = "pass" | "warn" | "fail";

export interface BackendAssistantReadinessCheck {
  id: string;
  label: string;
  status: BackendAssistantReadinessStatus;
  weight: number;
  detail: string;
}

export interface BackendAssistantReadiness {
  score: number;
  level: "ready" | "usable" | "degraded" | "blocked";
  generated_at: string;
  checks: BackendAssistantReadinessCheck[];
  next_actions: string[];
}

export type BackendAssistantReadinessResult =
  | { available: true; status: number; data: BackendAssistantReadiness }
  | { available: false; status: number | null; message: string };

export async function fetchAssistantReadiness(): Promise<BackendAssistantReadinessResult> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/assistant/readiness`);
    if (!res.ok) {
      let message = `/api/assistant/readiness → ${res.status}`;
      try {
        const body = (await res.json()) as { detail?: string; message?: string };
        message = body.detail ?? body.message ?? message;
      } catch {
        /* response was not JSON */
      }
      return { available: false, status: res.status, message };
    }
    return {
      available: true,
      status: res.status,
      data: (await res.json()) as BackendAssistantReadiness,
    };
  } catch (err) {
    return {
      available: false,
      status: null,
      message: err instanceof Error ? err.message : "Không kết nối được readiness API.",
    };
  }
}

export function useAssistantReadiness() {
  return useQuery({
    queryKey: ["assistant-readiness"],
    queryFn: fetchAssistantReadiness,
    refetchInterval: 10_000,
    retry: false,
  });
}

// --- Personal context API ----------------------------------------------------

export interface BackendPersonalContext {
  memory_count?: number;
  memories?: unknown[];
  journal?: BackendJournalSnapshot | null;
  journal_signal?: string | null;
  completion_count?: number;
  completion_status?: string | Record<string, unknown> | null;
  context_status?: string | null;
  unknowns?: string[];
  gaps?: string[];
  [key: string]: unknown;
}

export type BackendPersonalContextResult =
  | { available: true; status: number; data: BackendPersonalContext }
  | { available: false; status: number | null; message: string };

export async function fetchPersonalContext(): Promise<BackendPersonalContextResult> {
  try {
    const res = await fetch(`${BACKEND_URL}/api/personal/context`);
    if (!res.ok) {
      let message = `/api/personal/context → ${res.status}`;
      try {
        const body = (await res.json()) as { detail?: string; message?: string };
        message = body.detail ?? body.message ?? message;
      } catch {
        /* response was not JSON */
      }
      return { available: false, status: res.status, message };
    }
    return {
      available: true,
      status: res.status,
      data: (await res.json()) as BackendPersonalContext,
    };
  } catch (err) {
    return {
      available: false,
      status: null,
      message: err instanceof Error ? err.message : "Không kết nối được backend context.",
    };
  }
}

// --- Memory API --------------------------------------------------------------

export type MemoryType = "user" | "preference" | "goal";

export interface BackendMemoryFact {
  id: string;
  text: string;
  type: MemoryType;
  created_at: string;
}

/**
 * Retry a fetch fn up to maxAttempts times with exponential backoff.
 * Only retries on network errors (TypeError: Failed to fetch) or 5xx responses.
 * Does NOT retry 4xx (client errors like 400/404/422).
 */
async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const isNetworkError = err instanceof TypeError;
      const isServerError = err instanceof Error && /→ (5\d\d)/.test(err.message);
      // Don't retry client errors (4xx) or the last attempt
      if ((!isNetworkError && !isServerError) || attempt === maxAttempts - 1) break;
      // Exponential backoff: 300ms, 900ms, 2700ms …
      await new Promise((r) => setTimeout(r, 300 * 3 ** attempt));
    }
  }
  throw lastErr;
}

async function fetchJsonMethod<T>(path: string, init: RequestInit): Promise<T> {
  return withRetry(async () => {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...init,
    });
    if (!res.ok) throw new Error(`${init.method ?? "GET"} ${path} → ${res.status}`);
    return (await res.json()) as T;
  });
}

export const fetchMemories = (type?: MemoryType) => {
  const qs = type ? `?type=${encodeURIComponent(type)}` : "";
  return fetchJson<{ memories: BackendMemoryFact[] }>(`/api/memory${qs}`);
};

export const createMemory = (text: string, type: MemoryType = "user") =>
  fetchJsonMethod<BackendMemoryFact>("/api/memory", {
    method: "POST",
    body: JSON.stringify({ text, type }),
  });

export const createMemories = (texts: string[], type: MemoryType = "user") =>
  fetchJsonMethod<{ memories: BackendMemoryFact[] }>("/api/memory/batch", {
    method: "POST",
    body: JSON.stringify({ texts, type }),
  });

export const deleteMemory = (id: string) =>
  fetchJsonMethod<{ ok: boolean }>(`/api/memory/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });

export const clearMemories = () =>
  fetchJsonMethod<{ deleted: number }>("/api/memory", { method: "DELETE" });

// --- Episodes API ------------------------------------------------------------

export type EpisodeKind =
  | "morning_plan"
  | "evening_review"
  | "completion"
  | "drift"
  | "health"
  | "note";

export interface BackendEpisode {
  id: string;
  date: string;
  kind: EpisodeKind;
  content: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface BackendEpisodeSummary {
  since: string;
  until: string;
  days: number;
  total: number;
  by_kind: Partial<Record<EpisodeKind, number>>;
  recent_drifts: BackendEpisode[];
}

export const fetchEpisodesSummary = (days = 7) =>
  fetchJson<BackendEpisodeSummary>(`/api/memory/episodes/summary?days=${days}`);

export interface EpisodeCreatePayload {
  kind: EpisodeKind;
  content: string;
  date?: string | null;
  metadata?: Record<string, unknown> | null;
}

export const createEpisode = (payload: EpisodeCreatePayload) =>
  fetchJsonMethod<BackendEpisode>("/api/memory/episode", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export function useEpisodesSummary(days = 7) {
  return useQuery({
    queryKey: ["episodes-summary", days],
    queryFn: () => fetchEpisodesSummary(days),
    refetchInterval: 30_000,
    ..._resilientRetry,
  });
}

const _resilientRetry = {
  retry: 4,
  retryDelay: (attempt: number) => Math.min(500 * 2 ** attempt, 4000),
};

export function useToday() {
  return useQuery({
    queryKey: ["today"],
    queryFn: fetchToday,
    refetchInterval: 30_000,
    ..._resilientRetry,
  });
}

export function useLast7Days() {
  return useQuery({
    queryKey: ["last7"],
    queryFn: fetchLast7Days,
    refetchInterval: 60_000,
    ..._resilientRetry,
  });
}

// Health export pipeline freshness (source: iCloud .hae sync). The endpoint
// returns 200 even when unavailable, so map a non-2xx to an explicit "down"
// shape rather than throwing.
async function fetchHealthStatus(): Promise<BackendHealthStatus> {
  const res = await fetch(`${BACKEND_URL}/api/health/status`);
  if (!res.ok) {
    return {
      available: false,
      fresh: false,
      last_export_iso: null,
      age_hours: null,
      zip_path: null,
      error: `/api/health/status → ${res.status}`,
    };
  }
  return (await res.json()) as BackendHealthStatus;
}

export function useHealthStatus() {
  return useQuery({
    queryKey: ["health-status"],
    queryFn: fetchHealthStatus,
    refetchInterval: 60_000,
    ..._resilientRetry,
  });
}

// --- Habits ------------------------------------------------------------------

export interface Habit {
  id: string;
  name: string;
  emoji: string;
  done_today: boolean;
  streak: number;
  last7: boolean[];
  created_at: string;
}

export interface HabitsResponse {
  date: string;
  habits: Habit[];
  done_count: number;
  total: number;
}

async function fetchHabits(): Promise<HabitsResponse> {
  const res = await fetch(`${BACKEND_URL}/api/habits`);
  if (!res.ok) throw new Error(`/api/habits → ${res.status}`);
  return (await res.json()) as HabitsResponse;
}

export function useHabits() {
  return useQuery({
    queryKey: ["habits"],
    queryFn: fetchHabits,
    refetchInterval: 60_000,
    ..._resilientRetry,
  });
}

async function createHabitReq(body: { name: string; emoji?: string }): Promise<Habit> {
  const res = await fetch(`${BACKEND_URL}/api/habits`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`create habit → ${res.status}`);
  return (await res.json()) as Habit;
}

async function toggleHabitReq(id: string): Promise<Habit> {
  const res = await fetch(`${BACKEND_URL}/api/habits/${id}/toggle`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  if (!res.ok) throw new Error(`toggle habit → ${res.status}`);
  return (await res.json()) as Habit;
}

async function deleteHabitReq(id: string): Promise<void> {
  const res = await fetch(`${BACKEND_URL}/api/habits/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`delete habit → ${res.status}`);
}

export function useCreateHabit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createHabitReq,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["habits"] });
    },
  });
}

export function useToggleHabit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: toggleHabitReq,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["habits"] });
      qc.invalidateQueries({ queryKey: ["brain-daily"] }); // coach reads habit %
    },
  });
}

export function useDeleteHabit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteHabitReq,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["habits"] });
    },
  });
}

// --- Rolling fitness session -------------------------------------------------

export interface TodaySession {
  date: string;
  session: ProgramDay | null;
  done_today: boolean;
  cycle_position: number; // 1-based position in the training cycle
  cycle_length: number;
  rest_day: boolean;
  note: string;
}

async function fetchTodaySession(): Promise<TodaySession> {
  const res = await fetch(`${BACKEND_URL}/api/fitness/program/today`);
  if (!res.ok) throw new Error(`/api/fitness/program/today → ${res.status}`);
  return (await res.json()) as TodaySession;
}

export function useTodaySession() {
  return useQuery({
    queryKey: ["today-session"],
    queryFn: fetchTodaySession,
    refetchInterval: 60_000,
    ..._resilientRetry,
  });
}

export function usePersonalContext() {
  return useQuery({
    queryKey: ["personal-context"],
    queryFn: fetchPersonalContext,
    refetchInterval: 30_000,
    retry: false,
  });
}

// --- Calendar mutate API -----------------------------------------------------

export interface BackendCalendarRef {
  id: string;
  summary: string;
  primary: boolean;
}

export interface CalendarEventPayload {
  title: string;
  start: string;
  end: string;
  calendar: string;
  description?: string;
}

export interface CalendarEventUpdate {
  title?: string;
  start?: string;
  end?: string;
  description?: string;
}

export interface BackendCalendarEventResponse {
  ok: boolean;
  event_id: string;
  calendar_id: string;
  html_link: string | null;
}

export const fetchCalendars = () => fetchJson<BackendCalendarRef[]>("/api/calendar/calendars");

export const createCalendarEvent = (payload: CalendarEventPayload) =>
  fetchJsonMethod<BackendCalendarEventResponse>("/api/calendar/event", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateCalendarEvent = (
  eventId: string,
  calendar: string,
  patch: CalendarEventUpdate,
) => {
  const qs = new URLSearchParams({ calendar }).toString();
  return fetchJsonMethod<BackendCalendarEventResponse>(
    `/api/calendar/event/${encodeURIComponent(eventId)}?${qs}`,
    { method: "PATCH", body: JSON.stringify(patch) },
  );
};

export const deleteCalendarEvent = (eventId: string, calendar: string) => {
  const qs = new URLSearchParams({ calendar }).toString();
  return fetchJsonMethod<{ ok: boolean }>(
    `/api/calendar/event/${encodeURIComponent(eventId)}?${qs}`,
    { method: "DELETE" },
  );
};

export function useCalendars() {
  return useQuery({
    queryKey: ["calendars"],
    queryFn: fetchCalendars,
    staleTime: 5 * 60_000,
    // Backend can SIGTRAP on Google's SSL hiccup; launchd respawns in ~1s.
    // Retry up to 4 times with exponential backoff to wait it out invisibly.
    retry: 4,
    retryDelay: (attempt) => Math.min(500 * 2 ** attempt, 4000),
  });
}

// --- Notifications API -------------------------------------------------------

export type NotificationKind =
  | "calendar_upcoming"
  | "evening_overdue"
  | "drift_block_start"
  | "proactive_suggestion";

export interface BackendNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  created_at: string;
  dismissed_at: string | null;
  payload: Record<string, unknown> | null;
}

/**
 * Optional signal sent alongside a dismiss so the backend learning loop can
 * weight future suggestions. Backward compatible: omitting it = plain dismiss.
 */
export type DismissFeedback = "not_useful" | "done" | "later";

export const fetchNotifications = () =>
  fetchJson<{ notifications: BackendNotification[] }>("/api/notifications");

export const dismissNotification = (id: string, feedback?: DismissFeedback) =>
  fetchJsonMethod<{ ok: boolean }>(`/api/notifications/${encodeURIComponent(id)}/dismiss`, {
    method: "POST",
    // No body = current behavior. A feedback body is harmlessly ignored by the
    // backend until the learning loop ships, so this is safe to send now.
    ...(feedback ? { body: JSON.stringify({ feedback }) } : {}),
  });

export function useNotifications() {
  return useQuery({
    queryKey: ["notifications"],
    queryFn: fetchNotifications,
    refetchInterval: 30_000,
    ..._resilientRetry,
  });
}

// --- Proactive briefing API -------------------------------------------------

export type BriefingSeverity = "info" | "warning" | "critical";

export interface ProactiveBriefingItem {
  id: string;
  title: string;
  detail: string;
  source: string;
  severity: BriefingSeverity;
  action: string | null;
  /** Machine-readable hint the client maps to a safe local behavior. */
  suggested_action?: string | null;
}

export interface ProactiveBriefing {
  version: "v1";
  alerts: ProactiveBriefingItem[];
  suggestions: ProactiveBriefingItem[];
  pending_actions: ProactiveBriefingItem[];
}

export const fetchProactiveBriefing = () => fetchJson<ProactiveBriefing>("/api/proactive/briefing");

export function useProactiveBriefing() {
  return useQuery({
    queryKey: ["proactive-briefing"],
    queryFn: fetchProactiveBriefing,
    refetchInterval: 30_000,
    ..._resilientRetry,
  });
}

// --- Daily brain API ---------------------------------------------------------

export type BrainActionCategory = "health" | "finance" | "schedule" | "admin" | "general";

export interface BrainAction {
  text: string;
  category: BrainActionCategory;
}

/**
 * A HIGH-RISK calendar move the brain suggests on under-recovered days. The
 * backend validated each against a REAL event, so `event_id`, `calendar`,
 * `title`, and the current times are trustworthy; the brain only chose the new
 * times. Times are HH:MM strings — the backend expands them to ISO with the
 * correct timezone, so the client must pass them through unchanged. NEVER
 * auto-execute: only on an explicit user click.
 */
export interface ProposedReschedule {
  event_id: string;
  /** Calendar id — pass straight to updateCalendarEvent's `calendar` arg. */
  calendar: string;
  title: string;
  current_start: string; // HH:MM
  current_end: string; // HH:MM
  new_start: string; // HH:MM — pass AS-IS; backend converts to ISO
  new_end: string; // HH:MM — pass AS-IS; backend converts to ISO
  reason: string;
}

/**
 * A HIGH-RISK proposed time-block for today's plan. The backend validated each
 * (well-formed times, no overlap with existing events, known calendar), so the
 * client passes the SAME objects straight back to `scheduleBrainBlocks`. Times
 * are HH:MM strings — the backend expands them to ISO with the correct
 * timezone, so the client must pass them through unchanged. NEVER auto-execute:
 * scheduling only happens on an explicit user click.
 */
export interface ProposedBlock {
  title: string;
  start: string; // HH:MM
  end: string; // HH:MM
  calendar: string;
  category: string;
  reason: string;
}

/**
 * A polite reply DRAFT the brain proposes for an unread email worth answering.
 * Approving creates a Gmail DRAFT only — it NEVER sends. The user reviews and
 * sends from Gmail. `body` contains real newlines; render with whitespace
 * preserved. Usually empty; only present when there's unread mail to reply to.
 */
export interface ProposedDraft {
  email_id: string;
  thread_id: string;
  to: string;
  subject: string;
  body: string;
  reason: string;
}

export interface DailyBrain {
  date: string;
  headline: string;
  energy_read: string;
  reasoning: string;
  recommended_actions: BrainAction[];
  watch_outs: string[];
  /** Calendar moves to approve explicitly. Usually empty; tolerate absent. */
  proposed_reschedules?: ProposedReschedule[];
  /** Full day plan to approve once. Usually 0–6 blocks; tolerate absent. */
  proposed_blocks?: ProposedBlock[];
  /** Reply drafts to approve into Gmail. Usually empty; tolerate absent. */
  proposed_drafts?: ProposedDraft[];
  generated_at: string;
  cached: boolean;
  stub: boolean;
}

/** Server-side result of creating a Gmail DRAFT (it is NOT sent). */
export interface CreateDraftResult {
  ok: string;
  draft_id: string;
  message_id: string;
}

export interface CreateBrainDraftPayload {
  to: string;
  subject: string;
  body: string;
  thread_id: string;
}

/** Server-side result of pushing proposed blocks to Google Calendar. */
export interface ScheduleBlocksResult {
  created: number;
  failed: number;
  errors: { title: string; error: string }[];
}

/**
 * Fetch the LLM-synthesized "daily brain" read.
 *
 * The first call of the day runs an LLM and can take ~15-25s; later calls are
 * cached server-side and return instantly. `fetchJson` uses native fetch with
 * no timeout, but we add an explicit ~35s AbortController so a genuinely stuck
 * request fails loudly instead of hanging forever — while still tolerating the
 * slow cold-start path. fetchJsonResilient surfaces the backend's Vietnamese
 * error detail on non-2xx.
 */
export const fetchDailyBrain = (refresh = false) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35_000);
  const suffix = refresh ? "?refresh=1" : "";
  return fetchJsonResilient<DailyBrain>(`/api/brain/daily${suffix}`, {
    signal: controller.signal,
  }).finally(() => clearTimeout(timer));
};

export function useBrainDaily() {
  return useQuery({
    queryKey: ["brain-daily"],
    queryFn: () => fetchDailyBrain(false),
    // Server caches per-day, so don't hammer it.
    staleTime: 5 * 60_000,
    refetchInterval: 10 * 60_000,
    // Cold start can take ~15-25s; one retry is enough and avoids stacking
    // multiple slow LLM requests.
    retry: 1,
  });
}

/**
 * Force-regenerate the daily brain (bypasses the server cache via ?refresh=1)
 * and write the fresh result back into the ["brain-daily"] query cache so the
 * card updates in place. Mirrors the useRefreshNudges() pattern.
 */
export function useRefreshBrainDaily() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => fetchDailyBrain(true),
    onSuccess: (data) => {
      qc.setQueryData(["brain-daily"], data);
    },
  });
}

/**
 * Push an approved set of proposed blocks to Google Calendar in one shot. This
 * is the ONLY call that writes — the backend creates the events AND records
 * them for streak tracking server-side. Pass the SAME block objects the brain
 * returned (HH:MM times unchanged).
 */
export const scheduleBrainBlocks = (blocks: ProposedBlock[]) =>
  fetchJsonResilient<ScheduleBlocksResult>("/api/brain/schedule-blocks", {
    method: "POST",
    body: JSON.stringify({ blocks }),
  });

/**
 * Approve → push today's proposed blocks. On success, invalidate both the
 * schedule (`["today"]`) and the brain read (`["brain-daily"]`) so the new
 * events appear and the plan refreshes.
 */
export function useScheduleBrainBlocks() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (blocks: ProposedBlock[]) => scheduleBrainBlocks(blocks),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["today"] });
      qc.invalidateQueries({ queryKey: ["brain-daily"] });
    },
  });
}

/**
 * Approve → create a Gmail DRAFT for one proposed reply. This creates a DRAFT
 * ONLY — it NEVER sends. The user reviews and sends from Gmail. Pass the SAME
 * fields the brain returned (body keeps its real newlines).
 */
export const createBrainDraft = (payload: CreateBrainDraftPayload) =>
  fetchJsonResilient<CreateDraftResult>("/api/brain/draft-email", {
    method: "POST",
    body: JSON.stringify(payload),
  });

/**
 * Approve → create the Gmail DRAFT. No query invalidation: drafts live in
 * Gmail, not in any cached query here.
 */
export function useCreateBrainDraft() {
  return useMutation({
    mutationFn: (payload: CreateBrainDraftPayload) => createBrainDraft(payload),
  });
}

// --- TTS voice API -----------------------------------------------------------

export interface VoiceOption {
  short_name: string;
  display_name: string;
  gender: string;
}

export interface VoicesResponse {
  voices: VoiceOption[];
  current: string;
}

export const fetchVoices = () => fetchJson<VoicesResponse>("/api/tts/voices");

export const setVoice = (voice: string) =>
  fetchJsonMethod<{ ok: string; voice: string }>("/api/tts/voice", {
    method: "POST",
    body: JSON.stringify({ voice }),
  });

export function useVoices() {
  return useQuery({
    queryKey: ["tts-voices"],
    queryFn: fetchVoices,
    staleTime: 60 * 60_000,
    retry: false,
  });
}

/**
 * Persist the chosen TTS voice. On success, invalidate the voices query so the
 * `current` field reflects the new selection (and the brain speak + cron
 * notifications pick up the new server default).
 */
export function useSetVoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (voice: string) => setVoice(voice),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tts-voices"] });
    },
  });
}

// --- Tasks API ---------------------------------------------------------------

export type BackendTaskStatus = "todo" | "in_progress" | "done" | "blocked";
export type BackendTaskPriority = "low" | "medium" | "high" | "urgent";

export interface BackendTask {
  id: string;
  title: string;
  project: string;
  priority: BackendTaskPriority;
  status: BackendTaskStatus;
  due_date: string | null;
  notes: string | null;
  source: string;
  created_at: string;
  updated_at: string;
}

export interface BackendTaskSummary {
  total: number;
  by_status: Partial<Record<BackendTaskStatus, number>>;
  by_priority: Partial<Record<BackendTaskPriority, number>>;
  by_project: Record<string, number>;
  overdue: number;
  today_due: number;
}

export interface TaskCreatePayload {
  title: string;
  project?: string;
  priority?: BackendTaskPriority;
  due_date?: string | null;
  notes?: string | null;
  source?: string;
}

export type BackendTasksResult =
  | {
      available: true;
      status: number;
      tasks: BackendTask[];
      taskSummary: BackendTaskSummary | null;
      summary: string | null;
    }
  | { available: false; status: number | null; message: string };

function normalizeTasksPayload(payload: unknown): { tasks: BackendTask[] } {
  if (Array.isArray(payload)) return { tasks: payload as BackendTask[] };
  if (!payload || typeof payload !== "object") return { tasks: [] };

  const data = payload as Record<string, unknown>;
  const rawTasks =
    (Array.isArray(data.tasks) && data.tasks) ||
    (Array.isArray(data.items) && data.items) ||
    (Array.isArray(data.results) && data.results) ||
    [];
  return { tasks: rawTasks as BackendTask[] };
}

function normalizeTaskSummaryPayload(payload: unknown): BackendTaskSummary | null {
  if (!payload || typeof payload !== "object") return null;
  const data = payload as Partial<BackendTaskSummary>;
  if (typeof data.total !== "number") return null;
  return {
    total: data.total,
    by_status: data.by_status ?? {},
    by_priority: data.by_priority ?? {},
    by_project: data.by_project ?? {},
    overdue: data.overdue ?? 0,
    today_due: data.today_due ?? 0,
  };
}

function taskSummaryText(summary: BackendTaskSummary | null): string | null {
  if (!summary) return null;
  const open =
    (summary.by_status.todo ?? 0) +
    (summary.by_status.in_progress ?? 0) +
    (summary.by_status.blocked ?? 0);
  const signals = [`${open} mở`, `${summary.by_status.done ?? 0} xong`];
  if (summary.today_due > 0) signals.push(`${summary.today_due} due hôm nay`);
  if (summary.overdue > 0) signals.push(`${summary.overdue} quá hạn`);
  return signals.join(" · ");
}

export async function fetchTasks(): Promise<BackendTasksResult> {
  try {
    const [res, summaryRes] = await Promise.all([
      fetch(`${BACKEND_URL}/api/tasks?include_done=false`),
      fetch(`${BACKEND_URL}/api/tasks/summary`),
    ]);
    if (!res.ok) {
      let message = `/api/tasks → ${res.status}`;
      try {
        const body = (await res.json()) as { detail?: string; message?: string };
        message = body.detail ?? body.message ?? message;
      } catch {
        /* response was not JSON */
      }
      return { available: false, status: res.status, message };
    }
    const normalized = normalizeTasksPayload(await res.json());
    const taskSummary = summaryRes.ok ? normalizeTaskSummaryPayload(await summaryRes.json()) : null;
    return {
      available: true,
      status: res.status,
      ...normalized,
      taskSummary,
      summary: taskSummaryText(taskSummary),
    };
  } catch (err) {
    return {
      available: false,
      status: null,
      message: err instanceof Error ? err.message : "Không kết nối được task API.",
    };
  }
}

export const createTask = (input: string | TaskCreatePayload) => {
  const payload = typeof input === "string" ? { title: input } : input;
  return fetchJsonMethod<BackendTask>("/api/tasks", {
    method: "POST",
    body: JSON.stringify(payload),
  });
};

const createReminder = (payload: {
  title: string;
  notes?: string | null;
  due?: string | null;
  list_name?: string | null;
}) =>
  fetchJsonMethod<unknown>("/api/reminder/create", {
    method: "POST",
    body: JSON.stringify(payload),
  });

const captureNote = (payload: { text: string; tag?: string | null }) =>
  fetchJsonMethod<unknown>("/api/capture", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export function useTasks() {
  return useQuery({
    queryKey: ["tasks"],
    queryFn: fetchTasks,
    refetchInterval: 30_000,
    retry: false,
  });
}

export function useCreateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (title: string) => createTask(title),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export const completeTask = (taskId: string) =>
  fetchJsonMethod<BackendTask>(`/api/tasks/${taskId}/done`, { method: "PATCH" });

export function useCompleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => completeTask(taskId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

// --- Agent action review -----------------------------------------------------

export const AGENT_ACTIONS_STORAGE_KEY = "buddy.agent.actions.v1";

export type AgentActionRiskTier = "low" | "moderate" | "high" | "destructive" | string;

export interface StoredAgentActionSummary {
  action_id: string;
  tool_name: string;
  risk_tier: AgentActionRiskTier;
  requires_approval: boolean;
  reason: string;
  payload_fields: string[];
  payload?: Record<string, unknown>;
  created_at?: string;
  conversation_id?: string;
}

function payloadString(
  payload: Record<string, unknown>,
  key: string,
  options: { required?: boolean; fallback?: string } = {},
): string {
  const value = payload[key];
  if (typeof value === "string" && value.trim()) return value.trim();
  if (!options.required && options.fallback !== undefined) return options.fallback;
  if (!options.required) return "";
  throw new Error(`Action thiếu field bắt buộc: ${key}`);
}

function payloadOptionalString(payload: Record<string, unknown>, key: string): string | null {
  const value = payload[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function payloadNumber(payload: Record<string, unknown>, key: string): number | null {
  const value = payload[key];
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function payloadMemoryType(payload: Record<string, unknown>): MemoryType {
  const value = payload.type;
  return value === "preference" || value === "goal" || value === "user" ? value : "user";
}

function payloadTaskPriority(payload: Record<string, unknown>): BackendTaskPriority {
  const value = payload.priority;
  return value === "low" || value === "high" || value === "urgent" || value === "medium"
    ? value
    : "medium";
}

function payloadCalendarPatch(payload: Record<string, unknown>): CalendarEventUpdate {
  const patch: CalendarEventUpdate = {};
  const title = payloadOptionalString(payload, "title");
  const start = payloadOptionalString(payload, "start");
  const end = payloadOptionalString(payload, "end");
  const description = payloadOptionalString(payload, "description");
  if (title) patch.title = title;
  if (start) patch.start = start;
  if (end) patch.end = end;
  if (description) patch.description = description;
  return patch;
}

export async function executeAgentAction(action: StoredAgentActionSummary): Promise<unknown> {
  const payload = action.payload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Action cũ không có payload đầy đủ. Hãy tạo lại proposal từ chat.");
  }

  switch (action.tool_name) {
    case "save_memory":
      return createMemory(
        payloadString(payload, "fact", { required: true }),
        payloadMemoryType(payload),
      );
    case "create_task":
      return createTask({
        title: payloadString(payload, "title", { required: true }),
        project: payloadString(payload, "project", { fallback: "inbox" }),
        priority: payloadTaskPriority(payload),
        due_date: payloadOptionalString(payload, "due_date"),
        notes: payloadOptionalString(payload, "notes"),
        source: "assistant_approved",
      });
    case "journal_log":
      return postJournal({
        mood: payloadNumber(payload, "mood"),
        energy: payloadNumber(payload, "energy"),
        context: payloadOptionalString(payload, "context"),
        note: payloadOptionalString(payload, "note"),
      });
    case "create_reminder":
      return createReminder({
        title: payloadString(payload, "title", { required: true }),
        notes: payloadOptionalString(payload, "notes"),
        due: payloadOptionalString(payload, "due"),
        list_name: payloadString(payload, "list_name", { fallback: "Reminders" }),
      });
    case "capture_note":
      return captureNote({
        text: payloadString(payload, "text", { required: true }),
        tag: payloadOptionalString(payload, "tag"),
      });
    case "cal_create_event":
      return createCalendarEvent({
        title: payloadString(payload, "title", { required: true }),
        start: payloadString(payload, "start", { required: true }),
        end: payloadString(payload, "end", { required: true }),
        calendar: payloadString(payload, "calendar", { required: true }),
        description: payloadString(payload, "description", { fallback: "" }),
      });
    case "cal_update_event":
      return updateCalendarEvent(
        payloadString(payload, "event_id", { required: true }),
        payloadString(payload, "calendar", { required: true }),
        payloadCalendarPatch(payload),
      );
    case "cal_delete_event":
      return deleteCalendarEvent(
        payloadString(payload, "event_id", { required: true }),
        payloadString(payload, "calendar", { required: true }),
      );
    default:
      throw new Error(`Chưa hỗ trợ execute tool: ${action.tool_name}`);
  }
}

// --- Conversations API -------------------------------------------------------

export interface BackendConversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
  rolling_summary: string | null;
}

export interface BackendMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  created_at: string;
}

export interface BackendConversationDetail {
  conversation: BackendConversation;
  messages: BackendMessage[];
}

export const fetchConversations = () =>
  fetchJson<{ conversations: BackendConversation[] }>("/api/conversations");

export const fetchConversation = (id: string) =>
  fetchJson<BackendConversationDetail>(`/api/conversations/${encodeURIComponent(id)}`);

export const createConversation = (title?: string) =>
  fetchJsonMethod<BackendConversation>("/api/conversations", {
    method: "POST",
    body: JSON.stringify(title ? { title } : {}),
  });

export const appendMessage = (
  convId: string,
  payload: { role: "user" | "assistant" | "system"; content: string },
) =>
  fetchJsonMethod<BackendMessage>(`/api/conversations/${encodeURIComponent(convId)}/messages`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const renameConversation = (id: string, title: string) =>
  fetchJsonMethod<BackendConversation>(`/api/conversations/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ title }),
  });

export const deleteConversation = (id: string) =>
  fetchJsonMethod<{ ok: boolean }>(`/api/conversations/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });

export function useConversations() {
  return useQuery({
    queryKey: ["conversations"],
    queryFn: fetchConversations,
    staleTime: 30_000,
    ..._resilientRetry,
  });
}

export function useConversation(id: string | null | undefined) {
  return useQuery({
    queryKey: ["conversation", id],
    queryFn: () => fetchConversation(id as string),
    enabled: !!id,
    staleTime: 5_000,
    ..._resilientRetry,
  });
}

export function useCreateConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (title?: string) => createConversation(title),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["conversations"] });
    },
  });
}

export function useAppendMessage(convId: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { role: "user" | "assistant" | "system"; content: string }) => {
      if (!convId) throw new Error("appendMessage: missing convId");
      return appendMessage(convId, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["conversations"] });
      if (convId) qc.invalidateQueries({ queryKey: ["conversation", convId] });
    },
  });
}

export function useRenameConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => renameConversation(id, title),
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: ["conversations"] });
      qc.invalidateQueries({ queryKey: ["conversation", id] });
    },
  });
}

export function useDeleteConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteConversation(id),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: ["conversations"] });
      qc.removeQueries({ queryKey: ["conversation", id] });
    },
  });
}

// --- Email triage API -------------------------------------------------------

export type EmailUrgency = "now" | "today" | "this_week" | "none" | "later";
export type EmailCategory =
  | "urgent_human"
  | "personal"
  | "work"
  | "newsletter"
  | "promo"
  | "promotion"
  | "transactional"
  | "social"
  | "other";

export interface BackendEmailTriage {
  message_id: string;
  thread_id: string | null;
  subject: string;
  from_addr: string;
  snippet: string | null;
  received_at: string;
  urgency: EmailUrgency;
  category: EmailCategory;
  action_hint: string | null;
  archived: boolean;
}

export interface EmailTriageFilters {
  category?: EmailCategory;
  urgency?: EmailUrgency | EmailUrgency[];
  include_archived?: boolean;
}

async function fetchJsonResilient<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BACKEND_URL}${path}`, {
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    ...init,
  });
  if (!res.ok) {
    // Surface Vietnamese error from backend (e.g. 503 Gmail OAuth missing).
    let detail = `${init?.method ?? "GET"} ${path} → ${res.status}`;
    try {
      const data = (await res.json()) as { detail?: string; message?: string };
      if (data?.detail) detail = data.detail;
      else if (data?.message) detail = data.message;
    } catch {
      /* response wasn't JSON */
    }
    const err = new Error(detail) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return (await res.json()) as T;
}

export const fetchEmailTriage = (opts?: EmailTriageFilters) => {
  const qs = new URLSearchParams();
  if (opts?.category) qs.set("category", opts.category);
  if (opts?.urgency) {
    if (Array.isArray(opts.urgency)) {
      for (const u of opts.urgency) qs.append("urgency", u);
    } else {
      qs.set("urgency", opts.urgency);
    }
  }
  if (opts?.include_archived) qs.set("include_archived", "1");
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return fetchJsonResilient<BackendEmailTriage[] | { emails: BackendEmailTriage[] }>(
    `/api/email/triage${suffix}`,
  ).then((payload) => (Array.isArray(payload) ? { emails: payload } : payload));
};

export const runEmailTriage = () =>
  fetchJsonResilient<{ ok: boolean; classified: number }>("/api/email/triage/run", {
    method: "POST",
  });

export const archiveEmail = (messageId: string) =>
  fetchJsonResilient<{ ok: boolean }>(
    `/api/email/triage/${encodeURIComponent(messageId)}/archive`,
    { method: "POST" },
  );

export const deleteTriagedEmail = (messageId: string) =>
  fetchJsonResilient<{ ok: boolean }>(`/api/email/triage/${encodeURIComponent(messageId)}`, {
    method: "DELETE",
  });

export function useEmailTriage(filters?: EmailTriageFilters) {
  // Use primitive values in the key so an inline filters object/array literal
  // doesn't get a fresh reference each render and defeat cache identity.
  const urgencyKey = Array.isArray(filters?.urgency)
    ? filters.urgency.join(",")
    : filters?.urgency ?? null;
  return useQuery({
    queryKey: [
      "email-triage",
      filters?.category ?? null,
      urgencyKey,
      filters?.include_archived ?? false,
    ],
    queryFn: () => fetchEmailTriage(filters),
    refetchInterval: 60_000,
    ..._resilientRetry,
  });
}

// --- Workflow automation API ------------------------------------------------

export interface WorkflowEmailFilter {
  category?: string | null;
  urgency?: string | null;
  from_contains?: string | null;
  subject_contains?: string | null;
}

export interface WorkflowTaskAction {
  project: string;
  priority: BackendTaskPriority;
  title_template: string;
  notes_template?: string | null;
}

export interface WorkflowRule {
  id: string;
  name: string;
  enabled: boolean;
  trigger_type: "email_triage";
  action_type: "create_task";
  filter: WorkflowEmailFilter;
  action: WorkflowTaskAction;
  created_at: string;
  updated_at: string;
}

export interface WorkflowSummary {
  rules_total: number;
  rules_enabled: number;
  executions_total: number;
  last_execution_at: string | null;
  scheduler_enabled: boolean;
  scheduler_running: boolean;
  scheduler_interval_seconds: number | null;
}

export interface WorkflowRunResponse {
  rule_id: string | null;
  matched: number;
  created_tasks: number;
  skipped_existing: number;
  dry_run: boolean;
  task_ids: string[];
}

export interface WorkflowRuleCreatePayload {
  name: string;
  enabled?: boolean;
  filter?: WorkflowEmailFilter;
  action?: Partial<WorkflowTaskAction>;
}

export const fetchWorkflowRules = () =>
  fetchJsonResilient<{ rules: WorkflowRule[] }>("/api/workflows");

export const fetchWorkflowSummary = () =>
  fetchJsonResilient<WorkflowSummary>("/api/workflows/summary");

export async function fetchWorkflowStatus() {
  const [rules, summary] = await Promise.all([fetchWorkflowRules(), fetchWorkflowSummary()]);
  return { rules: rules.rules, summary };
}

export const createWorkflowRule = (payload: WorkflowRuleCreatePayload) =>
  fetchJsonResilient<WorkflowRule>("/api/workflows", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const patchWorkflowRule = (id: string, payload: Partial<WorkflowRuleCreatePayload>) =>
  fetchJsonResilient<WorkflowRule>(`/api/workflows/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const runWorkflowRule = (id: string, dryRun = false) =>
  fetchJsonResilient<WorkflowRunResponse>(
    `/api/workflows/${encodeURIComponent(id)}/run${dryRun ? "?dry_run=true" : ""}`,
    { method: "POST" },
  );

export const runEnabledWorkflows = (dryRun = false) =>
  fetchJsonResilient<WorkflowRunResponse>(
    `/api/workflows/run-enabled${dryRun ? "?dry_run=true" : ""}`,
    { method: "POST" },
  );

export function useWorkflowStatus() {
  return useQuery({
    queryKey: ["workflow-status"],
    queryFn: fetchWorkflowStatus,
    refetchInterval: 30_000,
    retry: false,
  });
}

// --- Transactions API -------------------------------------------------------

export type TransactionBank = "MB" | "TCB";
export type TransactionSource = "gmail" | "sms" | "manual";

export interface BackendTransaction {
  id: number;
  ts: string;
  bank: TransactionBank;
  /** VND, always positive. Use `sign` to determine direction. */
  amount: number;
  /** +1 credit (received), -1 debit (spent). */
  sign: 1 | -1;
  merchant_raw: string;
  category: string | null;
  source: TransactionSource;
  account_last4: string | null;
  balance_after: number | null;
  note: string | null;
}

export interface BackendTransactionStats {
  n: number;
  spent: number;
  received: number;
}

export interface BackendTransactionsResponse {
  transactions: BackendTransaction[];
  stats: BackendTransactionStats;
}

export interface GetTransactionsParams {
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  bank?: TransactionBank;
}

export const getTransactions = ({ from, to, bank }: GetTransactionsParams) => {
  const qs = new URLSearchParams({ from, to });
  if (bank) qs.set("bank", bank);
  return fetchJsonResilient<BackendTransactionsResponse>(`/api/transactions?${qs.toString()}`);
};

export interface ParseTransactionsParams {
  dry_run?: boolean;
  newer_than_days?: number;
}

export interface BackendParseTransactionsResult {
  parsed: number;
  inserted: number;
  dry_run: boolean;
  sample?: unknown;
}

export const parseTransactionsNow = ({
  dry_run = false,
  newer_than_days,
}: ParseTransactionsParams = {}) => {
  const qs = new URLSearchParams({ dry_run: dry_run ? "true" : "false" });
  if (typeof newer_than_days === "number") qs.set("newer_than_days", String(newer_than_days));
  return fetchJsonResilient<BackendParseTransactionsResult>(
    `/api/transactions/parse-now?${qs.toString()}`,
    { method: "POST" },
  );
};

export function useTransactions(params: GetTransactionsParams) {
  return useQuery({
    queryKey: ["transactions", params.from, params.to, params.bank ?? null] as const,
    queryFn: () => getTransactions(params),
    staleTime: 30_000,
    retry: false,
  });
}

export function useParseTransactionsNow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ParseTransactionsParams = {}) => parseTransactionsNow(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}

// --- Transaction PATCH (category + note) ------------------------------------

export interface PatchTransactionPayload {
  category?: string;
  note?: string;
}

export const patchTransaction = (id: number, payload: PatchTransactionPayload) =>
  fetchJsonResilient<{ ok: true; id: number }>(`/api/transactions/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export function usePatchTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: PatchTransactionPayload }) =>
      patchTransaction(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}

// --- Account balances (anchor + computed) ----------------------------------

/** Bank value accepted by the anchor API. Wider than {@link TransactionBank}
 *  because users can record a cash anchor that has no parser. */
export type AnchorBank = TransactionBank | "CASH";

/**
 * One account's currently-computed balance.
 *
 * The backend stores a user-entered anchor (balance at a known moment) and
 * derives `current_balance = anchor_balance + delta_since`, where
 * `delta_since` is the signed sum of parsed transactions on the same
 * `(bank, account_last4)` since `anchor_ts`.
 *
 * NOTE: previously this shape exposed `balance_after` from the last
 * transaction row. That was unreliable because MB outbound emails carry no
 * balance and TCB sends no per-tx emails. Callers must use `current_balance`.
 */
export interface BackendComputedBalance {
  bank: AnchorBank;
  account_last4: string | null;
  anchor_id: number;
  anchor_balance: number;
  anchor_ts: string;
  /** Signed sum of transactions since `anchor_ts` (positive = net inbound). */
  delta_since: number;
  current_balance: number;
}

export interface BackendBalancesResponse {
  balances: BackendComputedBalance[];
}

export interface BackendAnchor {
  id: number;
  bank: AnchorBank;
  account_last4: string | null;
  balance: number;
  anchor_ts: string;
  note: string | null;
  created_at: string;
}

export interface CreateAnchorPayload {
  bank: AnchorBank;
  account_last4?: string | null;
  balance: number;
  /** ISO 8601 string. Frontend stores with +07:00 offset. */
  anchor_ts: string;
  note?: string | null;
}

export const fetchBalances = () =>
  fetchJsonResilient<BackendBalancesResponse>("/api/transactions/balances");

export const fetchAnchors = () =>
  fetchJsonResilient<{ anchors: BackendAnchor[] }>("/api/transactions/anchors");

export const createAnchor = (payload: CreateAnchorPayload) =>
  fetchJsonResilient<{ ok: boolean; id: number }>("/api/transactions/anchors", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const deleteAnchor = (id: number) =>
  fetchJsonResilient<{ ok: boolean }>(`/api/transactions/anchors/${id}`, {
    method: "DELETE",
  });

export function useBalances() {
  return useQuery({
    queryKey: ["balances"],
    queryFn: fetchBalances,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useAnchors() {
  return useQuery({
    queryKey: ["anchors"],
    queryFn: fetchAnchors,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useCreateAnchor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAnchorPayload) => createAnchor(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["anchors"] });
      qc.invalidateQueries({ queryKey: ["balances"] });
    },
  });
}

export function useDeleteAnchor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteAnchor(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["anchors"] });
      qc.invalidateQueries({ queryKey: ["balances"] });
    },
  });
}

// --- AI transaction analysis -----------------------------------------------

export interface AnalyzeTransactionsParams {
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
}

export interface AnalyzeCategoryRow {
  name: string;
  total_spent: number;
  percent: number;
  count: number;
}

export interface AnalyzeTransactionsResponse {
  by_category: AnalyzeCategoryRow[];
  insights: string[];
  suggestions: string[];
  stats: { n: number; spent: number; received: number };
}

export const analyzeTransactions = (params: AnalyzeTransactionsParams) =>
  fetchJsonResilient<AnalyzeTransactionsResponse>("/api/transactions/analyze", {
    method: "POST",
    body: JSON.stringify(params),
  });

export function useAnalyzeTransactions() {
  return useMutation({
    mutationFn: (params: AnalyzeTransactionsParams) => analyzeTransactions(params),
  });
}

// --- Transaction chat (multi-turn) -----------------------------------------

export type TxChatRole = "user" | "assistant";

export interface TxChatMessage {
  id: number;
  role: TxChatRole;
  content: string;
  ts_from: string | null;
  ts_to: string | null;
  created_at: string;
}

export interface TxChatHistoryResponse {
  session_id: string;
  messages: TxChatMessage[];
}

export interface TxChatSendResponse {
  answer: string;
  n_tx_seen: number;
  ts_from: string;
  ts_to: string;
}

export const createTxChatSession = () =>
  fetchJsonResilient<{ session_id: string }>("/api/transactions/chat/session", {
    method: "POST",
    body: "{}",
  });

export const fetchTxChatHistory = (sessionId: string) =>
  fetchJsonResilient<TxChatHistoryResponse>(
    `/api/transactions/chat/history?session_id=${encodeURIComponent(sessionId)}`,
  );

export const sendTxChatMessage = (payload: {
  session_id: string;
  question: string;
  from?: string;
  to?: string;
}) =>
  fetchJsonResilient<TxChatSendResponse>("/api/transactions/chat/message", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const resetTxChatSession = (sessionId: string) =>
  fetchJsonResilient<{ ok: boolean; removed: number }>(
    `/api/transactions/chat/session/${encodeURIComponent(sessionId)}`,
    { method: "DELETE" },
  );

export function useTxChatHistory(sessionId: string | null) {
  return useQuery({
    queryKey: ["tx-chat", sessionId],
    queryFn: () => fetchTxChatHistory(sessionId!),
    enabled: !!sessionId,
    staleTime: 30_000,
    retry: false,
  });
}

export function useSendTxChatMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: sendTxChatMessage,
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["tx-chat", vars.session_id] });
    },
  });
}

export function useResetTxChatSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: resetTxChatSession,
    onSuccess: (_d, sessionId) => {
      qc.invalidateQueries({ queryKey: ["tx-chat", sessionId] });
    },
  });
}

// --- Budgets (monthly cap per category) ------------------------------------

export type BudgetCategory =
  | "food"
  | "transport"
  | "shopping"
  | "bills"
  | "entertainment"
  | "investment"
  | "transfer"
  | "other";

export const BUDGET_CATEGORIES: readonly BudgetCategory[] = [
  "food",
  "transport",
  "shopping",
  "bills",
  "entertainment",
  "investment",
  "transfer",
  "other",
] as const;

export type BudgetStatus = "ok" | "warning" | "over" | "no_budget";

export interface BudgetRow {
  category: BudgetCategory;
  monthly_cap: number;
  updated_at: string;
}

export interface BudgetStatusItem {
  category: BudgetCategory;
  monthly_cap: number | null;
  spent: number;
  pct: number | null;
  status: BudgetStatus;
  has_budget: boolean;
}

export interface BudgetStatusResponse {
  ts_from: string;
  ts_to: string;
  items: BudgetStatusItem[];
  total_cap: number;
  total_spent: number;
  total_pct: number | null;
  total_status: BudgetStatus;
}

export const fetchBudgetsStatus = () =>
  fetchJsonResilient<BudgetStatusResponse>("/api/transactions/budgets/status");

export const upsertBudget = (payload: { category: BudgetCategory; monthly_cap: number }) =>
  fetchJsonResilient<{ ok: boolean; category: BudgetCategory; monthly_cap: number }>(
    `/api/transactions/budgets/${encodeURIComponent(payload.category)}`,
    {
      method: "PUT",
      body: JSON.stringify({ monthly_cap: payload.monthly_cap }),
    },
  );

export const deleteBudget = (category: BudgetCategory) =>
  fetchJsonResilient<{ ok: boolean; category: BudgetCategory }>(
    `/api/transactions/budgets/${encodeURIComponent(category)}`,
    { method: "DELETE" },
  );

export function useBudgetsStatus() {
  return useQuery({
    queryKey: ["budgets-status"],
    queryFn: fetchBudgetsStatus,
    staleTime: 60_000,
    retry: 1,
  });
}

export function useUpsertBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: upsertBudget,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["budgets-status"] });
    },
  });
}

export function useDeleteBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteBudget,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["budgets-status"] });
    },
  });
}

// --- Recurring subscriptions / bills ---------------------------------------

export type RecurringCadence = "weekly" | "monthly" | "yearly";

export interface RecurringItem {
  merchant_norm: string;
  merchant_sample: string;
  category: string | null;
  cadence: RecurringCadence;
  confidence: number;
  n_occurrences: number;
  amount_median: number;
  amount_last: number;
  last_ts: string;
  next_due: string;
  days_until_next: number;
}

export interface RecurringSummary {
  n_total: number;
  monthly_total: number;
  weekly_total: number;
  yearly_total: number;
  projected_monthly: number;
}

export interface RecurringResponse {
  ts_from: string;
  ts_to: string;
  lookback_days: number;
  items: RecurringItem[];
  summary: RecurringSummary;
}

export const fetchRecurring = () =>
  fetchJsonResilient<RecurringResponse>("/api/transactions/recurring");

export function useRecurring() {
  return useQuery({
    queryKey: ["recurring"],
    queryFn: fetchRecurring,
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

// --- Anomaly detection -----------------------------------------------------

export type AnomalyKind = "large" | "double_charge";

export interface AnomalyItem {
  kind: AnomalyKind;
  tx_id: number;
  ts: string;
  amount: number;
  merchant: string;
  category: string | null;
  severity: number;
  reason: string;
  context: Record<string, unknown>;
}

export interface AnomalyResponse {
  ts_from: string;
  ts_to: string;
  lookback_days: number;
  items: AnomalyItem[];
  summary: {
    n_total: number;
    large: number;
    double_charge: number;
  };
}

export const fetchAnomalies = () =>
  fetchJsonResilient<AnomalyResponse>("/api/transactions/anomalies");

export function useAnomalies() {
  return useQuery({
    queryKey: ["anomalies"],
    queryFn: fetchAnomalies,
    staleTime: 2 * 60_000,
    retry: 1,
  });
}

// --- Savings goals ---------------------------------------------------------

export interface GoalRow {
  id: number;
  name: string;
  target_amount: number;
  current_amount: number;
  deadline: string | null;
  created_at: string;
  updated_at: string;
  pct: number;
  remaining: number;
  days_until_deadline: number | null;
}

export interface GoalsResponse {
  goals: GoalRow[];
}

export interface GoalCreatePayload {
  name: string;
  target_amount: number;
  deadline?: string | null;
}

export interface GoalPatchPayload {
  name?: string;
  target_amount?: number;
  current_amount?: number;
  deadline?: string | null;
}

export const fetchGoals = () =>
  fetchJsonResilient<GoalsResponse>("/api/transactions/goals");

export const createGoal = (payload: GoalCreatePayload) =>
  fetchJsonResilient<{ ok: boolean; id: number }>("/api/transactions/goals", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const patchGoal = (payload: { id: number; fields: GoalPatchPayload }) =>
  fetchJsonResilient<{ ok: boolean; id: number }>(
    `/api/transactions/goals/${payload.id}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload.fields),
    },
  );

export const contributeGoal = (payload: { id: number; delta: number }) =>
  fetchJsonResilient<{ ok: boolean; id: number }>(
    `/api/transactions/goals/${payload.id}/contribute`,
    {
      method: "POST",
      body: JSON.stringify({ delta: payload.delta }),
    },
  );

export const deleteGoal = (id: number) =>
  fetchJsonResilient<{ ok: boolean }>(`/api/transactions/goals/${id}`, {
    method: "DELETE",
  });

export function useGoals() {
  return useQuery({
    queryKey: ["goals"],
    queryFn: fetchGoals,
    staleTime: 60_000,
    retry: 1,
  });
}

export function useCreateGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createGoal,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["goals"] }),
  });
}

export function usePatchGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: patchGoal,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["goals"] }),
  });
}

export function useContributeGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: contributeGoal,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["goals"] }),
  });
}

export function useDeleteGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteGoal,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["goals"] }),
  });
}

// --- Proactive nudges -------------------------------------------------------

export type NudgeSeverity = "info" | "warn" | "alert";

export interface NudgeItem {
  severity: NudgeSeverity;
  text: string;
  category: string | null;
}

export interface NudgesResponse {
  generated_at: string;
  ttl_seconds: number;
  nudges: NudgeItem[];
  n_facts: {
    week_compare: number;
    budgets: number;
    recurring: number;
    anomalies: number;
  };
}

export const fetchNudges = (force = false) =>
  fetchJsonResilient<NudgesResponse>(
    `/api/transactions/nudges${force ? "?force=true" : ""}`,
  );

export function useNudges() {
  return useQuery({
    queryKey: ["nudges"],
    queryFn: () => fetchNudges(false),
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

export function useRefreshNudges() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => fetchNudges(true),
    onSuccess: (data) => {
      qc.setQueryData(["nudges"], data);
    },
  });
}

// --- Workouts (Health Export per-session .hae) ------------------------------

export interface WorkoutSession {
  id: string;
  name: string;
  start: string;
  end: string;
  date: string;
  duration_min: number;
  active_energy_kj: number | null;
  mets: number | null;
  total_distance_km: number | null;
  avg_speed_kmh: number | null;
  max_speed_kmh: number | null;
  elevation_up_m: number | null;
  location: string | null;
  temperature_c: number | null;
  humidity_pct: number | null;
}

export interface WorkoutWeekSummary {
  n_sessions: number;
  n_active_days: number;
  total_duration_min: number;
  total_active_energy_kj: number;
  total_distance_km: number | null;
  by_name: Record<string, number>;
  active_days: boolean[];
  dates: string[];
}

export interface WorkoutsLast7Response {
  window_days: number;
  from_date: string;
  to_date: string;
  sessions: WorkoutSession[];
  summary: WorkoutWeekSummary;
  last_synced_at: string | null;
}

export const fetchWorkoutsLast7 = () =>
  fetchJsonResilient<WorkoutsLast7Response>("/api/workouts/last7");

export function useWorkoutsLast7() {
  return useQuery({
    queryKey: ["workouts-last7"],
    queryFn: fetchWorkoutsLast7,
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: 1,
  });
}

// --- Weekday baseline (per-weekday median of key metrics) -------------------

export interface WeekdayMetricStat {
  median: number;
  n: number;
}

export interface WeekdayBaselineDay {
  weekday: string; // "Mon" .. "Sun"
  n_days: number;
  metrics: Record<string, WeekdayMetricStat>;
}

export interface WeekdayBaselineResponse {
  metrics_tracked: string[];
  weekdays: WeekdayBaselineDay[];
}

export const fetchWeekdayBaseline = () =>
  fetchJsonResilient<WeekdayBaselineResponse>("/api/health/weekday-baseline");

export function useWeekdayBaseline() {
  return useQuery({
    queryKey: ["weekday-baseline"],
    queryFn: fetchWeekdayBaseline,
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
    retry: 1,
  });
}

// --- Health correlations (pairwise Pearson r across health + spend signals) -

export interface CorrelationPair {
  var_a: string;
  var_b: string;
  r: number;
  n: number;
  reliable: boolean;
}

export interface HealthCorrelationsResponse {
  window_days: number;
  start: string;
  end: string;
  variables: string[];
  pairs: CorrelationPair[];
}

export const fetchHealthCorrelations = (days = 30) =>
  fetchJsonResilient<HealthCorrelationsResponse>(`/api/health/correlations?days=${days}`);

export function useHealthCorrelations(days = 30) {
  return useQuery({
    queryKey: ["health-correlations", days],
    queryFn: () => fetchHealthCorrelations(days),
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
    retry: 1,
  });
}

// --- Spending forecast (MTD spend + linear projection to month end) ---------

export type ForecastTrend = "decelerating" | "accelerating" | "steady";
export type ForecastCategoryStatus = "on_track" | "will_exceed" | "over" | "no_budget";

export interface ForecastDay {
  date: string;
  spend: number;
}

export interface ForecastCategory {
  category: string;
  mtd_spend: number;
  cap: number | null;
  projected_month_end: number;
  status: ForecastCategoryStatus;
}

export interface ForecastConfidence {
  level: "low" | "medium" | "high";
  days_elapsed: number;
  message: string;
}

export interface SpendingForecastResponse {
  month: string;
  days_in_month: number;
  days_elapsed: number;
  daily: ForecastDay[];
  mtd_spend: number;
  projected_month_end: number;
  run_rate_per_day: number;
  slope_per_day: number;
  trend: ForecastTrend;
  categories: ForecastCategory[];
  confidence: ForecastConfidence;
}

export const fetchSpendingForecast = () =>
  fetchJsonResilient<SpendingForecastResponse>("/api/transactions/forecast");

export function useSpendingForecast() {
  return useQuery({
    queryKey: ["spending-forecast"],
    queryFn: fetchSpendingForecast,
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
    retry: 1,
  });
}

// --- Health nudges (proactive rule engine, GET /api/nudges) -----------------
// Distinct from useNudges() above, which is spending nudges (/api/transactions/nudges).
// These are the health/recovery rule firings (HRV, sleep, RHR, meeting-energy…)
// that otherwise only reach the user via macOS banner / voice / iPhone push.

export type HealthNudgeSeverity = "info" | "warn" | "alert" | "celebrate";

export interface HealthNudge {
  rule_id: string;
  severity: HealthNudgeSeverity;
  title: string;
  message: string;
  date: string;
  fired_at: string;
}

export interface HealthNudgesResponse {
  nudges: HealthNudge[];
}

export const fetchHealthNudges = (days = 3) =>
  fetchJsonResilient<HealthNudgesResponse>(`/api/nudges?days=${days}`);

export function useHealthNudges(days = 3) {
  return useQuery({
    queryKey: ["health-nudges", days],
    queryFn: () => fetchHealthNudges(days),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    retry: 1,
  });
}

export const dismissNudge = (payload: { date: string; rule_id: string }) =>
  fetchJsonResilient<{ dismissed: number }>("/api/nudges/dismiss", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const dismissAllNudges = (days = 3) =>
  fetchJsonResilient<{ dismissed: number }>(`/api/nudges/dismiss-all?days=${days}`, {
    method: "POST",
  });

export function useDismissNudge() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: dismissNudge,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-nudges"] });
    },
  });
}

export function useDismissAllNudges() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (days: number = 3) => dismissAllNudges(days),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-nudges"] });
    },
  });
}

// --- Fitness profile API ----------------------------------------------------

export type FitnessSex = "nam" | "nữ" | "khác";
export type FitnessExperience = "beginner" | "intermediate" | "advanced";
export type FitnessPhase = "bulk" | "cut" | "maintain";
export type FitnessBuild = "gầy" | "trung bình" | "có mỡ";
export type FitnessEquipment = "gym đầy đủ" | "tạ tự do" | "hạn chế";

export interface FitnessProfile {
  weight_kg: number | null;
  height_cm: number | null;
  age: number | null;
  sex: FitnessSex | null;
  experience: FitnessExperience | null;
  goal: string;
  training_style: string;
  days_per_week: number | null;
  martial_arts_days: number | null;
  phase: FitnessPhase | null;
  injuries: string;
  /** Body/programming detail — feeds the program generator. */
  body_build: FitnessBuild | null;
  weak_points: string;
  equipment: FitnessEquipment | null;
  session_minutes: number | null;
  notes: string;
  /** Server-set, read-only. */
  updated_at: string | null;
}

export const fetchFitnessProfile = () =>
  fetchJsonResilient<FitnessProfile>("/api/fitness/profile");

export const saveFitnessProfile = (profile: FitnessProfile) =>
  fetchJsonResilient<FitnessProfile>("/api/fitness/profile", {
    method: "PUT",
    body: JSON.stringify(profile),
  });

export function useFitnessProfile() {
  return useQuery({
    queryKey: ["fitness-profile"],
    queryFn: fetchFitnessProfile,
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

export function useSaveFitnessProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (profile: FitnessProfile) => saveFitnessProfile(profile),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["fitness-profile"] });
      // Nutrition targets + the coach derive from the profile (weight/phase/
      // days), so they must refresh too — otherwise a bulk→cut change leaves
      // stale protein/calorie targets. (Program is a saved commitment — left.)
      qc.invalidateQueries({ queryKey: ["nutrition-summary"] });
      qc.invalidateQueries({ queryKey: ["fitness-coach"] });
    },
  });
}

// --- Strength training log API ----------------------------------------------

export interface StrengthSet {
  reps: number;
  weight: number;
}

export interface StrengthLogEntry {
  id: string;
  exercise: string;
  performed_on: string;
  sets: StrengthSet[];
  best_e1rm: number;
  top_weight: number;
  total_volume: number;
  is_pr: boolean;
  high_rep_estimate: boolean;
  notes: string;
  created_at: string;
}

export interface StrengthProgressPoint {
  performed_on: string;
  best_e1rm: number;
  top_weight: number;
}

export interface StrengthProgress {
  exercise: string;
  pr_e1rm: number;
  points: StrengthProgressPoint[];
}

export interface LogStrengthPayload {
  exercise: string;
  /** YYYY-MM-DD; omitted → backend defaults to today. */
  date?: string;
  sets: StrengthSet[];
  notes?: string;
}

export const fetchStrengthLog = (exercise?: string, limit = 20) => {
  const qs = new URLSearchParams();
  if (exercise) qs.set("exercise", exercise);
  qs.set("limit", String(limit));
  return fetchJsonResilient<StrengthLogEntry[]>(`/api/strength/log?${qs.toString()}`);
};

export const fetchStrengthExercises = () =>
  fetchJsonResilient<string[]>("/api/strength/exercises");

export const fetchStrengthProgress = (exercise: string) =>
  fetchJsonResilient<StrengthProgress>(
    `/api/strength/progress/${encodeURIComponent(exercise)}`,
  );

export const logStrength = (payload: LogStrengthPayload) =>
  fetchJsonResilient<StrengthLogEntry>("/api/strength/log", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export function useStrengthLog(exercise?: string, limit = 20) {
  return useQuery({
    queryKey: ["strength-log", exercise ?? null],
    queryFn: () => fetchStrengthLog(exercise, limit),
    staleTime: 30_000,
    retry: 1,
  });
}

export function useStrengthExercises() {
  return useQuery({
    queryKey: ["strength-exercises"],
    queryFn: fetchStrengthExercises,
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

export function useLogStrength() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: LogStrengthPayload) => logStrength(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["strength-log"] });
      qc.invalidateQueries({ queryKey: ["strength-exercises"] });
      // The e1RM progress chart (ProgressChartsCard) reads ["strength-progress",
      // exercise] — refresh it so a freshly logged set/PR shows immediately.
      qc.invalidateQueries({ queryKey: ["strength-progress"] });
      // Rolling schedule advances on a logged set — refresh today's session so
      // done_today flips and the cycle pointer moves.
      qc.invalidateQueries({ queryKey: ["today-session"] });
    },
  });
}

// --- Fitness coach API (dedicated, deeper than the daily brain's fitness bit) ---

export interface CoachLiftNote {
  exercise: string;
  status: string; // "tiến bộ" | "chững" | "mới" | "giảm"
  advice: string;
}

export interface FitnessCoach {
  date: string;
  assessment: string;
  readiness: string; // "sẵn sàng" | "nên giảm tải" | "nghỉ chủ động" | "bình thường"
  today_focus: string;
  per_lift: CoachLiftNote[];
  recovery_note: string;
  nutrition_note: string;
  watch_outs: string[];
  generated_at: string;
  cached: boolean;
  stub: boolean;
}

/**
 * Fetch the focused training coaching. Like the brain, the first call of the
 * day runs an LLM (~15-25s) then caches server-side for 6h; later calls are
 * instant. Explicit ~35s abort tolerates the cold path without hanging forever.
 */
export const fetchFitnessCoach = (refresh = false) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35_000);
  const suffix = refresh ? "?refresh=1" : "";
  return fetchJsonResilient<FitnessCoach>(`/api/fitness/coach${suffix}`, {
    signal: controller.signal,
  }).finally(() => clearTimeout(timer));
};

export function useFitnessCoach() {
  return useQuery({
    queryKey: ["fitness-coach"],
    queryFn: () => fetchFitnessCoach(false),
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

/** Force-regenerate the coach (bypasses the 6h server cache) and write the
 * fresh result into the ["fitness-coach"] query so the card updates in place. */
export function useRefreshFitnessCoach() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => fetchFitnessCoach(true),
    onSuccess: (data) => {
      qc.setQueryData(["fitness-coach"], data);
    },
  });
}

// --- Fitness program API (the persisted weekly training plan) ---------------

export interface ProgramExercise {
  name: string;
  sets: string;
  reps: string;
  rest_sec: number | null;
  notes: string;
}

export interface ProgramDay {
  label: string;
  /** 0=Mon .. 6=Sun; lets the daily coach match today to this session. */
  weekday: number | null;
  focus: string;
  exercises: ProgramExercise[];
}

export interface FitnessProgram {
  split_name: string;
  rationale: string;
  days: ProgramDay[];
  weekly_volume_note: string;
  progression: string;
  deload_note: string;
  conditioning_note: string;
  nutrition_note: string;
  caveats: string[];
  generated_at: string;
  stub: boolean;
}

export const fetchFitnessProgram = () =>
  fetchJsonResilient<FitnessProgram>("/api/fitness/program");

/** Generate (and persist) a fresh weekly program. Cold LLM call: a full plan
 * takes ~40-70s, so allow a generous ~80s before aborting. */
export const generateFitnessProgram = () => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 80_000);
  return fetchJsonResilient<FitnessProgram>("/api/fitness/program/generate", {
    method: "POST",
    signal: controller.signal,
  }).finally(() => clearTimeout(timer));
};

export function useFitnessProgram() {
  return useQuery({
    queryKey: ["fitness-program"],
    queryFn: fetchFitnessProgram,
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

export function useGenerateFitnessProgram() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: generateFitnessProgram,
    onSuccess: (data) => {
      qc.setQueryData(["fitness-program"], data);
    },
  });
}

// --- Strength progress chart (per-exercise e1RM over time) ------------------

export function useStrengthProgress(exercise: string | null) {
  return useQuery({
    queryKey: ["strength-progress", exercise],
    queryFn: () => fetchStrengthProgress(exercise as string),
    enabled: !!exercise,
    staleTime: 60_000,
    retry: 1,
  });
}

// --- Nutrition API (calories + protein vs targets, with weigh-in) -----------

export interface NutritionTargets {
  calories_kcal: number | null;
  maintenance_kcal: number | null;
  protein_g: number[]; // [lo, hi]
  basis: string;
}

export interface NutritionDay {
  date: string;
  calories_kcal: number | null;
  protein_g: number | null;
  weight_kg: number | null;
  notes: string;
}

export interface NutritionSummary {
  targets: NutritionTargets;
  today: NutritionDay | null;
  recent: NutritionDay[]; // newest first
}

export interface WeightPoint {
  date: string;
  weight_kg: number;
}

export interface LogNutritionPayload {
  date?: string;
  calories_kcal?: number | null;
  protein_g?: number | null;
  weight_kg?: number | null;
  notes?: string;
}

export const fetchNutritionSummary = (days = 7) =>
  fetchJsonResilient<NutritionSummary>(`/api/nutrition/summary?days=${days}`);

export const fetchBodyweightSeries = (days = 60) =>
  fetchJsonResilient<WeightPoint[]>(`/api/nutrition/weights?days=${days}`);

export const logNutrition = (payload: LogNutritionPayload) =>
  fetchJsonResilient<NutritionDay>("/api/nutrition/log", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export function useNutritionSummary() {
  return useQuery({
    queryKey: ["nutrition-summary"],
    queryFn: () => fetchNutritionSummary(7),
    staleTime: 60_000,
    retry: 1,
  });
}

export function useBodyweightSeries() {
  return useQuery({
    queryKey: ["bodyweight-series"],
    queryFn: () => fetchBodyweightSeries(60),
    staleTime: 60_000,
    retry: 1,
  });
}

export function useLogNutrition() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: LogNutritionPayload) => logNutrition(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["nutrition-summary"] });
      qc.invalidateQueries({ queryKey: ["bodyweight-series"] });
    },
  });
}
