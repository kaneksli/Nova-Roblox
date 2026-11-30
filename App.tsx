import { useEffect } from "react";
import { Routes, Route, useNavigate } from "react-router-dom";
import { listen } from "@tauri-apps/api/event";
import Sidebar from "./components/Sidebar";
import { useUiSettings } from "./hooks/useUiSettings";
import { useHotkeys } from "./hooks/useHotkeys";
import Dashboard from "./pages/Dashboard";
import Accounts from "./pages/Accounts";
import MultiInstance from "./pages/MultiInstance";
import GameSettings from "./pages/GameSettings";
import Customization from "./pages/Customization";
import Plugins from "./pages/Plugins";
import SystemMonitor from "./pages/SystemMonitor";
import ActivityLogs from "./pages/ActivityLogs";
import SettingsPage from "./pages/Settings";

export default function App() {
  const load = useUiSettings((s) => s.load);
  const loadHotkeys = useHotkeys((s) => s.load);
  const navigate = useNavigate();

  useEffect(() => {
    load();
    loadHotkeys();
  }, [load, loadHotkeys]);

  useEffect(() => {
    // "toggle_visibility" is handled entirely in Rust (it needs to work
    // even if the webview is unfocused); everything else is routed here
    // since the frontend already owns that logic (navigation, which
    // account/place to quick-launch, refreshing the currently open page).
    const unlistenPromise = listen<string>("nova://hotkey", (event) => {
      switch (event.payload) {
        case "open_dashboard":
          navigate("/");
          break;
        case "open_accounts":
          navigate("/accounts");
          break;
        case "open_settings":
          navigate("/settings");
          break;
        case "quick_launch":
        case "refresh_stats":
          // Broadcast so whichever page is open can react (e.g. Dashboard
          // re-fetches stats, or triggers its own quick-launch button).
          window.dispatchEvent(new CustomEvent(`nova:${event.payload}`));
          break;
      }
    });
    return () => {
      unlistenPromise.then((unlisten) => unlisten());
    };
  }, [navigate]);

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-y-auto p-6">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/accounts" element={<Accounts />} />
          <Route path="/multi-instance" element={<MultiInstance />} />
          <Route path="/game-settings" element={<GameSettings />} />
          <Route path="/customization" element={<Customization />} />
          <Route path="/plugins" element={<Plugins />} />
          <Route path="/system-monitor" element={<SystemMonitor />} />
          <Route path="/activity-logs" element={<ActivityLogs />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </main>
    </div>
  );
}
