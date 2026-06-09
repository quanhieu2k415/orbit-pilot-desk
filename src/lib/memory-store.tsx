import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type Context,
  type ReactNode,
} from "react";
import {
  clearMemories as apiClear,
  createMemories as apiCreateMany,
  createMemory as apiCreate,
  deleteMemory as apiDelete,
  fetchMemories as apiList,
  type BackendMemoryFact,
  type MemoryType,
} from "@/lib/api";

export type { MemoryType };

export interface MemoryFact {
  id: string;
  text: string;
  type: MemoryType;
  createdAt: string;
}

interface MemoryStoreValue {
  memories: MemoryFact[];
  add: (text: string, type?: MemoryType) => Promise<MemoryFact | null>;
  addMany: (texts: string[], type?: MemoryType) => Promise<void>;
  remove: (id: string) => Promise<void>;
  clear: () => Promise<void>;
  loading: boolean;
  error: string | null;
}

// Pin on globalThis under HMR only — see chat-store.tsx for full rationale.
const __MEM_CTX_KEY = "__buddy_memory_store_ctx__";
const __mg = globalThis as unknown as { [__MEM_CTX_KEY]?: Context<MemoryStoreValue | null> };
const MemoryCtx: Context<MemoryStoreValue | null> = import.meta.hot
  ? (__mg[__MEM_CTX_KEY] ?? (__mg[__MEM_CTX_KEY] = createContext<MemoryStoreValue | null>(null)))
  : createContext<MemoryStoreValue | null>(null);
const LS_CACHE = "buddy.memories.cache.v2";

function toFact(b: BackendMemoryFact): MemoryFact {
  return { id: b.id, text: b.text, type: b.type ?? "user", createdAt: b.created_at };
}

function loadCache(): MemoryFact[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LS_CACHE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MemoryFact[]) : [];
  } catch {
    return [];
  }
}

function saveCache(list: MemoryFact[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_CACHE, JSON.stringify(list));
  } catch {
    /* ignore quota */
  }
}

export function MemoryStoreProvider({ children }: { children: ReactNode }) {
  const [memories, setMemories] = useState<MemoryFact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Initial: paint from cache then hydrate from backend
  useEffect(() => {
    setMemories(loadCache());
    let cancelled = false;
    (async () => {
      try {
        const { memories: list } = await apiList();
        if (cancelled) return;
        const facts = list.map(toFact);
        setMemories(facts);
        setError(null);
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    saveCache(memories);
  }, [memories]);

  const add = useCallback(async (text: string, type: MemoryType = "user") => {
    const trimmed = text.trim();
    if (!trimmed) return null;
    try {
      const fact = toFact(await apiCreate(trimmed, type));
      setMemories((m) => {
        const seen = new Set(m.map((f) => f.id));
        return seen.has(fact.id) ? m : [fact, ...m];
      });
      return fact;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return null;
    }
  }, []);

  const addMany = useCallback(async (texts: string[], type: MemoryType = "user") => {
    const cleaned = texts.map((t) => t.trim()).filter(Boolean);
    if (!cleaned.length) return;
    try {
      const { memories: created } = await apiCreateMany(cleaned, type);
      if (!created.length) return;
      const fresh = created.map(toFact);
      setMemories((m) => {
        const seen = new Set(m.map((f) => f.id));
        const novel = fresh.filter((f) => !seen.has(f.id));
        return novel.length ? [...novel, ...m] : m;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const remove = useCallback(
    async (id: string) => {
      const prev = memories;
      setMemories((m) => m.filter((f) => f.id !== id));
      try {
        await apiDelete(id);
      } catch (e) {
        setMemories(prev);
        setError(e instanceof Error ? e.message : String(e));
      }
    },
    [memories],
  );

  const clear = useCallback(async () => {
    const prev = memories;
    setMemories([]);
    try {
      await apiClear();
    } catch (e) {
      setMemories(prev);
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [memories]);

  const value = useMemo<MemoryStoreValue>(
    () => ({ memories, add, addMany, remove, clear, loading, error }),
    [memories, add, addMany, remove, clear, loading, error],
  );

  return <MemoryCtx.Provider value={value}>{children}</MemoryCtx.Provider>;
}

export function useMemoryStore() {
  const ctx = useContext(MemoryCtx);
  if (!ctx) throw new Error("useMemoryStore must be used inside MemoryStoreProvider");
  return ctx;
}
