import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createCalendarEvent,
  deleteCalendarEvent,
  updateCalendarEvent,
  useCalendars,
} from "@/lib/api";
import type { ScheduleItem } from "@/lib/mock";

export interface EventEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event: ScheduleItem | null; // null = create mode
}

const DEFAULT_CALENDARS = ["cá nhân", "thể thao", "công việc", "lịch học"];

export function EventEditDialog({ open, onOpenChange, event }: EventEditDialogProps) {
  const qc = useQueryClient();
  const cals = useCalendars();
  const isEdit = event != null && !!event.event_id;

  const [title, setTitle] = useState("");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("10:00");
  const [calendar, setCalendar] = useState("cá nhân");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (event) {
      setTitle(event.title);
      setStart(event.start);
      setEnd(event.end);
      setCalendar(event.calendar ?? "cá nhân");
    } else {
      setTitle("");
      setStart("09:00");
      setEnd("10:00");
      setCalendar("cá nhân");
    }
    setErr(null);
  }, [open, event]);

  const create = useMutation({
    mutationFn: () => createCalendarEvent({ title, start, end, calendar }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["today"] });
      onOpenChange(false);
    },
    onError: (e: Error) => setErr(e.message),
  });

  const update = useMutation({
    mutationFn: () => {
      if (!event?.event_id) throw new Error("missing event_id");
      return updateCalendarEvent(event.event_id, event.calendar ?? "primary", {
        title,
        start,
        end,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["today"] });
      onOpenChange(false);
    },
    onError: (e: Error) => setErr(e.message),
  });

  const del = useMutation({
    mutationFn: () => {
      if (!event?.event_id) throw new Error("missing event_id");
      return deleteCalendarEvent(event.event_id, event.calendar ?? "primary");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["today"] });
      onOpenChange(false);
    },
    onError: (e: Error) => setErr(e.message),
  });

  const calendarOptions =
    cals.data?.filter((c) => DEFAULT_CALENDARS.includes(c.summary)).map((c) => c.summary) ??
    DEFAULT_CALENDARS;

  const busy = create.isPending || update.isPending || del.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Sửa event" : "Thêm event mới"}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-3 py-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ev-title">Tiêu đề</Label>
            <Input
              id="ev-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: 🎯 Học code"
              autoFocus
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ev-start">Bắt đầu</Label>
              <Input
                id="ev-start"
                type="time"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ev-end">Kết thúc</Label>
              <Input id="ev-end" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ev-cal">Lịch</Label>
            <Select value={calendar} onValueChange={setCalendar} disabled={isEdit}>
              <SelectTrigger id="ev-cal">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {calendarOptions.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isEdit && (
              <p className="text-[11px] text-muted-foreground">Đổi lịch: xoá event và tạo lại.</p>
            )}
          </div>
          {err && (
            <p className="rounded-md bg-destructive/10 px-2 py-1.5 text-[12px] text-destructive">
              {err}
            </p>
          )}
        </div>

        <DialogFooter className="flex-row justify-between sm:justify-between">
          {isEdit ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (confirm(`Xoá "${title}"?`)) del.mutate();
              }}
              disabled={busy}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" /> Xoá
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} disabled={busy}>
              Huỷ
            </Button>
            <Button
              size="sm"
              onClick={() => (isEdit ? update.mutate() : create.mutate())}
              disabled={busy || !title.trim()}
            >
              {busy ? "..." : isEdit ? "Lưu" : "Tạo"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
