import { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  Settings,
  Brain,
  LogOut,
  MessageSquare,
  X,
  Trash2,
  MoreHorizontal,
  Pin,
  PinOff,
  Pencil,
  Search,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/lib/chat-store";
import { useConversations } from "@/lib/api";
import { useMemoryStore } from "@/lib/memory-store";
import { MemoryDialog } from "@/components/dashboard/MemoryDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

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

// Isolated ticking clock: owns its own `now` state so only this leaf
// re-renders each 60s tick, not the entire LeftSidebar. Interval clears on
// unmount. Renders nothing until mounted to avoid SSR/hydration mismatch.
function RelativeTime({ iso }: { iso: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  if (now === null) return null;
  return (
    <span className="hidden font-mono text-[10px] text-tertiary group-hover:inline">
      {relativeTime(iso, now)}
    </span>
  );
}

interface Props {
  collapsed?: boolean;
  onCloseMobile?: () => void;
}

export function LeftSidebar({ collapsed = false, onCloseMobile }: Props) {
  const {
    chats: rawChats,
    currentId,
    newChat,
    switchChat,
    deleteChat,
    renameChat,
    togglePin,
  } = useChatStore();
  const convList = useConversations();
  const { memories, remove } = useMemoryStore();
  const [memOpen, setMemOpen] = useState(true);
  const [memDialogOpen, setMemDialogOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const renameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (renamingId) renameRef.current?.focus();
  }, [renamingId]);

  const { pinned, recent } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = rawChats.filter(
      (c) => !q || c.title.toLowerCase().includes(q) || c.preview.toLowerCase().includes(q),
    );
    const sortByTime = (a: (typeof filtered)[number], b: (typeof filtered)[number]) =>
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    return {
      pinned: filtered.filter((c) => c.pinned).sort(sortByTime),
      recent: filtered.filter((c) => !c.pinned).sort(sortByTime),
    };
  }, [rawChats, query]);

  const confirmChat = rawChats.find((c) => c.id === confirmId) ?? null;

  function commitRename() {
    if (renamingId) {
      renameChat(renamingId, renameValue);
      setRenamingId(null);
    }
  }

  if (collapsed) {
    const collapsedList = [...rawChats].sort(
      (a, b) =>
        Number(!!b.pinned) - Number(!!a.pinned) ||
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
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
        {collapsedList.map((c) => (
          <button
            key={c.id}
            onClick={() => switchChat(c.id)}
            title={c.title}
            className={cn(
              "relative grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-card hover:text-foreground",
              c.id === currentId && "bg-card text-foreground",
            )}
          >
            <MessageSquare className="h-4 w-4" />
            {c.pinned && <Pin className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 text-violet" />}
          </button>
        ))}
        <div className="mt-auto flex flex-col gap-1">
          <button
            onClick={() => setMemDialogOpen(true)}
            title={`Dạy Co-pilot · ${memories.length} memory`}
            aria-label="Dạy Co-pilot"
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
        <MemoryDialog open={memDialogOpen} onOpenChange={setMemDialogOpen} />
      </aside>
    );
  }

  return (
    <>
      <aside className="flex h-full w-60 shrink-0 flex-col border-r border-border bg-panel">
        <div className="flex items-start justify-between px-4 pt-4 pb-3">
          <div>
            <div className="text-[13px] font-semibold tracking-tight text-foreground">
              Buddy Pilot
            </div>
            <div className="mt-0.5 text-[10px] uppercase tracking-[0.08em] text-tertiary">
              v0.1 · workspace
            </div>
          </div>
          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              aria-label="Đóng"
              className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:bg-card hover:text-foreground md:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-col gap-1.5 px-3">
          <button
            onClick={() => {
              newChat();
              onCloseMobile?.();
            }}
            className="flex h-9 w-full items-center gap-2 rounded-lg border border-border bg-card px-3 text-[13px] text-foreground transition hover:bg-card-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            Cuộc trò chuyện mới
            <span className="ml-auto font-mono text-[10px] text-tertiary">⌘E</span>
          </button>
          <button
            onClick={() => setMemDialogOpen(true)}
            className="flex h-9 w-full items-center gap-2 rounded-lg border border-violet/40 bg-violet/10 px-3 text-[13px] text-foreground transition hover:bg-violet/20"
          >
            <Brain className="h-3.5 w-3.5 text-violet" />
            Dạy Co-pilot
            <span className="ml-auto font-mono text-[10px] text-tertiary">{memories.length}</span>
          </button>
        </div>

        <div className="mt-3 px-3">
          <div className="flex h-8 items-center gap-2 rounded-md border border-border bg-card px-2 focus-within:border-violet/60">
            <Search className="h-3 w-3 text-tertiary" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm cuộc trò chuyện..."
              className="flex-1 bg-transparent text-[12px] text-foreground placeholder:text-tertiary focus:outline-none"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                aria-label="Xoá tìm"
                className="text-tertiary hover:text-foreground"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 flex-1 overflow-y-auto bp-scroll px-3">
          {pinned.length > 0 && (
            <Section label="Ghim">
              <ul className="mt-1.5 flex flex-col">
                {pinned.map((c) => (
                  <ChatRow
                    key={c.id}
                    chat={c}
                    active={c.id === currentId}
                    renamingId={renamingId}
                    renameValue={renameValue}
                    renameRef={renameRef}
                    onClick={() => {
                      switchChat(c.id);
                      onCloseMobile?.();
                    }}
                    onStartRename={() => {
                      setRenamingId(c.id);
                      setRenameValue(c.title);
                    }}
                    onRenameChange={setRenameValue}
                    onCommitRename={commitRename}
                    onCancelRename={() => setRenamingId(null)}
                    onTogglePin={() => togglePin(c.id)}
                    onRequestDelete={() => setConfirmId(c.id)}
                  />
                ))}
              </ul>
            </Section>
          )}

          <Section label={pinned.length ? "Gần đây" : "Cuộc trò chuyện"}>
            <ul className="mt-1.5 flex flex-col">
              {recent.length === 0 && (
                <li className="px-2 py-2 text-[11px] text-tertiary">
                  {convList.isLoading
                    ? "Đang tải..."
                    : convList.error
                      ? "Backend chưa khởi động hoặc lỗi."
                      : query
                        ? "Không có kết quả."
                        : "Chưa có cuộc nào."}
                </li>
              )}
              {recent.map((c) => (
                <ChatRow
                  key={c.id}
                  chat={c}
                  active={c.id === currentId}
                  renamingId={renamingId}
                  renameValue={renameValue}
                  renameRef={renameRef}
                  onClick={() => {
                    switchChat(c.id);
                    onCloseMobile?.();
                  }}
                  onStartRename={() => {
                    setRenamingId(c.id);
                    setRenameValue(c.title);
                  }}
                  onRenameChange={setRenameValue}
                  onCommitRename={commitRename}
                  onCancelRename={() => setRenamingId(null)}
                  onTogglePin={() => togglePin(c.id)}
                  onRequestDelete={() => setConfirmId(c.id)}
                />
              ))}
            </ul>
          </Section>

          <div className="mt-6">
            <div className="flex w-full items-center justify-between px-2 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
              <button
                onClick={() => setMemOpen((v) => !v)}
                className="flex items-center gap-1.5 hover:text-muted-foreground"
              >
                <Brain className="h-3 w-3" />
                Memory
                <span className="font-mono normal-case tracking-normal text-tertiary">
                  {memories.length}
                </span>
              </button>
              <button
                onClick={() => setMemDialogOpen(true)}
                aria-label="Dạy Co-pilot"
                title="Dạy Co-pilot"
                className="grid h-5 w-5 place-items-center rounded normal-case tracking-normal text-tertiary transition hover:bg-card hover:text-foreground"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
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

      <MemoryDialog open={memDialogOpen} onOpenChange={setMemDialogOpen} />

      <AlertDialog open={!!confirmId} onOpenChange={(v) => !v && setConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xoá cuộc trò chuyện?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmChat ? `"${confirmChat.title}" sẽ bị xoá vĩnh viễn. Không thể hoàn tác.` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Huỷ</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirmId) deleteChat(confirmId);
                setConfirmId(null);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Xoá
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <div className="px-2 text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
        {label}
      </div>
      {children}
    </div>
  );
}

interface ChatRowProps {
  chat: { id: string; title: string; timestamp: string; pinned?: boolean };
  active: boolean;
  renamingId: string | null;
  renameValue: string;
  renameRef: React.RefObject<HTMLInputElement | null>;
  onClick: () => void;
  onStartRename: () => void;
  onRenameChange: (v: string) => void;
  onCommitRename: () => void;
  onCancelRename: () => void;
  onTogglePin: () => void;
  onRequestDelete: () => void;
}

function ChatRow({
  chat,
  active,
  renamingId,
  renameValue,
  renameRef,
  onClick,
  onStartRename,
  onRenameChange,
  onCommitRename,
  onCancelRename,
  onTogglePin,
  onRequestDelete,
}: ChatRowProps) {
  const isRenaming = renamingId === chat.id;
  return (
    <li className="group relative flex h-9 items-center rounded-md text-[13px] transition">
      {active && <span className="absolute inset-y-1.5 left-0 w-[2px] rounded-full bg-violet" />}
      {isRenaming ? (
        <div className="flex flex-1 items-center gap-1 rounded-md bg-card px-2">
          <input
            ref={renameRef}
            value={renameValue}
            onChange={(e) => onRenameChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") onCommitRename();
              if (e.key === "Escape") onCancelRename();
            }}
            onBlur={onCommitRename}
            className="flex-1 bg-transparent text-[13px] text-foreground focus:outline-none"
          />
          <button
            onClick={onCommitRename}
            className="text-violet hover:text-foreground"
            aria-label="Xác nhận"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <>
          <button
            onClick={onClick}
            className={cn(
              "flex flex-1 items-center gap-2 rounded-md px-2 text-left transition",
              active
                ? "bg-card text-foreground"
                : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
            )}
          >
            {chat.pinned ? (
              <Pin className="h-3 w-3 shrink-0 text-violet" />
            ) : (
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: active ? "var(--violet)" : "var(--tertiary)" }}
              />
            )}
            <span className="flex-1 truncate">{chat.title}</span>
            <RelativeTime iso={chat.timestamp} />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Tuỳ chọn"
                onClick={(e) => e.stopPropagation()}
                className="mr-1.5 grid h-7 w-7 shrink-0 place-items-center rounded-md text-tertiary transition hover:bg-card-hover hover:text-foreground"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem onClick={onStartRename}>
                <Pencil className="mr-2 h-3.5 w-3.5" />
                Đổi tên
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onTogglePin}>
                {chat.pinned ? (
                  <>
                    <PinOff className="mr-2 h-3.5 w-3.5" />
                    Bỏ ghim
                  </>
                ) : (
                  <>
                    <Pin className="mr-2 h-3.5 w-3.5" />
                    Ghim
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={onRequestDelete}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-3.5 w-3.5" />
                Xoá
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}
    </li>
  );
}
