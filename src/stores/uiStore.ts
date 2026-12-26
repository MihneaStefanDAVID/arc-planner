import { create } from "zustand";
import type { EventDialogState } from "@/features/calendar/EventDialog";

interface UIState {
  eventDialogState: EventDialogState | null;
  notesDate: string | null;
  openEventDialog: (state: EventDialogState) => void;
  closeEventDialog: () => void;
  openNotes: (date: string) => void;
  closeNotes: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  eventDialogState: null,
  notesDate: null,
  openEventDialog: (state) => set({ eventDialogState: state }),
  closeEventDialog: () => set({ eventDialogState: null }),
  openNotes: (date) => set({ notesDate: date }),
  closeNotes: () => set({ notesDate: null }),
}));
