import { useEffect, useState, type ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/features/layout/AppShell";
import { CalendarPage } from "@/features/calendar/CalendarPage";
import { TodosPage } from "@/features/todos/TodosPage";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTheme } from "@/hooks/useTheme";

function Boot({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const loadSettings = useSettingsStore((s) => s.loadAll);

  useEffect(() => {
    loadSettings().then(() => setReady(true));
  }, []);

  useTheme();

  if (!ready) {
    return <div className="flex h-screen w-screen items-center justify-center bg-background text-sm text-muted-foreground">Loading…</div>;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <Boot>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<CalendarPage />} />
          <Route path="/todos" element={<TodosPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Boot>
  );
}
