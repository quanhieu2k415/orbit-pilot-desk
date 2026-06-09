import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToday, postJournal } from "@/lib/api";
import { cn } from "@/lib/utils";

const MOODS: { value: number; emoji: string; label: string }[] = [
  { value: 1, emoji: "😞", label: "Tệ" },
  { value: 2, emoji: "😕", label: "Hơi xuống" },
  { value: 3, emoji: "😐", label: "Bình thường" },
  { value: 4, emoji: "🙂", label: "Tốt" },
  { value: 5, emoji: "😄", label: "Tuyệt" },
];

export function JournalCard() {
  const qc = useQueryClient();
  const today = useToday();
  const j = today.data?.journal ?? null;

  const [mood, setMood] = useState<number | null>(j?.mood ?? null);
  const [energy, setEnergy] = useState<number | null>(j?.energy ?? null);
  const [note, setNote] = useState<string>(j?.note ?? "");
  const [noteOpen, setNoteOpen] = useState<boolean>(!!j?.note);

  // Hydrate local state when /api/today first arrives or refreshes.
  useEffect(() => {
    if (!j) return;
    setMood(j.mood);
    setEnergy(j.energy);
    setNote(j.note ?? "");
    if (j.note) setNoteOpen(true);
  }, [j]);

  const save = useMutation({
    mutationFn: postJournal,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["today"] }),
  });

  function pickMood(v: number) {
    setMood(v);
    save.mutate({ mood: v });
  }
  function pickEnergy(v: number) {
    setEnergy(v);
    save.mutate({ energy: v });
  }
  function commitNote() {
    const n = note.trim();
    if (!n || n === (j?.note ?? "")) return;
    save.mutate({ note: n });
  }

  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
          Cảm xúc hôm nay
        </span>
        {save.isPending && <span className="text-[10px] text-tertiary">đang lưu…</span>}
        {save.isError && <span className="text-[10px] text-[var(--red,#ef4444)]">lỗi lưu</span>}
      </div>

      <div>
        <div className="mb-1.5 text-[10px] uppercase tracking-wide text-tertiary">Mood</div>
        <div className="flex justify-between gap-1">
          {MOODS.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => pickMood(m.value)}
              aria-label={m.label}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-md border text-[18px] transition",
                mood === m.value
                  ? "border-foreground/40 bg-card-hover"
                  : "border-border hover:bg-card-hover",
              )}
            >
              {m.emoji}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-1.5 text-[10px] uppercase tracking-wide text-tertiary">Năng lượng</div>
        <div className="flex justify-between gap-1">
          {[1, 2, 3, 4, 5].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => pickEnergy(v)}
              aria-label={`Energy ${v}/5`}
              className={cn(
                "flex h-7 w-9 items-center justify-center rounded-md border text-[11px] font-mono tabular-nums transition",
                energy != null && energy >= v
                  ? "border-foreground/40 bg-card-hover text-foreground"
                  : "border-border text-tertiary hover:bg-card-hover",
              )}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {noteOpen ? (
        <div>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={commitNote}
            placeholder="Bối cảnh / cảm nhận (tuỳ chọn)…"
            rows={2}
            maxLength={500}
            className="w-full resize-none rounded-md border border-border bg-background p-2 text-[12px] text-foreground placeholder:text-tertiary focus:border-foreground/40 focus:outline-none"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setNoteOpen(true)}
          className="self-start text-[11px] text-tertiary hover:text-foreground"
        >
          + Thêm ghi chú
        </button>
      )}
    </div>
  );
}
