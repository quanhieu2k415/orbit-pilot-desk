import { useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import "highlight.js/styles/github-dark.css";
import { Copy, RotateCw, ThumbsUp, ThumbsDown, Check, Search } from "lucide-react";
import type { ChatMessage, ReadToolBreadcrumb } from "@/lib/mock";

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
      readBreadcrumbs={message.readBreadcrumbs}
      onRegenerate={isLastAssistant ? onRegenerate : undefined}
    />
  );
}

function ReadBreadcrumbs({ items }: { items: ReadToolBreadcrumb[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="mb-1.5 flex flex-col gap-0.5" aria-label="Tool đã chạy">
      {items.map((b, i) => (
        <li
          key={`${b.tool}-${i}-${b.summary}`}
          className="flex items-center gap-1.5 font-mono text-[10.5px] leading-[1.5] text-tertiary"
        >
          <Search size={11} aria-hidden="true" className="shrink-0 opacity-70" />
          <span className="text-tertiary/90">{b.tool}:</span>
          <span className="truncate text-muted-foreground">{b.summary}</span>
        </li>
      ))}
    </ul>
  );
}

function CodeBlock({ children, className }: { children?: ReactNode; className?: string }) {
  const [copied, setCopied] = useState(false);
  // Extract plain text out of the children tree for copy
  const text = extractText(children);
  const lang = (className?.match(/language-([\w-]+)/)?.[1] ?? "").toLowerCase();

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="group/code relative my-3 overflow-hidden rounded-lg border border-border bg-[#0d1117]">
      <div className="flex items-center justify-between border-b border-border/70 px-3 py-1.5 text-[11px] text-tertiary">
        <span className="font-mono uppercase">{lang || "code"}</span>
        <button
          onClick={copy}
          aria-label={copied ? "Đã copy" : "Copy code"}
          className="flex items-center gap-1 rounded px-1.5 py-0.5 transition hover:bg-card hover:text-foreground"
        >
          {copied ? <Check className="h-3 w-3 text-emerald" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? "Đã copy" : "Copy"}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-[12.5px] leading-[1.55]">
        <code className={className}>{children}</code>
      </pre>
    </div>
  );
}

function extractText(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (typeof node === "object" && "props" in node) {
    const props = (node as { props?: { children?: ReactNode } }).props;
    return extractText(props?.children);
  }
  return "";
}

function AiMessage({
  content,
  streaming,
  readBreadcrumbs,
  onRegenerate,
}: {
  content: string;
  streaming: boolean;
  readBreadcrumbs?: ReadToolBreadcrumb[];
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
        {readBreadcrumbs && readBreadcrumbs.length > 0 && (
          <ReadBreadcrumbs items={readBreadcrumbs} />
        )}
        <div className="bp-md text-[14px] leading-[1.65] text-foreground">
          {isEmpty ? (
            <span className="inline-flex gap-1">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-tertiary" />
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-tertiary [animation-delay:120ms]" />
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-tertiary [animation-delay:240ms]" />
            </span>
          ) : (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[[rehypeHighlight, { detect: true, ignoreMissing: true }]]}
              components={{
                pre: ({ children }) => <>{children}</>,
                code: ({ className, children, ...rest }) => {
                  const isBlock =
                    /language-/.test(className ?? "") || String(children).includes("\n");
                  if (isBlock) return <CodeBlock className={className}>{children}</CodeBlock>;
                  return (
                    <code
                      className="rounded bg-card px-1 py-0.5 font-mono text-[12.5px] text-foreground"
                      {...rest}
                    >
                      {children}
                    </code>
                  );
                },
              }}
            >
              {content}
            </ReactMarkdown>
          )}
        </div>

        {!streaming && content.length > 0 && (
          <div className="mt-2 flex items-center gap-1 text-tertiary opacity-0 transition-opacity group-hover:opacity-100">
            <ActionBtn
              icon={
                copied ? <Check className="h-3 w-3 text-emerald" /> : <Copy className="h-3 w-3" />
              }
              label={copied ? "Đã copy" : "Copy"}
              onClick={copy}
            />
            {onRegenerate && (
              <ActionBtn
                icon={<RotateCw className="h-3 w-3" />}
                label="Tạo lại"
                onClick={onRegenerate}
              />
            )}
            <ActionBtn
              icon={<ThumbsUp className={`h-3 w-3 ${feedback === "up" ? "text-emerald" : ""}`} />}
              label="Tốt"
              onClick={() => setFeedback(feedback === "up" ? null : "up")}
            />
            <ActionBtn
              icon={
                <ThumbsDown
                  className={`h-3 w-3 ${feedback === "down" ? "text-destructive" : ""}`}
                />
              }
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
