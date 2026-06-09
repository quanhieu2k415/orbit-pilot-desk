import { useMemo } from "react";
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  CircleHelp,
  FileText,
  RefreshCw,
  Sparkles,
  Target,
  User,
} from "lucide-react";
import {
  useEpisodesSummary,
  usePersonalContext,
  useToday,
  type BackendPersonalContext,
} from "@/lib/api";
import { useMemoryStore, type MemoryType } from "@/lib/memory-store";
import { cn } from "@/lib/utils";

const TYPE_LABEL: Record<MemoryType, string> = {
  user: "Về tôi",
  preference: "Sở thích",
  goal: "Mục tiêu",
};

const TYPE_ICON: Record<MemoryType, typeof User> = {
  user: User,
  preference: Sparkles,
  goal: Target,
};

function numberField(data: BackendPersonalContext | null, keys: string[]): number | null {
  if (!data) return null;
  for (const key of keys) {
    const value = data[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
  }
  return null;
}

function isPresent(value: string | null): value is string {
  return Boolean(value);
}

function stringField(data: BackendPersonalContext | null, keys: string[]): string | null {
  if (!data) return null;
  for (const key of keys) {
    const value = data[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function arrayLength(data: BackendPersonalContext | null, keys: string[]): number | null {
  if (!data) return null;
  for (const key of keys) {
    const value = data[key];
    if (Array.isArray(value)) return value.length;
  }
  return null;
}

export function PersonalizationPanel() {
  const { memories, loading: memoriesLoading, error: memoriesError } = useMemoryStore();
  const today = useToday();
  const episodes = useEpisodesSummary(7);
  const context = usePersonalContext();

  const memoryCounts = useMemo(() => {
    const counts: Record<MemoryType, number> = { user: 0, preference: 0, goal: 0 };
    for (const memory of memories) counts[memory.type] += 1;
    return counts;
  }, [memories]);

  const contextPack = context.data?.available ? context.data.data : null;
  const backendMemoryCount =
    numberField(contextPack, ["memory_count", "memories_count"]) ??
    arrayLength(contextPack, ["memories", "memory"]);
  const completionCount =
    numberField(contextPack, ["completion_count", "completed_count"]) ??
    episodes.data?.by_kind.completion ??
    0;
  const contextStatus =
    stringField(contextPack, ["context_status", "status", "summary"]) ??
    (context.data?.available ? "Context pack đang kết nối" : null);
  const contextMessage = context.data && !context.data.available ? context.data.message : null;

  const journal = today.data?.journal ?? null;
  const hasJournalSignal = Boolean(
    journal?.mood || journal?.energy || journal?.context || journal?.note,
  );
  const recentMemories = memories.slice(0, 3);

  const knownItems = [
    memories.length > 0 ? `${memories.length} memory dài hạn trong cache` : null,
    hasJournalSignal ? "Mood / energy hôm nay đã có tín hiệu" : null,
    completionCount > 0 ? `${completionCount} completion trong 7 ngày` : null,
    context.data?.available ? "Backend context pack sẵn sàng" : null,
  ].filter(isPresent);

  const unknownItems = [
    memories.length === 0 ? "Chưa có memory bền vững" : null,
    !hasJournalSignal ? "Chưa biết trạng thái hôm nay" : null,
    completionCount === 0 ? "Chưa có completion gần đây" : null,
    context.data && !context.data.available ? "Không có context endpoint, đang fallback" : null,
  ].filter(isPresent);

  return (
    <div className="rounded-[14px] border border-border bg-card p-4">
      <Header
        loading={context.isFetching || today.isFetching || episodes.isFetching || memoriesLoading}
        onRefresh={() => {
          context.refetch();
          today.refetch();
          episodes.refetch();
        }}
      />

      <div className="mt-3 grid grid-cols-3 gap-2">
        <SignalStat
          label="Memory"
          value={String(backendMemoryCount ?? memories.length)}
          tone={memories.length > 0 ? "good" : "muted"}
        />
        <SignalStat
          label="Journal"
          value={hasJournalSignal ? "on" : "off"}
          tone={hasJournalSignal ? "good" : "muted"}
        />
        <SignalStat
          label="Done"
          value={String(completionCount)}
          tone={completionCount > 0 ? "good" : "muted"}
        />
      </div>

      <div className="mt-3 rounded-md border border-border bg-background/40 px-3 py-2">
        <div className="mb-2 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-tertiary">
          <Brain className="h-3 w-3" />
          Assistant biết
        </div>
        {knownItems.length > 0 ? (
          <ul className="flex flex-col gap-1">
            {knownItems.slice(0, 4).map((item) => (
              <StatusLine key={item} icon={CheckCircle2} tone="good" text={item} />
            ))}
          </ul>
        ) : (
          <StatusLine
            icon={CircleHelp}
            tone="muted"
            text="Chưa đủ dữ liệu để cá nhân hoá chắc tay."
          />
        )}
      </div>

      <div className="mt-2 rounded-md border border-dashed border-border bg-background/30 px-3 py-2">
        <div className="mb-2 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em] text-tertiary">
          <AlertCircle className="h-3 w-3" />
          Chưa biết
        </div>
        <ul className="flex flex-col gap-1">
          {unknownItems.length > 0 ? (
            unknownItems
              .slice(0, 4)
              .map((item) => <StatusLine key={item} icon={CircleHelp} tone="muted" text={item} />)
          ) : (
            <StatusLine
              icon={CheckCircle2}
              tone="good"
              text="Không có thiếu hụt lớn trong sidebar."
            />
          )}
        </ul>
      </div>

      <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="text-tertiary">Context</span>
          <span
            className={cn(
              "truncate text-right",
              context.data?.available ? "text-foreground" : "text-muted-foreground",
            )}
            title={contextStatus ?? contextMessage ?? undefined}
          >
            {contextStatus ??
              (context.isLoading
                ? "đang kiểm tra..."
                : (contextMessage ?? "fallback: memory + journal"))}
          </span>
        </div>

        <JournalSignal
          mood={journal?.mood ?? null}
          energy={journal?.energy ?? null}
          note={journal?.note ?? null}
        />

        {memoriesError && (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-2 py-1.5 text-[11px] text-destructive">
            Memory API: {memoriesError}
          </div>
        )}

        {recentMemories.length > 0 && (
          <ul className="flex flex-col gap-1">
            {recentMemories.map((memory) => {
              const Icon = TYPE_ICON[memory.type];
              return (
                <li
                  key={memory.id}
                  className="flex items-start gap-2 rounded-md bg-background/35 px-2 py-1.5"
                >
                  <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet/80" />
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                      {memory.text}
                    </div>
                    <div className="mt-0.5 text-[10px] uppercase tracking-wide text-tertiary">
                      {TYPE_LABEL[memory.type]}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex flex-wrap gap-1">
          {(["user", "preference", "goal"] as MemoryType[]).map((type) => (
            <span
              key={type}
              className="rounded-full border border-border bg-background px-2 py-0.5 text-[10px] text-tertiary"
            >
              {TYPE_LABEL[type]}{" "}
              <span className="font-mono text-foreground">{memoryCounts[type]}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Header({ loading, onRefresh }: { loading: boolean; onRefresh: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
        <Brain className="h-3 w-3" />
        Cá nhân hoá
      </div>
      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        aria-label="Refresh personalization status"
        className="rounded p-0.5 text-tertiary transition hover:bg-background hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
      </button>
    </div>
  );
}

function SignalStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "good" | "muted";
}) {
  return (
    <div className="rounded-md border border-border bg-background/45 px-2 py-2">
      <div
        className={cn(
          "font-mono text-[15px] font-semibold tabular-nums",
          tone === "good" ? "text-foreground" : "text-tertiary",
        )}
      >
        {value}
      </div>
      <div className="mt-0.5 text-[10px] uppercase tracking-[0.06em] text-tertiary">{label}</div>
    </div>
  );
}

function StatusLine({
  icon: Icon,
  tone,
  text,
}: {
  icon: typeof CheckCircle2;
  tone: "good" | "muted";
  text: string;
}) {
  return (
    <li className="flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
      <Icon
        className={cn(
          "mt-0.5 h-3.5 w-3.5 shrink-0",
          tone === "good" ? "text-emerald-400" : "text-tertiary",
        )}
      />
      <span>{text}</span>
    </li>
  );
}

function JournalSignal({
  mood,
  energy,
  note,
}: {
  mood: number | null;
  energy: number | null;
  note: string | null;
}) {
  const hasSignal = mood !== null || energy !== null || Boolean(note);
  return (
    <div className="flex items-start gap-2 rounded-md bg-background/35 px-2 py-1.5">
      <FileText
        className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", hasSignal ? "text-sky-400" : "text-tertiary")}
      />
      <div className="min-w-0 flex-1 text-[11px] leading-snug">
        {hasSignal ? (
          <>
            <span className="text-muted-foreground">
              Journal: mood <span className="font-mono text-foreground">{mood ?? "?"}</span>/5,
              energy <span className="font-mono text-foreground">{energy ?? "?"}</span>/5
            </span>
            {note && <div className="mt-0.5 line-clamp-2 text-tertiary">{note}</div>}
          </>
        ) : (
          <span className="text-tertiary">Journal chưa có mood/energy hôm nay.</span>
        )}
      </div>
    </div>
  );
}
