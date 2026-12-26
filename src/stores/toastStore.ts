import { create } from "zustand";
import { newId } from "@/lib/id";

export interface ToastAction {
  label: string;
  onAction: () => void;
}

export interface Toast {
  id: string;
  message: string;
  action?: ToastAction;
  durationMs: number;
}

interface ToastState {
  toasts: Toast[];
  push: (message: string, action?: ToastAction, durationMs?: number) => void;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (message, action, durationMs = 5000) => {
    const id = newId();
    set((s) => ({ toasts: [...s.toasts, { id, message, action, durationMs }] }));
    if (durationMs > 0) {
      setTimeout(() => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      }, durationMs);
    }
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export function toast(message: string, action?: ToastAction, durationMs?: number) {
  useToastStore.getState().push(message, action, durationMs);
}
