import { execute, select } from "../client";
import { nowIso } from "@/lib/dateUtils";
import type { Todo } from "@/types/todo";

interface TodoRow {
  id: string;
  title: string;
  is_done: number;
  created_at: string;
  completed_at: string | null;
}

const rowToTodo = (r: TodoRow): Todo => ({
  id: r.id,
  title: r.title,
  isDone: !!r.is_done,
  createdAt: r.created_at,
  completedAt: r.completed_at,
});

export const todoRepository = {
  async listAll(): Promise<Todo[]> {
    const rows = await select<TodoRow>(`SELECT * FROM todos ORDER BY created_at ASC`);
    return rows.map(rowToTodo);
  },

  async create(id: string, title: string): Promise<Todo> {
    const now = nowIso();
    await execute(`INSERT INTO todos (id, title, is_done, created_at, completed_at) VALUES ($1,$2,0,$3,NULL)`, [
      id,
      title.trim(),
      now,
    ]);
    return { id, title: title.trim(), isDone: false, createdAt: now, completedAt: null };
  },

  async setDone(id: string, isDone: boolean): Promise<void> {
    await execute(`UPDATE todos SET is_done = $1, completed_at = $2 WHERE id = $3`, [
      isDone ? 1 : 0,
      isDone ? nowIso() : null,
      id,
    ]);
  },

  async remove(id: string): Promise<void> {
    await execute(`DELETE FROM todos WHERE id = $1`, [id]);
  },
};
