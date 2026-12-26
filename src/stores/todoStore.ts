import { create } from "zustand";
import { todoRepository } from "@/db/repositories/todoRepository";
import { newId } from "@/lib/id";
import { nowIso } from "@/lib/dateUtils";
import { toast } from "./toastStore";
import type { Todo } from "@/types/todo";

interface TodoState {
  todos: Todo[];
  loaded: boolean;
  loadAll: () => Promise<void>;
  addTodo: (title: string) => Promise<void>;
  toggleTodo: (id: string) => Promise<void>;
  removeTodo: (id: string) => Promise<void>;
}

export const useTodoStore = create<TodoState>((set, get) => ({
  todos: [],
  loaded: false,

  loadAll: async () => {
    const todos = await todoRepository.listAll();
    set({ todos, loaded: true });
  },

  addTodo: async (title) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const id = newId();
    const optimistic: Todo = { id, title: trimmed, isDone: false, createdAt: nowIso(), completedAt: null };
    set((s) => ({ todos: [...s.todos, optimistic] }));
    try {
      await todoRepository.create(id, trimmed);
    } catch (err) {
      set((s) => ({ todos: s.todos.filter((t) => t.id !== id) }));
      toast(`Couldn't add: ${err}`);
    }
  },

  toggleTodo: async (id) => {
    const prev = get().todos.find((t) => t.id === id);
    if (!prev) return;
    const nextDone = !prev.isDone;
    set((s) => ({
      todos: s.todos.map((t) => (t.id === id ? { ...t, isDone: nextDone, completedAt: nextDone ? nowIso() : null } : t)),
    }));
    try {
      await todoRepository.setDone(id, nextDone);
    } catch (err) {
      set((s) => ({ todos: s.todos.map((t) => (t.id === id ? prev : t)) }));
      toast(`Couldn't update: ${err}`);
    }
  },

  removeTodo: async (id) => {
    const prev = get().todos.find((t) => t.id === id);
    const prevIndex = get().todos.findIndex((t) => t.id === id);
    if (!prev) return;
    set((s) => ({ todos: s.todos.filter((t) => t.id !== id) }));
    toast("Removed", {
      label: "Undo",
      onAction: async () => {
        set((s) => {
          const next = [...s.todos];
          next.splice(prevIndex, 0, prev);
          return { todos: next };
        });
        try {
          await todoRepository.create(prev.id, prev.title);
          if (prev.isDone) await todoRepository.setDone(prev.id, true);
        } catch {
          // best-effort restore
        }
      },
    });
    try {
      await todoRepository.remove(id);
    } catch (err) {
      set((s) => {
        const next = [...s.todos];
        next.splice(prevIndex, 0, prev);
        return { todos: next };
      });
      toast(`Couldn't remove: ${err}`);
    }
  },
}));
