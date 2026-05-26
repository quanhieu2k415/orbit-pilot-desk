import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { mock, type ChatMessage, type ChatHistoryItem } from "@/lib/mock";
import { useMemoryStore } from "@/lib/memory-store";


interface Chat {
  id: string;
  title: string;
  timestamp: string;
  preview: string;
  messages: ChatMessage[];
}

interface ChatStoreValue {
  chats: Chat[];
  currentId: string;
  current: Chat;
  streamingIndex: number | null;
  isStreaming: boolean;
  newChat: () => void;
  switchChat: (id: string) => void;
  deleteChat: (id: string) => void;
  sendMessage: (text: string) => Promise<void>;
}

const ChatStoreCtx = createContext<ChatStoreValue | null>(null);

function makeId() {
  return `c_${Math.random().toString(36).slice(2, 9)}`;
}

function deriveTitle(text: string) {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > 40 ? t.slice(0, 40) + "…" : t || "Cuộc trò chuyện mới";
}

// Only seed chats that actually have messages — empty placeholders feel broken when clicked.
const seedChats: Chat[] = mock.chat_history
  .filter((h: ChatHistoryItem) => h.id === mock.current_chat_id)
  .map((h: ChatHistoryItem) => ({
    ...h,
    messages: mock.current_chat_messages,
  }));

export function ChatStoreProvider({ children }: { children: ReactNode }) {
  const { memories, addMany } = useMemoryStore();

  const [chats, setChats] = useState<Chat[]>(seedChats);
  const [currentId, setCurrentId] = useState<string>(mock.current_chat_id);
  const [streamingIndex, setStreamingIndex] = useState<number | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const current = chats.find((c) => c.id === currentId) ?? chats[0];

  const newChat = useCallback(() => {
    setChats((cs) => {
      // If there's already an empty chat, just switch to it instead of stacking duplicates.
      const empty = cs.find((c) => c.messages.length === 0);
      if (empty) {
        setCurrentId(empty.id);
        return cs;
      }
      const fresh: Chat = {
        id: makeId(),
        title: "Cuộc trò chuyện mới",
        timestamp: new Date().toISOString(),
        preview: "",
        messages: [],
      };
      setCurrentId(fresh.id);
      return [fresh, ...cs];
    });
    setStreamingIndex(null);
  }, []);

  const switchChat = useCallback((id: string) => {
    abortRef.current?.abort();
    setCurrentId(id);
    setStreamingIndex(null);
    setIsStreaming(false);
  }, []);

  const deleteChat = useCallback(
    (id: string) => {
      abortRef.current?.abort();
      setChats((cs) => {
        const next = cs.filter((c) => c.id !== id);
        if (id === currentId) {
          const fallback = next[0]?.id ?? "";
          if (!fallback) {
            // Create a new empty chat if nothing left
            const fresh: Chat = {
              id: makeId(),
              title: "Cuộc trò chuyện mới",
              timestamp: new Date().toISOString(),
              preview: "",
              messages: [],
            };
            setCurrentId(fresh.id);
            return [fresh];
          }
          setCurrentId(fallback);
        }
        return next;
      });
      setStreamingIndex(null);
      setIsStreaming(false);
    },
    [currentId],
  );

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isStreaming) return;

      const targetId = currentId;
      const userMsg: ChatMessage = { role: "user", content: trimmed };

      // Append user message + empty assistant placeholder
      let assistantIdx = 0;
      setChats((cs) =>
        cs.map((c) => {
          if (c.id !== targetId) return c;
          const nextMessages = [...c.messages, userMsg, { role: "assistant" as const, content: "" }];
          assistantIdx = nextMessages.length - 1;
          const isFirst = c.messages.length === 0;
          return {
            ...c,
            title: isFirst ? deriveTitle(trimmed) : c.title,
            timestamp: new Date().toISOString(),
            preview: trimmed.slice(0, 60),
            messages: nextMessages,
          };
        }),
      );
      setStreamingIndex(assistantIdx);
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        // Build history (without the empty placeholder)
        const targetChat = chats.find((c) => c.id === targetId);
        const history = (targetChat?.messages ?? []).concat(userMsg);

        const res = await fetch("/api/public/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: history,
            memories: memories.map((m) => ({ id: m.id, text: m.text })),
            context: {
              recovery_score: mock.recovery_score,
              recovery_state: mock.recovery_state,
              health: mock.health,
              health_7day: mock.health_7day,
              schedule: mock.schedule,
              schedule_footer: mock.schedule_footer,
            },
          }),
          signal: controller.signal,
        });

        const savedHeader = res.headers.get("X-Bevel-Memories-Added");
        if (savedHeader) {
          try {
            const arr = JSON.parse(decodeURIComponent(savedHeader)) as string[];
            if (Array.isArray(arr) && arr.length) addMany(arr);
          } catch {
            /* ignore */
          }
        }


        if (!res.ok || !res.body) {
          const errText = await res.text().catch(() => "");
          const friendly =
            res.status === 429
              ? "Quá nhiều yêu cầu — vui lòng thử lại sau một lát."
              : res.status === 402
                ? "AI gateway đã hết credit. Hãy nạp thêm trong Settings → Workspace → Usage."
                : `Lỗi: ${res.status} ${errText || ""}`;
          setChats((cs) =>
            cs.map((c) =>
              c.id === targetId
                ? {
                    ...c,
                    messages: c.messages.map((m, i) => (i === assistantIdx ? { ...m, content: friendly } : m)),
                  }
                : c,
            ),
          );
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let acc = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          acc += decoder.decode(value, { stream: true });
          setChats((cs) =>
            cs.map((c) =>
              c.id === targetId
                ? {
                    ...c,
                    messages: c.messages.map((m, i) => (i === assistantIdx ? { ...m, content: acc } : m)),
                  }
                : c,
            ),
          );
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setChats((cs) =>
          cs.map((c) =>
            c.id === targetId
              ? {
                  ...c,
                  messages: c.messages.map((m, i) =>
                    i === assistantIdx ? { ...m, content: "Lỗi kết nối. Vui lòng thử lại." } : m,
                  ),
                }
              : c,
          ),
        );
      } finally {
        setIsStreaming(false);
        setStreamingIndex(null);
        abortRef.current = null;
      }
    },
    [chats, currentId, isStreaming, memories, addMany],
  );

  const value = useMemo<ChatStoreValue>(
    () => ({ chats, currentId, current, streamingIndex, isStreaming, newChat, switchChat, deleteChat, sendMessage }),
    [chats, currentId, current, streamingIndex, isStreaming, newChat, switchChat, deleteChat, sendMessage],
  );

  return <ChatStoreCtx.Provider value={value}>{children}</ChatStoreCtx.Provider>;
}

export function useChatStore() {
  const ctx = useContext(ChatStoreCtx);
  if (!ctx) throw new Error("useChatStore must be used inside ChatStoreProvider");
  return ctx;
}
