import ReactMarkdown from "react-markdown";
import { Copy, RotateCw, ThumbsUp, ThumbsDown } from "lucide-react";
import type { ChatMessage } from "@/lib/mock";

interface Props {
  message: ChatMessage;
  stream?: boolean;
}

export function Message({ message, stream = false }: Props) {
  if (message.role === "user") {
    return (
      <div className="bp-fade-up flex justify-end">
        <div className="max-w-[70%] rounded-2xl rounded-tr-sm bg-[#1F1F1F] px-4 py-3 text-[14px] leading-[1.6] text-foreground">
          {message.content}
        </div>
      </div>
    );
  }
  return <AiMessage content={message.content} streaming={stream} />;
}

function AiMessage({ content, streaming }: { content: string; streaming: boolean }) {
  const isEmpty = streaming && content.length === 0;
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
            <ReactMarkdown>{content}</ReactMarkdown>
          )}
        </div>

        {!streaming && (
          <div className="mt-2 flex items-center gap-1 text-tertiary opacity-0 transition-opacity group-hover:opacity-100">
            <ActionBtn icon={<Copy className="h-3 w-3" />} label="Copy" />
            <ActionBtn icon={<RotateCw className="h-3 w-3" />} label="Regenerate" />
            <ActionBtn icon={<ThumbsUp className="h-3 w-3" />} label="Tốt" />
            <ActionBtn icon={<ThumbsDown className="h-3 w-3" />} label="Tệ" />
          </div>
        )}
      </div>
    </div>
  );
}

function ActionBtn({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <button
      className="flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] text-tertiary transition hover:bg-card hover:text-foreground"
      aria-label={label}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
