import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, MessageCircle, RotateCcw, Send, Sparkles } from "lucide-react";
import {
  createTxChatSession,
  useResetTxChatSession,
  useSendTxChatMessage,
  useTxChatHistory,
  type TxChatMessage,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "tx-chat-session-id";
const MAX_LEN = 1000;

const QUICK_PROMPTS: ReadonlyArray<string> = [
  "Tháng này tiêu nhiều nhất vào đâu?",
  "Có giao dịch nào bất thường tuần qua không?",
  "So sánh chi tiêu ăn uống tháng này với tháng trước.",
];

function useSessionId(): { sessionId: string | null; loading: boolean; error: string | null } {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const cached = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    if (cached) {
      setSessionId(cached);
      setLoading(false);
      return;
    }
    createTxChatSession()
      .then((res) => {
        if (cancelled) return;
        try {
          localStorage.setItem(STORAGE_KEY, res.session_id);
        } catch {
          /* private mode — non-fatal */
        }
        setSessionId(res.session_id);
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setError(e.message || "Không tạo được session chat.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { sessionId, loading, error };
}

function MessageBubble({ msg }: { msg: TxChatMessage }) {
  const isUser = msg.role === "user";
  return (
    <div className={cn("flex w-full", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] whitespace-pre-wrap break-words rounded-[10px] px-3 py-2 text-[12px] leading-relaxed",
          isUser
            ? "bg-foreground/[0.08] text-foreground"
            : "border border-border bg-background/40 text-foreground",
        )}
      >
        {msg.content}
      </div>
    </div>
  );
}

function PendingBubble() {
  return (
    <div className="flex w-full justify-start">
      <div className="inline-flex items-center gap-2 rounded-[10px] border border-border bg-background/40 px-3 py-2 text-[12px] text-tertiary">
        <Loader2 className="h-3 w-3 animate-spin" />
        <span>AI đang nghĩ…</span>
      </div>
    </div>
  );
}

export function TransactionChatPanel() {
  const { sessionId, loading: sessionLoading, error: sessionError } = useSessionId();
  const history = useTxChatHistory(sessionId);
  const send = useSendTxChatMessage();
  const reset = useResetTxChatSession();

  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const messages: TxChatMessage[] = useMemo(
    () => history.data?.messages ?? [],
    [history.data?.messages],
  );

  // Auto-scroll on new message or pending toggle.
  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages.length, send.isPending]);

  const canSend = !!sessionId && draft.trim().length > 0 && !send.isPending;

  const onSubmit = (textOverride?: string) => {
    const text = (textOverride ?? draft).trim();
    if (!text || !sessionId || send.isPending) return;
    send.mutate(
      { session_id: sessionId, question: text },
      {
        onSuccess: () => setDraft(""),
      },
    );
  };

  const onResetChat = () => {
    if (!sessionId) return;
    if (!confirm("Xoá toàn bộ hội thoại?")) return;
    reset.mutate(sessionId);
  };

  const sendError = send.error as Error | null;

  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-card p-4">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-4 w-4 text-violet" />
          <h3 className="text-[13px] font-semibold text-foreground">Hỏi AI về chi tiêu</h3>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={onResetChat}
            disabled={reset.isPending}
            className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-tertiary transition-colors hover:bg-foreground/[0.04] hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
            title="Xoá hội thoại"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        )}
      </header>

      {sessionError && (
        <div className="rounded-md border border-amber-400/30 bg-amber-400/5 px-3 py-2 text-[11px] text-amber-200">
          {sessionError}
        </div>
      )}

      <div
        ref={scrollRef}
        className="flex max-h-[360px] min-h-[120px] flex-col gap-2 overflow-y-auto pr-1"
      >
        {sessionLoading || history.isLoading ? (
          <div className="flex items-center justify-center py-6 text-[11px] text-tertiary">
            <Loader2 className="mr-2 h-3 w-3 animate-spin" /> Đang tải…
          </div>
        ) : messages.length === 0 ? (
          <div className="space-y-2 rounded-md border border-dashed border-border bg-background/30 px-3 py-3 text-[11px] leading-relaxed text-tertiary">
            <div className="flex items-center gap-1.5 text-foreground">
              <Sparkles className="h-3 w-3 text-violet" />
              <span className="text-[11px] font-medium">Hỏi gì cũng được</span>
            </div>
            <p>
              AI có ngữ cảnh giao dịch ~90 ngày gần nhất. Bắt đầu thử:
            </p>
            <ul className="flex flex-col gap-1">
              {QUICK_PROMPTS.map((p) => (
                <li key={p}>
                  <button
                    type="button"
                    onClick={() => onSubmit(p)}
                    disabled={!sessionId}
                    className="w-full cursor-pointer rounded border border-border bg-background/40 px-2 py-1 text-left text-[11px] text-foreground transition-colors hover:bg-foreground/[0.05] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {p}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <>
            {messages.map((m) => (
              <MessageBubble key={m.id} msg={m} />
            ))}
            {send.isPending && <PendingBubble />}
          </>
        )}
      </div>

      {sendError && (
        <div className="rounded-md border border-rose-400/30 bg-rose-400/5 px-3 py-2 text-[11px] text-rose-200">
          {sendError.message}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="flex flex-col gap-2"
      >
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value.slice(0, MAX_LEN))}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              onSubmit();
            }
          }}
          rows={2}
          placeholder="Hỏi về chi tiêu, danh mục, bất thường…"
          disabled={!sessionId || send.isPending}
          className="min-h-[56px] resize-none text-[12px]"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] tabular-nums text-tertiary">
            {draft.length}/{MAX_LEN} · ⌘↵ để gửi
          </span>
          <Button type="submit" disabled={!canSend} size="sm" className="cursor-pointer">
            {send.isPending ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Send className="h-3 w-3" />
            )}
            <span className="ml-1">Gửi</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
