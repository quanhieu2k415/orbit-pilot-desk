import { useState, KeyboardEvent } from "react";
import { ArrowUp, Paperclip } from "lucide-react";

export function ChatInput({ onSend, disabled = false }: { onSend: (text: string) => void; disabled?: boolean }) {
  const [value, setValue] = useState("");

  function submit() {
    const t = value.trim();
    if (!t || disabled) return;
    onSend(t);
    setValue("");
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

  return (
    <div className="border-t border-border bg-background px-6 pb-5 pt-3">
      <div className="mx-auto max-w-[720px]">
        <div className="flex items-end gap-2 rounded-2xl border border-border bg-card px-3 py-2.5 transition focus-within:border-violet/60 focus-within:ring-2 focus-within:ring-violet/20">
          <button
            type="button"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-tertiary hover:bg-card-hover hover:text-foreground"
            aria-label="Đính kèm"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          <textarea
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              e.currentTarget.style.height = "auto";
              e.currentTarget.style.height = Math.min(e.currentTarget.scrollHeight, 144) + "px";
            }}
            onKeyDown={onKey}
            rows={1}
            placeholder={disabled ? "Đang trả lời..." : "Hỏi gì đó..."}
            disabled={disabled}
            className="max-h-36 min-h-[24px] flex-1 resize-none bg-transparent py-1 text-[14px] text-foreground placeholder:text-tertiary focus:outline-none disabled:opacity-60"
          />

          <button
            type="button"
            onClick={submit}
            disabled={!value.trim() || disabled}
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-violet px-2.5 text-[12px] font-medium text-background transition disabled:opacity-40"
            aria-label="Gửi"
          >
            <ArrowUp className="h-3.5 w-3.5" />
            <span className="font-mono">⌘↵</span>
          </button>
        </div>
        <div className="mt-1.5 px-1 text-[10px] text-tertiary">
          Bevel-Pilot có thể mắc lỗi. Kiểm tra thông tin quan trọng.
        </div>
      </div>
    </div>
  );
}
