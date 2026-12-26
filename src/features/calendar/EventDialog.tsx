import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Trash2, Copy } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { RecurrenceScopeDialog } from "./RecurrenceScopeDialog";
import { RecurrenceEditor } from "./RecurrenceEditor";
import { useEventStore } from "@/stores/eventStore";
import { combineLocalDateTimeToUTC, addDaysToLocalDate, todayLocalDate } from "@/lib/dateUtils";
import { CATEGORY_COLORS, CATEGORY_COLOR_LABEL, categoryColorHsl } from "@/lib/colors";
import { buildRecurrenceRule, parseRecurrenceRule, DEFAULT_RECURRENCE_CONFIG, type RecurrenceConfig } from "@/lib/recurrence";
import { eventRepository } from "@/db/repositories/eventRepository";
import { expandEventOccurrences } from "@/lib/recurrence";
import { cn } from "@/lib/utils";
import type { CategoryColor, EventOccurrence, RecurrenceEditScope } from "@/types/event";

export interface EventDialogState {
  mode: "create" | "edit";
  eventId?: string;
  originalStartAt?: string | null;
  /** The series' real RRULE string when editing a recurring event; null/undefined otherwise. */
  recurrenceRule?: string | null;
  title?: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  allDay?: boolean;
  location?: string;
  url?: string;
  color?: CategoryColor;
  notes?: string;
}

interface Props {
  state: EventDialogState | null;
  onClose: () => void;
}

export function EventDialog({ state, onClose }: Props) {
  const createEvent = useEventStore((s) => s.createEvent);
  const updateEvent = useEventStore((s) => s.updateEvent);
  const deleteEvent = useEventStore((s) => s.deleteEvent);

  const [title, setTitle] = useState("");
  const [date, setDate] = useState(todayLocalDate());
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [allDay, setAllDay] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [location, setLocation] = useState("");
  const [url, setUrl] = useState("");
  const [color, setColor] = useState<CategoryColor>("blue");
  const [recurrence, setRecurrence] = useState<RecurrenceConfig>(DEFAULT_RECURRENCE_CONFIG);
  const [notes, setNotes] = useState("");
  const [conflicts, setConflicts] = useState<EventOccurrence[]>([]);
  const [scopePrompt, setScopePrompt] = useState<"edit" | "delete" | null>(null);

  useEffect(() => {
    if (!state) return;
    setTitle(state.title ?? "");
    setDate(state.date ?? todayLocalDate());
    setStartTime(state.startTime ?? "09:00");
    setEndTime(state.endTime ?? "10:00");
    setAllDay(!!state.allDay);
    setLocation(state.location ?? "");
    setUrl(state.url ?? "");
    setColor(state.color ?? "blue");
    setNotes(state.notes ?? "");
    setRecurrence(parseRecurrenceRule(state.recurrenceRule));
    setShowMore(false);
  }, [state]);

  const spansNextDay = useMemo(() => endTime <= startTime && !allDay, [endTime, startTime, allDay]);

  useEffect(() => {
    if (!state || allDay || !date) return;
    const startAt = combineLocalDateTimeToUTC(date, startTime);
    const endDate = spansNextDay ? addDaysToLocalDate(date, 1) : date;
    const endAt = combineLocalDateTimeToUTC(endDate, endTime);
    let cancelled = false;
    (async () => {
      const rangeStart = new Date(startAt);
      rangeStart.setHours(0, 0, 0, 0);
      const rangeEnd = new Date(endAt);
      rangeEnd.setHours(23, 59, 59, 999);
      const events = await eventRepository.listForExpansion(rangeStart.toISOString(), rangeEnd.toISOString());
      const overrides = await eventRepository.listOverridesForEvents(events.map((e) => e.id));
      const overridesByEvent = new Map<string, typeof overrides>();
      for (const o of overrides) {
        if (!overridesByEvent.has(o.eventId)) overridesByEvent.set(o.eventId, []);
        overridesByEvent.get(o.eventId)!.push(o);
      }
      const occurrences = events
        .filter((e) => e.id !== state.eventId)
        .flatMap((e) => expandEventOccurrences(e, overridesByEvent.get(e.id) ?? [], rangeStart, rangeEnd))
        .filter((o) => !o.allDay && o.startAt < endAt && startAt < o.endAt);
      if (!cancelled) setConflicts(occurrences);
    })();
    return () => {
      cancelled = true;
    };
  }, [date, startTime, endTime, allDay, spansNextDay, state]);

  if (!state) return null;

  async function handleSave(scopeChosen?: RecurrenceEditScope) {
    if (!state) return;
    const startAt = allDay
      ? combineLocalDateTimeToUTC(date, "00:00")
      : combineLocalDateTimeToUTC(date, startTime);
    const endDate = allDay ? addDaysToLocalDate(date, 1) : spansNextDay ? addDaysToLocalDate(date, 1) : date;
    const endAt = allDay ? combineLocalDateTimeToUTC(endDate, "00:00") : combineLocalDateTimeToUTC(endDate, endTime);
    const recurrenceRule = buildRecurrenceRule(recurrence, startAt);

    const payload = {
      title: title.trim() || "Untitled event",
      startAt,
      endAt,
      allDay,
      allDayDate: allDay ? date : null,
      location: location || null,
      url: url || null,
      color,
      recurrenceRule,
      notes: notes || null,
    };

    if (state.mode === "create") {
      await createEvent(payload);
      onClose();
      return;
    }

    if (state.eventId) {
      if (state.recurrenceRule && !scopeChosen) {
        setScopePrompt("edit");
        return;
      }
      await updateEvent(state.eventId, payload, scopeChosen ?? "all", state.originalStartAt);
      onClose();
    }
  }

  async function handleDelete(scopeChosen?: RecurrenceEditScope) {
    if (!state?.eventId) return;
    if (state.recurrenceRule && !scopeChosen) {
      setScopePrompt("delete");
      return;
    }
    await deleteEvent(state.eventId, scopeChosen ?? "all", state.originalStartAt);
    onClose();
  }

  async function handleDuplicate() {
    const startAt = allDay ? combineLocalDateTimeToUTC(date, "00:00") : combineLocalDateTimeToUTC(date, startTime);
    const endDate = allDay ? addDaysToLocalDate(date, 1) : spansNextDay ? addDaysToLocalDate(date, 1) : date;
    const endAt = allDay ? combineLocalDateTimeToUTC(endDate, "00:00") : combineLocalDateTimeToUTC(endDate, endTime);
    await createEvent({
      title: `${title} (copy)`,
      startAt,
      endAt,
      allDay,
      allDayDate: allDay ? date : null,
      location: location || null,
      url: url || null,
      color,
      recurrenceRule: buildRecurrenceRule(recurrence, startAt),
      notes: notes || null,
    });
    onClose();
  }

  return (
    <>
      <Dialog open={!!state} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{state.mode === "create" ? "New event" : "Edit event"}</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-2.5">
            <Input
              autoFocus
              placeholder="Event title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-9 text-[14px]"
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") handleSave();
              }}
            />

            <div className="flex items-center gap-2">
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="flex-1" />
              {!allDay && (
                <>
                  <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-[100px]" />
                  <span className="text-muted-foreground">–</span>
                  <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="w-[100px]" />
                </>
              )}
            </div>
            {spansNextDay && <div className="text-[11px] text-muted-foreground">Ends the next day</div>}

            <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
              <Switch checked={allDay} onCheckedChange={setAllDay} />
              All day
            </label>

            {conflicts.length > 0 && (
              <div className="rounded-md bg-warning/10 px-2.5 py-1.5 text-[12px] text-warning">
                Overlaps with {conflicts.map((c) => c.title).join(", ")}
              </div>
            )}

            <div className="flex items-center gap-2">
              <span className="w-20 shrink-0 text-[13px] text-muted-foreground">Color</span>
              <div className="flex items-center gap-1.5">
                {CATEGORY_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    title={CATEGORY_COLOR_LABEL[c]}
                    onClick={() => setColor(c)}
                    className={cn("h-5 w-5 rounded-full ring-offset-1 transition-shadow", color === c && "ring-2 ring-ring")}
                    style={{ background: categoryColorHsl(c) }}
                  />
                ))}
              </div>
            </div>

            <div className="border-t border-border pt-2.5 text-[13px]">
              <RecurrenceEditor value={recurrence} onChange={setRecurrence} />
            </div>

            <button
              type="button"
              onClick={() => setShowMore((v) => !v)}
              className="flex items-center gap-1 self-start text-[12px] text-muted-foreground hover:text-foreground"
            >
              More options {showMore ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>

            {showMore && (
              <div className="flex flex-col gap-2.5 border-t border-border pt-2.5">
                <Input placeholder="Location" value={location} onChange={(e) => setLocation(e.target.value)} />
                <Input placeholder="URL" value={url} onChange={(e) => setUrl(e.target.value)} />
                <Textarea placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
              </div>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
            <div className="flex items-center gap-1">
              {state.mode === "edit" && (
                <>
                  <Button variant="ghost" size="icon" title="Duplicate" onClick={handleDuplicate}>
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" title="Delete" className="text-destructive" onClick={() => handleDelete()}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </>
              )}
            </div>
            <Button onClick={() => handleSave()} disabled={!title.trim()}>
              {state.mode === "create" ? "Create" : "Save"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <RecurrenceScopeDialog
        open={!!scopePrompt}
        action={scopePrompt ?? "edit"}
        onOpenChange={(o) => !o && setScopePrompt(null)}
        onChoose={(scope) => {
          const action = scopePrompt;
          setScopePrompt(null);
          if (action === "edit") handleSave(scope);
          else handleDelete(scope);
        }}
      />
    </>
  );
}
