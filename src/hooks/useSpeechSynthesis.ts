/**
 * useSpeechSynthesis — TTS via window.speechSynthesis with persisted toggle.
 *
 * Persists the user's enabled state in localStorage under `bevel.tts.enabled`.
 * Picks a Vietnamese voice when available, falls back to default. Voices are
 * loaded asynchronously by the browser, so we listen to `voiceschanged`.
 */
import { useCallback, useEffect, useRef, useState } from "react";

const LS_KEY = "bevel.tts.enabled";
const VOICE_KEY = "bevel.tts.voice-uri";

function readEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(LS_KEY) === "1";
  } catch {
    return false;
  }
}

function readVoiceURI(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(VOICE_KEY);
  } catch {
    return null;
  }
}

/** Filter to languages the user is likely to hear: Vietnamese + English. */
function isUsableVoice(v: SpeechSynthesisVoice): boolean {
  const l = v.lang.toLowerCase();
  return l.startsWith("vi") || l.startsWith("en");
}

function pickVoice(
  voices: SpeechSynthesisVoice[],
  preferredLang: string,
  selectedURI: string | null,
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  if (selectedURI) {
    const chosen = voices.find((v) => v.voiceURI === selectedURI);
    if (chosen) return chosen;
  }
  const exact = voices.find((v) => v.lang === preferredLang);
  if (exact) return exact;
  const langPrefix = preferredLang.split("-")[0];
  const partial = voices.find((v) => v.lang.startsWith(langPrefix));
  if (partial) return partial;
  return voices.find((v) => v.default) ?? voices[0];
}

export interface UseSpeechSynthesisResult {
  isSupported: boolean;
  enabled: boolean;
  isSpeaking: boolean;
  toggle: () => void;
  setEnabled: (v: boolean) => void;
  speak: (text: string) => void;
  cancel: () => void;
  /** vi + en voices available on this device, sorted vi-first. */
  voices: SpeechSynthesisVoice[];
  /** Currently selected voice URI (null = auto-pick by lang). */
  selectedVoiceURI: string | null;
  setSelectedVoiceURI: (uri: string | null) => void;
  /** Speak a short sample to preview the current selection. */
  previewVoice: () => void;
}

export function useSpeechSynthesis(preferredLang = "vi-VN"): UseSpeechSynthesisResult {
  // Defer the capability check to post-mount so the first render is
  // hydration-stable (server and client both see false).
  const [isSupported, setIsSupported] = useState(false);

  const [enabled, setEnabledState] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURIState] = useState<string | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);

  // Hydrate once on client.
  useEffect(() => {
    setIsSupported(
      typeof window !== "undefined" &&
        "speechSynthesis" in window &&
        "SpeechSynthesisUtterance" in window,
    );
    setEnabledState(readEnabled());
    setSelectedVoiceURIState(readVoiceURI());
  }, []);

  // Maintain voice list. Browsers load voices async, so we listen for the
  // `voiceschanged` event AND poll once synchronously (Chrome dispatches it
  // before the listener attaches on first paint).
  useEffect(() => {
    if (!isSupported) return;
    const synth = window.speechSynthesis;
    const sync = () => {
      const all = synth.getVoices();
      const usable = all.filter(isUsableVoice).sort((a, b) => {
        const aVi = a.lang.toLowerCase().startsWith("vi") ? 0 : 1;
        const bVi = b.lang.toLowerCase().startsWith("vi") ? 0 : 1;
        if (aVi !== bVi) return aVi - bVi;
        return a.name.localeCompare(b.name);
      });
      voicesRef.current = usable;
      setVoices(usable);
    };
    sync();
    synth.addEventListener("voiceschanged", sync);
    return () => {
      synth.removeEventListener("voiceschanged", sync);
    };
  }, [isSupported]);

  const setSelectedVoiceURI = useCallback((uri: string | null) => {
    setSelectedVoiceURIState(uri);
    try {
      if (uri) window.localStorage.setItem(VOICE_KEY, uri);
      else window.localStorage.removeItem(VOICE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const setEnabled = useCallback(
    (v: boolean) => {
      setEnabledState(v);
      try {
        window.localStorage.setItem(LS_KEY, v ? "1" : "0");
      } catch {
        /* ignore */
      }
      if (!v && isSupported) {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
      }
    },
    [isSupported],
  );

  const toggle = useCallback(() => {
    setEnabled(!enabled);
  }, [enabled, setEnabled]);

  const cancel = useCallback(() => {
    if (!isSupported) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, [isSupported]);

  const speak = useCallback(
    (text: string) => {
      if (!isSupported) return;
      const trimmed = text.trim();
      if (!trimmed) return;
      const synth = window.speechSynthesis;
      synth.cancel(); // never queue multiple replies
      const utter = new SpeechSynthesisUtterance(trimmed);
      const voice = pickVoice(voicesRef.current, preferredLang, selectedVoiceURI);
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang;
      } else {
        utter.lang = preferredLang;
      }
      utter.rate = 1;
      utter.pitch = 1;
      utter.onstart = () => setIsSpeaking(true);
      utter.onend = () => setIsSpeaking(false);
      utter.onerror = () => setIsSpeaking(false);
      synth.speak(utter);
    },
    [isSupported, preferredLang, selectedVoiceURI],
  );

  const previewVoice = useCallback(() => {
    if (!isSupported) return;
    const v = pickVoice(voicesRef.current, preferredLang, selectedVoiceURI);
    const isVi = !v || v.lang.toLowerCase().startsWith("vi");
    const sample = isVi ? "Xin chào, đây là giọng đọc mới." : "Hi, this is your new voice.";
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(sample);
    if (v) {
      utter.voice = v;
      utter.lang = v.lang;
    } else {
      utter.lang = preferredLang;
    }
    utter.onstart = () => setIsSpeaking(true);
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    synth.speak(utter);
  }, [isSupported, preferredLang, selectedVoiceURI]);

  return {
    isSupported,
    enabled,
    isSpeaking,
    toggle,
    setEnabled,
    speak,
    cancel,
    voices,
    selectedVoiceURI,
    setSelectedVoiceURI,
    previewVoice,
  };
}
