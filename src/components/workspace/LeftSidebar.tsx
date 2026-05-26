import { Plus, Settings, Brain, LogOut, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/lib/chat-store";

function relativeTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `${days}d`;
}

export function LeftSidebar({ collapsed = false }: { collapsed?: boolean }) {
  const { chats, currentId, newChat, switchChat } = useChatStore();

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
              <li key={c.id}>
                <button
                  onClick={() => switchChat(c.id)}
                  className={cn(
                    "group relative flex h-9 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] transition",
                    active
                      ? "bg-card text-foreground"
                      : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
                  )}
                >
                  {active && (
                    <span className="absolute inset-y-1.5 left-0 w-[2px] rounded-full bg-violet" />
                  )}
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ background: active ? "var(--violet)" : "var(--tertiary)" }}
                  />
                  <span className="flex-1 truncate">{c.title}</span>
                  <span className="hidden font-mono text-[10px] text-tertiary group-hover:inline">
                    {relativeTime(c.timestamp)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="border-t border-border px-3 py-2">
        {[
          { icon: Settings, label: "Settings" },
          { icon: Brain, label: "Memory" },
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
