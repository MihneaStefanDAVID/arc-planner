import { RRule, RRuleSet, Frequency, type Options as RRuleOptions } from "rrule";
import { parseISO } from "date-fns";
import type { EventEntity, EventOccurrence, EventOverride, CategoryColor } from "@/types/event";

/**
 * ---------------------------------------------------------------------------
 * RECURRENCE STRATEGY
 * ---------------------------------------------------------------------------
 * Recurrence rules are stored verbatim as RFC-5545 RRULE strings (via the
 * `rrule` package) — never a bespoke recurrence format. An event's DTSTART is
 * never embedded in the stored rule string; it is always the event's own
 * `startAt`, re-attached at expansion time. This keeps "move the whole
 * series' start time" a plain field edit rather than a rule rewrite.
 *
 * rrule.js treats all Date objects as floating UTC-labelled wall-clock time.
 * To get correct local wall-clock recurrence across DST changes (e.g. "every
 * weekday at 09:00" should stay 09:00 local even when the clocks change), we
 * convert the real local instant into a "floating" Date (UTC fields = local
 * wall-clock fields), run all RRULE math there, then convert back.
 * ---------------------------------------------------------------------------
 */

function floatingFromLocalInstant(isoUtc: string): Date {
  const d = parseISO(isoUtc);
  return new Date(
    Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()),
  );
}

function localInstantFromFloating(floating: Date): string {
  return new Date(
    floating.getUTCFullYear(),
    floating.getUTCMonth(),
    floating.getUTCDate(),
    floating.getUTCHours(),
    floating.getUTCMinutes(),
    floating.getUTCSeconds(),
  ).toISOString();
}

function buildRule(recurrenceRule: string, dtstartIso: string): RRule | null {
  try {
    const opts = RRule.parseString(recurrenceRule);
    opts.dtstart = floatingFromLocalInstant(dtstartIso);
    return new RRule(opts);
  } catch {
    return null;
  }
}

function toOccurrence(
  event: EventEntity,
  startAt: string,
  endAt: string,
  isRecurring: boolean,
  isOverridden: boolean,
  originalStartAt: string | null,
  override?: EventOverride,
): EventOccurrence {
  return {
    occurrenceId: originalStartAt ? `${event.id}::${originalStartAt}` : event.id,
    eventId: event.id,
    title: override?.overrideTitle ?? event.title,
    description: event.description,
    startAt,
    endAt,
    allDay: event.allDay,
    location: override?.overrideLocation ?? event.location,
    url: event.url,
    color: (override?.overrideColor as CategoryColor | undefined) ?? event.color,
    notes: override?.overrideNotes ?? event.notes,
    isRecurring,
    isOverridden,
    originalStartAt,
    recurrenceRule: event.recurrenceRule,
  };
}

/**
 * Expand an event (single or recurring) into concrete occurrences that
 * overlap [rangeStart, rangeEnd]. Applies per-occurrence overrides
 * (reschedule / retitle / cancel) without ever mutating the parent series.
 */
export function expandEventOccurrences(
  event: EventEntity,
  overrides: EventOverride[],
  rangeStart: Date,
  rangeEnd: Date,
): EventOccurrence[] {
  const durationMs = parseISO(event.endAt).getTime() - parseISO(event.startAt).getTime();

  if (!event.recurrenceRule) {
    const s = parseISO(event.startAt);
    const e = parseISO(event.endAt);
    if (e < rangeStart || s > rangeEnd) return [];
    return [toOccurrence(event, event.startAt, event.endAt, false, false, null)];
  }

  const rule = buildRule(event.recurrenceRule, event.startAt);
  if (!rule) return [];

  const overrideMap = new Map(overrides.map((o) => [o.originalStartAt, o]));
  const seenOriginal = new Set<string>();
  const result: EventOccurrence[] = [];

  const floatingStart = floatingFromLocalInstant(rangeStart.toISOString());
  const floatingEnd = floatingFromLocalInstant(rangeEnd.toISOString());
  const rawDates = rule.between(floatingStart, floatingEnd, true);

  for (const fd of rawDates) {
    const originalStart = localInstantFromFloating(fd);
    seenOriginal.add(originalStart);
    const originalEnd = new Date(parseISO(originalStart).getTime() + durationMs).toISOString();
    const ov = overrideMap.get(originalStart);
    if (ov) {
      if (ov.isCancelled) continue;
      result.push(
        toOccurrence(event, ov.overrideStartAt ?? originalStart, ov.overrideEndAt ?? originalEnd, true, true, originalStart, ov),
      );
    } else {
      result.push(toOccurrence(event, originalStart, originalEnd, true, false, originalStart));
    }
  }

  // Occurrences whose *original* slot falls outside the window but were
  // moved into it by an override (e.g. "this Monday only" moved to Tuesday).
  for (const ov of overrides) {
    if (seenOriginal.has(ov.originalStartAt) || ov.isCancelled || !ov.overrideStartAt) continue;
    result.push(
      toOccurrence(event, ov.overrideStartAt, ov.overrideEndAt ?? ov.overrideStartAt, true, true, ov.originalStartAt, ov),
    );
  }

  // Final overlap filter — an override may also have moved an occurrence
  // that originated inside the window to a date outside it.
  return result.filter((o) => parseISO(o.endAt) >= rangeStart && parseISO(o.startAt) <= rangeEnd);
}

/** Human-readable summary, e.g. "Every week on Monday". */
export function describeRecurrence(recurrenceRule: string): string {
  try {
    const rule = new RRule(RRule.parseString(recurrenceRule));
    const text = rule.toText();
    return text.charAt(0).toUpperCase() + text.slice(1);
  } catch {
    return "Custom recurrence";
  }
}

/**
 * General recurrence configuration for the recurrence editor UI: a plain
 * choice between "once" and "recurring", and — when recurring — an interval
 * ("every N day/week/month/year") plus an end condition that is either
 * "never" (repeats forever) or a specific end date. This is deliberately a
 * generalization rather than a fixed list of presets, per product decision.
 */
export type RecurrenceUnit = "day" | "week" | "month" | "year";

export interface RecurrenceConfig {
  enabled: boolean;
  interval: number;
  unit: RecurrenceUnit;
  end: "never" | "on";
  /** Local date 'YYYY-MM-DD'. Only meaningful when end === "on". */
  untilDate: string | null;
}

export const DEFAULT_RECURRENCE_CONFIG: RecurrenceConfig = {
  enabled: false,
  interval: 1,
  unit: "week",
  end: "never",
  untilDate: null,
};

const UNIT_TO_FREQ: Record<RecurrenceUnit, Frequency> = {
  day: Frequency.DAILY,
  week: Frequency.WEEKLY,
  month: Frequency.MONTHLY,
  year: Frequency.YEARLY,
};

const FREQ_TO_UNIT: Partial<Record<Frequency, RecurrenceUnit>> = {
  [Frequency.DAILY]: "day",
  [Frequency.WEEKLY]: "week",
  [Frequency.MONTHLY]: "month",
  [Frequency.YEARLY]: "year",
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Build an RRULE string from a general recurrence config, anchored to the given local start instant. */
export function buildRecurrenceRule(config: RecurrenceConfig, startAtIso: string): string | null {
  if (!config.enabled) return null;
  const dt = parseISO(startAtIso);
  const weekday = [RRule.SU, RRule.MO, RRule.TU, RRule.WE, RRule.TH, RRule.FR, RRule.SA][dt.getDay()];

  const options: Partial<RRuleOptions> = {
    freq: UNIT_TO_FREQ[config.unit],
    interval: Math.max(1, Math.round(config.interval) || 1),
  };
  if (config.unit === "week") options.byweekday = [weekday];
  if (config.unit === "month") options.bymonthday = [dt.getDate()];
  if (config.end === "on" && config.untilDate) {
    const [y, m, d] = config.untilDate.split("-").map(Number);
    options.until = new Date(Date.UTC(y, m - 1, d, 23, 59, 59));
  }

  const rule = new RRule(options as RRuleOptions);
  return rule.toString().replace(/^DTSTART.*\n/, "");
}

/** Reconstruct a recurrence config from a stored RRULE string, for editing an existing series. */
export function parseRecurrenceRule(rule: string | null | undefined): RecurrenceConfig {
  if (!rule) return { ...DEFAULT_RECURRENCE_CONFIG };
  try {
    const opts = RRule.parseString(rule);
    const unit = (opts.freq !== undefined ? FREQ_TO_UNIT[opts.freq] : undefined) ?? "week";
    const untilDate = opts.until
      ? `${opts.until.getUTCFullYear()}-${pad2(opts.until.getUTCMonth() + 1)}-${pad2(opts.until.getUTCDate())}`
      : null;
    return {
      enabled: true,
      interval: opts.interval ?? 1,
      unit,
      end: untilDate ? "on" : "never",
      untilDate,
    };
  } catch {
    return { ...DEFAULT_RECURRENCE_CONFIG, enabled: true };
  }
}

export const RECURRENCE_UNIT_LABEL: Record<RecurrenceUnit, { singular: string; plural: string }> = {
  day: { singular: "day", plural: "days" },
  week: { singular: "week", plural: "weeks" },
  month: { singular: "month", plural: "months" },
  year: { singular: "year", plural: "years" },
};

/** Computes the next occurrence's local start instant after `afterIso`, for recurring-task rollover. */
export function nextOccurrenceAfter(recurrenceRule: string, dtstartIso: string, afterIso: string): string | null {
  const rule = buildRule(recurrenceRule, dtstartIso);
  if (!rule) return null;
  const after = floatingFromLocalInstant(afterIso);
  const next = rule.after(after, false);
  return next ? localInstantFromFloating(next) : null;
}

export { RRuleSet };
