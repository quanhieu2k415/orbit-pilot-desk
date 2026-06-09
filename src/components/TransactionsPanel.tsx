import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  useAnchors,
  useBalances,
  useDeleteAnchor,
  useParseTransactionsNow,
  usePatchTransaction,
  useTransactions,
  type BackendAnchor,
  type BackendComputedBalance,
  type BackendTransaction,
} from "@/lib/api";
import { AnchorDialog } from "./AnchorDialog";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/* -------------------------------------------------------------------------- */
/* Date helpers                                                                */
/* -------------------------------------------------------------------------- */

const TZ = "Asia/Ho_Chi_Minh";

/** YYYY-MM-DD in Asia/Ho_Chi_Minh. */
function toIsoDateInTz(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value ?? "1970";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${day}`;
}

/** Day-of-week (1=Mon … 7=Sun) for `d` evaluated in Asia/Ho_Chi_Minh. */
function tzWeekday(d: Date): number {
  const wd = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    weekday: "short",
  }).format(d);
  const map: Record<string, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
  };
  return map[wd] ?? 1;
}

function addDays(iso: string, n: number): string {
  // Parse as local then add days; we only care about calendar arithmetic.
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + n);
  return toIsoDateInTz(dt);
}

type RangeKey = "this_week" | "last_7_days" | "this_month";

function computeRange(key: RangeKey): { from: string; to: string } {
  const now = new Date();
  const today = toIsoDateInTz(now);
  switch (key) {
    case "this_week": {
      const wd = tzWeekday(now); // 1..7
      const from = addDays(today, -(wd - 1));
      return { from, to: today };
    }
    case "last_7_days":
      return { from: addDays(today, -6), to: today };
    case "this_month": {
      const [y, m] = today.split("-");
      return { from: `${y}-${m}-01`, to: today };
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Formatters                                                                  */
/* -------------------------------------------------------------------------- */

const vndFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

const tsFormatter = new Intl.DateTimeFormat("vi-VN", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  day: "2-digit",
  month: "2-digit",
  hour12: false,
});

function formatVnd(n: number): string {
  return vndFormatter.format(n);
}

function formatTs(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  // vi-VN renders "HH:MM, DD/MM". Keep it tight: "HH:MM DD/MM".
  return tsFormatter.format(d).replace(", ", " ");
}

/* -------------------------------------------------------------------------- */
/* Merchant text cleanup                                                       */
/* -------------------------------------------------------------------------- */

/**
 * Strip noisy amount prefixes from raw merchant text. Examples:
 *   "trừ 200.000 đ POS thanh toán Highlands" → "POS thanh toán Highlands"
 *   "cộng 1.500.000 đ chuyển khoản từ ABC"   → "chuyển khoản từ ABC"
 *   "-200,000 đ ..."                          → "..."
 *
 * Falls back to "(không rõ)" if the result is empty.
 */
function cleanMerchant(raw: string | null | undefined): string {
  if (!raw) return "(không rõ)";
  let s = raw.trim();

  // Leading "trừ" / "cộng" / "tru" / "cong" followed by amount + đ
  s = s.replace(/^(?:trừ|tru|cộng|cong)\s+[\d.,\s]+\s*(?:đ|d|vnđ|vnd)\b\s*[-:·|]*\s*/i, "");

  // Leading signed amount like "-200,000 đ" or "+1.500.000đ"
  s = s.replace(/^[+\-−][\s]*[\d.,]+\s*(?:đ|d|vnđ|vnd)\b\s*[-:·|]*\s*/i, "");

  // Leading bare amount like "200.000 đ" / "200,000đ"
  s = s.replace(/^[\d.,]+\s*(?:đ|d|vnđ|vnd)\b\s*[-:·|]*\s*/i, "");

  s = s.trim();
  return s || "(không rõ)";
}

/* -------------------------------------------------------------------------- */
/* Constants                                                                   */
/* -------------------------------------------------------------------------- */

// Backend taxonomy keys (English) paired with VN labels.
// IMPORTANT: `value` must stay in sync with `_TAXONOMY` in
// backend/src/transactions_categorizer.py so auto-categorize and manual edits agree.
export const CATEGORY_OPTIONS = [
  { value: "food", label: "Ăn uống" },
  { value: "transport", label: "Đi lại" },
  { value: "shopping", label: "Mua sắm" },
  { value: "investment", label: "Đầu tư" },
  { value: "entertainment", label: "Giải trí" },
  { value: "bills", label: "Hoá đơn" },
  { value: "transfer", label: "Chuyển khoản" },
  { value: "other", label: "Khác" },
] as const;

const _CATEGORY_VALUE_SET: Set<string> = new Set(CATEGORY_OPTIONS.map((o) => o.value));
const _LEGACY_VN_TO_KEY: Record<string, string> = {
  "ăn uống": "food",
  "đi lại": "transport",
  "mua sắm": "shopping",
  "đầu tư": "investment",
  "giải trí": "entertainment",
  "hóa đơn": "bills",
  "hoá đơn": "bills",
  "chuyển khoản": "transfer",
  khác: "other",
};

/** Map legacy VN labels (from cached React Query state) → backend EN keys. */
export function normalizeCategory(raw: string | null | undefined): string {
  if (!raw) return "";
  const norm = raw.trim().toLowerCase();
  if (_CATEGORY_VALUE_SET.has(norm)) return norm;
  return _LEGACY_VN_TO_KEY[norm] ?? "";
}

const NOTE_MAX_LEN = 500;

const RANGE_OPTIONS: { key: RangeKey; label: string }[] = [
  { key: "this_week", label: "Tuần này" },
  { key: "last_7_days", label: "7 ngày" },
  { key: "this_month", label: "Tháng này" },
];

/* -------------------------------------------------------------------------- */
/* Bank + Category style maps                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Bank chip tint. Keep the palette tight — only the banks we actually parse
 * from Gmail today (MB, TCB). CASH appears only in anchors but we tolerate it.
 */
function bankStyle(bank: string): { tint: string; text: string; label: string } {
  switch (bank) {
    case "MB":
      return { tint: "bg-emerald/10 ring-emerald/20", text: "text-emerald", label: "MB" };
    case "TCB":
      return { tint: "bg-red/10 ring-red/20", text: "text-red", label: "TCB" };
    case "CASH":
      return { tint: "bg-foreground/10 ring-border", text: "text-tertiary", label: "CASH" };
    default:
      return { tint: "bg-foreground/5 ring-border", text: "text-tertiary", label: bank };
  }
}

/**
 * Normalize category name (English from auto-categorizer OR Vietnamese from
 * manual edit) into a stable color group + display label. Keep "transfer" as
 * neutral grey — it's the most common, no need to shout.
 */
function categoryStyle(name: string): { tint: string; text: string; label: string } {
  const norm = name.trim().toLowerCase();
  // English keys (from backend auto-categorization).
  const map: Record<string, { tint: string; text: string; label: string }> = {
    food: { tint: "bg-orange-500/15", text: "text-orange-300", label: "Ăn uống" },
    "ăn uống": { tint: "bg-orange-500/15", text: "text-orange-300", label: "Ăn uống" },
    transport: { tint: "bg-sky-500/15", text: "text-sky-300", label: "Đi lại" },
    "đi lại": { tint: "bg-sky-500/15", text: "text-sky-300", label: "Đi lại" },
    shopping: { tint: "bg-violet-500/15", text: "text-violet-300", label: "Mua sắm" },
    "mua sắm": { tint: "bg-violet-500/15", text: "text-violet-300", label: "Mua sắm" },
    bills: { tint: "bg-amber-500/15", text: "text-amber-300", label: "Hoá đơn" },
    "hóa đơn": { tint: "bg-amber-500/15", text: "text-amber-300", label: "Hoá đơn" },
    "hoá đơn": { tint: "bg-amber-500/15", text: "text-amber-300", label: "Hoá đơn" },
    entertainment: { tint: "bg-rose-500/15", text: "text-rose-300", label: "Giải trí" },
    "giải trí": { tint: "bg-rose-500/15", text: "text-rose-300", label: "Giải trí" },
    investment: { tint: "bg-emerald-500/15", text: "text-emerald-300", label: "Đầu tư" },
    "đầu tư": { tint: "bg-emerald-500/15", text: "text-emerald-300", label: "Đầu tư" },
    transfer: { tint: "bg-foreground/5", text: "text-tertiary", label: "Chuyển khoản" },
    "chuyển khoản": { tint: "bg-foreground/5", text: "text-tertiary", label: "Chuyển khoản" },
    other: { tint: "bg-foreground/5", text: "text-tertiary", label: "Khác" },
    khác: { tint: "bg-foreground/5", text: "text-tertiary", label: "Khác" },
  };
  return (
    map[norm] ?? {
      tint: "bg-foreground/5",
      text: "text-tertiary",
      label: name,
    }
  );
}

// Re-export for InsightsPanel so category colors stay in sync across views.
export { categoryStyle };

/* -------------------------------------------------------------------------- */
/* Component                                                                   */
/* -------------------------------------------------------------------------- */

export function TransactionsPanel() {
  const [rangeKey, setRangeKey] = useState<RangeKey>("this_week");
  const range = useMemo(() => computeRange(rangeKey), [rangeKey]);

  const txQuery = useTransactions({ from: range.from, to: range.to });
  const parseMutation = useParseTransactionsNow();

  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [editTx, setEditTx] = useState<BackendTransaction | null>(null);

  const onRefresh = () => {
    setRefreshError(null);
    parseMutation.mutate(
      { dry_run: false },
      {
        onError: (err) => {
          setRefreshError(err instanceof Error ? err.message : "Không refresh được từ Gmail.");
        },
      },
    );
  };

  const data = txQuery.data;
  const transactions = useMemo(() => data?.transactions ?? [], [data]);
  const stats = data?.stats;

  const headingLabel = RANGE_OPTIONS.find((r) => r.key === rangeKey)?.label ?? "Tuần này";

  // If user has only one account, show it once in a header line and skip the
  // per-row account chip. Many accounts → keep per-row for disambiguation.
  const onlyAccount = useMemo(() => {
    const keys = new Set(
      transactions.filter((t) => t.account_last4).map((t) => `${t.bank}-${t.account_last4}`),
    );
    if (keys.size !== 1) return null;
    const first = transactions.find((t) => t.account_last4);
    return first ? { bank: first.bank, last4: first.account_last4 as string } : null;
  }, [transactions]);

  return (
    <div className="space-y-5 rounded-[14px] border border-border bg-card p-4">
      {/* Balance card */}
      <BalanceCard />

      {/* Header */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
            <Wallet className="h-3 w-3" />
            <span className="truncate">Chi tiêu {headingLabel.toLowerCase()}</span>
            {stats && (
              <span className="inline-flex h-[18px] min-w-[22px] items-center justify-center rounded-full bg-foreground/10 px-1.5 font-mono text-[10px] font-semibold tabular-nums text-foreground">
                {stats.n}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Range picker — refined segmented control */}
            <div
              role="tablist"
              aria-label="Khoảng thời gian"
              className="inline-flex items-center gap-0.5 rounded-full bg-foreground/[0.04] p-0.5"
            >
              {RANGE_OPTIONS.map((opt) => {
                const active = opt.key === rangeKey;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setRangeKey(opt.key)}
                    className={cn(
                      "cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors duration-200",
                      "focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40",
                      active
                        ? "bg-foreground/10 text-foreground shadow-sm"
                        : "text-tertiary hover:text-foreground",
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Refresh button */}
            <button
              type="button"
              onClick={onRefresh}
              disabled={parseMutation.isPending}
              aria-label="Refresh từ Gmail"
              className={cn(
                "flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border bg-background/40 px-2 py-1 text-[11px] text-muted-foreground transition-colors duration-200",
                "hover:bg-background hover:text-foreground",
                "focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40",
                "disabled:cursor-not-allowed disabled:opacity-50",
              )}
            >
              {parseMutation.isPending ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <RefreshCw className="h-3 w-3" />
              )}
              <span>Refresh từ Gmail</span>
            </button>
          </div>
        </div>

        {/* Date range + account context */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] tabular-nums text-tertiary">
          <span>
            {range.from} → {range.to}
          </span>
          {onlyAccount && (
            <span className="flex items-center gap-1">
              <span aria-hidden className="text-tertiary/60">
                ·
              </span>
              <span className="uppercase">Tài khoản:</span>
              <BankChip bank={onlyAccount.bank} />
              <span>····{onlyAccount.last4}</span>
            </span>
          )}
        </div>
      </div>

      {/* Refresh feedback */}
      {refreshError && (
        <div className="flex items-start gap-2 rounded-md border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-[11px] leading-snug text-amber-300">
          <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
          <span className="flex-1">{refreshError}</span>
        </div>
      )}
      {parseMutation.isSuccess && !refreshError && (
        <div className="rounded-md border border-emerald-400/30 bg-emerald-400/5 px-3 py-2 text-[11px] leading-snug text-emerald-700">
          Đã parse {parseMutation.data?.parsed ?? 0} email, thêm mới{" "}
          {parseMutation.data?.inserted ?? 0} giao dịch.
        </div>
      )}

      {/* Summary — only 2 stats now (Số GD is in the header badge) */}
      <div className="grid grid-cols-2 gap-2">
        <SummaryStat label="Đã tiêu" value={stats ? formatVnd(stats.spent) : "—"} tone="text-red" />
        <SummaryStat
          label="Đã nhận"
          value={stats ? formatVnd(stats.received) : "—"}
          tone="text-emerald"
        />
      </div>

      {/* Body */}
      <div aria-live="polite" aria-busy={txQuery.isFetching}>
        {txQuery.isLoading ? (
          <SkeletonRows />
        ) : txQuery.error ? (
          <ErrorState
            message={
              txQuery.error instanceof Error ? txQuery.error.message : "Không tải được giao dịch."
            }
            onRetry={() => txQuery.refetch()}
            retrying={txQuery.isFetching}
          />
        ) : transactions.length === 0 ? (
          <EmptyState />
        ) : (
          <TransactionsTable
            rows={transactions}
            onRowClick={setEditTx}
            showAccountColumn={!onlyAccount}
          />
        )}
      </div>

      {/* Edit dialog */}
      <TransactionEditDialog
        tx={editTx}
        open={editTx != null}
        onOpenChange={(open) => {
          if (!open) setEditTx(null);
        }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Balance card                                                                */
/* -------------------------------------------------------------------------- */

function BalanceCard() {
  const balQuery = useBalances();
  const anchorsQuery = useAnchors();
  const deleteMutation = useDeleteAnchor();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [expandedAccounts, setExpandedAccounts] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const balances: BackendComputedBalance[] = balQuery.data?.balances ?? [];
  const anchors: BackendAnchor[] = anchorsQuery.data?.anchors ?? [];

  const total = balances.length ? balances.reduce((acc, b) => acc + b.current_balance, 0) : null;

  const hasAccounts = balances.length > 0;
  const hasAnchors = anchors.length > 0;

  // Latest anchor_ts across all accounts → "Cập nhật" hint.
  const latestAnchorTs = useMemo(() => {
    if (!balances.length) return null;
    return (
      balances
        .map((b) => b.anchor_ts)
        .sort()
        .at(-1) ?? null
    );
  }, [balances]);

  const updatedLabel = (() => {
    if (!latestAnchorTs) return "Chưa có neo số dư";
    const d = new Date(latestAnchorTs);
    if (Number.isNaN(d.getTime())) return "Neo gần nhất: —";
    return `Neo gần nhất: ${formatTs(latestAnchorTs)}`;
  })();

  const onConfirmDelete = (id: number) => {
    setDeleteError(null);
    setPendingDeleteId(id);
    deleteMutation.mutate(id, {
      onSettled: () => setPendingDeleteId(null),
      onError: (e) => setDeleteError(e instanceof Error ? e.message : "Không xoá được neo."),
    });
  };

  return (
    <div className="rounded-md border border-border bg-white/80 px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
            Số dư hiện tại
          </div>
          <div
            className="mt-0.5 truncate text-[20px] font-semibold tabular-nums text-foreground"
            title={total != null ? formatVnd(total) : "—"}
          >
            {balQuery.isLoading ? (
              <span className="inline-block h-6 w-32 animate-pulse rounded bg-background/60" />
            ) : total != null ? (
              formatVnd(total)
            ) : (
              "—"
            )}
          </div>
          <div className="mt-0.5 font-mono text-[10px] tabular-nums text-tertiary">
            {updatedLabel}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {hasAccounts && (
            <button
              type="button"
              onClick={() => setExpandedAccounts((v) => !v)}
              aria-expanded={expandedAccounts}
              aria-label={expandedAccounts ? "Thu gọn tài khoản" : "Mở rộng tài khoản"}
              className={cn(
                "flex cursor-pointer items-center gap-1 rounded-md border border-border bg-background/40 px-2 py-1 text-[11px] text-muted-foreground transition-colors duration-200",
                "hover:bg-background hover:text-foreground",
                "focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40",
              )}
            >
              {expandedAccounts ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
              <span>{balances.length} TK</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setDialogOpen(true)}
            aria-label="Đặt số dư"
            className={cn(
              "flex cursor-pointer items-center gap-1 rounded-md border border-border bg-foreground/5 px-2 py-1 text-[11px] font-medium text-foreground transition-colors duration-200",
              "hover:bg-foreground/10",
              "focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40",
            )}
          >
            <Plus className="h-3 w-3" />
            <span>Đặt số dư</span>
          </button>
        </div>
      </div>

      {/* Per-account expanded breakdown */}
      {expandedAccounts && hasAccounts && (
        <ul className="mt-2 space-y-1 border-t border-border pt-2">
          {balances.map((b, i) => (
            <li
              key={`${b.bank}-${b.account_last4 ?? "x"}-${i}`}
              className="flex items-center justify-between gap-2 text-[11px]"
            >
              <span className="flex items-center gap-1.5 font-mono text-tertiary">
                <BankChip bank={b.bank} />
                {b.account_last4 ? <span>····{b.account_last4}</span> : null}
              </span>
              <span className="text-right">
                <span className="block font-mono font-semibold tabular-nums text-foreground">
                  {formatVnd(b.current_balance)}
                </span>
                <span className="block font-mono text-[10px] tabular-nums text-tertiary">
                  neo {formatVnd(b.anchor_balance)} · Δ{" "}
                  <span
                    className={cn(
                      b.delta_since > 0 ? "text-emerald" : b.delta_since < 0 ? "text-red" : "",
                    )}
                  >
                    {b.delta_since > 0 ? "+" : ""}
                    {formatVnd(b.delta_since)}
                  </span>
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* Empty state when no anchors at all — CTA to seed the first anchor. */}
      {!balQuery.isLoading && !anchorsQuery.isLoading && !hasAccounts && !hasAnchors && (
        <div className="mt-3 flex flex-col items-start gap-2 rounded-md border border-dashed border-border bg-background/40 px-3 py-3 text-[11px] leading-snug text-tertiary sm:flex-row sm:items-center sm:justify-between">
          <span className="flex-1">
            Chưa có số dư nào. Tạo một &quot;neo&quot; số dư để Buddy Pilot bắt đầu tính chi tiêu
            thực tế.
          </span>
          <button
            type="button"
            onClick={() => setDialogOpen(true)}
            className={cn(
              "flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border bg-foreground/10 px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors duration-200",
              "hover:bg-foreground/15",
              "focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40",
            )}
          >
            <Plus className="h-3 w-3" />
            <span>Đặt số dư đầu tiên</span>
          </button>
        </div>
      )}

      {/* Anchor history (collapsible) */}
      {hasAnchors && (
        <div className="mt-2 border-t border-border pt-2">
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            aria-expanded={showHistory}
            className={cn(
              "flex w-full cursor-pointer items-center justify-between gap-2 rounded px-1 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary transition-colors duration-200",
              "hover:text-foreground",
              "focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40",
            )}
          >
            <span>Lịch sử neo · {anchors.length}</span>
            {showHistory ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>

          {showHistory && (
            <ul className="mt-1.5 space-y-1">
              {anchors.map((a) => {
                const isDeleting = deleteMutation.isPending && pendingDeleteId === a.id;
                return (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-2 rounded px-1 py-1 text-[11px] hover:bg-background/40"
                  >
                    <span className="min-w-0 flex-1 truncate font-mono text-tertiary">
                      <span className="text-foreground">{a.bank}</span>
                      {a.account_last4 ? ` ····${a.account_last4}` : ""}
                      <span className="mx-1 text-tertiary">·</span>
                      <span className="text-foreground">{formatVnd(a.balance)}</span>
                      <span className="mx-1 text-tertiary">·</span>
                      <span className="tabular-nums">{formatTs(a.anchor_ts)}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const ok = window.confirm(
                          `Xoá neo ${a.bank}${a.account_last4 ? ` ····${a.account_last4}` : ""} (${formatVnd(a.balance)})?`,
                        );
                        if (ok) onConfirmDelete(a.id);
                      }}
                      disabled={isDeleting}
                      aria-label="Xoá neo"
                      className={cn(
                        "flex shrink-0 cursor-pointer items-center justify-center rounded p-1 text-tertiary transition-colors duration-200",
                        "hover:bg-red/10 hover:text-red",
                        "focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40",
                        "disabled:cursor-not-allowed disabled:opacity-50",
                      )}
                    >
                      {isDeleting ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Trash2 className="h-3 w-3" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {deleteError && (
            <div className="mt-1.5 flex items-start gap-2 rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-1.5 text-[10px] leading-snug text-amber-300">
              <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
              <span className="flex-1">{deleteError}</span>
            </div>
          )}
        </div>
      )}

      <AnchorDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Edit dialog                                                                 */
/* -------------------------------------------------------------------------- */

function TransactionEditDialog({
  tx,
  open,
  onOpenChange,
}: {
  tx: BackendTransaction | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const patch = usePatchTransaction();
  const [category, setCategory] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !tx) return;
    setCategory(normalizeCategory(tx.category));
    setNote(tx.note ?? "");
    setErr(null);
  }, [open, tx]);

  const onSubmit = () => {
    if (!tx) return;
    setErr(null);
    const payload: { category?: string; note?: string } = {};
    if (category) payload.category = category;
    // Always send note (empty string clears it intentionally).
    payload.note = note;

    patch.mutate(
      { id: tx.id, payload },
      {
        onSuccess: () => onOpenChange(false),
        onError: (e) => {
          setErr(e instanceof Error ? e.message : "Không lưu được giao dịch.");
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-32px)] max-w-[440px] overflow-hidden sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Chỉnh sửa giao dịch</DialogTitle>
        </DialogHeader>

        {tx && (
          <div className="min-w-0 space-y-3">
            {/* Read-only context */}
            <div className="overflow-hidden rounded-md border border-border bg-background/40 px-3 py-2 text-[11px]">
              <div className="flex min-w-0 items-center justify-between gap-2">
                <span className="min-w-0 flex-1 truncate text-foreground" title={tx.merchant_raw}>
                  {cleanMerchant(tx.merchant_raw)}
                </span>
                <span
                  className={cn(
                    "whitespace-nowrap font-mono font-semibold tabular-nums",
                    tx.sign === -1 ? "text-red" : "text-emerald",
                  )}
                >
                  {tx.sign === -1 ? "−" : "+"}
                  {formatVnd(tx.amount)}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-[10px] text-tertiary">
                <span>{formatTs(tx.ts)}</span>
                <span aria-hidden>·</span>
                <BankChip bank={tx.bank} />
                {tx.account_last4 && <AccountChip last4={tx.account_last4} />}
              </div>
            </div>

            {/* Category */}
            <div className="space-y-1.5">
              <Label htmlFor="tx-category" className="text-[11px]">
                Danh mục
              </Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger id="tx-category" className="cursor-pointer">
                  <SelectValue placeholder="Chọn danh mục" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORY_OPTIONS.map((c) => (
                    <SelectItem key={c.value} value={c.value} className="cursor-pointer">
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Note */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="tx-note" className="text-[11px]">
                  Ghi chú
                </Label>
                <span className="font-mono text-[10px] tabular-nums text-tertiary">
                  {note.length}/{NOTE_MAX_LEN}
                </span>
              </div>
              <Textarea
                id="tx-note"
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX_LEN))}
                placeholder="Thêm ghi chú (tuỳ chọn)…"
                rows={3}
                className="resize-none text-[12px]"
              />
            </div>

            {err && (
              <div className="flex items-start gap-2 rounded-md border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-[11px] leading-snug text-amber-300">
                <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
                <span className="flex-1">{err}</span>
              </div>
            )}
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={patch.isPending}
            className="cursor-pointer"
          >
            Huỷ
          </Button>
          <Button
            type="button"
            onClick={onSubmit}
            disabled={patch.isPending}
            className="cursor-pointer"
          >
            {patch.isPending && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
            Lưu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* Sub-components                                                              */
/* -------------------------------------------------------------------------- */

function SummaryStat({
  label,
  value,
  tone,
  mono = false,
}: {
  label: string;
  value: string;
  tone: string;
  mono?: boolean;
}) {
  return (
    <div className="rounded-md border border-border bg-background/40 px-3 py-2">
      <div className="text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
        {label}
      </div>
      {/* Never truncate financial numbers. Allow wrap to a second line. */}
      <div
        className={cn(
          "mt-1 break-words text-[14px] font-semibold leading-tight tabular-nums",
          mono && "font-mono",
          tone,
        )}
        title={value}
      >
        {value}
      </div>
    </div>
  );
}

function TransactionsTable({
  rows,
  onRowClick,
  showAccountColumn,
}: {
  rows: BackendTransaction[];
  onRowClick: (tx: BackendTransaction) => void;
  showAccountColumn: boolean;
}) {
  // Grid template depends on whether the account column is rendered.
  const desktopGrid = showAccountColumn
    ? "sm:grid-cols-[auto_auto_minmax(60px,1fr)_auto_auto] sm:gap-x-4"
    : "sm:grid-cols-[auto_auto_minmax(60px,1fr)_auto] sm:gap-x-4";
  const headerGrid = showAccountColumn
    ? "grid-cols-[auto_auto_minmax(60px,1fr)_auto_auto]"
    : "grid-cols-[auto_auto_minmax(60px,1fr)_auto]";

  return (
    <div className="overflow-hidden rounded-md border border-border">
      {/* Header (hidden on mobile) */}
      <div
        className={cn(
          "hidden gap-x-4 border-b border-border bg-background/40 px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary sm:grid",
          headerGrid,
        )}
      >
        <div>Thời gian</div>
        <div>Bank</div>
        <div>Giao dịch</div>
        <div className="text-right">Số tiền</div>
        {showAccountColumn && <div className="text-right">Tài khoản</div>}
      </div>

      <ul role="list" className="divide-y divide-border">
        {rows.map((tx) => {
          const isDebit = tx.sign === -1;
          const amountStr = `${isDebit ? "−" : "+"}${formatVnd(tx.amount)}`;
          const merchant = cleanMerchant(tx.merchant_raw);
          return (
            <li
              key={tx.id}
              tabIndex={0}
              role="button"
              aria-label={`Sửa giao dịch ${merchant}`}
              onClick={() => onRowClick(tx)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onRowClick(tx);
                }
              }}
              className={cn(
                "grid cursor-pointer grid-cols-[auto_minmax(60px,1fr)_auto] items-center gap-x-3 px-3 py-2.5 text-[12px] transition-colors duration-150",
                "hover:bg-background/40",
                "focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40",
                desktopGrid,
              )}
            >
              {/* Time */}
              <div className="font-mono text-[11px] tabular-nums text-tertiary">
                {formatTs(tx.ts)}
              </div>

              {/* Bank chip (desktop) */}
              <div className="hidden sm:block">
                <BankChip bank={tx.bank} />
              </div>

              {/* Merchant + category + note */}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="truncate text-[12px] text-foreground"
                    title={tx.merchant_raw || merchant}
                  >
                    {merchant}
                  </span>
                  {tx.category && <CategoryChip name={tx.category} />}
                </div>
                {tx.note && (
                  <div
                    className="mt-0.5 truncate text-[11px] leading-snug text-tertiary"
                    title={tx.note}
                  >
                    {tx.note}
                  </div>
                )}
                <div className="mt-1 flex items-center gap-1.5 sm:hidden">
                  <BankChip bank={tx.bank} />
                  {showAccountColumn && tx.account_last4 && (
                    <AccountChip last4={tx.account_last4} />
                  )}
                </div>
              </div>

              {/* Amount — clear visual anchor */}
              <div
                className={cn(
                  "whitespace-nowrap text-right font-mono text-[13px] font-semibold tabular-nums",
                  isDebit ? "text-red" : "text-emerald",
                )}
              >
                {amountStr}
              </div>

              {/* Account (desktop, only when multi-account) */}
              {showAccountColumn && (
                <div className="hidden text-right sm:block">
                  {tx.account_last4 ? <AccountChip last4={tx.account_last4} /> : null}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function BankChip({ bank }: { bank: string }) {
  const s = bankStyle(bank);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-1.5 py-px font-mono text-[10px] font-semibold uppercase tracking-wide ring-1 ring-inset",
        s.tint,
        s.text,
      )}
    >
      {s.label}
    </span>
  );
}

function AccountChip({ last4 }: { last4: string }) {
  return (
    <span className="inline-flex items-center rounded-md bg-foreground/[0.04] px-1.5 py-px font-mono text-[10px] tabular-nums text-tertiary ring-1 ring-inset ring-border">
      ····{last4}
    </span>
  );
}

function CategoryChip({ name }: { name: string }) {
  const s = categoryStyle(name);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide",
        s.tint,
        s.text,
      )}
      title={name}
    >
      {s.label}
    </span>
  );
}

function SkeletonRows() {
  return (
    <div className="overflow-hidden rounded-md border border-border">
      <ul role="status" aria-label="Đang tải giao dịch" className="divide-y divide-border">
        {Array.from({ length: 4 }).map((_, i) => (
          <li key={i} className="flex items-center gap-3 px-3 py-2">
            <div className="h-3 w-12 animate-pulse rounded bg-background/60" />
            <div className="h-3 w-8 animate-pulse rounded bg-background/60" />
            <div className="h-3 flex-1 animate-pulse rounded bg-background/60" />
            <div className="h-3 w-20 animate-pulse rounded bg-background/60" />
          </li>
        ))}
      </ul>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="rounded-md border border-dashed border-border bg-background/50 px-3 py-4 text-center text-[11px] leading-relaxed text-tertiary">
      Chưa có giao dịch trong khoảng này.
      <br />
      Bấm <span className="text-foreground">Refresh từ Gmail</span> để kéo về.
    </div>
  );
}

function ErrorState({
  message,
  onRetry,
  retrying,
}: {
  message: string;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-md border border-rose-400/30 bg-rose-400/[0.06] px-3 py-3 text-[11px] leading-relaxed text-rose-300">
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
        <span>{message}</span>
      </div>
      <button
        type="button"
        onClick={onRetry}
        disabled={retrying}
        className={cn(
          "flex cursor-pointer items-center gap-1 rounded-md border border-border bg-background/40 px-2 py-1 text-[11px] text-muted-foreground transition-colors",
          "hover:bg-background hover:text-foreground",
          "focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40",
          "disabled:cursor-not-allowed disabled:opacity-50",
        )}
      >
        {retrying ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <RefreshCw className="h-3 w-3" />
        )}
        <span>Thử lại</span>
      </button>
    </div>
  );
}
