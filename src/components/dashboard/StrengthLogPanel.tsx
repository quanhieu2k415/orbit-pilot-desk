import { useEffect, useState } from "react";
import { Dumbbell, Loader2, Plus, Trophy, X } from "lucide-react";
import {
  useLogStrength,
  useStrengthExercises,
  useStrengthLog,
  type StrengthLogEntry,
  type StrengthSet,
} from "@/lib/api";

type Props = Record<string, never>;

/** A set row in the quick-log form. Numbers are strings so a blank input
 *  stays empty (never coerced to 0) and only submits when filled in. */
type SetRow = {
  reps: string;
  weight: string;
};

type Flash = { kind: "pr" | "ok"; text: string };

const RECENT_LIMIT = 12;

const LABEL_CLS = "text-[10px] font-medium uppercase tracking-wide text-tertiary";
const FIELD_CLS =
  "h-7 w-full rounded border border-border bg-background px-2 text-[11px] text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/40";

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function emptyRow(): SetRow {
  return { reps: "", weight: "" };
}

/** Empty string → null; otherwise the parsed finite number. */
function numOrNull(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Convert form rows to valid {@link StrengthSet}s. A row counts only when reps
 * is a positive number AND weight is a non-negative number — blank inputs are
 * dropped so a half-filled row never submits a 0-rep set.
 */
function rowsToSets(rows: SetRow[]): StrengthSet[] {
  const sets: StrengthSet[] = [];
  for (const row of rows) {
    const reps = numOrNull(row.reps);
    const weight = numOrNull(row.weight);
    if (reps !== null && reps > 0 && weight !== null && weight >= 0) {
      sets.push({ reps, weight });
    }
  }
  return sets;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
}

/** "80×5, 85×5" */
function setsSummary(sets: StrengthSet[]): string {
  return sets.map((s) => `${s.weight}×${s.reps}`).join(", ");
}

function roundKg(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function EntryRow({ entry }: { entry: StrengthLogEntry }) {
  return (
    <div className="flex flex-col gap-1 rounded-md border border-border bg-background/40 px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-[12px] font-medium text-foreground">
          {entry.exercise}
        </span>
        <span className="shrink-0 text-[10px] tabular-nums text-tertiary">
          {formatDate(entry.performed_on)}
        </span>
      </div>

      <div className="font-mono text-[10px] tabular-nums text-tertiary">
        {setsSummary(entry.sets)}
      </div>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-[12px] font-bold text-foreground">
          ~{roundKg(entry.best_e1rm)} kg 1RM
        </span>
        {entry.is_pr && (
          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-emerald-400">
            <Trophy className="h-2.5 w-2.5" aria-hidden="true" /> PR
          </span>
        )}
        {entry.high_rep_estimate && (
          <span className="text-[10px] text-tertiary">~ ước tính</span>
        )}
      </div>

      <div className="font-mono text-[10px] tabular-nums text-tertiary">
        Tonnage {entry.total_volume.toLocaleString("vi-VN")} kg
      </div>

      {entry.notes && (
        <p className="text-[10px] leading-snug text-tertiary">{entry.notes}</p>
      )}
    </div>
  );
}

export function StrengthLogPanel(_props: Props) {
  const exercisesQuery = useStrengthExercises();
  const logQuery = useStrengthLog(undefined, RECENT_LIMIT);
  const log = useLogStrength();

  const [exercise, setExercise] = useState("");
  const [date, setDate] = useState<string>(todayIso());
  const [rows, setRows] = useState<SetRow[]>([emptyRow()]);
  const [notes, setNotes] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [flash, setFlash] = useState<Flash | null>(null);

  // Auto-clear the success flash.
  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), 2500);
    return () => clearTimeout(id);
  }, [flash]);

  const exercises = exercisesQuery.data ?? [];
  const entries = logQuery.data ?? [];

  const addRow = () => setRows((prev) => [...prev, emptyRow()]);

  const removeRow = (index: number) =>
    setRows((prev) =>
      prev.length === 1 ? prev : prev.filter((_, i) => i !== index),
    );

  const updateRow = (index: number, key: keyof SetRow, value: string) =>
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [key]: value } : row)),
    );

  const resetSets = () => {
    setRows([emptyRow()]);
    setNotes("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const trimmedExercise = exercise.trim();
    if (!trimmedExercise) {
      setValidationError("Nhập tên bài tập.");
      return;
    }

    const sets = rowsToSets(rows);
    if (sets.length === 0) {
      setValidationError("Cần ít nhất 1 set có reps > 0 và tạ ≥ 0.");
      return;
    }

    log.mutate(
      {
        exercise: trimmedExercise,
        date: date || undefined,
        sets,
        notes: notes.trim() || undefined,
      },
      {
        onSuccess: (entry) => {
          setFlash(
            entry.is_pr
              ? { kind: "pr", text: "✓ PR!" }
              : { kind: "ok", text: "✓ Đã ghi" },
          );
          resetSets();
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-card p-4">
      <header className="flex items-center gap-2">
        <Dumbbell className="h-4 w-4 text-emerald-400" aria-hidden="true" />
        <h3 className="text-[13px] font-semibold text-foreground">Nhật ký tạ</h3>
      </header>

      {/* QUICK-LOG FORM */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="sl-exercise" className={LABEL_CLS}>
              Bài tập
            </label>
            <input
              id="sl-exercise"
              type="text"
              list="sl-exercise-options"
              value={exercise}
              onChange={(e) => setExercise(e.target.value)}
              placeholder="vd Squat"
              autoComplete="off"
              className={FIELD_CLS}
            />
            <datalist id="sl-exercise-options">
              {exercises.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="sl-date" className={LABEL_CLS}>
              Ngày
            </label>
            <input
              id="sl-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={FIELD_CLS}
            />
          </div>
        </div>

        {/* DYNAMIC SET LIST */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className={LABEL_CLS}>Sets</span>
            <button
              type="button"
              onClick={addRow}
              className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] font-medium text-emerald-400 transition-colors hover:bg-emerald-400/10"
            >
              <Plus className="h-3 w-3" aria-hidden="true" /> Set
            </button>
          </div>

          {rows.map((row, index) => (
            <div key={index} className="flex items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                step="1"
                value={row.reps}
                onChange={(e) => updateRow(index, "reps", e.target.value)}
                placeholder="reps"
                aria-label={`Reps set ${index + 1}`}
                className={FIELD_CLS}
              />
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.5"
                value={row.weight}
                onChange={(e) => updateRow(index, "weight", e.target.value)}
                placeholder="tạ (kg)"
                aria-label={`Tạ (kg) set ${index + 1}`}
                className={FIELD_CLS}
              />
              <button
                type="button"
                onClick={() => removeRow(index)}
                disabled={rows.length === 1}
                aria-label={`Xoá set ${index + 1}`}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-tertiary transition-colors hover:bg-foreground/[0.04] hover:text-rose-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="sl-notes" className={LABEL_CLS}>
            Ghi chú
          </label>
          <input
            id="sl-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Tuỳ chọn"
            className={FIELD_CLS}
          />
        </div>

        {validationError && (
          <div className="rounded-md border border-rose-400/30 bg-rose-400/5 px-3 py-2 text-[11px] text-rose-200">
            {validationError}
          </div>
        )}
        {log.isError && (
          <div className="rounded-md border border-rose-400/30 bg-rose-400/5 px-3 py-2 text-[11px] text-rose-200">
            {(log.error as Error).message}
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <button
            type="submit"
            disabled={log.isPending}
            className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-emerald-500 px-3 text-[12px] font-semibold text-white transition-colors hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {log.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Lưu
          </button>
          {flash && (
            <span
              className={
                flash.kind === "pr"
                  ? "text-[11px] font-semibold text-emerald-400"
                  : "text-[11px] font-medium text-emerald-400"
              }
            >
              {flash.text}
            </span>
          )}
        </div>
      </form>

      {/* RECENT LIST */}
      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <span className={LABEL_CLS}>Gần đây</span>
        {logQuery.isLoading ? (
          <div className="flex items-center justify-center py-4 text-[11px] text-tertiary">
            <Loader2 className="mr-2 h-3 w-3 animate-spin" aria-hidden="true" /> Đang tải…
          </div>
        ) : logQuery.error ? (
          <div className="rounded-md border border-rose-400/30 bg-rose-400/5 px-3 py-2 text-[11px] text-rose-200">
            {(logQuery.error as Error).message}
          </div>
        ) : entries.length === 0 ? (
          <p className="rounded-md border border-dashed border-border bg-background/30 px-3 py-3 text-[11px] leading-relaxed text-tertiary">
            Chưa có buổi tập nào — ghi buổi đầu tiên.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {entries.map((entry) => (
              <EntryRow key={entry.id} entry={entry} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
