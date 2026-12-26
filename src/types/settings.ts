export type WeekStart = "monday" | "sunday";
export type TimeFormat = "24h" | "12h";
export type DefaultCalendarView = "day" | "week" | "month";
export type AppearanceMode = "light" | "dark" | "system";

export interface Settings {
  weekStart: WeekStart;
  timeFormat: TimeFormat;
  defaultCalendarView: DefaultCalendarView;
  appearance: AppearanceMode;
  defaultEventDurationMinutes: number;
  calendarStartHour: number;
  calendarEndHour: number;
  calendarSlotMinutes: number;
}

export const DEFAULT_SETTINGS: Settings = {
  weekStart: "monday",
  timeFormat: "24h",
  defaultCalendarView: "week",
  appearance: "system",
  defaultEventDurationMinutes: 60,
  calendarStartHour: 0,
  calendarEndHour: 24,
  calendarSlotMinutes: 30,
};
