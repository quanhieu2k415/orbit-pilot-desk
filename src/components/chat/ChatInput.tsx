import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { ArrowUp, Mic, MicOff, Paperclip, Square } from "lucide-react";
import { useSpeechRecognition, type SpeechErrorCode } from "@/hooks/useSpeechRecognition";
import { cn } from "@/lib/utils";

export interface ChatInputHandle {
  focus: () => void;
}

interface Props {
  onSend: (text: string) => void;
  onStop?: () => void;
  disabled?: boolean;
  isStreaming?: boolean;
}

function errorMessage(code: SpeechErrorCode): string {
  switch (code) {
    case "not-allowed":
      return "Trình duyệt chưa cấp quyền microphone. Cho phép trong cài đặt rồi thử lại.";
    case "audio-capture":
      return "Không tìm thấy microphone. Kiểm tra thiết bị audio.";
    case "network":
      return "Lỗi mạng khi nhận diện giọng nói.";
    case "not-supported":
      return "Trình duyệt không hỗ trợ Web Speech API (thử Chrome hoặc Safari).";
    default:
      return "Nhận diện giọng nói gặp lỗi.";
  }
}

export const ChatInput = forwardRef<ChatInputHandle, Props>(function ChatInput(
  { onSend, onStop, disabled = false, isStreaming = false },
  ref,
) {
  const [value, setValue] = useState("");
  const taRef = useRef<HTMLTextAreaElement>(null);
  const valueBeforeVoiceRef = useRef<string>("");

  const speech = useSpeechRecognition({ lang: "vi-VN", interimResults: true });

  useImperativeHandle(ref, () => ({
    focus: () => taRef.current?.focus(),
  }));

  // Resize textarea when value mutates programmatically (e.g. voice input).
  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 144) + "px";
  }, [value]);

  // Mirror live transcript into the textarea while listening, preserving
  // whatever the user had typed before they hit the mic.
  useEffect(() => {
    if (!speech.isListening) return;
    const base = valueBeforeVoiceRef.current;
    const joiner = base && !base.endsWith(" ") ? " " : "";
    setValue(speech.transcript ? base + joiner + speech.transcript : base);
  }, [speech.isListening, speech.transcript]);

  // When listening stops, freeze the final transcript and reset the hook so the
  // next mic press starts clean. The textarea already holds the merged value.
  useEffect(() => {
    if (speech.isListening) return;
    if (speech.transcript) {
      speech.reset();
    }
    // We intentionally only watch isListening — running on transcript change
    // would clobber the live merge above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speech.isListening]);

  function submit() {
    const t = value.trim();
    if (!t || disabled) return;
    if (speech.isListening) speech.stop();
    onSend(t);
    setValue("");
    valueBeforeVoiceRef.current = "";
    if (taRef.current) taRef.current.style.height = "auto";
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      submit();
    }
    if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      submit();
    }
  }

  function toggleMic() {
    if (!speech.isSupported) return;
    if (speech.isListening) {
      speech.stop();
    } else {
      valueBeforeVoiceRef.current = value;
      speech.start();
    }
  }

  const micDisabled = !speech.isSupported || (disabled && !isStreaming);
  const micTitle = !speech.isSupported
    ? "Trình duyệt không hỗ trợ giọng nói (dùng Chrome/Safari)"
    : speech.isListening
      ? "Đang nghe — bấm để dừng"
      : "Bấm để nói (vi-VN)";

  return (
    <div className="border-t border-border bg-background px-4 pb-4 pt-3 md:px-6 md:pb-5">
      <div className="mx-auto max-w-[720px]">
        <div
          className={cn(
            "flex items-end gap-2 rounded-2xl border border-border bg-card px-3 py-2.5 transition focus-within:border-violet/60 focus-within:ring-2 focus-within:ring-violet/20",
            speech.isListening && "border-rose-500/50 ring-2 ring-rose-500/15",
          )}
        >
          <button
            type="button"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-tertiary hover:bg-card-hover hover:text-foreground md:h-8 md:w-8"
            aria-label="Đính kèm"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleMic}
            disabled={micDisabled}
            title={micTitle}
            aria-label={speech.isListening ? "Dừng ghi âm" : "Bắt đầu nói"}
            aria-pressed={speech.isListening}
            className={cn(
              "relative grid h-11 w-11 shrink-0 place-items-center rounded-lg transition md:h-8 md:w-8",
              speech.isListening
                ? "bg-rose-500/15 text-rose-400 hover:bg-rose-500/20"
                : "text-tertiary hover:bg-card-hover hover:text-foreground",
              micDisabled && "cursor-not-allowed opacity-40 hover:bg-transparent",
            )}
          >
            {speech.isListening ? (
              <>
                <Mic className="h-4 w-4" />
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 animate-ping rounded-lg bg-rose-500/25"
                />
              </>
            ) : speech.isSupported ? (
              <Mic className="h-4 w-4" />
            ) : (
              <MicOff className="h-4 w-4" />
            )}
          </button>

          <textarea
            ref={taRef}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              e.currentTarget.style.height = "auto";
              e.currentTarget.style.height = Math.min(e.currentTarget.scrollHeight, 144) + "px";
            }}
            onKeyDown={onKey}
            rows={1}
            placeholder={
              speech.isListening ? "Đang nghe..." : isStreaming ? "Đang trả lời..." : "Hỏi gì đó..."
            }
            disabled={disabled && !isStreaming}
            className="max-h-36 min-h-[24px] flex-1 resize-none bg-transparent py-1 text-[16px] text-foreground placeholder:text-tertiary focus:outline-none disabled:opacity-60 md:text-[14px]"
          />

          {isStreaming ? (
            <button
              type="button"
              onClick={onStop}
              className="flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card-hover px-2.5 text-[12px] font-medium text-foreground transition hover:bg-card md:h-8"
              aria-label="Dừng"
            >
              <Square className="h-3 w-3 fill-current" />
              <span>Dừng</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={!value.trim() || disabled}
              className="flex h-11 shrink-0 items-center gap-1.5 rounded-lg bg-violet px-2.5 text-[12px] font-medium text-background transition disabled:opacity-40 md:h-8"
              aria-label="Gửi"
            >
              <ArrowUp className="h-3.5 w-3.5" />
              <span className="font-mono">⌘↵</span>
            </button>
          )}
        </div>

        {speech.error ? (
          <div role="alert" className="mt-1.5 px-1 text-[10px] text-rose-400">
            {errorMessage(speech.error)}
          </div>
        ) : (
          <div className="mt-1.5 px-1 text-[10px] text-tertiary">
            {speech.isListening
              ? "Đang nghe — bấm mic lần nữa để dừng."
              : "Buddy Pilot có thể mắc lỗi. Kiểm tra thông tin quan trọng."}
          </div>
        )}
      </div>
    </div>
  );
});
