/**
 * TTS context — single source of truth for the speech-synthesis toggle.
 *
 * Provided once at the Workspace root so the Topbar toggle and the ChatPane
 * auto-read effect share state.
 */
import { createContext, useContext, type Context, type ReactNode } from "react";
import { useSpeechSynthesis, type UseSpeechSynthesisResult } from "@/hooks/useSpeechSynthesis";

// Pin on globalThis under HMR only — see chat-store.tsx for full rationale.
const __TTS_CTX_KEY = "__buddy_tts_ctx__";
const __tg = globalThis as unknown as {
  [__TTS_CTX_KEY]?: Context<UseSpeechSynthesisResult | null>;
};
const TtsCtx: Context<UseSpeechSynthesisResult | null> = import.meta.hot
  ? (__tg[__TTS_CTX_KEY] ??
    (__tg[__TTS_CTX_KEY] = createContext<UseSpeechSynthesisResult | null>(null)))
  : createContext<UseSpeechSynthesisResult | null>(null);

export function TtsProvider({ children }: { children: ReactNode }) {
  const tts = useSpeechSynthesis("vi-VN");
  return <TtsCtx.Provider value={tts}>{children}</TtsCtx.Provider>;
}

export function useTts(): UseSpeechSynthesisResult {
  const ctx = useContext(TtsCtx);
  if (!ctx) throw new Error("useTts must be used inside TtsProvider");
  return ctx;
}
