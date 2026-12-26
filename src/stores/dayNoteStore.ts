import { create } from "zustand";
import { dayNoteRepository } from "@/db/repositories/dayNoteRepository";
import { toast } from "./toastStore";

interface DayNoteState {
  /** date -> HTML content, for dates that have been loaded. */
  notes: Record<string, string>;
  /** dates known to have a (non-empty) note, for calendar indicators. */
  datesWithNotes: Set<string>;
  loadNote: (date: string) => Promise<string>;
  loadIndicatorsForRange: (start: string, end: string) => Promise<void>;
  saveNote: (date: string, content: string) => Promise<void>;
}

function isEmptyContent(html: string): boolean {
  const trimmed = html.trim();
  return trimmed === "" || trimmed === "<p></p>";
}

export const useDayNoteStore = create<DayNoteState>((set, get) => ({
  notes: {},
  datesWithNotes: new Set(),

  loadNote: async (date) => {
    if (date in get().notes) return get().notes[date];
    const note = await dayNoteRepository.getByDate(date);
    const content = note?.content ?? "";
    set((s) => ({ notes: { ...s.notes, [date]: content } }));
    return content;
  },

  loadIndicatorsForRange: async (start, end) => {
    const dates = await dayNoteRepository.listDatesWithContent(start, end);
    set((s) => ({ datesWithNotes: new Set([...s.datesWithNotes, ...dates]) }));
  },

  saveNote: async (date, content) => {
    const prev = get().notes[date];
    set((s) => ({ notes: { ...s.notes, [date]: content } }));
    try {
      await dayNoteRepository.save(date, content);
    } catch (err) {
      set((s) => ({ notes: { ...s.notes, [date]: prev ?? "" } }));
      toast(`Couldn't save note: ${err}`);
      return;
    }
    set((s) => {
      const next = new Set(s.datesWithNotes);
      if (isEmptyContent(content)) next.delete(date);
      else next.add(date);
      return { datesWithNotes: next };
    });
  },
}));
