import { useMemo, useState } from "react";
import { EyeOff, HelpCircle, Inbox, Loader2, Mail, RefreshCw, Trash2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  archiveEmail,
  deleteTriagedEmail,
  runEmailTriage,
  useEmailTriage,
  type BackendEmailTriage,
  type EmailCategory,
  type EmailUrgency,
  type EmailTriageFilters,
} from "@/lib/api";
import { cn } from "@/lib/utils";

type FilterKey = "all" | "urgent" | "newsletter";

const FILTERS: { key: FilterKey; label: string; filters: EmailTriageFilters }[] = [
  { key: "all", label: "Tất cả", filters: {} },
  {
    key: "urgent",
    label: "Khẩn",
    filters: { urgency: ["now", "today"] as EmailUrgency[] },
  },
  { key: "newsletter", label: "Newsletter", filters: { category: "newsletter" } },
];

const CATEGORY_LABEL: Record<EmailCategory, string> = {
  urgent_human: "Cần trả lời",
  personal: "Cá nhân",
  work: "Công việc",
  newsletter: "Newsletter",
  promo: "KM",
  promotion: "KM",
  transactional: "Giao dịch",
  social: "Mạng XH",
  other: "Khác",
};

function urgencyDotColor(u: EmailUrgency): string {
  switch (u) {
    case "now":
      return "bg-rose-400";
    case "today":
      return "bg-amber-400";
    default:
      return "bg-tertiary/50";
  }
}

function shortenSender(from: string): string {
  // "Name <addr@host>" → "Name". Otherwise return local part of email.
  const match = from.match(/^([^<]+?)\s*<.+>$/);
  if (match) return match[1].trim();
  const at = from.indexOf("@");
  return at > 0 ? from.slice(0, at) : from;
}

export function EmailTriagePanel() {
  const [filterKey, setFilterKey] = useState<FilterKey>("all");
  const activeFilters = useMemo(
    () => FILTERS.find((f) => f.key === filterKey)?.filters ?? {},
    [filterKey],
  );
  const { data, isLoading, error } = useEmailTriage(activeFilters);
  const qc = useQueryClient();

  const [runError, setRunError] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  const runMutation = useMutation({
    mutationFn: runEmailTriage,
    onMutate: () => {
      setRunError(null);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["email-triage"] });
    },
    onError: (err: Error) => {
      setRunError(err.message || "Không phân loại được email.");
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archiveEmail(id),
    onMutate: async (id: string) => {
      await qc.cancelQueries({ queryKey: ["email-triage"] });
      const prev = qc.getQueryData<{ emails: BackendEmailTriage[] }>([
        "email-triage",
        activeFilters,
      ]);
      if (prev) {
        qc.setQueryData(["email-triage", activeFilters], {
          emails: prev.emails.filter((e) => e.message_id !== id),
        });
      }
      return { prev };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prev) qc.setQueryData(["email-triage", activeFilters], ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["email-triage"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTriagedEmail(id),
    onMutate: async (id: string) => {
      await qc.cancelQueries({ queryKey: ["email-triage"] });
      const prev = qc.getQueryData<{ emails: BackendEmailTriage[] }>([
        "email-triage",
        activeFilters,
      ]);
      if (prev) {
        qc.setQueryData(["email-triage", activeFilters], {
          emails: prev.emails.filter((e) => e.message_id !== id),
        });
      }
      return { prev };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prev) qc.setQueryData(["email-triage", activeFilters], ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["email-triage"] });
    },
  });

  const emails = data?.emails ?? [];
  const isOAuthMissing =
    runError !== null &&
    (runError.toLowerCase().includes("gmail") ||
      runError.toLowerCase().includes("oauth") ||
      runError.toLowerCase().includes("credentials"));

  return (
    <div className="rounded-[14px] border border-border bg-card p-4">
      <Header
        count={emails.length}
        running={runMutation.isPending}
        onRun={() => runMutation.mutate()}
      />

      {/* OAuth / run error banner */}
      {runError && (
        <div className="mt-3 flex items-start gap-2 rounded-md border border-amber-400/30 bg-amber-400/5 px-3 py-2 text-[11px] leading-snug text-amber-200">
          <span className="flex-1">
            {isOAuthMissing
              ? "Gmail chưa setup — drop credentials vào ~/.daily-copilot/ để kích hoạt"
              : runError}
          </span>
          {isOAuthMissing && (
            <button
              type="button"
              aria-label="Hướng dẫn setup Gmail"
              onClick={() => setShowHelp((s) => !s)}
              className="shrink-0 rounded p-0.5 text-amber-200/80 transition hover:bg-amber-400/10 hover:text-amber-100"
            >
              <HelpCircle className="h-3 w-3" />
            </button>
          )}
        </div>
      )}
      {showHelp && isOAuthMissing && (
        <div className="mt-2 rounded-md border border-dashed border-border bg-background/50 px-3 py-2 text-[11px] leading-relaxed text-tertiary">
          1. Tạo OAuth client trong Google Cloud Console
          <br />
          2. Lưu file thành{" "}
          <span className="font-mono text-foreground">~/.daily-copilot/gmail_credentials.json</span>
          <br />
          3. Chạy lại "Phân loại"
        </div>
      )}

      {/* Filter chips */}
      <div className="mt-3 flex items-center gap-1">
        {FILTERS.map((f) => {
          const active = f.key === filterKey;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilterKey(f.key)}
              className={cn(
                "cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] transition-colors",
                active
                  ? "bg-foreground/10 text-foreground"
                  : "text-tertiary hover:bg-background/60 hover:text-muted-foreground",
              )}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Body */}
      {isLoading ? (
        <div className="mt-3 text-[11px] text-tertiary">Đang tải...</div>
      ) : error ? (
        <div className="mt-3 text-[11px] text-tertiary">Backend chưa khởi động hoặc lỗi.</div>
      ) : emails.length === 0 ? (
        <div className="mt-3 rounded-md border border-dashed border-border bg-background/50 px-3 py-2 text-[11px] leading-relaxed text-tertiary">
          Inbox sạch sẽ — không có gì cần xử lý.
        </div>
      ) : (
        <ul className="bp-scroll mt-3 flex max-h-[280px] flex-col gap-1.5 overflow-y-auto pr-1">
          {emails.map((e) => (
            <EmailRow
              key={e.message_id}
              email={e}
              onArchive={() => archiveMutation.mutate(e.message_id)}
              onDelete={() => deleteMutation.mutate(e.message_id)}
              busy={
                (archiveMutation.isPending && archiveMutation.variables === e.message_id) ||
                (deleteMutation.isPending && deleteMutation.variables === e.message_id)
              }
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function Header({ count, running, onRun }: { count: number; running: boolean; onRun: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
        <Mail className="h-3 w-3" />
        Email gần đây
        {count > 0 && (
          <span className="ml-1 font-mono text-[10px] tabular-nums text-tertiary">{count}</span>
        )}
      </div>
      <button
        type="button"
        onClick={onRun}
        disabled={running}
        className={cn(
          "flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border bg-background/40 px-2 py-1 text-[11px] text-muted-foreground transition-colors",
          "hover:bg-background hover:text-foreground",
          "disabled:cursor-not-allowed disabled:opacity-50",
        )}
      >
        {running ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
        <span>Phân loại lại</span>
      </button>
    </div>
  );
}

function EmailRow({
  email,
  onArchive,
  onDelete,
  busy,
}: {
  email: BackendEmailTriage;
  onArchive: () => void;
  onDelete: () => void;
  busy: boolean;
}) {
  return (
    <li
      className={cn(
        "group relative rounded-md border border-border bg-background/40 px-3 py-2 transition-opacity",
        busy && "opacity-50",
      )}
    >
      <div className="flex items-start gap-2">
        <span
          aria-label={`Mức độ: ${email.urgency}`}
          className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", urgencyDotColor(email.urgency))}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-[12px] font-medium text-foreground">
              {email.subject || "(không có tiêu đề)"}
            </span>
            <span className="shrink-0 rounded bg-background/60 px-1.5 py-px font-mono text-[9px] uppercase tracking-wide text-tertiary">
              {CATEGORY_LABEL[email.category] ?? email.category}
            </span>
          </div>
          <div className="truncate text-[11px] text-muted-foreground">
            {shortenSender(email.from_addr)}
          </div>
          {email.action_hint && (
            <div className="mt-0.5 text-[11px] italic leading-snug text-tertiary">
              {email.action_hint}
            </div>
          )}
        </div>
        <div className="flex shrink-0 flex-col gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          <button
            type="button"
            aria-label="Lưu trữ"
            title="Lưu trữ"
            onClick={onArchive}
            disabled={busy}
            className="cursor-pointer rounded p-0.5 text-tertiary transition-colors hover:bg-background hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
          >
            <EyeOff className="h-3 w-3" />
          </button>
          <button
            type="button"
            aria-label="Xoá"
            title="Xoá"
            onClick={onDelete}
            disabled={busy}
            className="cursor-pointer rounded p-0.5 text-tertiary transition-colors hover:bg-background hover:text-rose-400 disabled:cursor-not-allowed disabled:opacity-30"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>
    </li>
  );
}
