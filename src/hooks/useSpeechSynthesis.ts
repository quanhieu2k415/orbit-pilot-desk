/**
 * useSpeechSynthesis — TTS via window.speechSynthesis with persisted toggle.
 *
 * Persists the user's enabled state in localStorage under `buddy.tts.enabled`.
 * Picks a Vietnamese voice when available, falls back to default. Voices are
 * loaded asynchronously by the browser, so we listen to `voiceschanged`.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { BACKEND_URL } from "@/lib/api";

const LS_KEY = "buddy.tts.enabled";
const VOICE_KEY = "buddy.tts.voice-uri";
const AZURE_PREFIX = "azure:";

/** A voice offered to the picker — either a browser voice or an Azure neural voice. */
export type VoiceItem = {
  voiceURI: string;
  name: string;
  lang: string;
  kind: "browser" | "azure";
};

/** Shape of one entry from `GET /api/tts/voices`. */
type AzureVoice = {
  short_name: string;
  display_name: string;
  gender: string;
};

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
  /** Azure neural voices first, then vi + en browser voices (sorted vi-first). */
  voices: VoiceItem[];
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
  const [voices, setVoices] = useState<VoiceItem[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURIState] = useState<string | null>(null);
  // voiceURI → real browser voice, used by pickVoice for playback lookup.
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  // Azure voices fetched once on mount; prepended to the picker list.
  const azureVoicesRef = useRef<VoiceItem[]>([]);
  // The currently-playing Azure audio element, so cancel() can stop it.
  const azureAudioRef = useRef<HTMLAudioElement | null>(null);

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

  // Rebuild the combined picker list: Azure voices first, then browser voices.
  const rebuildVoices = useCallback((browser: VoiceItem[]) => {
    setVoices([...azureVoicesRef.current, ...browser]);
  }, []);

  // Fetch Azure neural voices once on mount. Graceful: if the backend is not
  // configured the fetch fails and we simply omit them — never throw, and never
  // block the browser-voice logic.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/api/tts/voices`);
        if (!res.ok) return;
        const body: unknown = await res.json();
        const raw =
          typeof body === "object" && body !== null && "voices" in body
            ? (body as { voices?: unknown }).voices
            : undefined;
        if (!Array.isArray(raw)) return;
        const items: VoiceItem[] = raw
          .filter(
            (v): v is AzureVoice =>
              typeof v === "object" &&
              v !== null &&
              typeof (v as AzureVoice).short_name === "string" &&
              typeof (v as AzureVoice).display_name === "string",
          )
          .map((v) => ({
            voiceURI: `${AZURE_PREFIX}${v.short_name}`,
            name: `${v.display_name} (Azure)`,
            lang: "vi-VN",
            kind: "azure",
          }));
        if (cancelled || items.length === 0) return;
        azureVoicesRef.current = items;
        // Merge with whatever browser voices we already have.
        const browser: VoiceItem[] = voicesRef.current.map((v) => ({
          voiceURI: v.voiceURI,
          name: v.name,
          lang: v.lang,
          kind: "browser",
        }));
        rebuildVoices(browser);
      } catch {
        /* Azure not configured — omit silently. */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [rebuildVoices]);

  // Maintain browser voice list. Browsers load voices async, so we listen for
  // the `voiceschanged` event AND poll once synchronously (Chrome dispatches it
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
      const items: VoiceItem[] = usable.map((v) => ({
        voiceURI: v.voiceURI,
        name: v.name,
        lang: v.lang,
        kind: "browser",
      }));
      rebuildVoices(items);
    };
    sync();
    synth.addEventListener("voiceschanged", sync);
    return () => {
      synth.removeEventListener("voiceschanged", sync);
    };
  }, [isSupported, rebuildVoices]);

  const setSelectedVoiceURI = useCallback((uri: string | null) => {
    setSelectedVoiceURIState(uri);
    try {
      if (uri) window.localStorage.setItem(VOICE_KEY, uri);
      else window.localStorage.removeItem(VOICE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  // Stop any in-flight Azure audio playback and release the element.
  const stopAzureAudio = useCallback(() => {
    const audio = azureAudioRef.current;
    if (audio) {
      audio.pause();
      azureAudioRef.current = null;
    }
  }, []);

  const cancel = useCallback(() => {
    stopAzureAudio();
    if (isSupported) window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, [isSupported, stopAzureAudio]);

  const setEnabled = useCallback(
    (v: boolean) => {
      setEnabledState(v);
      try {
        window.localStorage.setItem(LS_KEY, v ? "1" : "0");
      } catch {
        /* ignore */
      }
      if (!v) cancel();
    },
    [cancel],
  );

  const toggle = useCallback(() => {
    setEnabled(!enabled);
  }, [enabled, setEnabled]);

  // Play `text` through the Azure backend. Works even when speechSynthesis is
  // unsupported — Audio playback has no such dependency.
  const playAzure = useCallback(
    (shortName: string, text: string) => {
      stopAzureAudio();
      if (isSupported) window.speechSynthesis.cancel();
      const url = `${BACKEND_URL}/api/tts?text=${encodeURIComponent(
        text.slice(0, 1000),
      )}&voice=${encodeURIComponent(shortName)}`;
      const audio = new Audio(url);
      azureAudioRef.current = audio;
      audio.onplay = () => setIsSpeaking(true);
      audio.onended = () => {
        if (azureAudioRef.current === audio) azureAudioRef.current = null;
        setIsSpeaking(false);
      };
      audio.onerror = () => {
        if (azureAudioRef.current === audio) azureAudioRef.current = null;
        setIsSpeaking(false);
      };
      void audio.play().catch(() => setIsSpeaking(false));
    },
    [isSupported, stopAzureAudio],
  );

  const speak = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      if (selectedVoiceURI?.startsWith(AZURE_PREFIX)) {
        playAzure(selectedVoiceURI.slice(AZURE_PREFIX.length), trimmed);
        return;
      }
      if (!isSupported) return;
      stopAzureAudio(); // a prior Azure clip must not keep playing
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
    [isSupported, preferredLang, selectedVoiceURI, playAzure, stopAzureAudio],
  );

  const previewVoice = useCallback(() => {
    if (selectedVoiceURI?.startsWith(AZURE_PREFIX)) {
      playAzure(selectedVoiceURI.slice(AZURE_PREFIX.length), "Xin chào, đây là giọng đọc mới.");
      return;
    }
    if (!isSupported) return;
    stopAzureAudio();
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
  }, [isSupported, preferredLang, selectedVoiceURI, playAzure, stopAzureAudio]);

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
