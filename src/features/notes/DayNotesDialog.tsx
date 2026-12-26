import { useEffect, useRef, useState } from "react";
import { format, addDays } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { NotesEditor } from "./NotesEditor";
import { useDayNoteStore } from "@/stores/dayNoteStore";
import { parseLocalDate, toLocalDateString, isToday } from "@/lib/dateUtils";
import { cn } from "@/lib/utils";

interface Props {
  date: string | null;
  onOpenChange: (open: boolean) => void;
  onNavigate: (date: string) => void;
}

/**
 * Each calendar day has exactly one free-form notes document — a full-page
 * editor (not a small popover) since it's meant to hold real writing,
 * images and links. Saves are autosaved with a short debounce.
 */
export function DayNotesDialog({ date, onOpenChange, onNavigate }: Props) {
  const loadNote = useDayNoteStore((s) => s.loadNote);
  const saveNote = useDayNoteStore((s) => s.saveNote);
  const [content, setContent] = useState("");
  const [loaded, setLoaded] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!date) return;
    setLoaded(false);
    loadNote(date).then((html) => {
      setContent(html);
      setLoaded(true);
    });
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [date]);

  function handleChange(html: string) {
    setContent(html);
    if (!date) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveNote(date, html), 500);
  }

  function navigate(days: number) {
    if (!date) return;
    // Flush any pending save before switching days.
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveNote(date, content);
    }
    onNavigate(toLocalDateString(addDays(parseLocalDate(date), days)));
  }

  if (!date) return null;
  const d = parseLocalDate(date);

  return (
    <Dialog
      open={!!date}
      onOpenChange={(open) => {
        if (!open && saveTimer.current) {
          clearTimeout(saveTimer.current);
          saveNote(date, content);
        }
        onOpenChange(open);
      }}
    >
      <DialogContent className="flex h-[78vh] w-[92vw] max-w-2xl flex-col gap-0 p-0">
        <div className="flex shrink-0 items-center justify-between border-b border-border px-5 py-3">
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => navigate(1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex flex-col items-center">
            <span className={cn("text-[15px] font-semibold", isToday(date) && "text-primary")}>{format(d, "EEEE, MMMM d")}</span>
            <span className="text-[11px] text-muted-foreground">{format(d, "yyyy")}</span>
          </div>
          <div className="w-[68px]" />
        </div>
        <div className="min-h-0 flex-1 px-5 py-4">
          {loaded && <NotesEditor content={content} onChange={handleChange} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
