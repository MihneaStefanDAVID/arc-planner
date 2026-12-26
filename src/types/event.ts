export type CategoryColor =
  | "blue"
  | "green"
  | "orange"
  | "purple"
  | "red"
  | "teal"
  | "yellow"
  | "gray";

export interface EventEntity {
  id: string;
  title: string;
  description: string | null;
  /** ISO-8601 UTC instant. */
  startAt: string;
  /** ISO-8601 UTC instant. */
  endAt: string;
  allDay: boolean;
  /** Local date 'YYYY-MM-DD', set only when allDay. */
  allDayDate: string | null;
  /** IANA timezone the event was authored in; anchors recurrence expansion. */
  timezone: string;
  location: string | null;
  url: string | null;
  color: CategoryColor | null;
  recurrenceRule: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NewEventInput {
  id?: string;
  title: string;
  description?: string | null;
  startAt: string;
  endAt: string;
  allDay?: boolean;
  allDayDate?: string | null;
  timezone?: string;
  location?: string | null;
  url?: string | null;
  color?: CategoryColor | null;
  recurrenceRule?: string | null;
  notes?: string | null;
}

export type EventUpdateInput = Partial<NewEventInput>;

export interface EventOverride {
  id: string;
  eventId: string;
  originalStartAt: string;
  isCancelled: boolean;
  overrideStartAt: string | null;
  overrideEndAt: string | null;
  overrideTitle: string | null;
  overrideLocation: string | null;
  overrideNotes: string | null;
  overrideColor: CategoryColor | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * A materialized calendar occurrence — either a plain single event, or one
 * expanded instance of a recurring series (possibly with an override
 * applied). This is what the UI renders; it is never persisted directly.
 */
export interface EventOccurrence {
  /** `${event.id}` for single events, `${event.id}::${originalStartAt}` for recurring instances. */
  occurrenceId: string;
  eventId: string;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
  allDay: boolean;
  location: string | null;
  url: string | null;
  color: CategoryColor | null;
  notes: string | null;
  isRecurring: boolean;
  isOverridden: boolean;
  /** Present only for recurring instances — identifies which occurrence this is. */
  originalStartAt: string | null;
  /** The parent series' raw RRULE string, so edit UIs can reconstruct the real recurrence config. Null for non-recurring events. */
  recurrenceRule: string | null;
}

export type RecurrenceEditScope = "this" | "future" | "all";
