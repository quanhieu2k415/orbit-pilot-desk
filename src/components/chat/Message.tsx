import ReactMarkdown from "react-markdown";
import { Copy, RotateCw, ThumbsUp, ThumbsDown } from "lucide-react";
import { useStreamText } from "@/hooks/useStreamText";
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
  return <AiMessage content={message.content} stream={stream} />;
}

function AiMessage({ content, stream }: { content: string; stream: boolean }) {
  const { text, done } = useStreamText(content, stream ? 25 : 0);
  const shown = stream ? text : content;

  return (
    <div className="bp-fade-up group flex gap-3">
      <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-violet" aria-hidden />
      <div className="flex-1 min-w-0">
        <div className="prose prose-invert max-w-none text-[14px] leading-[1.65] text-foreground prose-p:my-2 prose-ul:my-2 prose-ol:my-2 prose-li:my-1 prose-strong:text-foreground prose-strong:font-semibold prose-code:rounded prose-code:bg-card prose-code:px-1 prose-code:py-0.5 prose-code:text-[12px] prose-code:before:content-none prose-code:after:content-none">
          <ReactMarkdown>{shown}</ReactMarkdown>
        </div>
        {(!stream || done) && (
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
