import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { useLiveData } from "@/lib/live";
import { cn } from "@/lib/utils";
import type { ScheduleItem } from "@/lib/mock";
import { EventEditDialog } from "./EventEditDialog";

export function ScheduleList() {
  const d = useLiveData();
  const [editTarget, setEditTarget] = useState<ScheduleItem | null>(null);
  const [open, setOpen] = useState(false);

  function openEdit(item: ScheduleItem) {
    setEditTarget(item);
    setOpen(true);
  }
  function openCreate() {
    setEditTarget(null);
    setOpen(true);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-tertiary">
          Lịch hôm nay
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={openCreate}
            className="rounded p-0.5 text-tertiary transition hover:bg-card-hover hover:text-foreground"
            aria-label="Thêm event"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <ChevronDown className="h-3 w-3 text-tertiary" />
        </div>
      </div>

      <ul className="flex flex-col">
        {d.schedule.map((item, i) => {
          const isCurrent = item.status === "current";
          const isPast = item.status === "past";
          const canEdit = !!item.event_id;
          return (
            <li
              key={`${item.event_id ?? "noid"}-${item.start}-${i}`}
              className={cn(
                "flex h-8 items-center gap-3 rounded-md px-1 text-[13px] transition",
                isCurrent && "bg-card-hover/60",
                canEdit && "cursor-pointer hover:bg-card-hover/80",
              )}
              onClick={canEdit ? () => openEdit(item) : undefined}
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

      <div className="px-1 pt-1 text-[11px] text-tertiary">{d.schedule_footer}</div>

      <EventEditDialog open={open} onOpenChange={setOpen} event={editTarget} />
    </div>
  );
}
