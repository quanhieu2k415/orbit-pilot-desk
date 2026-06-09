import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Context,
  type ReactNode,
} from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { mock, type ChatMessage, type ReadToolBreadcrumb } from "@/lib/mock";
import { useMemoryStore } from "@/lib/memory-store";
import {
  appendMessage,
  createConversation,
  deleteConversation as apiDeleteConversation,
  executeAgentAction,
  fetchConversations,
  renameConversation as apiRenameConversation,
  AGENT_ACTIONS_STORAGE_KEY,
  type StoredAgentActionSummary,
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

// In dev/HMR only: pin the Context on globalThis so Vite's hot reload doesn't
// recreate it on every edit. Without this, an edit to this file produces a
// NEW Context object — the still-mounted <Provider> from the previous module
// instance keeps using the OLD context, but `useContext` from the new module
// reads the NEW (empty) context and throws "must be used inside
// ChatStoreProvider". In production / SSR we just create the context normally
// so we don't pollute globalThis (which is shared across requests on a Node
// server).
const __CTX_KEY = "__buddy_chat_store_ctx__";
const __g = globalThis as unknown as { [__CTX_KEY]?: Context<ChatStoreValue | null> };
const ChatStoreCtx: Context<ChatStoreValue | null> = import.meta.hot
  ? (__g[__CTX_KEY] ?? (__g[__CTX_KEY] = createContext<ChatStoreValue | null>(null)))
  : createContext<ChatStoreValue | null>(null);
const LS_CURRENT_KEY = "buddy.chat.current.v2";
const LS_PINS_KEY = "buddy.chat.pins.v1";
const AGENT_ACTIONS_CHANGED_EVENT = "buddy-agent-actions-changed";

const ACTION_APPROVAL_RE =
  /^(duyệt|duyet|xác nhận|xac nhan|approve|confirm|ok|okay|oke|được|duoc|thêm đi|them di|làm đi|lam di|chạy đi|chay di)$/i;

const TOOL_LABEL: Record<string, string> = {
  save_memory: "lưu memory",
  create_task: "tạo task",
  create_reminder: "tạo reminder",
  capture_note: "ghi note",
  cal_create_event: "thêm lịch",
  cal_update_event: "sửa lịch",
  cal_delete_event: "xoá lịch",
  journal_log: "ghi journal",
};

// Map each agent tool to ONLY the query keys its execution actually mutates,
// so approving one action doesn't trigger a refetch storm across every panel.
// Mirrors the per-mutation invalidations in api.ts (createTask → tasks, etc.).
const ACTION_INVALIDATION_KEYS: Record<string, string[]> = {
  save_memory: ["memories", "personal-context"],
  create_task: ["tasks"],
  journal_log: ["today", "personal-context"],
  create_reminder: ["today"],
  capture_note: ["episodes-summary"],
  cal_create_event: ["today", "calendars"],
  cal_update_event: ["today", "calendars"],
  cal_delete_event: ["today", "calendars"],
};

function invalidateAgentActionQueries(
  queryClient: QueryClient,
  toolName: string,
  conversationId?: string,
) {
  // The approval flow always appends a chat message, so the conversation list
  // and the active thread are refreshed regardless of which tool ran.
  const invalidations = [queryClient.invalidateQueries({ queryKey: ["conversations"] })];
  for (const key of ACTION_INVALIDATION_KEYS[toolName] ?? []) {
    invalidations.push(queryClient.invalidateQueries({ queryKey: [key] }));
  }
  if (conversationId) {
    invalidations.push(
      queryClient.invalidateQueries({ queryKey: ["conversation", conversationId] }),
    );
  }
  return Promise.all(invalidations);
}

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

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function unwrapAvailableResult(value: unknown): unknown {
  const record = asRecord(value);
  if (!record || record.available !== true) return value;
  return record.data ?? value;
}

function buildLiveAssistantContext(queryClient: QueryClient) {
  const today = queryClient.getQueryData(["today"]);
  const tasks = queryClient.getQueryData(["tasks"]);
  const personalContext = unwrapAvailableResult(queryClient.getQueryData(["personal-context"]));
  const workflow = queryClient.getQueryData(["workflow-status"]);
  const readiness = unwrapAvailableResult(queryClient.getQueryData(["assistant-readiness"]));

  const todayRecord = asRecord(today);
  const healthRecord = asRecord(todayRecord?.health);

  return {
    recovery_score:
      healthRecord?.recovery_score ?? todayRecord?.recovery_score ?? mock.recovery_score,
    recovery_state:
      healthRecord?.recovery_state ?? todayRecord?.recovery_state ?? mock.recovery_state,
    health: healthRecord ?? mock.health,
    health_7day: queryClient.getQueryData(["last7"]) ?? mock.health_7day,
    schedule: todayRecord?.schedule ?? mock.schedule,
    schedule_footer: todayRecord?.schedule_footer ?? mock.schedule_footer,
    today,
    tasks,
    personal_context: personalContext,
    workflow,
    readiness,
  };
}

function actionHasUsablePayload(action: StoredAgentActionSummary): boolean {
  const p = action.payload;
  return Boolean(p && typeof p === "object" && !Array.isArray(p) && Object.keys(p).length > 0);
}

function loadPendingAgentActions(): StoredAgentActionSummary[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(AGENT_ACTIONS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter((action): action is StoredAgentActionSummary =>
      Boolean(
        action &&
        typeof action === "object" &&
        typeof (action as StoredAgentActionSummary).action_id === "string" &&
        (action as StoredAgentActionSummary).requires_approval,
      ),
    );
    // Drop stale actions persisted by older builds that lack a full payload —
    // they can never execute (executeAgentAction rejects them), so leaving them
    // in the queue just blocks newer, runnable proposals. Self-heal storage.
    const usable = valid.filter(actionHasUsablePayload);
    if (usable.length !== valid.length) {
      window.localStorage.setItem(AGENT_ACTIONS_STORAGE_KEY, JSON.stringify(usable));
    }
    return usable;
  } catch {
    return [];
  }
}

function saveAgentActions(actions: StoredAgentActionSummary[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AGENT_ACTIONS_STORAGE_KEY, JSON.stringify(actions));
    window.dispatchEvent(new Event(AGENT_ACTIONS_CHANGED_EVENT));
  } catch {
    /* localStorage unavailable */
  }
}

function removeAgentAction(actionId: string) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(AGENT_ACTIONS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    const existing = Array.isArray(parsed) ? (parsed as StoredAgentActionSummary[]) : [];
    saveAgentActions(existing.filter((action) => action.action_id !== actionId));
  } catch {
    /* malformed action storage */
  }
}

function findLatestPendingAction(conversationId: string): StoredAgentActionSummary | null {
  const actions = loadPendingAgentActions();
  return (
    actions.find((action) => action.conversation_id === conversationId) ??
    actions.find((action) => !action.conversation_id) ??
    null
  );
}

function isActionApprovalCommand(text: string): boolean {
  return ACTION_APPROVAL_RE.test(text.trim());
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

function actionContentSignature(action: StoredAgentActionSummary): string {
  const p = (action.payload ?? {}) as Record<string, unknown>;
  const f = (k: string) => (typeof p[k] === "string" ? (p[k] as string).trim().toLowerCase() : "");
  return [
    action.tool_name,
    f("title") || f("text") || f("fact"),
    f("start") || f("due") || f("due_date"),
    f("end"),
    f("calendar") || f("list_name"),
  ].join("|");
}

function storeActionSummaries(header: string | null, conversationId: string) {
  if (!header || typeof window === "undefined") return;
  try {
    const parsed = JSON.parse(decodeURIComponent(header)) as unknown;
    if (!Array.isArray(parsed)) return;
    const incoming: StoredAgentActionSummary[] = parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      // Defense-in-depth: an auto-executed action is already done — never store
      // it as a pending draft. The server no longer emits these, but a stale or
      // crafted header must not evict real approval drafts from the capped list.
      .filter((item) => item.executed !== true)
      .map((item) => ({
        action_id: typeof item.action_id === "string" ? item.action_id : `act_${Date.now()}`,
        tool_name: typeof item.tool_name === "string" ? item.tool_name : "unknown",
        risk_tier: typeof item.risk_tier === "string" ? item.risk_tier : "moderate",
        requires_approval:
          typeof item.requires_approval === "boolean" ? item.requires_approval : true,
        reason: typeof item.reason === "string" ? item.reason : "Action proposal từ chat.",
        payload_fields: Array.isArray(item.payload_fields)
          ? item.payload_fields.filter((field): field is string => typeof field === "string")
          : [],
        payload:
          item.payload && typeof item.payload === "object" && !Array.isArray(item.payload)
            ? (item.payload as Record<string, unknown>)
            : undefined,
        created_at: new Date().toISOString(),
        conversation_id: conversationId,
      }));
    if (!incoming.length) return;

    const raw = window.localStorage.getItem(AGENT_ACTIONS_STORAGE_KEY);
    const existing = raw ? (JSON.parse(raw) as unknown) : [];
    const existingActions = Array.isArray(existing) ? (existing as StoredAgentActionSummary[]) : [];
    // Dedup by content, not action_id: every re-proposal of the same event gets
    // a fresh random action_id, so id-only dedup let identical drafts pile up
    // (the "Học English ×4" bug). Collapse by tool + title/start/calendar; keep
    // the newest (incoming first).
    const bySig = new Map<string, StoredAgentActionSummary>();
    for (const action of [...incoming, ...existingActions]) {
      if (!action?.action_id) continue;
      const sig = actionContentSignature(action);
      if (!bySig.has(sig)) bySig.set(sig, action);
    }
    // Cap the stored list, but never let the cap drop a genuinely-pending
    // approval draft: keep ALL requires_approval items, then fill remaining
    // slots with the newest non-pending ones.
    const merged = [...bySig.values()];
    const pending = merged.filter((a) => a.requires_approval);
    const rest = merged.filter((a) => !a.requires_approval);
    const capped = [...pending, ...rest.slice(0, Math.max(0, 20 - pending.length))];
    window.localStorage.setItem(AGENT_ACTIONS_STORAGE_KEY, JSON.stringify(capped));
    window.dispatchEvent(new Event(AGENT_ACTIONS_CHANGED_EVENT));
  } catch {
    /* malformed action header or localStorage unavailable */
  }
}

export function ChatStoreProvider({ children }: { children: ReactNode }) {
  const { memories, addMany } = useMemoryStore();
  const queryClient = useQueryClient();

  // ---- Conversation list (backend-sourced) --------------------------------
  const convList = useConversations();
  const [pins, setPins] = useState<Set<string>>(() => new Set());
  const [pinsHydrated, setPinsHydrated] = useState(false);

  useEffect(() => {
    setPins(loadPins());
    setPinsHydrated(true);
  }, []);

  useEffect(() => {
    if (!pinsHydrated) return;
    savePins(pins);
  }, [pins, pinsHydrated]);

  // ---- Current conversation id -------------------------------------------
  const [currentId, setCurrentId] = useState<string>("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    setCurrentId(window.localStorage.getItem(LS_CURRENT_KEY) ?? "");
  }, []);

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
        streamOverlay && streamOverlay.convId === c.id ? streamOverlay.messages : detailMessages;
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
      const initialOverlay: ChatMessage[] = [...history, { role: "assistant", content: "" }];
      const assistantIdx = initialOverlay.length - 1;
      setStreamOverlay({ convId: targetId, messages: initialOverlay });
      setStreamingIndex(assistantIdx);
      setIsStreaming(true);

      let finalAssistantContent = "";
      let assistantFailed = false;

      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        const res = await fetch("/api/public/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            messages: history,
            memories: memories.map((m) => ({ id: m.id, text: m.text })),
            context: buildLiveAssistantContext(queryClient),
          }),
          signal: controller.signal,
        });

        const savedHeader = res.headers.get("X-Buddy-Memories-Added");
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

        storeActionSummaries(res.headers.get("X-Buddy-Agent-Actions"), targetId);

        // Parse read-tool breadcrumbs (read_file / list_dir / grep_repo) so we
        // can show them as inline chips in the assistant bubble. Transient:
        // they ride with the streaming overlay and disappear once the message
        // is persisted to the backend (which doesn't store breadcrumbs).
        let readBreadcrumbs: ReadToolBreadcrumb[] = [];
        const readHeader = res.headers.get("X-Buddy-Read-Tools");
        if (readHeader) {
          try {
            const parsed = JSON.parse(decodeURIComponent(readHeader)) as unknown;
            if (Array.isArray(parsed)) {
              readBreadcrumbs = parsed
                .filter(
                  (item): item is ReadToolBreadcrumb =>
                    Boolean(
                      item &&
                        typeof item === "object" &&
                        typeof (item as ReadToolBreadcrumb).tool === "string" &&
                        typeof (item as ReadToolBreadcrumb).summary === "string",
                    ),
                )
                .slice(0, 12);
            }
          } catch {
            /* ignore malformed header */
          }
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
              i === assistantIdx
                ? {
                    ...m,
                    content: acc,
                    readBreadcrumbs: readBreadcrumbs.length ? readBreadcrumbs : undefined,
                  }
                : m,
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

        const pendingAction = isActionApprovalCommand(trimmed)
          ? findLatestPendingAction(convId)
          : null;
        if (pendingAction) {
          const label = TOOL_LABEL[pendingAction.tool_name] ?? pendingAction.tool_name;
          const approvalMessages: ChatMessage[] = [
            ...existingMessages,
            { role: "user", content: trimmed },
            {
              role: "assistant",
              content: `Đang duyệt và chạy tool: ${label}...`,
            },
          ];
          const assistantIdx = approvalMessages.length - 1;

          setStreamOverlay({ convId, messages: approvalMessages });
          setStreamingIndex(assistantIdx);
          setIsStreaming(true);

          let assistantContent = "";
          try {
            const result = await executeAgentAction(pendingAction);
            const resultRecord = asRecord(result);
            const backendFailed =
              resultRecord?.ok === false ||
              resultRecord?.success === false ||
              resultRecord?.status === "error";
            if (backendFailed) {
              throw new Error("Backend trả về trạng thái fail.");
            }
            removeAgentAction(pendingAction.action_id);
            assistantContent = `Receipt: backend success. Tool: ${label}. Action đã chạy xong và đã xoá khỏi hàng chờ.`;
          } catch (err) {
            assistantContent =
              err instanceof Error
                ? `Receipt: backend fail. Tool: ${label}. Chưa chạy được action đang chờ: ${err.message}`
                : `Receipt: backend fail. Tool: ${label}. Chưa chạy được action đang chờ.`;
          } finally {
            setStreamOverlay({
              convId,
              messages: approvalMessages.map((m, i) =>
                i === assistantIdx ? { ...m, content: assistantContent } : m,
              ),
            });
            setIsStreaming(false);
            setStreamingIndex(null);
          }

          try {
            await appendMessage(convId, { role: "assistant", content: assistantContent });
          } catch (err) {
            console.error("appendMessage(assistant approval) failed", err);
          }

          await invalidateAgentActionQueries(queryClient, pendingAction.tool_name, convId);
          setStreamOverlay(null);
          return;
        }

        // Build the history we'll send to /api/public/chat — same as before,
        // appended with the just-sent user message.
        const history: ChatMessage[] = [...existingMessages, { role: "user", content: trimmed }];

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

  return <ChatStoreCtx.Provider value={value}>{children}</ChatStoreCtx.Provider>;
}

export function useChatStore() {
  const ctx = useContext(ChatStoreCtx);
  if (!ctx) throw new Error("useChatStore must be used inside ChatStoreProvider");
  return ctx;
}
