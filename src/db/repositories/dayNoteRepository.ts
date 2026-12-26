import { execute, select, selectOne } from "../client";
import { nowIso } from "@/lib/dateUtils";
import type { DayNote } from "@/types/dayNote";

interface DayNoteRow {
  date: string;
  content: string;
  created_at: string;
  updated_at: string;
}

const rowToNote = (r: DayNoteRow): DayNote => ({
  date: r.date,
  content: r.content,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export const dayNoteRepository = {
  async getByDate(date: string): Promise<DayNote | null> {
    const row = await selectOne<DayNoteRow>(`SELECT * FROM day_notes WHERE date = $1`, [date]);
    return row ? rowToNote(row) : null;
  },

  /** Dates within [start,end] that have a non-empty note — for calendar "has a note" indicators. */
  async listDatesWithContent(start: string, end: string): Promise<string[]> {
    const rows = await select<{ date: string }>(
      `SELECT date FROM day_notes WHERE date BETWEEN $1 AND $2 AND TRIM(content) NOT IN ('', '<p></p>')`,
      [start, end],
    );
    return rows.map((r) => r.date);
  },

  async save(date: string, content: string): Promise<DayNote> {
    const existing = await dayNoteRepository.getByDate(date);
    const now = nowIso();
    if (existing) {
      await execute(`UPDATE day_notes SET content = $1, updated_at = $2 WHERE date = $3`, [content, now, date]);
      return { ...existing, content, updatedAt: now };
    }
    await execute(`INSERT INTO day_notes (date, content, created_at, updated_at) VALUES ($1,$2,$3,$3)`, [date, content, now]);
    return { date, content, createdAt: now, updatedAt: now };
  },
};
