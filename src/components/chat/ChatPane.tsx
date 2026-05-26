import { useEffect, useRef } from "react";
import { Message } from "./Message";
import { ChatInput } from "./ChatInput";
import { useChatStore } from "@/lib/chat-store";
import { mock } from "@/lib/mock";

export function ChatPane() {
  const { current, streamingIndex, isStreaming, sendMessage } = useChatStore();
  const messages = current.messages;
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, current.id]);

  const isEmpty = messages.length === 0;

  return (
    <main className="flex h-full min-w-0 flex-1 flex-col bg-background">
      <div ref={scrollRef} className="bp-scroll flex-1 overflow-y-auto">
        {isEmpty ? (
          <WelcomeState onPick={(s) => void sendMessage(s)} />
        ) : (
          <div className="mx-auto flex max-w-[720px] flex-col gap-5 px-6 py-6">
            {messages.map((m, i) => (
              <Message key={`${current.id}-${i}`} message={m} stream={i === streamingIndex} />
            ))}
          </div>
        )}
      </div>
      <ChatInput onSend={(t) => void sendMessage(t)} disabled={isStreaming} />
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
