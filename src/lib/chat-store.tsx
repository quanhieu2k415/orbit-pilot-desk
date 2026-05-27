import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { mock, type ChatMessage } from "@/lib/mock";
import { useMemoryStore } from "@/lib/memory-store";
import {
  appendMessage,
  createConversation,
  deleteConversation as apiDeleteConversation,
  fetchConversations,
  renameConversation as apiRenameConversation,
  useConversation,
  useConversations,
  type BackendConversation,
  type BackendMessage,
} from "@/lib/api";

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
const LS_CURRENT_KEY = "bevel.chat.current.v2";
const LS_PINS_KEY = "bevel.chat.pins.v1";

function deriveTitle(text: string) {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > 40 ? t.slice(0, 40) + "…" : t || "Cuộc trò chuyện mới";
}

function loadPins(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(LS_PINS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr as string[]) : new Set();
  } catch {
    return new Set();
  }
}

function savePins(pins: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_PINS_KEY, JSON.stringify([...pins]));
  } catch {
    /* quota */
  }
}

function backendToChat(
  conv: BackendConversation,
  pins: Set<string>,
  messages: ChatMessage[] = [],
): Chat {
  return {
    id: conv.id,
    title: conv.title || "Cuộc trò chuyện mới",
    timestamp: conv.updated_at,
    // The list endpoint doesn't return a preview, so synthesise one from
    // either the loaded messages or fall back to the rolling_summary.
    preview:
      messages.length > 0
        ? messages[messages.length - 1].content.slice(0, 60)
        : (conv.rolling_summary ?? "").slice(0, 60),
    pinned: pins.has(conv.id),
    messages,
  };
}

function backendMessagesToChat(messages: BackendMessage[]): ChatMessage[] {
  // System messages are excluded from the visible chat thread.
  return messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
}

const FALLBACK_CHAT: Chat = {
  id: "",
  title: "Cuộc trò chuyện mới",
  timestamp: new Date().toISOString(),
  preview: "",
  messages: [],
};

export function ChatStoreProvider({ children }: { children: ReactNode }) {
  const { memories, addMany } = useMemoryStore();
  const queryClient = useQueryClient();

  // ---- Conversation list (backend-sourced) --------------------------------
  const convList = useConversations();
  const [pins, setPins] = useState<Set<string>>(() => loadPins());

  useEffect(() => {
    savePins(pins);
  }, [pins]);

  // ---- Current conversation id -------------------------------------------
  const [currentId, setCurrentId] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    return window.localStorage.getItem(LS_CURRENT_KEY) ?? "";
  });

  // When the backend list arrives, pick a sensible current id if we don't
  // have one (or the persisted one no longer exists).
  useEffect(() => {
    const list = convList.data?.conversations;
    if (!list) return;
    const valid = currentId && list.some((c) => c.id === currentId);
    if (valid) return;
    if (list.length > 0) {
      setCurrentId(list[0].id);
    }
  }, [convList.data, currentId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (currentId) window.localStorage.setItem(LS_CURRENT_KEY, currentId);
  }, [currentId]);

  // ---- Current conversation detail (messages) -----------------------------
  const convDetail = useConversation(currentId || null);

  // Local optimistic overlay for the currently-streaming assistant reply.
  // Keyed by conversation id so chat switches don't bleed content.
  const [streamOverlay, setStreamOverlay] = useState<{
    convId: string;
    messages: ChatMessage[];
  } | null>(null);
  const [streamingIndex, setStreamingIndex] = useState<number | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  // Synchronous guard: isStreaming state only flips after several awaits, so a
  // fast second click slips past the React-state guard. The ref blocks it.
  const sendingRef = useRef(false);

  // ---- Derived chats list -------------------------------------------------
  const chats = useMemo<Chat[]>(() => {
    const list = convList.data?.conversations ?? [];
    return list.map((c) => {
      const isCurrent = c.id === currentId;
      const detailMessages =
        isCurrent && convDetail.data?.conversation.id === c.id
          ? backendMessagesToChat(convDetail.data.messages)
          : [];
      const overlayMessages =
        streamOverlay && streamOverlay.convId === c.id
          ? streamOverlay.messages
          : detailMessages;
      return backendToChat(c, pins, overlayMessages);
    });
  }, [convList.data, currentId, convDetail.data, streamOverlay, pins]);

  const current = useMemo<Chat>(() => {
    if (!currentId) return FALLBACK_CHAT;
    const found = chats.find((c) => c.id === currentId);
    if (found) return found;
    // Conversation exists but list hasn't loaded yet — render from detail.
    if (convDetail.data?.conversation.id === currentId) {
      return backendToChat(
        convDetail.data.conversation,
        pins,
        backendMessagesToChat(convDetail.data.messages),
      );
    }
    return { ...FALLBACK_CHAT, id: currentId };
  }, [chats, currentId, convDetail.data, pins]);

  // ---- Actions ------------------------------------------------------------
  const newChat = useCallback(async () => {
    abortRef.current?.abort();
    setStreamingIndex(null);
    setIsStreaming(false);
    setStreamOverlay(null);
    try {
      const conv = await createConversation();
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      setCurrentId(conv.id);
    } catch (err) {
      console.error("createConversation failed", err);
    }
  }, [queryClient]);

  const switchChat = useCallback((id: string) => {
    abortRef.current?.abort();
    setCurrentId(id);
    setStreamingIndex(null);
    setIsStreaming(false);
    setStreamOverlay(null);
  }, []);

  const deleteChat = useCallback(
    async (id: string) => {
      abortRef.current?.abort();
      setStreamingIndex(null);
      setIsStreaming(false);
      try {
        await apiDeleteConversation(id);
      } catch (err) {
        console.error("deleteConversation failed", err);
      }
      queryClient.removeQueries({ queryKey: ["conversation", id] });
      const refreshed = await queryClient.fetchQuery({
        queryKey: ["conversations"],
        queryFn: fetchConversations,
      });
      if (id === currentId) {
        const next = refreshed?.conversations?.[0]?.id ?? "";
        setCurrentId(next);
        setStreamOverlay(null);
      }
    },
    [currentId, queryClient],
  );

  const renameChat = useCallback(
    async (id: string, title: string) => {
      const clean = title.trim().slice(0, 80);
      if (!clean) return;
      try {
        await apiRenameConversation(id, clean);
      } catch (err) {
        console.error("renameConversation failed", err);
      }
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      queryClient.invalidateQueries({ queryKey: ["conversation", id] });
    },
    [queryClient],
  );

  const togglePin = useCallback((id: string) => {
    setPins((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const runStream = useCallback(
    async (targetId: string, history: ChatMessage[]) => {
      const controller = new AbortController();
      abortRef.current = controller;

      // Seed overlay with current history + an empty assistant slot so the
      // streaming UI has a placeholder to fill.
      const initialOverlay: ChatMessage[] = [
        ...history,
        { role: "assistant", content: "" },
      ];
      const assistantIdx = initialOverlay.length - 1;
      setStreamOverlay({ convId: targetId, messages: initialOverlay });
      setStreamingIndex(assistantIdx);
      setIsStreaming(true);

      let finalAssistantContent = "";
      let assistantFailed = false;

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
          finalAssistantContent = friendly;
          assistantFailed = true;
          setStreamOverlay({
            convId: targetId,
            messages: initialOverlay.map((m, i) =>
              i === assistantIdx ? { ...m, content: friendly } : m,
            ),
          });
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let acc = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          acc += decoder.decode(value, { stream: true });
          setStreamOverlay({
            convId: targetId,
            messages: initialOverlay.map((m, i) =>
              i === assistantIdx ? { ...m, content: acc } : m,
            ),
          });
        }
        finalAssistantContent = acc;
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          finalAssistantContent = "_(đã dừng)_";
          setStreamOverlay({
            convId: targetId,
            messages: initialOverlay.map((m, i) =>
              i === assistantIdx ? { ...m, content: finalAssistantContent } : m,
            ),
          });
        } else {
          finalAssistantContent = "Lỗi kết nối. Vui lòng thử lại.";
          assistantFailed = true;
          setStreamOverlay({
            convId: targetId,
            messages: initialOverlay.map((m, i) =>
              i === assistantIdx ? { ...m, content: finalAssistantContent } : m,
            ),
          });
        }
      } finally {
        setIsStreaming(false);
        setStreamingIndex(null);
        abortRef.current = null;

        // Persist the assistant reply to the backend (best-effort).
        if (!assistantFailed && finalAssistantContent.trim()) {
          try {
            await appendMessage(targetId, {
              role: "assistant",
              content: finalAssistantContent,
            });
          } catch (err) {
            console.error("appendMessage(assistant) failed", err);
          }
        }

        // Refetch list (so updated_at/message_count refresh) and detail
        // (which becomes the source of truth — then drop the overlay).
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["conversations"] }),
          queryClient.invalidateQueries({ queryKey: ["conversation", targetId] }),
        ]);
        setStreamOverlay(null);

        // Chat may have mutated calendar / reminders / capture / journal.
        queryClient.refetchQueries({ queryKey: ["today"] });
        queryClient.refetchQueries({ queryKey: ["last7"] });
      }
    },
    [memories, addMany, queryClient],
  );

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isStreaming || sendingRef.current) return;
      sendingRef.current = true;

      try {
        // Snapshot existing history (from query cache or detail) before we add.
        const existingMessages: ChatMessage[] =
          convDetail.data?.conversation.id === currentId
            ? backendMessagesToChat(convDetail.data.messages)
            : [];

        // Ensure we have a conversation to write into.
        let convId = currentId;
        let isFirst = existingMessages.length === 0;
        if (!convId) {
          try {
            const conv = await createConversation(deriveTitle(trimmed));
            convId = conv.id;
            isFirst = true;
            setCurrentId(convId);
            queryClient.invalidateQueries({ queryKey: ["conversations"] });
          } catch (err) {
            console.error("createConversation failed", err);
            return;
          }
        }

        // Persist the user message first.
        try {
          await appendMessage(convId, { role: "user", content: trimmed });
        } catch (err) {
          console.error("appendMessage(user) failed", err);
          return;
        }

        // If this is the very first message, set a derived title server-side.
        if (isFirst) {
          try {
            await apiRenameConversation(convId, deriveTitle(trimmed));
          } catch {
            /* non-fatal */
          }
        }

        // Build the history we'll send to /api/public/chat — same as before,
        // appended with the just-sent user message.
        const history: ChatMessage[] = [
          ...existingMessages,
          { role: "user", content: trimmed },
        ];

        queryClient.invalidateQueries({ queryKey: ["conversation", convId] });
        queryClient.invalidateQueries({ queryKey: ["conversations"] });

        await runStream(convId, history);
      } finally {
        sendingRef.current = false;
      }
    },
    [currentId, isStreaming, convDetail.data, queryClient, runStream],
  );

  const regenerate = useCallback(async () => {
    if (isStreaming || !currentId) return;
    const all =
      convDetail.data?.conversation.id === currentId
        ? backendMessagesToChat(convDetail.data.messages)
        : [];
    let lastUserIdx = -1;
    for (let i = all.length - 1; i >= 0; i--) {
      if (all[i].role === "user") {
        lastUserIdx = i;
        break;
      }
    }
    if (lastUserIdx === -1) return;
    const history = all.slice(0, lastUserIdx + 1);
    await runStream(currentId, history);
  }, [convDetail.data, currentId, isStreaming, runStream]);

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
    [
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
    ],
  );

  return (
    <ChatStoreCtx.Provider value={value}>{children}</ChatStoreCtx.Provider>
  );
}

export function useChatStore() {
  const ctx = useContext(ChatStoreCtx);
  if (!ctx) throw new Error("useChatStore must be used inside ChatStoreProvider");
  return ctx;
}
