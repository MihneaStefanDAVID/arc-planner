import { Outlet } from "react-router-dom";
import { TopBar } from "./TopBar";
import { Toaster } from "@/components/ui/toaster";
import { EventDialog } from "@/features/calendar/EventDialog";
import { DayNotesDialog } from "@/features/notes/DayNotesDialog";
import { useUIStore } from "@/stores/uiStore";

export function AppShell() {
  const eventDialogState = useUIStore((s) => s.eventDialogState);
  const closeEventDialog = useUIStore((s) => s.closeEventDialog);
  const notesDate = useUIStore((s) => s.notesDate);
  const openNotes = useUIStore((s) => s.openNotes);
  const closeNotes = useUIStore((s) => s.closeNotes);

  return (
    <>
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-background text-foreground">
        <TopBar />
        <main className="min-h-0 flex-1 overflow-hidden">
          <Outlet />
        </main>
      </div>
      <EventDialog state={eventDialogState} onClose={closeEventDialog} />
      <DayNotesDialog date={notesDate} onOpenChange={(open) => !open && closeNotes()} onNavigate={openNotes} />
      <Toaster />
    </>
  );
}
