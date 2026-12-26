import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { RECURRENCE_UNIT_LABEL, type RecurrenceConfig, type RecurrenceUnit } from "@/lib/recurrence";
import { todayLocalDate } from "@/lib/dateUtils";

/**
 * General recurrence editor: once vs. recurring; when recurring, an interval
 * ("every N day/week/month/year") and an end condition (never, or on a
 * specific date). Shared between event creation/editing and task recurrence.
 */
export function RecurrenceEditor({
  value,
  onChange,
  labelWidthClass = "w-20",
}: {
  value: RecurrenceConfig;
  onChange: (next: RecurrenceConfig) => void;
  labelWidthClass?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className={`shrink-0 text-muted-foreground ${labelWidthClass}`}>Repeat</span>
        <Select value={value.enabled ? "recurring" : "once"} onValueChange={(v) => onChange({ ...value, enabled: v === "recurring" })}>
          <SelectTrigger className="h-7 flex-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="once">Once</SelectItem>
            <SelectItem value="recurring">Recurring</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {value.enabled && (
        <>
          <div className="flex items-center gap-2">
            <span className={`shrink-0 text-muted-foreground ${labelWidthClass}`}>Every</span>
            <Input
              type="number"
              min={1}
              className="h-7 w-16"
              value={value.interval}
              onChange={(e) => onChange({ ...value, interval: Math.max(1, Number(e.target.value) || 1) })}
            />
            <Select value={value.unit} onValueChange={(v) => onChange({ ...value, unit: v as RecurrenceUnit })}>
              <SelectTrigger className="h-7 flex-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(RECURRENCE_UNIT_LABEL) as RecurrenceUnit[]).map((u) => (
                  <SelectItem key={u} value={u}>
                    {value.interval === 1 ? RECURRENCE_UNIT_LABEL[u].singular : RECURRENCE_UNIT_LABEL[u].plural}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <span className={`shrink-0 text-muted-foreground ${labelWidthClass}`}>Ends</span>
            <Select
              value={value.end}
              onValueChange={(v) =>
                onChange({ ...value, end: v as "never" | "on", untilDate: v === "on" ? value.untilDate ?? todayLocalDate() : null })
              }
            >
              <SelectTrigger className="h-7 w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="never">Never</SelectItem>
                <SelectItem value="on">On date</SelectItem>
              </SelectContent>
            </Select>
            {value.end === "on" && (
              <Input
                type="date"
                className="h-7 flex-1"
                value={value.untilDate ?? ""}
                onChange={(e) => onChange({ ...value, untilDate: e.target.value })}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}
