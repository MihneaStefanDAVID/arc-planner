import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Pencil, MapPin } from "lucide-react";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from "@/components/ui/context-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { categoryColorHsl } from "@/lib/colors";
import { useEventStore } from "@/stores/eventStore";
import { useUIStore } from "@/stores/uiStore";
import { formatTime } from "@/lib/dateUtils";
import type { EventOccurrence } from "@/types/event";
import type { Settings } from "@/types/settings";

interface Props {
  occurrence: EventOccurrence;
  variant: "timeGrid" | "dayGrid" | "allDay";
  timeFormat: Settings["timeFormat"];
}

/**
 * Single click opens a read-only preview (with an Edit button); double click
 * jumps straight to editing. A short timer distinguishes the two — the
 * delayed single-click action is cancelled if a second click arrives.
 */
export function EventCard({ occurrence: o, variant, timeFormat }: Props) {
  const createEvent = useEventStore((s) => s.createEvent);
  const deleteEvent = useEventStore((s) => s.deleteEvent);
  const openEventDialog = useUIStore((s) => s.openEventDialog);
  const [previewOpen, setPreviewOpen] = useState(false);
  const clickTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (clickTimer.current) clearTimeout(clickTimer.current);
  }, []);

  function openEdit() {
    setPreviewOpen(false);
    openEventDialog({
      mode: "edit",
      eventId: o.eventId,
      originalStartAt: o.originalStartAt,
      recurrenceRule: o.recurrenceRule,
      title: o.title,
      date: o.startAt.slice(0, 10),
      startTime: formatTime(o.startAt, "24h"),
      endTime: formatTime(o.endAt, "24h"),
      allDay: o.allDay,
      location: o.location ?? undefined,
      url: o.url ?? undefined,
      color: o.color ?? undefined,
      notes: o.notes ?? undefined,
    });
  }

  function handleClick(e: MouseEvent) {
    e.stopPropagation();
    if (clickTimer.current) return;
    clickTimer.current = setTimeout(() => {
      setPreviewOpen(true);
      clickTimer.current = null;
    }, 220);
  }

  function handleDoubleClick(e: MouseEvent) {
    e.stopPropagation();
    if (clickTimer.current) {
      clearTimeout(clickTimer.current);
      clickTimer.current = null;
    }
    openEdit();
  }

  async function duplicate() {
    await createEvent({
      title: `${o.title} (copy)`,
      startAt: o.startAt,
      endAt: o.endAt,
      allDay: o.allDay,
      color: o.color,
      location: o.location,
      notes: o.notes,
    });
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <Popover open={previewOpen} onOpenChange={setPreviewOpen}>
          <PopoverTrigger asChild>
            <div
              className={`arc-event-card ${variant === "dayGrid" ? "is-month" : ""} ${variant === "allDay" ? "is-allday" : ""}`}
              style={{ ["--evt-color" as string]: categoryColorHsl(o.color) }}
              onClick={handleClick}
              onDoubleClick={handleDoubleClick}
            >
              <div className="evt-title">{o.title}</div>
              {variant === "timeGrid" && !o.allDay && (
                <div className="evt-time">
                  {formatTime(o.startAt, timeFormat)}–{formatTime(o.endAt, timeFormat)}
                </div>
              )}
            </div>
          </PopoverTrigger>
          <PopoverContent className="w-72" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-2">
              <span className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ background: categoryColorHsl(o.color) }} />
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-medium leading-snug">{o.title}</div>
                <div className="mt-0.5 text-[12.5px] text-muted-foreground">
                  {o.allDay ? "All day" : `${formatTime(o.startAt, timeFormat)} – ${formatTime(o.endAt, timeFormat)}`}
                </div>
                {o.location && (
                  <div className="mt-1 flex items-center gap-1 text-[12.5px] text-muted-foreground">
                    <MapPin className="h-3 w-3 shrink-0" />
                    {o.location}
                  </div>
                )}
                {o.notes && <div className="mt-1.5 line-clamp-3 text-[12.5px] text-muted-foreground">{o.notes}</div>}
              </div>
            </div>
            <div className="mt-3 flex justify-end border-t border-border pt-2.5">
              <Button size="sm" className="gap-1.5" onClick={openEdit}>
                <Pencil className="h-3.5 w-3.5" /> Edit
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onClick={openEdit}>Edit</ContextMenuItem>
        <ContextMenuItem onClick={duplicate}>Duplicate</ContextMenuItem>
        <ContextMenuSeparator />
        {o.isRecurring ? (
          <>
            <ContextMenuItem onClick={() => deleteEvent(o.eventId, "this", o.originalStartAt)}>Delete this event</ContextMenuItem>
            <ContextMenuItem onClick={() => deleteEvent(o.eventId, "future", o.originalStartAt)}>
              Delete this and future events
            </ContextMenuItem>
            <ContextMenuItem destructive onClick={() => deleteEvent(o.eventId, "all", o.originalStartAt)}>
              Delete series
            </ContextMenuItem>
          </>
        ) : (
          <ContextMenuItem destructive onClick={() => deleteEvent(o.eventId, "all")}>
            Delete
          </ContextMenuItem>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
