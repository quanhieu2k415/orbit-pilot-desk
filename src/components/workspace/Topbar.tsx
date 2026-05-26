import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { CommandPalette } from "./CommandPalette";
import { mock } from "@/lib/mock";
import { useWeather } from "@/hooks/useWeather";

export function Topbar({ onToggleRight }: { onToggleRight?: () => void }) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const weather = useWeather();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border bg-background px-4">
      <div className="flex flex-1 items-center gap-3">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group flex h-9 w-full max-w-[360px] items-center gap-2 rounded-full border border-border bg-card px-4 text-left text-sm text-muted-foreground transition focus:outline-none focus:ring-2 focus:ring-violet/40 hover:border-border-strong hover:bg-card-hover"
        >
          <Search className="h-3.5 w-3.5 text-tertiary" />
          <span className="font-mono text-[11px] text-tertiary">⌘K</span>
          <span className="truncate">Hỏi hoặc ra lệnh...</span>
        </button>
      </div>

      <div className="hidden flex-1 justify-center text-center text-[13px] text-muted-foreground md:flex">
        Chào {mock.user.name} · {mock.greeting_time} · {mock.greeting_date}
      </div>

      <div className="flex flex-1 items-center justify-end gap-3">
        <div
          className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[12px] text-muted-foreground"
          title={
            weather.updatedAt
              ? `${weather.label} · cập nhật ${new Date(weather.updatedAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`
              : "Đang tải thời tiết..."
          }
        >
          <span>{weather.icon}</span>
          <span className="font-mono tabular-nums">
            {weather.temp_c !== null ? `${weather.temp_c}°C` : "--°"}
          </span>
        </div>
        {onToggleRight && (
          <button
            type="button"
            onClick={onToggleRight}
            className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[12px] text-foreground xl:hidden"
          >
            <span className="h-2 w-2 rounded-full bg-emerald" />
            <span className="font-mono tabular-nums">{mock.recovery_score}</span>
          </button>
        )}
        <div className="grid h-8 w-8 place-items-center rounded-full border border-border bg-card text-[13px] font-medium text-foreground">
          {mock.user.name[0]}
        </div>
      </div>

      <CommandPalette open={open} onOpenChange={setOpen} ref={inputRef} />
    </header>
  );
}
