import { RRule } from "rrule";
import { execute, select, selectOne } from "../client";
import { newId } from "@/lib/id";
import { nowIso } from "@/lib/dateUtils";
import type { EventEntity, EventOverride, NewEventInput, EventUpdateInput, CategoryColor } from "@/types/event";

interface EventRow {
  id: string;
  title: string;
  description: string | null;
  start_at: string;
  end_at: string;
  all_day: number;
  all_day_date: string | null;
  timezone: string;
  location: string | null;
  url: string | null;
  color: string | null;
  recurrence_rule: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface OverrideRow {
  id: string;
  event_id: string;
  original_start_at: string;
  is_cancelled: number;
  override_start_at: string | null;
  override_end_at: string | null;
  override_title: string | null;
  override_location: string | null;
  override_notes: string | null;
  override_color: string | null;
  created_at: string;
  updated_at: string;
}

function rowToEvent(row: EventRow): EventEntity {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    startAt: row.start_at,
    endAt: row.end_at,
    allDay: !!row.all_day,
    allDayDate: row.all_day_date,
    timezone: row.timezone,
    location: row.location,
    url: row.url,
    color: row.color as CategoryColor | null,
    recurrenceRule: row.recurrence_rule,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToOverride(row: OverrideRow): EventOverride {
  return {
    id: row.id,
    eventId: row.event_id,
    originalStartAt: row.original_start_at,
    isCancelled: !!row.is_cancelled,
    overrideStartAt: row.override_start_at,
    overrideEndAt: row.override_end_at,
    overrideTitle: row.override_title,
    overrideLocation: row.override_location,
    overrideNotes: row.override_notes,
    overrideColor: row.override_color as CategoryColor | null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const eventRepository = {
  /** Non-recurring events overlapping [start,end], plus ALL recurring series (cheap: series are few; expansion happens in memory). */
  async listForExpansion(rangeStartIso: string, rangeEndIso: string): Promise<EventEntity[]> {
    const rows = await select<EventRow>(
      `SELECT * FROM events WHERE recurrence_rule IS NOT NULL OR (start_at <= $2 AND end_at >= $1)`,
      [rangeStartIso, rangeEndIso],
    );
    return rows.map(rowToEvent);
  },

  async listOverridesForEvents(eventIds: string[]): Promise<EventOverride[]> {
    if (eventIds.length === 0) return [];
    const placeholders = eventIds.map((_, i) => `$${i + 1}`).join(",");
    const rows = await select<OverrideRow>(`SELECT * FROM event_overrides WHERE event_id IN (${placeholders})`, eventIds);
    return rows.map(rowToOverride);
  },

  async getById(id: string): Promise<EventEntity | null> {
    const row = await selectOne<EventRow>(`SELECT * FROM events WHERE id = $1`, [id]);
    return row ? rowToEvent(row) : null;
  },

  async search(query: string): Promise<EventEntity[]> {
    const rows = await select<EventRow>(
      `SELECT * FROM events WHERE title LIKE $1 OR description LIKE $1 OR notes LIKE $1 OR location LIKE $1 ORDER BY updated_at DESC LIMIT 50`,
      [`%${query}%`],
    );
    return rows.map(rowToEvent);
  },

  async create(input: NewEventInput): Promise<EventEntity> {
    const id = input.id ?? newId();
    const now = nowIso();
    const timezone = input.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    await execute(
      `INSERT INTO events (
        id, title, description, start_at, end_at, all_day, all_day_date, timezone,
        location, url, color, recurrence_rule, notes, created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [
        id,
        input.title.trim(),
        input.description ?? null,
        input.startAt,
        input.endAt,
        input.allDay ? 1 : 0,
        input.allDayDate ?? null,
        timezone,
        input.location ?? null,
        input.url ?? null,
        input.color ?? null,
        input.recurrenceRule ?? null,
        input.notes ?? null,
        now,
        now,
      ],
    );
    return (await eventRepository.getById(id))!;
  },

  async update(id: string, patch: EventUpdateInput): Promise<EventEntity> {
    const existing = await eventRepository.getById(id);
    if (!existing) throw new Error(`Event ${id} not found`);
    const merged = { ...existing, ...patch };
    await execute(
      `UPDATE events SET
        title=$1, description=$2, start_at=$3, end_at=$4, all_day=$5, all_day_date=$6,
        location=$7, url=$8, color=$9, recurrence_rule=$10, notes=$11, updated_at=$12
      WHERE id=$13`,
      [
        merged.title,
        merged.description,
        merged.startAt,
        merged.endAt,
        merged.allDay ? 1 : 0,
        merged.allDayDate,
        merged.location,
        merged.url,
        merged.color,
        merged.recurrenceRule,
        merged.notes,
        nowIso(),
        id,
      ],
    );
    return (await eventRepository.getById(id))!;
  },

  async remove(id: string): Promise<void> {
    await execute(`DELETE FROM events WHERE id = $1`, [id]);
  },

  /** Remove all occurrences at/after a given original start instant by rewriting the series' recurrence to end (UNTIL) just before it. */
  async truncateSeriesBefore(id: string, cutoffOriginalStartIso: string): Promise<void> {
    const event = await eventRepository.getById(id);
    if (!event?.recurrenceRule) return;
    const opts = RRule.parseString(event.recurrenceRule);
    const cutoff = new Date(cutoffOriginalStartIso);
    cutoff.setUTCSeconds(cutoff.getUTCSeconds() - 1);
    opts.until = cutoff;
    const newRule = RRule.optionsToString(opts).replace(/^DTSTART.*\n/, "");
    await execute(`UPDATE events SET recurrence_rule = $1, updated_at = $2 WHERE id = $3`, [newRule, nowIso(), id]);
  },

  // ---- overrides ----

  async upsertOverride(
    eventId: string,
    originalStartAt: string,
    patch: Partial<Omit<EventOverride, "id" | "eventId" | "originalStartAt" | "createdAt" | "updatedAt">>,
  ): Promise<EventOverride> {
    const existing = await selectOne<OverrideRow>(
      `SELECT * FROM event_overrides WHERE event_id = $1 AND original_start_at = $2`,
      [eventId, originalStartAt],
    );
    const now = nowIso();
    if (existing) {
      const merged = { ...rowToOverride(existing), ...patch };
      await execute(
        `UPDATE event_overrides SET is_cancelled=$1, override_start_at=$2, override_end_at=$3, override_title=$4, override_location=$5, override_notes=$6, override_color=$7, updated_at=$8 WHERE id=$9`,
        [
          merged.isCancelled ? 1 : 0,
          merged.overrideStartAt,
          merged.overrideEndAt,
          merged.overrideTitle,
          merged.overrideLocation,
          merged.overrideNotes,
          merged.overrideColor,
          now,
          existing.id,
        ],
      );
      return { ...merged, updatedAt: now };
    }
    const id = newId();
    await execute(
      `INSERT INTO event_overrides (id, event_id, original_start_at, is_cancelled, override_start_at, override_end_at, override_title, override_location, override_notes, override_color, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        id,
        eventId,
        originalStartAt,
        patch.isCancelled ? 1 : 0,
        patch.overrideStartAt ?? null,
        patch.overrideEndAt ?? null,
        patch.overrideTitle ?? null,
        patch.overrideLocation ?? null,
        patch.overrideNotes ?? null,
        patch.overrideColor ?? null,
        now,
        now,
      ],
    );
    return {
      id,
      eventId,
      originalStartAt,
      isCancelled: !!patch.isCancelled,
      overrideStartAt: patch.overrideStartAt ?? null,
      overrideEndAt: patch.overrideEndAt ?? null,
      overrideTitle: patch.overrideTitle ?? null,
      overrideLocation: patch.overrideLocation ?? null,
      overrideNotes: patch.overrideNotes ?? null,
      overrideColor: patch.overrideColor ?? null,
      createdAt: now,
      updatedAt: now,
    };
  },

  async cancelOccurrence(eventId: string, originalStartAt: string): Promise<void> {
    await eventRepository.upsertOverride(eventId, originalStartAt, { isCancelled: true });
  },
};
