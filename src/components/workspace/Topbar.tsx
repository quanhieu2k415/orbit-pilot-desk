import { useEffect, useRef, useState } from "react";
import { Search, Menu, Volume2, VolumeX } from "lucide-react";
import { CommandPalette } from "./CommandPalette";
import { useLiveData } from "@/lib/live";
import { useWeather } from "@/hooks/useWeather";
import { useTts } from "@/lib/tts-context";
import { cn } from "@/lib/utils";

const UNIT_KEY = "buddy.weather.unit.v1";

export function Topbar({
  onToggleRight,
  onToggleLeft,
}: {
  onToggleRight?: () => void;
  onToggleLeft?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const weather = useWeather();
  const data = useLiveData();
  const tts = useTts();
  const [unit, setUnit] = useState<"C" | "F">("C");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(UNIT_KEY);
      if (saved === "C" || saved === "F") setUnit(saved);
    } catch {
      /* ignore */
    }
  }, []);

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

  function toggleUnit() {
    setUnit((u) => {
      const next = u === "C" ? "F" : "C";
      try {
        window.localStorage.setItem(UNIT_KEY, next);
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  const tempDisplay =
    weather.temp_c === null
      ? "--°"
      : unit === "C"
        ? `${weather.temp_c}°C`
        : `${Math.round((weather.temp_c * 9) / 5 + 32)}°F`;

  // Show a subtle amber dot when react-query is mid-retry after a failure.
  // _error stays non-null between attempts; _loading flips during the request.
  const reconnecting = Boolean(data._loading && data._error);

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-background px-3 md:px-4">
      <div className="flex flex-1 items-center gap-2">
        {onToggleLeft && (
          <button
            onClick={onToggleLeft}
            aria-label="Mở sidebar"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-card hover:text-foreground md:h-9 md:w-9"
          >
            <Menu className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group flex h-11 w-full max-w-[360px] items-center gap-2 rounded-full border border-border bg-card px-4 text-left text-sm text-muted-foreground transition focus:outline-none focus:ring-2 focus:ring-violet/40 hover:border-border-strong hover:bg-card-hover md:h-9"
        >
          <Search className="h-3.5 w-3.5 text-tertiary" />
          <span className="font-mono text-[11px] text-tertiary">⌘K</span>
          <span className="truncate">Hỏi hoặc ra lệnh...</span>
        </button>
      </div>

      <div className="hidden flex-1 justify-center text-center text-[13px] text-muted-foreground lg:flex">
        Chào {data.user.name} · {data.greeting_time} · {data.greeting_date}
      </div>

      <div className="flex flex-1 items-center justify-end gap-2 md:gap-3">
        {reconnecting && (
          <span
            title="Đang kết nối lại backend..."
            className="flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-400"
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
            <span className="hidden sm:inline">Đang kết nối lại...</span>
          </span>
        )}
        {tts.isSupported && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={tts.toggle}
              aria-pressed={tts.enabled}
              title={
                tts.enabled
                  ? "Tự đọc trả lời: BẬT — bấm để tắt"
                  : "Tự đọc trả lời: TẮT — bấm để bật"
              }
              className={cn(
                "grid h-11 w-11 shrink-0 place-items-center rounded-full border border-border bg-card transition hover:bg-card-hover md:h-8 md:w-8",
                tts.enabled ? "text-violet" : "text-muted-foreground",
                tts.isSpeaking && "ring-2 ring-violet/40",
              )}
            >
              {tts.enabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
            </button>
            {tts.voices.length > 1 && (
              <>
                <select
                  value={tts.selectedVoiceURI ?? ""}
                  onChange={(e) => tts.setSelectedVoiceURI(e.target.value || null)}
                  aria-label="Chọn giọng đọc"
                  title="Chọn giọng đọc"
                  className="hidden h-8 max-w-[140px] truncate rounded-full border border-border bg-card px-2.5 text-[12px] text-muted-foreground transition hover:bg-card-hover hover:text-foreground focus:outline-none focus:ring-2 focus:ring-violet/40 md:block"
                >
                  <option value="">Auto (vi-VN)</option>
                  {tts.voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} · {v.lang}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={tts.previewVoice}
                  title="Nghe thử giọng đọc đang chọn"
                  className="hidden h-8 shrink-0 items-center rounded-full border border-border bg-card px-2 text-[11px] text-muted-foreground transition hover:bg-card-hover hover:text-foreground md:flex"
                >
                  Thử
                </button>
              </>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={toggleUnit}
          className="flex h-11 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-[12px] text-muted-foreground transition hover:bg-card-hover hover:text-foreground md:h-8"
          title={
            weather.updatedAt
              ? `${weather.label} · Thái Nguyên · cập nhật ${new Date(weather.updatedAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })} · Click để đổi °C/°F`
              : "Đang tải thời tiết..."
          }
        >
          <span>{weather.icon}</span>
          <span className="font-mono tabular-nums">{tempDisplay}</span>
        </button>
        {onToggleRight && (
          <button
            type="button"
            onClick={onToggleRight}
            className="flex h-11 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-[12px] text-foreground md:h-8 xl:hidden"
          >
            <span className="h-2 w-2 rounded-full bg-emerald" />
            <span className="font-mono tabular-nums">{data.recovery_score}</span>
          </button>
        )}
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border bg-card text-[13px] font-medium text-foreground">
          {data.user.name[0]}
        </div>
      </div>

      <CommandPalette open={open} onOpenChange={setOpen} ref={inputRef} />
    </header>
  );
}
