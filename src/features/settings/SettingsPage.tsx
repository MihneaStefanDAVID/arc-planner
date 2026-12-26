import type { ReactNode } from "react";
import { Download } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useSettingsStore } from "@/stores/settingsStore";
import { useEventStore } from "@/stores/eventStore";
import { toast } from "@/stores/toastStore";

export function SettingsPage() {
  const { settings, setSetting } = useSettingsStore();

  async function exportData() {
    const events = useEventStore.getState().events;
    const payload = { exportedAt: new Date().toISOString(), events: Object.values(events), settings };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `arc-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Export downloaded");
  }

  return (
    <div className="mx-auto flex h-full max-w-xl flex-col overflow-y-auto px-8 py-10">
      <div data-tauri-drag-region className="h-2 shrink-0" />
      <h1 className="text-[26px] font-semibold tracking-tight">Settings</h1>

      <Section title="General">
        <Row label="Start of week">
          <Select value={settings.weekStart} onValueChange={(v) => setSetting("weekStart", v as any)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="monday">Monday</SelectItem>
              <SelectItem value="sunday">Sunday</SelectItem>
            </SelectContent>
          </Select>
        </Row>
        <Row label="Time format">
          <Select value={settings.timeFormat} onValueChange={(v) => setSetting("timeFormat", v as any)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="24h">24-hour</SelectItem>
              <SelectItem value="12h">12-hour</SelectItem>
            </SelectContent>
          </Select>
        </Row>
        <Row label="Default calendar view">
          <Select value={settings.defaultCalendarView} onValueChange={(v) => setSetting("defaultCalendarView", v as any)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="day">Day</SelectItem>
              <SelectItem value="week">Week</SelectItem>
              <SelectItem value="month">Month</SelectItem>
            </SelectContent>
          </Select>
        </Row>
      </Section>

      <Section title="Appearance">
        <Row label="Theme">
          <Select value={settings.appearance} onValueChange={(v) => setSetting("appearance", v as any)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="light">Light</SelectItem>
              <SelectItem value="dark">Dark</SelectItem>
              <SelectItem value="system">System</SelectItem>
            </SelectContent>
          </Select>
        </Row>
      </Section>

      <Section title="Calendar">
        <Row label="Default event duration (minutes)">
          <Input
            type="number"
            className="w-24"
            value={settings.defaultEventDurationMinutes}
            onChange={(e) => setSetting("defaultEventDurationMinutes", Number(e.target.value))}
          />
        </Row>
        <Row label="Day starts at">
          <Input
            type="number"
            min={0}
            max={23}
            className="w-24"
            value={settings.calendarStartHour}
            onChange={(e) => setSetting("calendarStartHour", Number(e.target.value))}
          />
        </Row>
        <Row label="Day ends at">
          <Input
            type="number"
            min={1}
            max={24}
            className="w-24"
            value={settings.calendarEndHour}
            onChange={(e) => setSetting("calendarEndHour", Number(e.target.value))}
          />
        </Row>
        <Row label="Time slot interval (minutes)">
          <Select value={String(settings.calendarSlotMinutes)} onValueChange={(v) => setSetting("calendarSlotMinutes", Number(v))}>
            <SelectTrigger className="w-24">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[15, 30, 60].map((m) => (
                <SelectItem key={m} value={String(m)}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Row>
      </Section>

      <Section title="Data">
        <Row label="Export all data as JSON">
          <Button variant="outline" size="sm" onClick={exportData} className="gap-1.5">
            <Download className="h-3.5 w-3.5" /> Export
          </Button>
        </Row>
        <Row label="Database location">
          <span className="text-[12px] text-muted-foreground">App data directory · arc.db</span>
        </Row>
      </Section>

      <div className="h-10" />
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-6">
      <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</div>
      <div className="flex flex-col divide-y divide-border">{children}</div>
      <Separator className="mt-4 opacity-0" />
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between py-2.5 text-[13.5px]">
      <span>{label}</span>
      {children}
    </div>
  );
}
