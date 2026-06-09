import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { Message } from "./Message";
import { ChatInput, type ChatInputHandle } from "./ChatInput";
import { useChatStore } from "@/lib/chat-store";
import { useLiveData } from "@/lib/live";
import { mock } from "@/lib/mock";
import { useTts } from "@/lib/tts-context";

/** Strip markdown / code blocks so TTS reads natural prose, not syntax. */
function stripMarkdownForTts(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_~>#]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function ChatPane() {
  const { current, streamingIndex, isStreaming, sendMessage, stop, regenerate } = useChatStore();
  const messages = current.messages;
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<ChatInputHandle>(null);
  const [atBottom, setAtBottom] = useState(true);
  const tts = useTts();
  const wasStreamingRef = useRef(false);
  const lastSpokenIdxRef = useRef<{ chatId: string; idx: number } | null>(null);

  // Auto-read the assistant's reply when streaming finishes (only if enabled).
  useEffect(() => {
    const justFinished = wasStreamingRef.current && !isStreaming;
    wasStreamingRef.current = isStreaming;
    if (!justFinished || !tts.enabled) return;
    let lastIdx = -1;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "assistant") {
        lastIdx = i;
        break;
      }
    }
    if (lastIdx === -1) return;
    const already = lastSpokenIdxRef.current;
    if (already && already.chatId === current.id && already.idx === lastIdx) return;
    const text = stripMarkdownForTts(messages[lastIdx].content);
    if (!text) return;
    lastSpokenIdxRef.current = { chatId: current.id, idx: lastIdx };
    tts.speak(text);
  }, [isStreaming, messages, tts, current.id]);

  // Stop any speech when switching chats.
  useEffect(() => {
    tts.cancel();
    lastSpokenIdxRef.current = null;
    // tts.cancel is stable; depending only on current.id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current.id]);

  // Auto-scroll only when user is already near bottom
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (atBottom) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, current.id, atBottom]);

  // Reset scroll on chat switch
  useEffect(() => {
    setAtBottom(true);
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
    inputRef.current?.focus();
  }, [current.id]);

  function onScroll(e: React.UIEvent<HTMLDivElement>) {
    const el = e.currentTarget;
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    setAtBottom(dist < 80);
  }

  function scrollToBottom() {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    setAtBottom(true);
  }

  // Global shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key === "/") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const isEmpty = messages.length === 0;
  const lastAssistantIdx = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "assistant") return i;
    }
    return -1;
  })();

  return (
    <main className="relative flex h-full min-w-0 flex-1 flex-col bg-background">
      <div ref={scrollRef} onScroll={onScroll} className="bp-scroll flex-1 overflow-y-auto">
        {isEmpty ? (
          <WelcomeState onPick={(s) => void sendMessage(s)} />
        ) : (
          <div className="mx-auto flex max-w-[720px] flex-col gap-5 px-4 py-6 md:px-6">
            {messages.map((m, i) => (
              <Message
                key={`${current.id}-${i}`}
                message={m}
                stream={i === streamingIndex}
                isLastAssistant={i === lastAssistantIdx && !isStreaming}
                onRegenerate={regenerate}
              />
            ))}
          </div>
        )}
      </div>

      {!atBottom && !isEmpty && (
        <button
          onClick={scrollToBottom}
          aria-label="Cuộn xuống cuối"
          className="absolute bottom-28 left-1/2 z-10 grid h-8 w-8 -translate-x-1/2 place-items-center rounded-full border border-border bg-card text-muted-foreground shadow-lg transition hover:bg-card-hover hover:text-foreground"
        >
          <ArrowDown className="h-4 w-4" />
        </button>
      )}

      <ChatInput
        ref={inputRef}
        onSend={(t) => void sendMessage(t)}
        onStop={stop}
        disabled={isStreaming}
        isStreaming={isStreaming}
      />
    </main>
  );
}

function WelcomeState({ onPick }: { onPick: (s: string) => void }) {
  const data = useLiveData();
  // Dynamic suggestions based on recovery state
  const dynamic = (() => {
    const base = [...mock.suggestions];
    if (data.recovery_state === "optimal") {
      base.unshift("Tận dụng recovery cao hôm nay thế nào?");
    } else if (data.recovery_state === "strain") {
      base.unshift("Tôi nên nghỉ ngơi ra sao hôm nay?");
    } else {
      base.unshift("Có nên train nặng hôm nay không?");
    }
    return Array.from(new Set(base)).slice(0, 6);
  })();

  return (
    <div className="flex h-full flex-col items-center justify-center px-6 text-center">
      <div className="text-[24px] font-normal text-foreground">
        Hôm nay tôi giúp gì được cho bạn?
      </div>
      <div className="mt-2 text-[12px] text-tertiary">
        Recovery <span className="font-mono text-foreground">{data.recovery_score}</span> ·{" "}
        {data.recovery_state === "optimal"
          ? "tối ưu"
          : data.recovery_state === "strain"
            ? "đang căng"
            : "thận trọng"}
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {dynamic.map((s) => (
          <button
            key={s}
            onClick={() => onPick(s)}
            className="rounded-full border border-border bg-card px-3.5 py-1.5 text-[12px] text-muted-foreground transition hover:border-border-strong hover:bg-card-hover hover:text-foreground"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
