import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { RecurrenceEditScope } from "@/types/event";

interface Props {
  open: boolean;
  action: "edit" | "delete";
  onOpenChange: (open: boolean) => void;
  onChoose: (scope: RecurrenceEditScope) => void;
}

export function RecurrenceScopeDialog({ open, action, onOpenChange, onChoose }: Props) {
  const verb = action === "edit" ? "Edit" : "Delete";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{verb} recurring event</DialogTitle>
          <DialogDescription>This event repeats. What should this apply to?</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-1.5 pt-1">
          <Button variant="outline" className="justify-start" onClick={() => onChoose("this")}>
            {verb} this event
          </Button>
          <Button variant="outline" className="justify-start" onClick={() => onChoose("future")}>
            {verb} this and future events
          </Button>
          <Button variant="outline" className="justify-start" onClick={() => onChoose("all")}>
            {verb} the entire series
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
