import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useCreateAnchor, type AnchorBank } from "@/lib/api";

const BANK_OPTIONS: { value: AnchorBank; label: string }[] = [
  { value: "MB", label: "MB" },
  { value: "TCB", label: "TCB" },
  { value: "CASH", label: "Tiền mặt" },
];

const NOTE_MAX_LEN = 500;

/**
 * Format a Date as `YYYY-MM-DDTHH:MM` for `<input type="datetime-local">`.
 * Uses the user's local clock (which on this app is Asia/Ho_Chi_Minh +07:00).
 */
function toDatetimeLocalValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}`
  );
}

/**
 * Convert `<input type="datetime-local">` value (no timezone) into an ISO
 * string explicitly anchored to +07:00 (Asia/Ho_Chi_Minh). Backend stores it
 * as the canonical anchor moment regardless of the user's machine TZ.
 */
function datetimeLocalToVnIso(value: string): string {
  // value looks like "2026-05-30T08:15"
  if (!value) return "";
  return `${value}:00+07:00`;
}

export function AnchorDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const create = useCreateAnchor();

  const [bank, setBank] = useState<AnchorBank>("MB");
  const [last4, setLast4] = useState("");
  const [balanceStr, setBalanceStr] = useState("");
  const [anchorTs, setAnchorTs] = useState(() => toDatetimeLocalValue(new Date()));
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);

  // Reset on open so reopening doesn't show stale state.
  useEffect(() => {
    if (!open) return;
    setBank("MB");
    setLast4("");
    setBalanceStr("");
    setAnchorTs(toDatetimeLocalValue(new Date()));
    setNote("");
    setErr(null);
  }, [open]);

  const isCash = bank === "CASH";
  const balanceNum = useMemo(() => {
    const n = Number(balanceStr.replace(/[^\d.-]/g, ""));
    return Number.isFinite(n) ? n : NaN;
  }, [balanceStr]);

  const last4Valid = isCash || last4 === "" || /^\d{4}$/.test(last4);
  const balanceValid = Number.isFinite(balanceNum) && balanceNum >= 0;
  const tsValid = anchorTs.length > 0;
  const canSubmit = last4Valid && balanceValid && tsValid && !create.isPending;

  const onSubmit = () => {
    setErr(null);
    if (!balanceValid) {
      setErr("Số dư phải là số ≥ 0.");
      return;
    }
    if (!last4Valid) {
      setErr("4 số cuối tài khoản phải đúng 4 chữ số.");
      return;
    }
    if (!tsValid) {
      setErr("Cần chọn thời điểm chốt số dư.");
      return;
    }
    create.mutate(
      {
        bank,
        account_last4: isCash ? null : last4 || null,
        balance: balanceNum,
        anchor_ts: datetimeLocalToVnIso(anchorTs),
        note: note.trim() ? note.trim() : null,
      },
      {
        onSuccess: () => onOpenChange(false),
        onError: (e) => {
          setErr(e instanceof Error ? e.message : "Không lưu được số dư.");
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-32px)] max-w-[440px] sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Đặt số dư hiện tại</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          {/* Bank */}
          <div className="space-y-1.5">
            <Label htmlFor="anchor-bank" className="text-[11px]">
              Ngân hàng
            </Label>
            <Select value={bank} onValueChange={(v) => setBank(v as AnchorBank)}>
              <SelectTrigger id="anchor-bank" className="cursor-pointer">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BANK_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value} className="cursor-pointer">
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Account last 4 */}
          <div className="space-y-1.5">
            <Label htmlFor="anchor-last4" className="text-[11px]">
              4 số cuối tài khoản <span className="text-tertiary">(tuỳ chọn)</span>
            </Label>
            <Input
              id="anchor-last4"
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              value={isCash ? "" : last4}
              disabled={isCash}
              onChange={(e) => setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder={isCash ? "Không áp dụng cho tiền mặt" : "1234"}
              className="font-mono tabular-nums"
            />
            {!last4Valid && (
              <p className="text-[10px] text-amber-600">Cần đúng 4 chữ số hoặc để trống.</p>
            )}
          </div>

          {/* Balance */}
          <div className="space-y-1.5">
            <Label htmlFor="anchor-balance" className="text-[11px]">
              Số dư hiện tại (VND)
            </Label>
            <Input
              id="anchor-balance"
              inputMode="numeric"
              value={balanceStr}
              onChange={(e) => setBalanceStr(e.target.value)}
              placeholder="VD: 5000000"
              className="font-mono tabular-nums"
            />
            {balanceStr && !balanceValid && (
              <p className="text-[10px] text-amber-600">Số dư phải là số ≥ 0.</p>
            )}
          </div>

          {/* Timestamp */}
          <div className="space-y-1.5">
            <Label htmlFor="anchor-ts" className="text-[11px]">
              Thời điểm
            </Label>
            <Input
              id="anchor-ts"
              type="datetime-local"
              value={anchorTs}
              onChange={(e) => setAnchorTs(e.target.value)}
              className="font-mono tabular-nums"
            />
            <p className="text-[10px] text-tertiary">Tính theo giờ Việt Nam (+07:00).</p>
          </div>

          {/* Note */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="anchor-note" className="text-[11px]">
                Ghi chú <span className="text-tertiary">(tuỳ chọn)</span>
              </Label>
              <span className="font-mono text-[10px] tabular-nums text-tertiary">
                {note.length}/{NOTE_MAX_LEN}
              </span>
            </div>
            <Textarea
              id="anchor-note"
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX_LEN))}
              placeholder="VD: chốt sau khi rút ATM…"
              rows={2}
              className="resize-none text-[12px]"
            />
          </div>

          {err && (
            <div className="flex items-start gap-2 rounded-md border border-amber-400/30 bg-amber-400/5 px-3 py-2 text-[11px] leading-snug text-amber-700">
              <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
              <span className="flex-1">{err}</span>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={create.isPending}
            className="cursor-pointer"
          >
            Huỷ
          </Button>
          <Button
            type="button"
            onClick={onSubmit}
            disabled={!canSubmit}
            className={cn("cursor-pointer", !canSubmit && "cursor-not-allowed")}
          >
            {create.isPending && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
            Lưu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
