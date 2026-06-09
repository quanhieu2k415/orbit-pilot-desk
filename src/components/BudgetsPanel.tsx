import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, Pencil, Target, Trash2, X } from "lucide-react";
import {
  BUDGET_CATEGORIES,
  useBudgetsStatus,
  useDeleteBudget,
  useUpsertBudget,
  type BudgetCategory,
  type BudgetStatus,
  type BudgetStatusItem,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

const CATEGORY_LABEL: Record<BudgetCategory, string> = {
  food: "Ăn uống",
  transport: "Đi lại",
  shopping: "Mua sắm",
  bills: "Hoá đơn",
  entertainment: "Giải trí",
  investment: "Đầu tư",
  transfer: "Chuyển khoản",
  other: "Khác",
};

const STATUS_STYLES: Record<BudgetStatus, { bar: string; text: string; label: string }> = {
  ok: { bar: "bg-emerald-500", text: "text-emerald-400", label: "Trong ngân sách" },
  warning: { bar: "bg-amber-500", text: "text-amber-400", label: "Sắp vượt" },
  over: { bar: "bg-rose-500", text: "text-rose-400", label: "Đã vượt" },
  no_budget: { bar: "bg-foreground/30", text: "text-tertiary", label: "Chưa đặt" },
};

function formatVnd(n: number): string {
  return n.toLocaleString("vi-VN") + " ₫";
}

function ProgressBar({ pct, status }: { pct: number | null; status: BudgetStatus }) {
  const clamped = pct === null ? 0 : Math.min(Math.max(pct, 0), 1);
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/[0.06]">
      <div
        className={cn("h-full transition-all duration-300", STATUS_STYLES[status].bar)}
        style={{ width: `${clamped * 100}%` }}
      />
    </div>
  );
}

function BudgetRow({ item }: { item: BudgetStatusItem }) {
  const upsert = useUpsertBudget();
  const del = useDeleteBudget();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string>(item.monthly_cap?.toString() ?? "");

  useEffect(() => {
    if (!editing) setDraft(item.monthly_cap?.toString() ?? "");
  }, [item.monthly_cap, editing]);

  const submit = () => {
    const cap = Number(draft.replace(/[^\d]/g, ""));
    if (!cap || cap <= 0) return;
    upsert.mutate(
      { category: item.category, monthly_cap: cap },
      {
        onSuccess: () => setEditing(false),
      },
    );
  };

  const styles = STATUS_STYLES[item.status];
  const overOrWarn = item.status === "over" || item.status === "warning";

  return (
    <div className="flex flex-col gap-1.5 rounded-md border border-border bg-background/40 px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-[12px] font-medium text-foreground">
            {CATEGORY_LABEL[item.category]}
          </span>
          {overOrWarn && (
            <span
              className={cn(
                "rounded px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide",
                styles.text,
              )}
            >
              {styles.label}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {!editing ? (
            <>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex h-9 w-9 items-center justify-center cursor-pointer rounded text-tertiary transition-colors hover:bg-foreground/[0.04] hover:text-foreground"
                title="Sửa ngân sách"
                aria-label={`Sửa ngân sách ${CATEGORY_LABEL[item.category]}`}
              >
                <Pencil className="h-3 w-3" />
              </button>
              {item.has_budget && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button
                      type="button"
                      disabled={del.isPending}
                      className="inline-flex h-9 w-9 items-center justify-center cursor-pointer rounded text-tertiary transition-colors hover:bg-foreground/[0.04] hover:text-rose-400 disabled:cursor-not-allowed disabled:opacity-50"
                      title="Xoá ngân sách"
                      aria-label={`Xoá ngân sách ${CATEGORY_LABEL[item.category]}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        Xoá ngân sách {CATEGORY_LABEL[item.category]}?
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        Hành động này sẽ xoá hạn mức ngân sách của danh mục này. Không thể hoàn tác.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Huỷ</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => del.mutate(item.category)}
                        className="bg-rose-500 hover:bg-rose-600"
                      >
                        Xoá
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </>
          ) : (
            <>
              <div className="relative w-28">
                <Input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") submit();
                    if (e.key === "Escape") setEditing(false);
                  }}
                  placeholder="vd 5000000"
                  className="h-7 w-full pr-6 text-[11px]"
                  autoFocus
                  inputMode="numeric"
                  aria-label={`Số tiền ngân sách ${CATEGORY_LABEL[item.category]} (VND)`}
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[11px] text-tertiary"
                >
                  ₫
                </span>
              </div>
              <button
                type="button"
                onClick={submit}
                disabled={upsert.isPending}
                className="inline-flex h-9 w-9 items-center justify-center cursor-pointer rounded text-emerald-400 transition-colors hover:bg-emerald-400/10 disabled:cursor-not-allowed disabled:opacity-50"
                title="Lưu"
              >
                {upsert.isPending ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Check className="h-3 w-3" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="inline-flex h-9 w-9 items-center justify-center cursor-pointer rounded text-tertiary transition-colors hover:bg-foreground/[0.04] hover:text-foreground"
                title="Huỷ"
                aria-label="Huỷ chỉnh sửa ngân sách"
              >
                <X className="h-3 w-3" />
              </button>
            </>
          )}
        </div>
      </div>

      <ProgressBar pct={item.pct} status={item.status} />

      <div className="flex items-center justify-between gap-2 font-mono text-[10px] tabular-nums text-tertiary">
        <span>
          <span className={cn("font-semibold", item.spent > 0 && "text-foreground")}>
            {formatVnd(item.spent)}
          </span>
          {item.monthly_cap !== null && (
            <span className="text-tertiary"> / {formatVnd(item.monthly_cap)}</span>
          )}
        </span>
        {item.pct !== null && (
          <span className={cn("font-semibold", styles.text)}>
            {Math.round(item.pct * 100)}%
          </span>
        )}
      </div>
    </div>
  );
}

function AddBudgetForm({ existing }: { existing: Set<BudgetCategory> }) {
  const upsert = useUpsertBudget();
  const available = useMemo(
    () => BUDGET_CATEGORIES.filter((c) => !existing.has(c)),
    [existing],
  );
  const [cat, setCat] = useState<BudgetCategory>(available[0] ?? "food");
  const [cap, setCap] = useState("");

  useEffect(() => {
    if (!available.includes(cat) && available.length > 0) setCat(available[0]);
  }, [available, cat]);

  if (available.length === 0) return null;

  const submit = () => {
    const n = Number(cap.replace(/[^\d]/g, ""));
    if (!n || n <= 0) return;
    upsert.mutate(
      { category: cat, monthly_cap: n },
      {
        onSuccess: () => setCap(""),
      },
    );
  };

  return (
    <div className="flex items-center gap-2 rounded-md border border-dashed border-border bg-background/30 px-3 py-2">
      <select
        value={cat}
        onChange={(e) => setCat(e.target.value as BudgetCategory)}
        aria-label="Chọn danh mục ngân sách"
        className="h-7 cursor-pointer rounded border border-border bg-background px-1.5 text-[11px] text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40"
      >
        {available.map((c) => (
          <option key={c} value={c}>
            {CATEGORY_LABEL[c]}
          </option>
        ))}
      </select>
      <Input
        value={cap}
        onChange={(e) => setCap(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
        }}
        placeholder="Ngân sách tháng (VND)"
        aria-label="Số tiền ngân sách tháng"
        className="h-7 flex-1 text-[11px]"
        inputMode="numeric"
      />
      <Button
        type="button"
        size="sm"
        onClick={submit}
        disabled={!cap || upsert.isPending}
        className="h-7 cursor-pointer"
      >
        {upsert.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : "Thêm"}
      </Button>
    </div>
  );
}

export function BudgetsPanel() {
  const { data, isLoading, error } = useBudgetsStatus();

  const items = data?.items ?? [];
  const existing = useMemo(
    () => new Set(items.filter((i) => i.has_budget).map((i) => i.category)),
    [items],
  );

  const totalPct = data?.total_pct ?? null;
  const totalStatus = data?.total_status ?? "no_budget";
  const totalStyles = STATUS_STYLES[totalStatus];

  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-card p-4">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-emerald-400" />
          <h3 className="text-[13px] font-semibold text-foreground">Ngân sách tháng này</h3>
        </div>
        {data && totalPct !== null && (
          <span className={cn("font-mono text-[11px] tabular-nums", totalStyles.text)}>
            {Math.round(totalPct * 100)}% tổng
          </span>
        )}
      </header>

      {error && (
        <div className="rounded-md border border-rose-400/30 bg-rose-400/5 px-3 py-2 text-[11px] text-rose-200">
          {(error as Error).message}
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-6 text-[11px] text-tertiary">
          <Loader2 className="mr-2 h-3 w-3 animate-spin" /> Đang tải…
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-md border border-dashed border-border bg-background/30 px-3 py-3 text-[11px] leading-relaxed text-tertiary">
          Chưa có ngân sách hay chi tiêu nào. Thêm cap đầu tiên ở dưới.
        </p>
      ) : (
        <>
          {data && data.total_cap > 0 && (
            <div className="flex flex-col gap-1.5 rounded-md border border-border bg-background/40 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-foreground">Tổng cộng</span>
                <span className={cn("text-[10px] font-semibold uppercase tracking-wide", totalStyles.text)}>
                  {totalStyles.label}
                </span>
              </div>
              <ProgressBar pct={totalPct} status={totalStatus} />
              <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-tertiary">
                <span>
                  <span className="font-semibold text-foreground">{formatVnd(data.total_spent)}</span>
                  <span> / {formatVnd(data.total_cap)}</span>
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2">
            {items.map((it) => (
              <BudgetRow key={it.category} item={it} />
            ))}
          </div>
        </>
      )}

      <AddBudgetForm existing={existing} />
    </div>
  );
}
