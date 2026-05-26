import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Copy, RotateCw, ThumbsUp, ThumbsDown, Check } from "lucide-react";
import type { ChatMessage } from "@/lib/mock";

interface Props {
  message: ChatMessage;
  stream?: boolean;
  onRegenerate?: () => void;
  isLastAssistant?: boolean;
}

export function Message({ message, stream = false, onRegenerate, isLastAssistant = false }: Props) {
  if (message.role === "user") {
    return (
      <div className="bp-fade-up flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#1F1F1F] px-4 py-3 text-[14px] leading-[1.6] text-foreground md:max-w-[70%]">
          {message.content}
        </div>
      </div>
    );
  }
  return (
    <AiMessage
      content={message.content}
      streaming={stream}
      onRegenerate={isLastAssistant ? onRegenerate : undefined}
    />
  );
}

function AiMessage({
  content,
  streaming,
  onRegenerate,
}: {
  content: string;
  streaming: boolean;
  onRegenerate?: () => void;
}) {
  const isEmpty = streaming && content.length === 0;
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<"up" | "down" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="bp-fade-up group flex gap-3">
      <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-violet" aria-hidden />
      <div className="flex-1 min-w-0">
        <div className="bp-md text-[14px] leading-[1.65] text-foreground">
          {isEmpty ? (
            <span className="inline-flex gap-1">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-tertiary" />
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-tertiary [animation-delay:120ms]" />
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-tertiary [animation-delay:240ms]" />
            </span>
          ) : (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
          )}
        </div>

        {!streaming && content.length > 0 && (
          <div className="mt-2 flex items-center gap-1 text-tertiary opacity-0 transition-opacity group-hover:opacity-100">
            <ActionBtn
              icon={copied ? <Check className="h-3 w-3 text-emerald" /> : <Copy className="h-3 w-3" />}
              label={copied ? "Đã copy" : "Copy"}
              onClick={copy}
            />
            {onRegenerate && (
              <ActionBtn icon={<RotateCw className="h-3 w-3" />} label="Tạo lại" onClick={onRegenerate} />
            )}
            <ActionBtn
              icon={<ThumbsUp className={`h-3 w-3 ${feedback === "up" ? "text-emerald" : ""}`} />}
              label="Tốt"
              onClick={() => setFeedback(feedback === "up" ? null : "up")}
            />
            <ActionBtn
              icon={<ThumbsDown className={`h-3 w-3 ${feedback === "down" ? "text-destructive" : ""}`} />}
              label="Tệ"
              onClick={() => setFeedback(feedback === "down" ? null : "down")}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function ActionBtn({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] text-tertiary transition hover:bg-card hover:text-foreground"
      aria-label={label}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
