import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { mock, type ChatMessage, type ChatHistoryItem } from "@/lib/mock";
import { useMemoryStore } from "@/lib/memory-store";

interface Chat {
  id: string;
  title: string;
  timestamp: string;
  preview: string;
  pinned?: boolean;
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
  renameChat: (id: string, title: string) => void;
  togglePin: (id: string) => void;
  stop: () => void;
  regenerate: () => void;
  sendMessage: (text: string) => Promise<void>;
}

const ChatStoreCtx = createContext<ChatStoreValue | null>(null);
const LS_KEY = "bevel.chats.v1";
const LS_CURRENT_KEY = "bevel.chat.current.v1";

function makeId() {
  return `c_${Math.random().toString(36).slice(2, 9)}`;
}

function deriveTitle(text: string) {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > 40 ? t.slice(0, 40) + "…" : t || "Cuộc trò chuyện mới";
}

// Seed all visible chat history; only the "current" one has messages.
const seedChats: Chat[] = mock.chat_history.map((h: ChatHistoryItem) => ({
  ...h,
  messages: h.id === mock.current_chat_id ? mock.current_chat_messages : [],
}));

function loadChats(): { chats: Chat[]; currentId: string } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Chat[];
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const currentId = window.localStorage.getItem(LS_CURRENT_KEY) ?? parsed[0].id;
    return { chats: parsed, currentId: parsed.find((c) => c.id === currentId) ? currentId : parsed[0].id };
  } catch {
    return null;
  }
}

export function ChatStoreProvider({ children }: { children: ReactNode }) {
  const { memories, addMany } = useMemoryStore();

  const [chats, setChats] = useState<Chat[]>(seedChats);
  const [currentId, setCurrentId] = useState<string>(mock.current_chat_id);
  const [hydrated, setHydrated] = useState(false);
  const [streamingIndex, setStreamingIndex] = useState<number | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Hydrate from localStorage on the client only — avoids SSR/CSR mismatch.
  useEffect(() => {
    const loaded = loadChats();
    if (loaded) {
      setChats(loaded.chats);
      setCurrentId(loaded.currentId);
    }
    setHydrated(true);
  }, []);

  // Persist (without in-flight streaming content getting written too often).
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(LS_KEY, JSON.stringify(chats));
      window.localStorage.setItem(LS_CURRENT_KEY, currentId);
    } catch {
      /* quota */
    }
  }, [chats, currentId, hydrated]);

  const current = chats.find((c) => c.id === currentId) ?? chats[0];

  const newChat = useCallback(() => {
    setChats((cs) => {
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

  const renameChat = useCallback((id: string, title: string) => {
    const clean = title.trim().slice(0, 80);
    if (!clean) return;
    setChats((cs) => cs.map((c) => (c.id === id ? { ...c, title: clean } : c)));
  }, []);

  const togglePin = useCallback((id: string) => {
    setChats((cs) => cs.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)));
  }, []);

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const runStream = useCallback(
    async (targetId: string, history: ChatMessage[], assistantIdx: number) => {
      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);
      setStreamingIndex(assistantIdx);

      try {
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
                ? { ...c, messages: c.messages.map((m, i) => (i === assistantIdx ? { ...m, content: friendly } : m)) }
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
                ? { ...c, messages: c.messages.map((m, i) => (i === assistantIdx ? { ...m, content: acc } : m)) }
                : c,
            ),
          );
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          // Mark partial content as stopped if empty.
          setChats((cs) =>
            cs.map((c) =>
              c.id === targetId
                ? {
                    ...c,
                    messages: c.messages.map((m, i) =>
                      i === assistantIdx && m.content.length === 0 ? { ...m, content: "_(đã dừng)_" } : m,
                    ),
                  }
                : c,
            ),
          );
          return;
        }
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
    [memories, addMany],
  );

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isStreaming) return;

      const targetId = currentId;
      const userMsg: ChatMessage = { role: "user", content: trimmed };

      let assistantIdx = 0;
      let history: ChatMessage[] = [];
      setChats((cs) =>
        cs.map((c) => {
          if (c.id !== targetId) return c;
          const nextMessages = [...c.messages, userMsg, { role: "assistant" as const, content: "" }];
          assistantIdx = nextMessages.length - 1;
          history = [...c.messages, userMsg];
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

      await runStream(targetId, history, assistantIdx);
    },
    [currentId, isStreaming, runStream],
  );

  const regenerate = useCallback(async () => {
    if (isStreaming) return;
    const targetId = currentId;
    const chat = chats.find((c) => c.id === targetId);
    if (!chat) return;
    // Find last user message
    let lastUserIdx = -1;
    for (let i = chat.messages.length - 1; i >= 0; i--) {
      if (chat.messages[i].role === "user") {
        lastUserIdx = i;
        break;
      }
    }
    if (lastUserIdx === -1) return;

    let assistantIdx = 0;
    let history: ChatMessage[] = [];
    setChats((cs) =>
      cs.map((c) => {
        if (c.id !== targetId) return c;
        const trimmed = c.messages.slice(0, lastUserIdx + 1);
        const nextMessages = [...trimmed, { role: "assistant" as const, content: "" }];
        assistantIdx = nextMessages.length - 1;
        history = trimmed;
        return { ...c, messages: nextMessages, timestamp: new Date().toISOString() };
      }),
    );
    await runStream(targetId, history, assistantIdx);
  }, [chats, currentId, isStreaming, runStream]);

  const value = useMemo<ChatStoreValue>(
    () => ({
      chats,
      currentId,
      current,
      streamingIndex,
      isStreaming,
      newChat,
      switchChat,
      deleteChat,
      renameChat,
      togglePin,
      stop,
      regenerate,
      sendMessage,
    }),
    [chats, currentId, current, streamingIndex, isStreaming, newChat, switchChat, deleteChat, renameChat, togglePin, stop, regenerate, sendMessage],
  );

  return <ChatStoreCtx.Provider value={value}>{children}</ChatStoreCtx.Provider>;
}

export function useChatStore() {
  const ctx = useContext(ChatStoreCtx);
  if (!ctx) throw new Error("useChatStore must be used inside ChatStoreProvider");
  return ctx;
}
