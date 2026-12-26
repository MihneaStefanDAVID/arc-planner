import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { CalendarDays, ListChecks, Settings } from "lucide-react";
import { AppIcon } from "@/components/AppIcon";
import { cn } from "@/lib/utils";

/**
 * The whole app is the calendar (plus one global to-do list); this is the
 * only chrome around it — branding, and the app's three destinations.
 */
export function TopBar() {
  return (
    <div data-tauri-drag-region className="flex h-10 shrink-0 items-center justify-between border-b border-border pl-[76px] pr-2">
      <div className="flex items-center gap-2">
        <AppIcon size={15} className="text-primary" />
        <span className="text-[13px] font-semibold tracking-tight">Arc</span>
      </div>
      <nav className="flex items-center gap-0.5">
        <NavIconLink to="/" label="Calendar">
          <CalendarDays className="h-4 w-4" />
        </NavIconLink>
        <NavIconLink to="/todos" label="To Do">
          <ListChecks className="h-4 w-4" />
        </NavIconLink>
        <NavIconLink to="/settings" label="Settings">
          <Settings className="h-4 w-4" />
        </NavIconLink>
      </nav>
    </div>
  );
}

function NavIconLink({ to, label, children }: { to: string; label: string; children: ReactNode }) {
  return (
    <NavLink
      to={to}
      end={to === "/"}
      title={label}
      className={({ isActive }) =>
        cn(
          "flex h-7 w-7 items-center justify-center rounded-md transition-colors",
          isActive ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
        )
      }
    >
      {children}
    </NavLink>
  );
}
