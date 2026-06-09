import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Brain,
  Calendar,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  Check,
  CheckSquare,
  ExternalLink,
  Heart,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Volume2,
  Wallet,
  X,
} from "lucide-react";
import {
  BACKEND_URL,
  updateCalendarEvent,
  useBrainDaily,
  useCreateBrainDraft,
  useCreateTask,
  useRefreshBrainDaily,
  useScheduleBrainBlocks,
  useSetVoice,
  useVoices,
  type BrainAction,
  type BrainActionCategory,
  type DailyBrain,
  type ProposedBlock,
  type ProposedDraft,
  type ProposedReschedule,
} from "@/lib/api";

/** lucide icon per action category (spec mapping). */
const CATEGORY_ICON: Record<BrainActionCategory, typeof Activity> = {
  health: Heart,
  finance: Wallet,
  schedule: Calendar,
  admin: CheckSquare,
  general: Sparkles,
};

/**
 * Tone the energy_read line by sentiment. The backend doesn't send a sentiment
 * field, so we do a light keyword sniff on the Vietnamese text — falling back to
 * neutral when nothing matches (never guess a confident tone).
 */
function energyTone(text: string): "good" | "warn" | "bad" | "neutral" {
  const t = text.toLowerCase();
  if (/(cạn kiệt|kiệt sức|burnout|khẩn cấp|nguy|rất thấp|quá tải|quá sức)/.test(t)) return "bad";
  if (/(thấp|mệt|thiếu|cẩn thận|cần phục hồi|giảm)/.test(t)) return "warn";
  if (/(tốt|cao|sung|dồi dào|ổn định|tuyệt|tràn đầy|phục hồi tốt)/.test(t)) return "good";
  return "neutral";
}

const ENERGY_TONE_CLASS: Record<ReturnType<typeof energyTone>, string> = {
  good: "border-emerald/30 bg-emerald/10 text-emerald",
  warn: "border-amber/30 bg-amber/10 text-amber",
  bad: "border-red/30 bg-red/10 text-red",
  neutral: "border-border bg-background/45 text-muted-foreground",
};

function HeroShell({
  children,
  refreshButton,
  muted = false,
}: {
  children: React.ReactNode;
  refreshButton?: React.ReactNode;
  muted?: boolean;
}) {
  return (
    <div
      className={
        muted
          ? "bp-fade-up relative overflow-hidden rounded-[16px] border border-border bg-card p-5"
          : "bp-fade-up relative overflow-hidden rounded-[16px] border border-violet/25 bg-gradient-to-br from-violet/[0.10] via-card to-card p-5 shadow-[0_1px_0_0_rgba(255,255,255,0.04)_inset]"
      }
      role="group"
      aria-label="Nhận định hôm nay của Buddy"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.10em] text-tertiary">
          <Brain className="h-3.5 w-3.5 text-violet" aria-hidden="true" />
          Buddy · Nhận định hôm nay
        </div>
        {refreshButton}
      </div>
      {children}
    </div>
  );
}

function RefreshButton({
  onClick,
  busy,
}: {
  onClick: () => void;
  busy: boolean;
}) {
  return (
    <button
      type="button"
      aria-label="Tạo lại nhận định"
      title="Tạo lại nhận định"
      onClick={onClick}
      disabled={busy}
      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-tertiary transition-colors duration-200 hover:bg-card-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-violet/50 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {busy ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}

type SpeakButtonProps = {
  text: string;
};

/** Speak the brain's judgment aloud via the backend Azure-TTS endpoint. The
 * Azure key stays server-side; the browser only plays the returned audio. */
function SpeakButton({ text }: SpeakButtonProps) {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const handleClick = () => {
    if (playing) {
      audioRef.current?.pause();
      audioRef.current = null;
      setPlaying(false);
      return;
    }
    const url = `${BACKEND_URL}/api/tts?text=${encodeURIComponent(text.slice(0, 1000))}`;
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onended = () => setPlaying(false);
    audio.onerror = () => setPlaying(false);
    setPlaying(true);
    audio.play().catch(() => setPlaying(false));
  };

  return (
    <button
      type="button"
      aria-label={playing ? "Dừng đọc" : "Đọc nhận định"}
      title={playing ? "Dừng" : "Đọc nhận định"}
      onClick={handleClick}
      className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md transition-colors duration-200 hover:bg-card-hover focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-violet/50 ${
        playing ? "text-violet" : "text-tertiary hover:text-foreground"
      }`}
    >
      <Volume2 className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

/** Map the backend gender string to a short Vietnamese hint. */
function genderHint(gender: string): string {
  if (gender === "Female") return "Nữ";
  if (gender === "Male") return "Nam";
  return gender;
}

/**
 * Compact native voice picker for the brain card header. Lets the user choose
 * (and instantly preview) the Vietnamese TTS voice in-app. On change it both
 * persists the choice (so brain speak + cron notifications follow) and plays a
 * short preview in the newly chosen voice. Renders nothing until voices load.
 */
function VoicePicker() {
  const voices = useVoices();
  const setVoice = useSetVoice();

  const options = voices.data?.voices ?? [];
  if (voices.isLoading || options.length === 0) return null;

  const current = voices.data?.current ?? options[0].short_name;

  const handleChange = (shortName: string) => {
    setVoice.mutate(shortName);
    const url = `${BACKEND_URL}/api/tts?text=${encodeURIComponent(
      "Đây là giọng mới của bạn.",
    )}&voice=${encodeURIComponent(shortName)}`;
    new Audio(url).play().catch(() => {});
  };

  return (
    <select
      aria-label="Chọn giọng đọc"
      title="Chọn giọng đọc"
      value={current}
      disabled={setVoice.isPending}
      onChange={(e) => handleChange(e.target.value)}
      className="h-7 cursor-pointer rounded-md border border-border bg-card px-1.5 text-[11px] text-foreground transition-colors duration-200 hover:bg-card-hover focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-violet/50 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {options.map((voice) => (
        <option key={voice.short_name} value={voice.short_name}>
          {voice.display_name} ({genderHint(voice.gender)})
        </option>
      ))}
    </select>
  );
}

function ActionRow({ action }: { action: BrainAction }) {
  const Icon = CATEGORY_ICON[action.category] ?? Sparkles;
  // Turn a suggestion into a task via the existing create_task pipeline
  // (risk tier "moderate" → reversible, no calendar/email blast radius).
  const createTask = useCreateTask();
  const [added, setAdded] = useState(false);
  return (
    <li className="flex items-start gap-2.5">
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-border bg-background/50 text-violet">
        <Icon className="h-3 w-3" aria-hidden="true" />
      </span>
      <span className="flex-1 text-[13px] leading-snug text-foreground">{action.text}</span>
      <button
        type="button"
        onClick={() => createTask.mutate(action.text, { onSuccess: () => setAdded(true) })}
        disabled={added || createTask.isPending}
        title={added ? "Đã thêm vào việc" : "Thêm vào danh sách việc"}
        aria-label={added ? "Đã thêm vào việc" : `Thêm vào việc: ${action.text}`}
        className="mt-0.5 inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border px-1.5 text-[10px] text-tertiary transition-colors hover:border-violet/40 hover:text-violet disabled:cursor-default disabled:opacity-60"
      >
        {createTask.isPending ? (
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
        ) : added ? (
          <Check className="h-3 w-3" aria-hidden="true" />
        ) : (
          <Plus className="h-3 w-3" aria-hidden="true" />
        )}
        {added ? "Đã thêm" : "Việc"}
      </button>
    </li>
  );
}

/**
 * One proposed calendar move. HIGH-RISK: writes to the user's real Google
 * Calendar, so it NEVER auto-executes — only the explicit "Duyệt & dời lịch"
 * click fires the mutation. "Bỏ qua" dismisses locally (no backend call).
 */
function RescheduleRow({
  proposal,
  onDismiss,
}: {
  proposal: ProposedReschedule;
  onDismiss: () => void;
}) {
  const p = proposal;
  const qc = useQueryClient();
  // Pass HH:MM strings AS-IS — the backend expands them to ISO with the
  // correct timezone. Do NOT convert on the client.
  const move = useMutation({
    mutationFn: () =>
      updateCalendarEvent(p.event_id, p.calendar, { start: p.new_start, end: p.new_end }),
    onSuccess: () => {
      // Refresh the schedule view so the moved block shows its new time.
      qc.invalidateQueries({ queryKey: ["today"] });
    },
  });

  const approveLabel = `Duyệt dời ${p.title} sang ${p.new_start}`;

  return (
    <li className="rounded-md border border-amber/25 bg-amber/[0.06] px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[13px] font-medium leading-snug text-foreground">{p.title}</span>
        <span className="mt-0.5 inline-flex items-center gap-1 whitespace-nowrap text-[12px] tabular-nums text-tertiary">
          {p.current_start}–{p.current_end}
          <ArrowRight className="h-3 w-3 text-amber" aria-hidden="true" />
          <span className="font-semibold text-amber">
            {p.new_start}–{p.new_end}
          </span>
        </span>
      </div>

      {p.reason && (
        <p className="mt-1 text-[12px] leading-snug text-muted-foreground">{p.reason}</p>
      )}

      {move.isError && (
        <p className="mt-1.5 text-[11px] leading-snug text-red" role="alert">
          {move.error instanceof Error ? move.error.message : "Không dời được lịch — thử lại."}
        </p>
      )}

      <div className="mt-2.5 flex items-center gap-2">
        {move.isSuccess ? (
          <span className="inline-flex h-8 items-center gap-1.5 rounded-md border border-emerald/30 bg-emerald/10 px-3 text-[12px] font-medium text-emerald">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Đã dời
          </span>
        ) : (
          <>
            <button
              type="button"
              onClick={() => move.mutate()}
              disabled={move.isPending}
              aria-label={approveLabel}
              title={approveLabel}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-amber/40 bg-amber/15 px-3 text-[12px] font-semibold text-amber transition-colors duration-200 hover:bg-amber/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber/60 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {move.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Duyệt &amp; dời lịch
            </button>
            <button
              type="button"
              onClick={onDismiss}
              disabled={move.isPending}
              aria-label={`Bỏ qua đề xuất dời ${p.title}`}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2 text-[12px] text-tertiary transition-colors duration-200 hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-violet/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              Bỏ qua
            </button>
          </>
        )}
      </div>
    </li>
  );
}

function RescheduleSection({ proposals }: { proposals: ProposedReschedule[] }) {
  // Local dismiss list — "Bỏ qua" removes a proposal from view, no backend call.
  const [dismissed, setDismissed] = useState<Record<string, true>>({});
  const visible = proposals.filter((p) => !dismissed[p.event_id]);
  if (visible.length === 0) return null;

  return (
    <div className="mt-4 rounded-md border border-violet/30 bg-violet/[0.06] px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-violet">
        <CalendarClock className="h-3 w-3" aria-hidden="true" />
        Đề xuất dời lịch
      </div>
      <ul className="mt-2 flex flex-col gap-2">
        {visible.map((p) => (
          <RescheduleRow key={p.event_id} proposal={p} onDismiss={() => setDismissed((d) => ({ ...d, [p.event_id]: true }))} />
        ))}
      </ul>
      <p className="mt-2 flex items-center gap-1 text-[10px] leading-snug text-tertiary">
        <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
        Sẽ thay đổi lịch Google của bạn
      </p>
    </div>
  );
}

/**
 * One proposed time-block row in today's plan. Time-first and scannable:
 * `08:00–09:30 · Title · [calendar chip]`. The "Bỏ" X removes it from the
 * plan LOCALLY (no backend call) so the user can curate before approving.
 */
function BlockRow({
  block,
  onRemove,
  disabled,
}: {
  block: ProposedBlock;
  onRemove: () => void;
  disabled: boolean;
}) {
  const b = block;
  return (
    <li className="flex items-start gap-2.5 rounded-md border border-border bg-background/50 px-3 py-2">
      <span className="mt-px shrink-0 whitespace-nowrap text-[12px] font-semibold tabular-nums text-emerald">
        {b.start}–{b.end}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-[13px] leading-snug text-foreground">{b.title}</span>
        <span className="flex flex-wrap items-center gap-1">
          {b.calendar && (
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card/60 px-1.5 py-px text-[10px] text-tertiary">
              <Calendar className="h-2.5 w-2.5" aria-hidden="true" />
              {b.calendar}
            </span>
          )}
          {b.category && (
            <span className="inline-flex items-center rounded-full border border-violet/25 bg-violet/[0.08] px-1.5 py-px text-[10px] text-violet">
              {b.category}
            </span>
          )}
        </span>
      </div>
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        aria-label={`Bỏ block ${b.title}`}
        title="Bỏ block khỏi kế hoạch"
        className="mt-0.5 inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-tertiary transition-colors duration-200 hover:bg-card-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-violet/50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <X className="h-3 w-3" aria-hidden="true" />
      </button>
    </li>
  );
}

/**
 * "Đề xuất lịch hôm nay" — the brain's full day plan. HIGH-RISK: approving
 * creates REAL Google Calendar events, so it NEVER auto-executes. One explicit
 * "Duyệt & lên lịch (N)" click pushes ALL currently-shown blocks at once.
 * Per-block "Bỏ" curates the plan locally before approval.
 */
function ScheduleBlocksSection({ blocks }: { blocks: ProposedBlock[] }) {
  // Local curation — removing a block drops it from the plan, no backend call.
  // Track by index so duplicate (title,time) pairs stay independently removable.
  const [removed, setRemoved] = useState<Record<number, true>>({});
  const visible = blocks
    .map((block, index) => ({ block, index }))
    .filter(({ index }) => !removed[index]);

  const schedule = useScheduleBrainBlocks();

  if (visible.length === 0) return null;

  const visibleBlocks = visible.map(({ block }) => block);
  const count = visibleBlocks.length;
  const approveLabel = `Duyệt và lên lịch ${count} block`;
  const result = schedule.data;

  return (
    <div className="mt-4 rounded-md border border-emerald/30 bg-emerald/[0.05] px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-emerald">
        <CalendarPlus className="h-3 w-3" aria-hidden="true" />
        Đề xuất lịch hôm nay
      </div>

      <ul className="mt-2 flex flex-col gap-1.5">
        {visible.map(({ block, index }) => (
          <BlockRow
            key={index}
            block={block}
            disabled={schedule.isPending || schedule.isSuccess}
            onRemove={() => setRemoved((r) => ({ ...r, [index]: true }))}
          />
        ))}
      </ul>

      <p className="mt-2 flex items-center gap-1 text-[10px] leading-snug text-tertiary">
        <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
        Sẽ tạo sự kiện trên lịch Google của bạn
      </p>

      {schedule.isError && (
        <p className="mt-1.5 text-[11px] leading-snug text-red" role="alert">
          {schedule.error instanceof Error
            ? schedule.error.message
            : "Không lên lịch được — thử lại."}
        </p>
      )}

      <div className="mt-2.5">
        {schedule.isSuccess && result ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-8 items-center gap-1.5 rounded-md border border-emerald/30 bg-emerald/10 px-3 text-[12px] font-medium text-emerald">
              <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Đã lên lịch {result.created} block
            </span>
            {result.failed > 0 && (
              <span
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-amber/30 bg-amber/10 px-2.5 text-[12px] font-medium text-amber"
                title={result.errors.map((e) => `${e.title}: ${e.error}`).join("\n")}
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />· {result.failed} lỗi
              </span>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => schedule.mutate(visibleBlocks)}
            disabled={schedule.isPending}
            aria-label={approveLabel}
            title={approveLabel}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-emerald/40 bg-emerald/15 px-3.5 text-[13px] font-semibold text-emerald transition-colors duration-200 hover:bg-emerald/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/60 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {schedule.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <CalendarCheck className="h-4 w-4" aria-hidden="true" />
            )}
            Duyệt &amp; lên lịch ({count})
          </button>
        )}
      </div>
    </div>
  );
}

/** Gmail drafts view — opens the user's Drafts folder to review/send. */
const GMAIL_DRAFTS_URL = "https://mail.google.com/mail/u/0/#drafts";

type DraftRowProps = {
  draft: ProposedDraft;
  onDismiss: () => void;
};

/**
 * One proposed reply DRAFT. Approving creates a Gmail DRAFT only — it NEVER
 * sends, so this is reversible/low-risk, but it still requires an explicit
 * "Tạo nháp" click (nothing auto-creates on render). "Bỏ qua" removes it from
 * view locally (no backend call). The body has real newlines, so it's rendered
 * with whitespace preserved and a clamped, scrollable height.
 */
function DraftRow({ draft, onDismiss }: DraftRowProps) {
  const d = draft;
  const create = useCreateBrainDraft();
  const approveLabel = `Tạo nháp trả lời ${d.subject}`;

  return (
    <li className="rounded-md border border-blue/25 bg-blue/[0.06] px-3 py-2.5">
      <div className="flex items-start gap-2">
        <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue" aria-hidden="true" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-[12px] text-tertiary">{d.to}</span>
          <span className="text-[13px] font-semibold leading-snug text-foreground">
            {d.subject}
          </span>
        </div>
      </div>

      {d.reason && (
        <p className="mt-1 text-[12px] leading-snug text-muted-foreground">{d.reason}</p>
      )}

      <div className="mt-2 max-h-32 overflow-y-auto rounded-md border border-border bg-background/50 px-2.5 py-2">
        <p className="whitespace-pre-wrap text-[12px] leading-relaxed text-foreground">
          {d.body}
        </p>
      </div>

      {create.isError && (
        <p className="mt-1.5 text-[11px] leading-snug text-red" role="alert">
          {create.error instanceof Error
            ? create.error.message
            : "Không tạo được nháp — thử lại."}
        </p>
      )}

      <div className="mt-2.5 flex items-center gap-2">
        {create.isSuccess ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-8 items-center gap-1.5 rounded-md border border-emerald/30 bg-emerald/10 px-3 text-[12px] font-medium text-emerald">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Đã lưu nháp trong Gmail
            </span>
            <a
              href={GMAIL_DRAFTS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-[12px] text-blue transition-colors duration-200 hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue/50"
            >
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
              Mở Gmail
            </a>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() =>
                create.mutate({
                  to: d.to,
                  subject: d.subject,
                  body: d.body,
                  thread_id: d.thread_id,
                })
              }
              disabled={create.isPending}
              aria-label={approveLabel}
              title={approveLabel}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-blue/40 bg-blue/15 px-3 text-[12px] font-semibold text-blue transition-colors duration-200 hover:bg-blue/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue/60 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {create.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Tạo nháp
            </button>
            <button
              type="button"
              onClick={onDismiss}
              disabled={create.isPending}
              aria-label={`Bỏ qua nháp trả lời ${d.subject}`}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2 text-[12px] text-tertiary transition-colors duration-200 hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-violet/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              Bỏ qua
            </button>
          </>
        )}
      </div>
    </li>
  );
}

/**
 * "Đề xuất email nháp" — reply drafts the brain proposes for unread mail worth
 * answering. Approving creates a Gmail DRAFT only (never sends). Per-draft "Bỏ
 * qua" curates the list locally before approval.
 */
function DraftsSection({ drafts }: { drafts: ProposedDraft[] }) {
  // Local dismiss — "Bỏ qua" removes a draft from view, no backend call. Track
  // by index so duplicate (email_id) entries stay independently removable.
  const [dismissed, setDismissed] = useState<Record<number, true>>({});
  const visible = drafts
    .map((draft, index) => ({ draft, index }))
    .filter(({ index }) => !dismissed[index]);
  if (visible.length === 0) return null;

  return (
    <div className="mt-4 rounded-md border border-blue/30 bg-blue/[0.05] px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-blue">
        <Mail className="h-3 w-3" aria-hidden="true" />
        Đề xuất email nháp
      </div>
      <ul className="mt-2 flex flex-col gap-2">
        {visible.map(({ draft, index }) => (
          <DraftRow
            key={index}
            draft={draft}
            onDismiss={() => setDismissed((s) => ({ ...s, [index]: true }))}
          />
        ))}
      </ul>
      <p className="mt-2 text-[10px] leading-snug text-tertiary">
        Chỉ lưu nháp — KHÔNG gửi. Bạn tự kiểm tra rồi gửi trong Gmail.
      </p>
    </div>
  );
}

function BrainBody({ data }: { data: DailyBrain }) {
  const tone = energyTone(data.energy_read);
  return (
    <>
      <p className="text-[18px] font-semibold leading-snug text-foreground">{data.headline}</p>

      {data.energy_read && (
        <span
          className={`mt-2.5 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${ENERGY_TONE_CLASS[tone]}`}
        >
          <Activity className="h-3 w-3" aria-hidden="true" />
          {data.energy_read}
        </span>
      )}

      {data.reasoning && (
        <p className="mt-3 max-w-[60ch] text-[13px] leading-relaxed text-muted-foreground">
          {data.reasoning}
        </p>
      )}

      {data.recommended_actions.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
            Gợi ý hôm nay
          </div>
          <ul className="flex flex-col gap-2">
            {data.recommended_actions.map((action, i) => (
              <ActionRow key={`${action.category}-${i}`} action={action} />
            ))}
          </ul>
        </div>
      )}

      {data.proposed_reschedules && data.proposed_reschedules.length > 0 && (
        <RescheduleSection proposals={data.proposed_reschedules} />
      )}

      {data.proposed_blocks && data.proposed_blocks.length > 0 && (
        <ScheduleBlocksSection blocks={data.proposed_blocks} />
      )}

      {data.proposed_drafts && data.proposed_drafts.length > 0 && (
        <DraftsSection drafts={data.proposed_drafts} />
      )}

      {data.watch_outs.length > 0 && (
        <div className="mt-4 rounded-md border border-amber/30 bg-amber/10 px-3 py-2">
          <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-amber">
            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            Cần lưu ý
          </div>
          <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-4 text-[12px] leading-snug text-amber/90 marker:text-amber/60">
            {data.watch_outs.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

export function BrainCard() {
  const brain = useBrainDaily();
  const refresh = useRefreshBrainDaily();

  // Either the background poll or a manual regenerate is in flight.
  const busy = brain.isFetching || refresh.isPending;
  const refreshButton = <RefreshButton onClick={() => refresh.mutate()} busy={busy} />;

  // Loading: first paint with no cached data (cold start can take ~15-25s).
  if (brain.isLoading && !brain.data) {
    return (
      <HeroShell muted refreshButton={<RefreshButton onClick={() => {}} busy />}>
        <div className="flex items-center gap-2.5 py-2 text-[13px] text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-violet" aria-hidden="true" />
          Đang tổng hợp ngày của bạn…
        </div>
      </HeroShell>
    );
  }

  // Error: no data to fall back on.
  if (brain.error && !brain.data) {
    return (
      <HeroShell muted refreshButton={refreshButton}>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          {brain.error instanceof Error
            ? brain.error.message
            : "Không tạo được nhận định hôm nay."}
        </p>
        <button
          type="button"
          onClick={() => refresh.mutate()}
          disabled={busy}
          className="mt-3 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card/60 px-3 text-[12px] font-medium text-foreground transition-colors duration-200 hover:bg-card-hover focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-violet/50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Thử lại
        </button>
      </HeroShell>
    );
  }

  const data = brain.data;
  if (!data) return null;

  // Stub: the LLM was unavailable. Don't present stub text as a confident
  // judgment — show a soft, muted version with a retry affordance.
  if (data.stub) {
    return (
      <HeroShell muted refreshButton={refreshButton}>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Chưa tổng hợp được nhận định hôm nay — thử lại.
        </p>
        {data.headline && (
          <p className="mt-2 text-[12px] leading-relaxed text-tertiary">{data.headline}</p>
        )}
        <button
          type="button"
          onClick={() => refresh.mutate()}
          disabled={busy}
          className="mt-3 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card/60 px-3 text-[12px] font-medium text-foreground transition-colors duration-200 hover:bg-card-hover focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-violet/50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Thử lại
        </button>
      </HeroShell>
    );
  }

  const spokenText = [data.headline, data.energy_read, data.reasoning]
    .filter(Boolean)
    .join(". ");

  return (
    <HeroShell
      refreshButton={
        <div className="flex items-center gap-0.5">
          <VoicePicker />
          <SpeakButton text={spokenText} />
          {refreshButton}
        </div>
      }
    >
      <BrainBody data={data} />
    </HeroShell>
  );
}
