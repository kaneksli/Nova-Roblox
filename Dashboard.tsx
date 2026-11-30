import { useEffect, useState } from "react";
import { api } from "@/utils/api";
import type { Account, SystemStats, RobloxProcessInfo } from "@/utils/types";

export default function Dashboard() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [processes, setProcesses] = useState<RobloxProcessInfo[]>([]);
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [placeIdPromptFor, setPlaceIdPromptFor] = useState<string | null>(null);
  const [placeIdInput, setPlaceIdInput] = useState("");

  async function refresh() {
    try {
      const [accs, procs, sysStats] = await Promise.all([
        api.listAccounts(),
        api.listRobloxProcesses(),
        api.getSystemStats(),
      ]);
      setAccounts(accs);
      setProcesses(procs);
      setStats(sysStats);
      setError(null);
    } catch (e) {
      setError(String(e));
    }
  }

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 3000);
    const onRefreshStats = () => refresh();
    window.addEventListener("nova:refresh_stats", onRefreshStats);
    return () => {
      clearInterval(interval);
      window.removeEventListener("nova:refresh_stats", onRefreshStats);
    };
  }, []);

  useEffect(() => {
    // Separate effect so the hotkey always sees the latest accounts list
    // without re-registering the polling interval above on every refresh.
    const onQuickLaunch = () => {
      const fav = accounts.find((a) => a.is_favorite) ?? accounts[0];
      if (fav) handlePrimaryAction(fav);
    };
    window.addEventListener("nova:quick_launch", onQuickLaunch);
    return () => window.removeEventListener("nova:quick_launch", onQuickLaunch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accounts]);

  // The primary action per account: if Nova already knows which game this
  // account was last launched into, one click switches straight to it
  // (closing any running session first, since Roblox only supports one
  // active session at a time). Otherwise it asks for a Place ID just this
  // once — every launch after that is a single click too.
  async function handlePrimaryAction(acc: Account) {
    setError(null);
    if (acc.last_place_id) {
      setBusyId(acc.id);
      try {
        await api.quickSwitchAccount(acc.id);
      } catch (e) {
        setError(String(e));
      } finally {
        setBusyId(null);
        refresh();
      }
    } else {
      setPlaceIdPromptFor(acc.id);
      setPlaceIdInput("");
    }
  }

  async function confirmFirstLaunch(acc: Account) {
    const parsed = Number(placeIdInput);
    if (!placeIdInput || Number.isNaN(parsed) || parsed <= 0) {
      setError("Введите корректный числовой Place ID игры.");
      return;
    }
    setBusyId(acc.id);
    try {
      await api.launchAccount(acc.id, parsed);
      setPlaceIdPromptFor(null);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusyId(null);
      refresh();
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Добро пожаловать в Nova</h1>
        <p className="text-nova-textDim text-sm mt-1">
          Панель управления вашими Roblox-аккаунтами и процессами
        </p>
      </header>

      {error && (
        <div className="nova-card border-nova-danger/40 p-4 text-nova-danger text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-4 gap-4">
        <StatCard label="Сохранено аккаунтов" value={accounts.length} />
        <StatCard label="Запущено процессов" value={processes.length} />
        <StatCard
          label="CPU"
          value={stats ? `${stats.cpu_usage.toFixed(0)}%` : "—"}
        />
        <StatCard
          label="RAM"
          value={
            stats
              ? `${(stats.memory_used_bytes / 1e9).toFixed(1)} / ${(stats.memory_total_bytes / 1e9).toFixed(1)} GB`
              : "—"
          }
        />
      </div>

      <section className="nova-card p-5">
        <h2 className="font-medium mb-1">Быстрый запуск / переключение</h2>
        <p className="text-xs text-nova-textDim mb-4">
          Roblox поддерживает только одну активную сессию за раз, поэтому переключение аккаунта
          закрывает текущую игру и сразу открывает новую — без ручного выбора игры каждый раз.
        </p>
        {accounts.length === 0 ? (
          <p className="text-nova-textDim text-sm">
            Добавьте аккаунт в разделе «Accounts», чтобы запускать Roblox в один клик.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-3">
            {accounts.slice(0, 6).map((acc) => (
              <div key={acc.id} className="nova-card-interactive p-3">
                {placeIdPromptFor === acc.id ? (
                  <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                    <div className="text-xs text-nova-textDim">
                      Первый запуск «{acc.label}» — укажите Place ID игры:
                    </div>
                    <input
                      autoFocus
                      className="nova-input w-full text-sm"
                      placeholder="Place ID"
                      value={placeIdInput}
                      onChange={(e) => setPlaceIdInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && confirmFirstLaunch(acc)}
                    />
                    <div className="flex gap-2">
                      <button
                        className="nova-btn-primary text-xs py-1 flex-1"
                        disabled={busyId === acc.id}
                        onClick={() => confirmFirstLaunch(acc)}
                      >
                        {busyId === acc.id ? "Запуск..." : "Запустить"}
                      </button>
                      <button
                        className="nova-btn-secondary text-xs py-1 px-2"
                        onClick={() => setPlaceIdPromptFor(null)}
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => handlePrimaryAction(acc)}
                    disabled={busyId === acc.id}
                    className="w-full text-left flex items-center gap-3"
                  >
                    <div
                      className="h-10 w-10 rounded-full shrink-0"
                      style={{ backgroundColor: acc.color }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{acc.label}</div>
                      <div className="truncate text-xs text-nova-textDim">
                        {busyId === acc.id
                          ? "Переключение..."
                          : acc.last_place_id
                            ? `Place ${acc.last_place_id}`
                            : "Нажмите, чтобы запустить"}
                      </div>
                    </div>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="nova-card p-4">
      <div className="text-xs text-nova-textDim">{label}</div>
      <div className="text-xl font-semibold mt-1">{value}</div>
    </div>
  );
}
