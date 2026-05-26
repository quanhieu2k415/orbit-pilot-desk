import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export interface MemoryFact {
  id: string;
  text: string;
  createdAt: string;
}

interface MemoryStoreValue {
  memories: MemoryFact[];
  add: (text: string) => MemoryFact;
  addMany: (texts: string[]) => void;
  remove: (id: string) => void;
  clear: () => void;
}

const MemoryCtx = createContext<MemoryStoreValue | null>(null);
const LS_KEY = "bevel.memories.v1";

function makeId() {
  return `m_${Math.random().toString(36).slice(2, 9)}`;
}

function load(): MemoryFact[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function MemoryStoreProvider({ children }: { children: ReactNode }) {
  const [memories, setMemories] = useState<MemoryFact[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setMemories(load());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(LS_KEY, JSON.stringify(memories));
    } catch {
      /* ignore quota */
    }
  }, [memories, hydrated]);

  const add = useCallback((text: string) => {
    const fact: MemoryFact = { id: makeId(), text: text.trim(), createdAt: new Date().toISOString() };
    setMemories((m) => [fact, ...m]);
    return fact;
  }, []);

  const addMany = useCallback((texts: string[]) => {
    if (!texts.length) return;
    setMemories((m) => {
      const existing = new Set(m.map((f) => f.text.toLowerCase()));
      const fresh = texts
        .map((t) => t.trim())
        .filter((t) => t.length > 0 && !existing.has(t.toLowerCase()))
        .map<MemoryFact>((t) => ({ id: makeId(), text: t, createdAt: new Date().toISOString() }));
      return [...fresh, ...m];
    });
  }, []);

  const remove = useCallback((id: string) => {
    setMemories((m) => m.filter((f) => f.id !== id));
  }, []);

  const clear = useCallback(() => setMemories([]), []);

  const value = useMemo<MemoryStoreValue>(
    () => ({ memories, add, addMany, remove, clear }),
    [memories, add, addMany, remove, clear],
  );

  return <MemoryCtx.Provider value={value}>{children}</MemoryCtx.Provider>;
}

export function useMemoryStore() {
  const ctx = useContext(MemoryCtx);
  if (!ctx) throw new Error("useMemoryStore must be used inside MemoryStoreProvider");
  return ctx;
}
