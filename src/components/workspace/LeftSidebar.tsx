import { useEffect, useState } from "react";
import { Plus, Settings, Brain, LogOut, MessageSquare, X, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/lib/chat-store";
import { useMemoryStore } from "@/lib/memory-store";

function relativeTime(iso: string, nowMs: number): string {
  const d = new Date(iso);
  const diffMs = nowMs - d.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `${days}d`;
}

function useNowAfterMount() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

export function LeftSidebar({ collapsed = false }: { collapsed?: boolean }) {
  const { chats: rawChats, currentId, newChat, switchChat, deleteChat } = useChatStore();
  const { memories, remove } = useMemoryStore();
  const now = useNowAfterMount();
  const [memOpen, setMemOpen] = useState(true);

  // Most recent activity first.
  const chats = [...rawChats].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
  );

  if (collapsed) {
    return (
      <aside className="hidden h-full w-12 shrink-0 flex-col items-center gap-2 border-r border-border bg-panel py-3 md:flex">
        <button
          onClick={newChat}
          className="grid h-9 w-9 place-items-center rounded-lg bg-card text-foreground hover:bg-card-hover"
          aria-label="Cuộc trò chuyện mới"
        >
          <Plus className="h-4 w-4" />
        </button>
        <div className="my-1 h-px w-6 bg-border" />
        {chats.map((c) => (
          <button
            key={c.id}
            onClick={() => switchChat(c.id)}
            title={c.title}
            className={cn(
              "grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-card hover:text-foreground",
              c.id === currentId && "bg-card text-foreground",
            )}
          >
            <MessageSquare className="h-4 w-4" />
          </button>
        ))}
        <div className="mt-auto flex flex-col gap-1">
          <button
            title={`Memory (${memories.length})`}
            className="relative grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-card hover:text-foreground"
          >
            <Brain className="h-4 w-4" />
            {memories.length > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-violet px-1 text-[9px] font-medium text-background">
                {memories.length}
              </span>
            )}
          </button>
          <button className="grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-card hover:text-foreground">
            <Settings className="h-4 w-4" />
          </button>
          <button className="grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-card hover:text-foreground">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="hidden h-full w-60 shrink-0 flex-col border-r border-border bg-panel md:flex">
      <div className="px-4 pt-4 pb-3">
        <div className="text-[13px] font-semibold tracking-tight text-foreground">Bevel-Pilot</div>
        <div className="mt-0.5 text-[10px] uppercase tracking-[0.08em] text-tertiary">v0.1 · workspace</div>
      </div>

      <div className="px-3">
        <button
          onClick={newChat}
          className="flex h-9 w-full items-center gap-2 rounded-lg border border-border bg-card px-3 text-[13px] text-foreground transition hover:bg-card-hover"
        >
          <Plus className="h-3.5 w-3.5" />
          Cuộc trò chuyện mới
        </button>
      </div>

      <div className="mt-5 flex-1 overflow-y-auto bp-scroll px-3">
        <div className="px-2 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">Gần đây</div>
        <ul className="mt-1.5 flex flex-col">
          {chats.map((c) => {
            const active = c.id === currentId;
            return (
              <li key={c.id} className="group relative flex h-9 items-center rounded-md text-[13px] transition">
                {active && (
                  <span className="absolute inset-y-1.5 left-0 w-[2px] rounded-full bg-violet" />
                )}
                <button
                  onClick={() => switchChat(c.id)}
                  className={cn(
                    "flex flex-1 items-center gap-2 rounded-md px-2 text-left transition",
                    active
                      ? "bg-card text-foreground"
                      : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
                  )}
                >
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ background: active ? "var(--violet)" : "var(--tertiary)" }}
                  />
                  <span className="flex-1 truncate">{c.title}</span>
                  {now !== null && (
                    <span className="hidden font-mono text-[10px] text-tertiary group-hover:inline">
                      {relativeTime(c.timestamp, now)}
                    </span>
                  )}
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteChat(c.id);
                  }}
                  aria-label="Xoá cuộc trò chuyện"
                  className={cn(
                    "mr-1.5 grid h-6 w-6 shrink-0 place-items-center rounded-md text-muted-foreground opacity-0 transition hover:bg-card-hover hover:text-foreground",
                    active ? "opacity-100" : "group-hover:opacity-100",
                  )}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="mt-6">
          <button
            onClick={() => setMemOpen((v) => !v)}
            className="flex w-full items-center justify-between px-2 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary hover:text-muted-foreground"
          >
            <span className="flex items-center gap-1.5">
              <Brain className="h-3 w-3" />
              Memory
            </span>
            <span className="font-mono normal-case tracking-normal">{memories.length}</span>
          </button>
          {memOpen && (
            <ul className="mt-1.5 flex flex-col gap-0.5">
              {memories.length === 0 && (
                <li className="px-2 py-2 text-[11px] leading-relaxed text-tertiary">
                  Trợ lý sẽ tự ghi nhớ điều quan trọng khi bạn chat.
                </li>
              )}
              {memories.map((m) => (
                <li
                  key={m.id}
                  className="group flex items-start gap-1.5 rounded-md px-2 py-1.5 text-[12px] leading-snug text-muted-foreground hover:bg-card/60"
                >
                  <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-violet/70" />
                  <span className="flex-1">{m.text}</span>
                  <button
                    onClick={() => remove(m.id)}
                    aria-label="Xoá memory"
                    className="opacity-0 transition group-hover:opacity-100 hover:text-foreground"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="border-t border-border px-3 py-2">
        {[
          { icon: Settings, label: "Settings" },
          { icon: LogOut, label: "Logout" },
        ].map((it) => (
          <button
            key={it.label}
            className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-[12px] text-muted-foreground transition hover:bg-card hover:text-foreground"
          >
            <it.icon className="h-3.5 w-3.5" />
            {it.label}
          </button>
        ))}
      </div>
    </aside>
  );
}
