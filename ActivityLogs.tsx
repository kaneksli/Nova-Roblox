import { useEffect, useState } from "react";
import { api } from "@/utils/api";
import type { LogEntry } from "@/utils/types";

const LEVEL_COLOR: Record<LogEntry["level"], string> = {
  info: "text-nova-textDim",
  warning: "text-nova-warning",
  error: "text-nova-danger",
};

export default function ActivityLogs() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState<"all" | LogEntry["level"]>("all");

  async function refresh() {
    setLogs(await api.listLogs());
  }

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 4000);
    return () => clearInterval(interval);
  }, []);

  const filtered = logs.filter(
    (l) =>
      (levelFilter === "all" || l.level === levelFilter) &&
      l.message.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Activity Logs</h1>
          <p className="text-nova-textDim text-sm mt-1">История событий приложения</p>
        </div>
        <button
          className="nova-btn-secondary"
          onClick={() => api.clearLogs().then(refresh)}
        >
          Очистить историю
        </button>
      </header>

      <div className="flex gap-3">
        <input
          className="nova-input flex-1"
          placeholder="Поиск по сообщению..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="nova-input"
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value as typeof levelFilter)}
        >
          <option value="all">Все уровни</option>
          <option value="info">Info</option>
          <option value="warning">Warning</option>
          <option value="error">Error</option>
        </select>
      </div>

      <div className="nova-card divide-y divide-nova-border">
        {filtered.length === 0 ? (
          <p className="p-5 text-nova-textDim text-sm">Записей не найдено.</p>
        ) : (
          filtered.map((log) => (
            <div key={log.id} className="px-5 py-3 flex items-center gap-4 text-sm">
              <span className="text-nova-textDim w-20 shrink-0">
                {new Date(log.timestamp).toLocaleTimeString()}
              </span>
              <span className={`w-16 shrink-0 uppercase text-xs ${LEVEL_COLOR[log.level]}`}>
                {log.level}
              </span>
              <span className="truncate">{log.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
