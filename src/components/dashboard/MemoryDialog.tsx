import { useMemo, useState } from "react";
import { Brain, Plus, Trash2, User, Heart, Target } from "lucide-react";
import { useMemoryStore, type MemoryType } from "@/lib/memory-store";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const TYPE_META: Record<MemoryType, { label: string; icon: typeof User; hint: string }> = {
  user: { label: "Về tôi", icon: User, hint: "Tôi sống ở Thái Nguyên" },
  preference: { label: "Sở thích", icon: Heart, hint: "Tôi không thích họp sau 17h" },
  goal: { label: "Mục tiêu", icon: Target, hint: "3 tháng học 500 từ tiếng Anh" },
};

const FILTERS: (MemoryType | "all")[] = ["all", "user", "preference", "goal"];

export function MemoryDialog({ open, onOpenChange }: Props) {
  const { memories, add, remove, loading, error } = useMemoryStore();
  const [filter, setFilter] = useState<MemoryType | "all">("all");
  const [draft, setDraft] = useState("");
  const [draftType, setDraftType] = useState<MemoryType>("preference");
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(
    () => (filter === "all" ? memories : memories.filter((m) => m.type === filter)),
    [memories, filter],
  );

  const counts = useMemo(() => {
    const c: Record<MemoryType | "all", number> = {
      all: memories.length,
      user: 0,
      preference: 0,
      goal: 0,
    };
    for (const m of memories) c[m.type] += 1;
    return c;
  }, [memories]);

  async function submit() {
    const text = draft.trim();
    if (!text || saving) return;
    setSaving(true);
    const fact = await add(text, draftType);
    setSaving(false);
    if (fact) setDraft("");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[640px] gap-0 p-0">
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle className="flex items-center gap-2 text-[15px]">
            <Brain className="h-4 w-4 text-violet" />
            Dạy Co-pilot
          </DialogTitle>
          <DialogDescription className="text-[12px]">
            Những điều bạn ghi ở đây sẽ shape lịch trong /morning. Preference là HARD constraint,
            goal được protected time, user info dùng làm ngữ cảnh.
          </DialogDescription>
        </DialogHeader>

        {/* Add form */}
        <div className="border-b border-border bg-card/40 p-4">
          <div className="mb-2 flex gap-1.5">
            {(["preference", "goal", "user"] as MemoryType[]).map((t) => {
              const meta = TYPE_META[t];
              const Icon = meta.icon;
              const active = draftType === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setDraftType(t)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition",
                    active
                      ? "border-violet/60 bg-violet/15 text-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="h-3 w-3" />
                  {meta.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-stretch gap-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder={`vd: ${TYPE_META[draftType].hint}`}
              rows={2}
              className="flex-1 resize-none rounded-md border border-border bg-background px-3 py-2 text-[13px] text-foreground placeholder:text-tertiary focus:border-violet/60 focus:outline-none"
            />
            <button
              type="button"
              onClick={submit}
              disabled={!draft.trim() || saving}
              className="flex items-center gap-1.5 self-end rounded-md bg-violet px-3 py-2 text-[12px] font-medium text-background transition hover:opacity-90 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              {saving ? "Đang lưu..." : "Lưu"}
            </button>
          </div>
          <div className="mt-1.5 text-[10px] text-tertiary">⌘+Enter để lưu nhanh</div>
        </div>

        {/* Filter chips */}
        <div className="flex items-center gap-1.5 border-b border-border px-4 py-2">
          {FILTERS.map((f) => {
            const label = f === "all" ? "Tất cả" : TYPE_META[f].label;
            const active = filter === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] transition",
                  active
                    ? "bg-card text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label} <span className="ml-0.5 font-mono text-tertiary">{counts[f]}</span>
              </button>
            );
          })}
        </div>

        {/* List */}
        <div className="bp-scroll max-h-[420px] overflow-y-auto p-2">
          {loading && memories.length === 0 && (
            <div className="p-6 text-center text-[12px] text-tertiary">Đang tải...</div>
          )}
          {error && (
            <div className="mx-3 my-2 rounded-md border border-destructive/40 bg-destructive/10 p-2 text-[11px] text-destructive">
              {error}
            </div>
          )}
          {!loading && filtered.length === 0 && (
            <div className="p-6 text-center text-[12px] text-tertiary">
              Chưa có memory nào
              {filter !== "all"
                ? ` thuộc loại ${TYPE_META[filter as MemoryType].label.toLowerCase()}`
                : ""}
              .
            </div>
          )}
          <ul className="flex flex-col gap-0.5">
            {filtered.map((m) => {
              const meta = TYPE_META[m.type];
              const Icon = meta.icon;
              return (
                <li
                  key={m.id}
                  className="group flex items-start gap-2 rounded-md px-3 py-2 transition hover:bg-card/60"
                >
                  <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet/80" />
                  <div className="flex-1">
                    <div className="text-[13px] leading-snug text-foreground">{m.text}</div>
                    <div className="mt-0.5 text-[10px] uppercase tracking-wide text-tertiary">
                      {meta.label}
                    </div>
                  </div>
                  <button
                    onClick={() => remove(m.id)}
                    aria-label="Xoá"
                    className="opacity-0 transition group-hover:opacity-100 hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}
