import { create } from "zustand";
import { eventRepository } from "@/db/repositories/eventRepository";
import { expandEventOccurrences } from "@/lib/recurrence";
import { newId } from "@/lib/id";
import { toast } from "./toastStore";
import type { EventEntity, EventOccurrence, EventOverride, EventUpdateInput, NewEventInput, RecurrenceEditScope } from "@/types/event";

interface EventState {
  events: Record<string, EventEntity>;
  overridesByEvent: Record<string, EventOverride[]>;
  loadedRange: { start: string; end: string } | null;

  loadRange: (rangeStart: Date, rangeEnd: Date) => Promise<void>;
  getOccurrences: (rangeStart: Date, rangeEnd: Date) => EventOccurrence[];

  createEvent: (input: NewEventInput) => Promise<EventEntity>;
  updateEvent: (
    id: string,
    patch: EventUpdateInput,
    scope: RecurrenceEditScope,
    originalStartAt?: string | null,
  ) => Promise<void>;
  deleteEvent: (id: string, scope: RecurrenceEditScope, originalStartAt?: string | null) => Promise<void>;
  moveOccurrence: (
    eventId: string,
    originalStartAt: string | null,
    newStartAt: string,
    newEndAt: string,
    scope: RecurrenceEditScope,
  ) => Promise<void>;
}

export const useEventStore = create<EventState>((set, get) => ({
  events: {},
  overridesByEvent: {},
  loadedRange: null,

  loadRange: async (rangeStart, rangeEnd) => {
    const events = await eventRepository.listForExpansion(rangeStart.toISOString(), rangeEnd.toISOString());
    const overrides = await eventRepository.listOverridesForEvents(events.map((e) => e.id));
    const overridesByEvent: Record<string, EventOverride[]> = {};
    for (const o of overrides) {
      if (!overridesByEvent[o.eventId]) overridesByEvent[o.eventId] = [];
      overridesByEvent[o.eventId].push(o);
    }
    set((s) => ({
      events: { ...s.events, ...Object.fromEntries(events.map((e) => [e.id, e])) },
      overridesByEvent: { ...s.overridesByEvent, ...overridesByEvent },
      loadedRange: { start: rangeStart.toISOString(), end: rangeEnd.toISOString() },
    }));
  },

  getOccurrences: (rangeStart, rangeEnd) => {
    const { events, overridesByEvent } = get();
    const result: EventOccurrence[] = [];
    for (const event of Object.values(events)) {
      result.push(...expandEventOccurrences(event, overridesByEvent[event.id] ?? [], rangeStart, rangeEnd));
    }
    return result;
  },

  createEvent: async (input) => {
    const id = input.id ?? newId();
    const optimistic: EventEntity = {
      id,
      title: input.title.trim(),
      description: input.description ?? null,
      startAt: input.startAt,
      endAt: input.endAt,
      allDay: !!input.allDay,
      allDayDate: input.allDayDate ?? null,
      timezone: input.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
      location: input.location ?? null,
      url: input.url ?? null,
      color: input.color ?? null,
      recurrenceRule: input.recurrenceRule ?? null,
      notes: input.notes ?? null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    set((s) => ({ events: { ...s.events, [id]: optimistic } }));
    try {
      const real = await eventRepository.create({ ...input, id });
      set((s) => ({ events: { ...s.events, [id]: real } }));
      return real;
    } catch (e) {
      set((s) => {
        const next = { ...s.events };
        delete next[id];
        return { events: next };
      });
      toast("Couldn't create event");
      throw e;
    }
  },

  updateEvent: async (id, patch, scope, originalStartAt) => {
    const prevEvent = get().events[id];
    if (!prevEvent) return;

    if (scope === "all" || !prevEvent.recurrenceRule || !originalStartAt) {
      const optimistic = { ...prevEvent, ...patch };
      set((s) => ({ events: { ...s.events, [id]: optimistic } }));
      try {
        const real = await eventRepository.update(id, patch);
        set((s) => ({ events: { ...s.events, [id]: real } }));
      } catch {
        set((s) => ({ events: { ...s.events, [id]: prevEvent } }));
      }
      return;
    }

    if (scope === "this") {
      const ov = await eventRepository.upsertOverride(id, originalStartAt, {
        overrideStartAt: patch.startAt ?? null,
        overrideEndAt: patch.endAt ?? null,
        overrideTitle: patch.title ?? null,
        overrideLocation: patch.location ?? null,
        overrideNotes: patch.notes ?? null,
        overrideColor: patch.color ?? null,
      });
      set((s) => ({
        overridesByEvent: {
          ...s.overridesByEvent,
          [id]: [...(s.overridesByEvent[id] ?? []).filter((o) => o.originalStartAt !== originalStartAt), ov],
        },
      }));
      return;
    }

    if (scope === "future") {
      // Split the series: truncate the old series before this occurrence, and
      // create a brand-new series starting here with the patched fields.
      await eventRepository.truncateSeriesBefore(id, originalStartAt);
      const newSeries = await eventRepository.create({
        title: patch.title ?? prevEvent.title,
        description: patch.description ?? prevEvent.description,
        startAt: patch.startAt ?? originalStartAt,
        endAt: patch.endAt ?? prevEvent.endAt,
        allDay: prevEvent.allDay,
        allDayDate: prevEvent.allDayDate,
        location: patch.location ?? prevEvent.location,
        url: prevEvent.url,
        color: patch.color ?? prevEvent.color,
        recurrenceRule: prevEvent.recurrenceRule,
        notes: patch.notes ?? prevEvent.notes,
      });
      set((s) => ({
        events: { ...s.events, [prevEvent.id]: { ...prevEvent }, [newSeries.id]: newSeries },
      }));
    }
  },

  deleteEvent: async (id, scope, originalStartAt) => {
    const prevEvent = get().events[id];
    if (!prevEvent) return;

    if (scope === "all" || !prevEvent.recurrenceRule || !originalStartAt) {
      set((s) => {
        const next = { ...s.events };
        delete next[id];
        return { events: next };
      });
      toast("Event deleted", {
        label: "Undo",
        onAction: async () => {
          const restored = await eventRepository.create({ ...prevEvent, id: prevEvent.id });
          set((s) => ({ events: { ...s.events, [id]: restored } }));
        },
      });
      try {
        await eventRepository.remove(id);
      } catch {
        set((s) => ({ events: { ...s.events, [id]: prevEvent } }));
      }
      return;
    }

    if (scope === "this") {
      await eventRepository.cancelOccurrence(id, originalStartAt);
      set((s) => ({
        overridesByEvent: {
          ...s.overridesByEvent,
          [id]: [
            ...(s.overridesByEvent[id] ?? []).filter((o) => o.originalStartAt !== originalStartAt),
            { id: newId(), eventId: id, originalStartAt, isCancelled: true, overrideStartAt: null, overrideEndAt: null, overrideTitle: null, overrideLocation: null, overrideNotes: null, overrideColor: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
          ],
        },
      }));
      toast("Occurrence deleted");
      return;
    }

    if (scope === "future") {
      await eventRepository.truncateSeriesBefore(id, originalStartAt);
      const updated = await eventRepository.getById(id);
      if (updated) set((s) => ({ events: { ...s.events, [id]: updated } }));
      toast("Future occurrences deleted");
    }
  },

  moveOccurrence: async (eventId, originalStartAt, newStartAt, newEndAt, scope) => {
    await get().updateEvent(eventId, { startAt: newStartAt, endAt: newEndAt }, scope, originalStartAt);
  },
}));
