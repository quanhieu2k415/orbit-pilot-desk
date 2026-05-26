import { useEffect, useRef, useState } from "react";
import { Message } from "./Message";
import { ChatInput } from "./ChatInput";
import { mock, type ChatMessage } from "@/lib/mock";

const CANNED_REPLY =
  "Đã ghi nhận. Đây là bản demo — sau khi kết nối backend (FastAPI + Anthropic), mình sẽ trả lời thực tế và streaming token-by-token.";

export function ChatPane() {
  const [messages, setMessages] = useState<ChatMessage[]>(mock.current_chat_messages);
  const [streamingIdx, setStreamingIdx] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  function handleSend(text: string) {
    const next: ChatMessage[] = [
      ...messages,
      { role: "user", content: text },
      { role: "assistant", content: CANNED_REPLY },
    ];
    setMessages(next);
    setStreamingIdx(next.length - 1);
  }

  const isEmpty = messages.length === 0;

  return (
    <main className="flex h-full min-w-0 flex-1 flex-col bg-background">
      <div ref={scrollRef} className="bp-scroll flex-1 overflow-y-auto">
        {isEmpty ? (
          <WelcomeState onPick={handleSend} />
        ) : (
          <div className="mx-auto flex max-w-[720px] flex-col gap-5 px-6 py-6">
            {messages.map((m, i) => (
              <Message key={i} message={m} stream={i === streamingIdx} />
            ))}
          </div>
        )}
      </div>
      <ChatInput onSend={handleSend} />
    </main>
  );
}

function WelcomeState({ onPick }: { onPick: (s: string) => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 text-center">
      <div className="text-[24px] font-normal text-foreground">
        Hôm nay tôi giúp gì được cho bạn?
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {mock.suggestions.map((s) => (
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
