/**
 * useSpeechRecognition — Web Speech API wrapper for voice → text input.
 *
 * Works in Chromium-based browsers and Safari (desktop + iOS). Firefox does
 * NOT implement webkitSpeechRecognition as of 2026 — `isSupported` will be
 * false there and the UI should fall back gracefully.
 *
 * Defaults to Vietnamese (`vi-VN`). Pass `lang: "en-US"` to override.
 */
import { useCallback, useEffect, useRef, useState } from "react";

// --- Minimal Web Speech API types -------------------------------------------
// TS DOM lib doesn't ship these (still a draft spec), so declare just enough.

interface SpeechRecognitionAlternative {
  readonly transcript: string;
  readonly confidence: number;
}

interface SpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  readonly error:
    | "no-speech"
    | "aborted"
    | "audio-capture"
    | "network"
    | "not-allowed"
    | "service-not-allowed"
    | "bad-grammar"
    | "language-not-supported";
  readonly message: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((this: SpeechRecognitionInstance, ev: SpeechRecognitionEvent) => void) | null;
  onerror: ((this: SpeechRecognitionInstance, ev: SpeechRecognitionErrorEvent) => void) | null;
  onend: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  onstart: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
}

interface SpeechRecognitionCtor {
  new (): SpeechRecognitionInstance;
}

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
}

function getCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as WindowWithSpeech;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type SpeechErrorCode =
  | "not-supported"
  | "not-allowed"
  | "audio-capture"
  | "network"
  | "no-speech"
  | "aborted"
  | "unknown";

export interface UseSpeechRecognitionOptions {
  lang?: string;
  /** When true (default), emit interim results during speech. */
  interimResults?: boolean;
  /** When true, keep listening until `stop()`. Default false (one utterance). */
  continuous?: boolean;
}

export interface UseSpeechRecognitionResult {
  isSupported: boolean;
  isListening: boolean;
  /** Finalized + interim transcript concatenated, live-updated. */
  transcript: string;
  /** Just the interim (not-yet-final) portion. */
  interimTranscript: string;
  error: SpeechErrorCode | null;
  start: () => void;
  stop: () => void;
  reset: () => void;
}

export function useSpeechRecognition(
  opts: UseSpeechRecognitionOptions = {},
): UseSpeechRecognitionResult {
  const { lang = "vi-VN", interimResults = true, continuous = false } = opts;

  // Defer capability detection to post-mount so the first render is
  // hydration-stable (server and client both see unsupported).
  const ctorRef = useRef<SpeechRecognitionCtor | null>(null);
  const [isSupported, setIsSupported] = useState(false);
  useEffect(() => {
    const ctor = getCtor();
    ctorRef.current = ctor;
    setIsSupported(ctor !== null);
  }, []);

  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const finalRef = useRef<string>("");

  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState<SpeechErrorCode | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      recRef.current?.abort();
      recRef.current = null;
    };
  }, []);

  const start = useCallback(() => {
    if (!isSupported || !ctorRef.current) {
      setError("not-supported");
      return;
    }
    if (recRef.current) {
      // Already running — ignore.
      return;
    }
    setError(null);
    finalRef.current = "";
    setTranscript("");
    setInterimTranscript("");

    const rec = new ctorRef.current();
    rec.lang = lang;
    rec.interimResults = interimResults;
    rec.continuous = continuous;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      setIsListening(true);
    };

    rec.onresult = (ev) => {
      let interim = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        const chunk = res[0].transcript;
        if (res.isFinal) {
          finalRef.current += chunk;
        } else {
          interim += chunk;
        }
      }
      setInterimTranscript(interim);
      setTranscript((finalRef.current + interim).trimStart());
    };

    rec.onerror = (ev) => {
      const code: SpeechErrorCode =
        ev.error === "not-allowed" || ev.error === "service-not-allowed"
          ? "not-allowed"
          : ev.error === "audio-capture"
            ? "audio-capture"
            : ev.error === "network"
              ? "network"
              : ev.error === "no-speech"
                ? "no-speech"
                : ev.error === "aborted"
                  ? "aborted"
                  : "unknown";
      // "aborted" and "no-speech" happen normally — don't surface as an error.
      if (code !== "aborted" && code !== "no-speech") {
        setError(code);
      }
    };

    rec.onend = () => {
      setIsListening(false);
      recRef.current = null;
      setInterimTranscript("");
      // Finalize transcript with whatever ref holds.
      setTranscript(finalRef.current.trimStart());
    };

    recRef.current = rec;
    try {
      rec.start();
    } catch {
      // start() throws if called twice in quick succession — recover quietly.
      setError("unknown");
      recRef.current = null;
      setIsListening(false);
    }
  }, [continuous, interimResults, isSupported, lang]);

  const stop = useCallback(() => {
    const rec = recRef.current;
    if (!rec) return;
    try {
      rec.stop();
    } catch {
      /* already stopped */
    }
  }, []);

  const reset = useCallback(() => {
    finalRef.current = "";
    setTranscript("");
    setInterimTranscript("");
    setError(null);
  }, []);

  return {
    isSupported,
    isListening,
    transcript,
    interimTranscript,
    error,
    start,
    stop,
    reset,
  };
}
