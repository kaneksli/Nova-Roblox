import { useEffect, useRef, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { api } from "@/utils/api";
import type { SystemStats, RobloxProcessInfo } from "@/utils/types";

interface HistoryPoint {
  t: number;
  cpu: number;
  ramPct: number;
}

export default function SystemMonitor() {
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [processes, setProcesses] = useState<RobloxProcessInfo[]>([]);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const tick = useRef(0);

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const [s, procs] = await Promise.all([
          api.getSystemStats(),
          api.listRobloxProcesses(),
        ]);
        setStats(s);
        setProcesses(procs);
        tick.current += 1;
        setHistory((h) => {
          const next = [
            ...h,
            {
              t: tick.current,
              cpu: s.cpu_usage,
              ramPct: (s.memory_used_bytes / s.memory_total_bytes) * 100,
            },
          ];
          return next.slice(-30);
        });
      } catch {
        // monitoring is best-effort; a transient failure shouldn't crash the page
      }
    }, 1500);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">System Monitor</h1>
        <p className="text-nova-textDim text-sm mt-1">
          Загрузка системы и процессов Roblox в реальном времени
        </p>
      </header>

      <div className="grid grid-cols-2 gap-4">
        <div className="nova-card p-4">
          <h3 className="text-sm text-nova-textDim mb-2">
            CPU {stats ? `· ${stats.cpu_usage.toFixed(0)}%` : ""}
          </h3>
          <ResponsiveContainer width="100%" height={160}>
            <LineChart data={history}>
              <CartesianGrid stroke="#262638" strokeDasharray="3 3" />
              <XAxis dataKey="t" hide />
              <YAxis domain={[0, 100]} width={30} stroke="#9a9ab0" fontSize={11} />
              <Tooltip
                contentStyle={{ background: "#14141f", border: "1px solid #262638" }}
              />
              <Line type="monotone" dataKey="cpu" stroke="#7c5cff" dot={false} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="nova-card p-4">
          <h3 className="text-sm text-nova-textDim mb-2">RAM</h3>
          <ResponsiveContainer width="100%" height={160}>
            <LineChart data={history}>
              <CartesianGrid stroke="#262638" strokeDasharray="3 3" />
              <XAxis dataKey="t" hide />
              <YAxis domain={[0, 100]} width={30} stroke="#9a9ab0" fontSize={11} />
              <Tooltip
                contentStyle={{ background: "#14141f", border: "1px solid #262638" }}
              />
              <Line type="monotone" dataKey="ramPct" stroke="#00e5ff" dot={false} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <section className="nova-card p-5">
        <h2 className="font-medium mb-4">Процессы Roblox</h2>
        {processes.length === 0 ? (
          <p className="text-nova-textDim text-sm">Нет активных процессов.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-nova-textDim text-left">
              <tr>
                <th className="pb-2 font-normal">PID</th>
                <th className="pb-2 font-normal">Аккаунт</th>
                <th className="pb-2 font-normal">CPU</th>
                <th className="pb-2 font-normal">RAM</th>
                <th className="pb-2 font-normal">Запущен</th>
              </tr>
            </thead>
            <tbody>
              {processes.map((p) => (
                <tr key={p.pid} className="border-t border-nova-border">
                  <td className="py-2">{p.pid}</td>
                  <td className="py-2">{p.account_label ?? "—"}</td>
                  <td className="py-2">{p.cpu_usage.toFixed(0)}%</td>
                  <td className="py-2">{(p.memory_bytes / 1e6).toFixed(0)} MB</td>
                  <td className="py-2">{new Date(p.started_at).toLocaleTimeString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
