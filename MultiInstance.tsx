import { useEffect, useState } from "react";
import { api } from "@/utils/api";
import type { RobloxProcessInfo, CompatibilityReport } from "@/utils/types";

export default function MultiInstance() {
  const [processes, setProcesses] = useState<RobloxProcessInfo[]>([]);
  const [compat, setCompat] = useState<CompatibilityReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const [procs, report] = await Promise.all([
        api.listRobloxProcesses(),
        api.checkCompatibility(),
      ]);
      setProcesses(procs);
      setCompat(report);
      setError(null);
    } catch (e) {
      setError(String(e));
    }
  }

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Multi-Instance Manager</h1>
        <p className="text-nova-textDim text-sm mt-1">
          Управление запущенными процессами официального Roblox Player
        </p>
      </header>

      {error && (
        <div className="nova-card border-nova-danger/40 p-4 text-nova-danger text-sm">
          {error}
        </div>
      )}

      <div className="nova-card p-4 border-nova-warning/30 bg-nova-warning/5">
        <h3 className="text-sm font-medium text-nova-warning mb-1">
          Важно: ограничения Roblox
        </h3>
        <p className="text-xs text-nova-textDim leading-relaxed">
          Официальный Roblox Player по умолчанию не позволяет запускать несколько клиентов
          одновременно на одной машине — это ограничение самой платформы, а не Nova. Nova не
          использует инжекторы, модифицированные .exe или обход системной блокировки (mutex),
          так как это напрямую запрещено разделом 6 правил проекта и может привести к блокировке
          аккаунта. Этот раздел показывает только реально запущенные официальные процессы и
          позволяет ими управлять (просмотр, завершение). Если Roblox официально разрешит
          параллельный запуск через поддерживаемый механизм, Nova будет обновлена соответствующим
          образом.
        </p>
      </div>

      {compat && (
        <div className="nova-card p-4 flex items-center gap-3">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              compat.safe_to_launch ? "bg-nova-success" : "bg-nova-danger"
            }`}
          />
          <span className="text-sm">
            {compat.safe_to_launch
              ? "Конфигурация безопасна для запуска"
              : "Обнаружена небезопасная конфигурация — запуск заблокирован"}
          </span>
        </div>
      )}

      <section className="nova-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-medium">Запущенные процессы ({processes.length})</h2>
          {processes.length > 0 && (
            <button
              className="nova-btn-danger text-sm"
              onClick={() => api.terminateAllProcesses().then(refresh)}
            >
              Завершить все
            </button>
          )}
        </div>

        {processes.length === 0 ? (
          <p className="text-nova-textDim text-sm">Процессы Roblox не обнаружены.</p>
        ) : (
          <div className="space-y-2">
            {processes.map((p) => (
              <div
                key={p.pid}
                className="flex items-center justify-between bg-nova-surfaceAlt/50 rounded-lg px-4 py-3"
              >
                <div>
                  <div className="text-sm font-medium">
                    {p.account_label ?? p.name} · PID {p.pid}
                  </div>
                  <div className="text-xs text-nova-textDim">
                    Запущен: {new Date(p.started_at).toLocaleTimeString()} · CPU{" "}
                    {p.cpu_usage.toFixed(0)}% · RAM {(p.memory_bytes / 1e6).toFixed(0)} MB
                  </div>
                </div>
                <button
                  className="nova-btn-secondary text-sm py-1 px-3"
                  onClick={() => api.terminateProcess(p.pid).then(refresh)}
                >
                  Завершить
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
