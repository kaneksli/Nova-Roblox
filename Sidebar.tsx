import { NavLink } from "react-router-dom";
import { useUiSettings } from "@/hooks/useUiSettings";
import {
  LayoutDashboard,
  Users,
  Layers,
  SlidersHorizontal,
  Palette,
  Puzzle,
  Activity,
  ScrollText,
  Settings,
} from "lucide-react";

export const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/accounts", label: "Accounts", icon: Users },
  { to: "/multi-instance", label: "Multi-Instance", icon: Layers },
  { to: "/game-settings", label: "Game Settings", icon: SlidersHorizontal },
  { to: "/customization", label: "Customization", icon: Palette },
  { to: "/plugins", label: "Plugins", icon: Puzzle },
  { to: "/system-monitor", label: "System Monitor", icon: Activity },
  { to: "/activity-logs", label: "Activity Logs", icon: ScrollText },
  { to: "/settings", label: "Settings", icon: Settings },
];

export default function Sidebar() {
  const hiddenSections = useUiSettings((s) => s.settings.hiddenSections);
  const visibleItems = NAV_ITEMS.filter(
    (item) => item.to === "/" || item.to === "/settings" || !hiddenSections.includes(item.to)
  );

  return (
    <aside className="w-60 shrink-0 h-screen bg-nova-surface/60 border-r border-nova-border flex flex-col">
      <div className="px-5 py-5 flex items-center gap-2">
        <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-nova-accent to-nova-accentAlt shadow-neon" />
        <span className="font-semibold text-lg tracking-wide">Nova</span>
      </div>
      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {visibleItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                isActive
                  ? "bg-nova-accent/15 text-nova-accent border border-nova-accent/30"
                  : "text-nova-textDim hover:bg-nova-surfaceAlt hover:text-nova-text"
              }`
            }
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="px-5 py-4 text-xs text-nova-textDim border-t border-nova-border">
        Nova Client v0.1.0
      </div>
    </aside>
  );
}
