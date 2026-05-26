import { ChevronDown } from "lucide-react";
import { mock } from "@/lib/mock";
import { cn } from "@/lib/utils";

export function ScheduleList() {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
          Lịch hôm nay
        </span>
        <ChevronDown className="h-3 w-3 text-tertiary" />
      </div>

      <ul className="flex flex-col">
        {mock.schedule.map((item) => {
          const isCurrent = item.status === "current";
          const isPast = item.status === "past";
          return (
            <li
              key={item.start}
              className={cn(
                "flex h-8 items-center gap-3 rounded-md px-1 text-[13px] transition",
                isCurrent && "bg-card-hover/60",
              )}
            >
              <time
                dateTime={item.start}
                className="w-10 shrink-0 font-mono tabular-nums text-[11px] text-muted-foreground"
              >
                {item.start}
              </time>
              <span
                className={cn("h-2 w-2 shrink-0 rounded-full", isCurrent && "bp-pulse")}
                style={{ background: item.color }}
                aria-hidden
              />
              <span
                className={cn(
                  "flex-1 truncate text-foreground",
                  isPast && "text-tertiary line-through opacity-60",
                )}
              >
                {item.title}
              </span>
            </li>
          );
        })}
      </ul>

      <div className="px-1 pt-1 text-[11px] text-tertiary">{mock.schedule_footer}</div>
    </div>
  );
}
