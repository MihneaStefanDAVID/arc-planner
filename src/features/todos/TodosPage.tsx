import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useTodoStore } from "@/stores/todoStore";
import { cn } from "@/lib/utils";
import type { Todo } from "@/types/todo";

export function TodosPage() {
  const { todos, loaded, loadAll, addTodo, toggleTodo, removeTodo } = useTodoStore();
  const [draft, setDraft] = useState("");

  useEffect(() => {
    if (!loaded) loadAll();
  }, [loaded]);

  const active = todos.filter((t) => !t.isDone);
  const done = todos.filter((t) => t.isDone);

  async function submit() {
    if (!draft.trim()) return;
    await addTodo(draft);
    setDraft("");
  }

  return (
    <div className="mx-auto flex h-full max-w-xl flex-col overflow-y-auto px-8 py-10">
      <div data-tauri-drag-region className="h-2 shrink-0" />
      <h1 className="text-[26px] font-semibold tracking-tight">To Do</h1>
      <p className="mt-1 text-[13px] text-muted-foreground">One simple list for everything.</p>

      <div className="mt-6">
        <Input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Add something…"
          className="h-10 text-[14px]"
        />
      </div>

      <div className="mt-4 flex flex-col">
        {active.length === 0 && done.length === 0 && (
          <div className="px-1 py-10 text-center text-[13px] text-muted-foreground/70">Nothing here yet.</div>
        )}
        {active.map((t) => (
          <TodoRow key={t.id} todo={t} onToggle={() => toggleTodo(t.id)} onRemove={() => removeTodo(t.id)} />
        ))}
      </div>

      {done.length > 0 && (
        <div className="mt-4 flex flex-col opacity-50">
          <div className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Done ({done.length})
          </div>
          {done.map((t) => (
            <TodoRow key={t.id} todo={t} onToggle={() => toggleTodo(t.id)} onRemove={() => removeTodo(t.id)} />
          ))}
        </div>
      )}
    </div>
  );
}

function TodoRow({ todo, onToggle, onRemove }: { todo: Todo; onToggle: () => void; onRemove: () => void }) {
  return (
    <div className="group flex items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-accent/50">
      <Checkbox checked={todo.isDone} onCheckedChange={onToggle} />
      <span className={cn("flex-1 text-[13.5px]", todo.isDone && "text-muted-foreground line-through")}>{todo.title}</span>
      <button onClick={onRemove} className="text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
