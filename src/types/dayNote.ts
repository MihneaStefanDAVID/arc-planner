export interface DayNote {
  date: string; // local date 'YYYY-MM-DD'
  content: string; // sanitized HTML from the notes editor
  createdAt: string;
  updatedAt: string;
}
