<img src="branding/icon-1024.png" width="112" alt="Arc icon">

# Arc

**A simple desktop planner: a calendar, a page of notes for every day, and one to-do list.**

Everything is stored on your own computer. There is no account, no cloud and no sync.

*(Not related to the Arc web browser.)*

## What you can do

**Calendar**
- Day, week and month views
- Drag across the calendar to create an event; drag an event to move or resize it
- Repeating events: every N days, weeks, months or years, forever or until a date
- Change a repeating event for *this one*, *this and future ones*, or *all of them*
- Color, location, link and notes on each event

**Day notes**
- Click a date to open that day's page
- Headings, lists, quotes, links and images (paste, drop or browse)
- Saves automatically; a dot marks days that have notes

**To Do**
- One list for everything: add, tick off, remove

**Settings**
- Light, dark or system theme, first day of the week, 12/24-hour time, visible hours and default view

## Where your data lives

Events, notes and to-dos are in a SQLite database called `arc.db` in the app's data folder; images from notes are saved as files beside it.

The **Export** button in Settings saves settings and the events loaded in the current session as JSON. It does **not** include notes, to-dos or changes made to single occurrences of a repeating event, so for a full backup copy the app's data folder.

## Built with

[Tauri 2](https://tauri.app) (Rust) for the desktop app, React + TypeScript + Tailwind CSS for the interface, FullCalendar for the calendar, Tiptap for the notes editor, and SQLite for storage.

## Run and build

You need [Node.js](https://nodejs.org), [Rust](https://rustup.rs) and the [Tauri prerequisites](https://tauri.app/start/prerequisites/).

```bash
npm install
npm run tauri dev     # run in development
npm run tauri build   # build the app
```

The built app ends up in `src-tauri/target/release/bundle/`.

## Project layout

| Folder | Contents |
| --- | --- |
| `src/features/` | Calendar, notes, to-do and settings screens |
| `src/stores/` | App state (Zustand) |
| `src/db/` | Database queries |
| `src/lib/recurrence.ts` | Repeating-event logic |
| `src-tauri/` | Rust shell, permissions and database migrations |
