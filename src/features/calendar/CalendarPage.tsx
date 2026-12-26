import { useCallback, useMemo, useRef, useState } from "react";
import { isToday as isTodayFn, format } from "date-fns";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import type { EventClickArg, EventContentArg, DateSelectArg, EventDropArg, DayHeaderContentArg, DayCellContentArg } from "@fullcalendar/core";
import type { EventResizeDoneArg } from "@fullcalendar/interaction";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RecurrenceScopeDialog } from "./RecurrenceScopeDialog";
import { EventCard } from "./EventCard";
import { useEventStore } from "@/stores/eventStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useUIStore } from "@/stores/uiStore";
import { useDayNoteStore } from "@/stores/dayNoteStore";
import { toLocalDateString, defaultNewEventTimes } from "@/lib/dateUtils";
import { cn } from "@/lib/utils";
import type { RecurrenceEditScope } from "@/types/event";
import "./calendar.css";

type ViewKey = "timeGridDay" | "timeGridWeek" | "dayGridMonth";

interface PendingReschedule {
  eventId: string;
  originalStartAt: string | null;
  newStart: Date;
  newEnd: Date;
  revert: () => void;
}

export function CalendarPage() {
  const settings = useSettingsStore((s) => s.settings);
  const loadRange = useEventStore((s) => s.loadRange);
  const getOccurrences = useEventStore((s) => s.getOccurrences);
  const moveOccurrence = useEventStore((s) => s.moveOccurrence);
  const events = useEventStore((s) => s.events);
  const overridesByEvent = useEventStore((s) => s.overridesByEvent);
  const openEventDialog = useUIStore((s) => s.openEventDialog);
  const openNotes = useUIStore((s) => s.openNotes);
  const datesWithNotes = useDayNoteStore((s) => s.datesWithNotes);
  const loadNoteIndicators = useDayNoteStore((s) => s.loadIndicatorsForRange);

  const calendarRef = useRef<FullCalendar | null>(null);
  const initialView: ViewKey =
    settings.defaultCalendarView === "day" ? "timeGridDay" : settings.defaultCalendarView === "month" ? "dayGridMonth" : "timeGridWeek";

  const [view, setView] = useState<ViewKey>(initialView);
  const [title, setTitle] = useState("");
  const [range, setRange] = useState<{ start: Date; end: Date } | null>(null);
  const [pending, setPending] = useState<PendingReschedule | null>(null);

  const occurrences = useMemo(
    () => (range ? getOccurrences(range.start, range.end) : []),
    [getOccurrences, range, events, overridesByEvent],
  );

  const fcEvents = useMemo(
    () =>
      occurrences.map((o) => ({
        id: o.occurrenceId,
        title: o.title,
        start: o.startAt,
        end: o.endAt,
        allDay: o.allDay,
        extendedProps: { occurrence: o },
      })),
    [occurrences],
  );

  const goto = useCallback((action: "prev" | "next" | "today") => {
    const api = calendarRef.current?.getApi();
    if (!api) return;
    api[action]();
  }, []);

  function changeView(next: ViewKey) {
    setView(next);
    calendarRef.current?.getApi().changeView(next);
  }

  function handleDatesSet(arg: { start: Date; end: Date; view: { title: string } }) {
    setTitle(arg.view.title);
    setRange({ start: arg.start, end: arg.end });
    loadRange(arg.start, arg.end);
    loadNoteIndicators(toLocalDateString(arg.start), toLocalDateString(arg.end));
  }

  function handleSelect(info: DateSelectArg) {
    calendarRef.current?.getApi().unselect();
    openEventDialog({
      mode: "create",
      date: toLocalDateString(info.start),
      startTime: pad(info.start.getHours()) + ":" + pad(info.start.getMinutes()),
      endTime: pad(info.end.getHours()) + ":" + pad(info.end.getMinutes()),
      allDay: info.allDay,
    });
  }

  function handleEventClick(info: EventClickArg) {
    // Single click is a no-op (EventCard handles open on click/dblclick per variant);
    // this exists to stop FullCalendar's default navigation behavior in month view.
    info.jsEvent.preventDefault();
  }

  function reschedule(eventId: string, originalStartAt: string | null, isRecurring: boolean, newStart: Date, newEnd: Date, revert: () => void) {
    if (isRecurring) {
      setPending({ eventId, originalStartAt, newStart, newEnd, revert });
      return;
    }
    moveOccurrence(eventId, null, newStart.toISOString(), newEnd.toISOString(), "all");
  }

  function handleEventDrop(info: EventDropArg) {
    const occ = info.event.extendedProps.occurrence as { eventId: string; originalStartAt: string | null; isRecurring: boolean };
    reschedule(occ.eventId, occ.originalStartAt, occ.isRecurring, info.event.start!, info.event.end ?? info.event.start!, info.revert);
  }

  function handleEventResize(info: EventResizeDoneArg) {
    const occ = info.event.extendedProps.occurrence as { eventId: string; originalStartAt: string | null; isRecurring: boolean };
    reschedule(occ.eventId, occ.originalStartAt, occ.isRecurring, info.event.start!, info.event.end!, info.revert);
  }

  function renderEvent(arg: EventContentArg) {
    const occ = arg.event.extendedProps.occurrence;
    if (!occ) return null;
    const variant = occ.allDay ? "allDay" : arg.view.type === "dayGridMonth" ? "dayGrid" : "timeGrid";
    return <EventCard occurrence={occ} variant={variant} timeFormat={settings.timeFormat} />;
  }

  function renderDayHeader(arg: DayHeaderContentArg) {
    if (arg.view.type === "dayGridMonth") {
      return <span className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">{format(arg.date, "EEE")}</span>;
    }
    const dateStr = toLocalDateString(arg.date);
    const hasNote = datesWithNotes.has(dateStr);
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          openNotes(dateStr);
        }}
        title="Open day notes"
        className="flex w-full flex-col items-center gap-0.5 rounded-sm py-1 transition-colors hover:bg-accent/50"
      >
        <span className="text-[10.5px] font-medium uppercase tracking-wide text-muted-foreground">{format(arg.date, "EEE")}</span>
        <span className={cn("text-[15px] font-semibold leading-none", isTodayFn(arg.date) && "text-primary")}>{format(arg.date, "d")}</span>
        <span className={cn("h-1 w-1 rounded-full", hasNote ? "bg-primary" : "bg-transparent")} />
      </button>
    );
  }

  function renderDayCell(arg: DayCellContentArg) {
    const dateStr = toLocalDateString(arg.date);
    const hasNote = datesWithNotes.has(dateStr);
    return (
      <div className="flex items-center justify-between px-1 pt-0.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openNotes(dateStr);
          }}
          title="Open day notes"
          className={cn(
            "flex h-5 w-5 items-center justify-center rounded-full text-[12px] transition-colors hover:bg-accent",
            isTodayFn(arg.date) && "bg-primary font-semibold text-primary-foreground",
          )}
        >
          {format(arg.date, "d")}
        </button>
        {hasNote && <span className="mr-0.5 h-1 w-1 rounded-full bg-primary" />}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div data-tauri-drag-region className="flex h-11 shrink-0 items-center justify-between border-b border-border px-5">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-0.5">
            <Button variant="ghost" size="icon" onClick={() => goto("prev")}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => goto("next")}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <h1 className="text-[14px] font-semibold">{title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => goto("today")}>
            Today
          </Button>
          <Tabs value={view} onValueChange={(v) => changeView(v as ViewKey)}>
            <TabsList>
              <TabsTrigger value="timeGridDay">Day</TabsTrigger>
              <TabsTrigger value="timeGridWeek">Week</TabsTrigger>
              <TabsTrigger value="dayGridMonth">Month</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button size="sm" className="gap-1.5" onClick={() => openEventDialog({ mode: "create", ...defaultNewEventTimes() })}>
            <Plus className="h-3.5 w-3.5" /> New event
          </Button>
        </div>
      </div>

      <div className="arc-calendar min-h-0 flex-1 px-2 py-2">
        <FullCalendar
          ref={calendarRef}
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          initialView={initialView}
          headerToolbar={false}
          height="100%"
          firstDay={settings.weekStart === "monday" ? 1 : 0}
          nowIndicator
          selectable
          selectMirror
          editable
          eventStartEditable
          eventDurationEditable
          dayMaxEvents={4}
          allDaySlot={false}
          slotDuration={`00:${String(settings.calendarSlotMinutes).padStart(2, "0")}:00`}
          slotMinTime={`${String(settings.calendarStartHour).padStart(2, "0")}:00:00`}
          slotMaxTime={`${String(settings.calendarEndHour).padStart(2, "0")}:00:00`}
          slotLabelInterval="01:00"
          scrollTime={`${String(Math.max(settings.calendarStartHour, new Date().getHours() - 1)).padStart(2, "0")}:00:00`}
          expandRows
          events={fcEvents}
          eventContent={renderEvent}
          dayHeaderContent={renderDayHeader}
          dayCellContent={renderDayCell}
          select={handleSelect}
          eventClick={handleEventClick}
          eventDrop={handleEventDrop}
          eventResize={handleEventResize}
          datesSet={handleDatesSet}
          eventTimeFormat={{ hour: "2-digit", minute: "2-digit", hour12: settings.timeFormat === "12h" }}
          slotLabelFormat={{ hour: "2-digit", minute: "2-digit", hour12: settings.timeFormat === "12h" }}
        />
      </div>

      <RecurrenceScopeDialog
        open={!!pending}
        action="edit"
        onOpenChange={(o) => {
          if (!o) {
            pending?.revert();
            setPending(null);
          }
        }}
        onChoose={(scope: RecurrenceEditScope) => {
          if (pending) moveOccurrence(pending.eventId, pending.originalStartAt, pending.newStart.toISOString(), pending.newEnd.toISOString(), scope);
          setPending(null);
        }}
      />
    </div>
  );
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}
