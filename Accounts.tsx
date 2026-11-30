import { useEffect, useState } from "react";
import { api } from "@/utils/api";
import type { Account } from "@/utils/types";

const DEFAULT_COLORS = ["#7c5cff", "#00e5ff", "#ff5c7c", "#4ade80", "#ffb454"];

export default function Accounts() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [placeIdPromptFor, setPlaceIdPromptFor] = useState<string | null>(null);
  const [placeIdInput, setPlaceIdInput] = useState("");

  async function refresh() {
    try {
      setAccounts(await api.listAccounts());
      setError(null);
    } catch (e) {
      setError(String(e));
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const filtered = accounts.filter(
    (a) =>
      a.label.toLowerCase().includes(search.toLowerCase()) ||
      a.username.toLowerCase().includes(search.toLowerCase())
  );

  async function handleRemove(id: string) {
    if (!confirm("Удалить этот аккаунт из Nova? Учётные данные будут стёрты из хранилища.")) return;
    await api.removeAccount(id);
    refresh();
  }

  async function handleFavorite(id: string) {
    await api.toggleFavorite(id);
    refresh();
  }

  // Same one-click-when-possible logic as Dashboard: reuse the remembered
  // place for this account, or ask for one just the first time.
  async function handleLaunch(acc: Account) {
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
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Accounts</h1>
          <p className="text-nova-textDim text-sm mt-1">
            Учётные данные хранятся только в системном защищённом хранилище (Windows Credential Manager)
          </p>
        </div>
        <button className="nova-btn-primary" onClick={() => setShowAdd(true)}>
          + Добавить аккаунт
        </button>
      </header>

      {error && (
        <div className="nova-card border-nova-danger/40 p-4 text-nova-danger text-sm">
          {error}
        </div>
      )}

      <input
        className="nova-input w-full max-w-sm"
        placeholder="Поиск по имени или username..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="grid grid-cols-3 gap-4">
        {filtered.map((acc) => (
          <div key={acc.id} className="nova-card p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div
                className="h-12 w-12 rounded-full shrink-0"
                style={{ backgroundColor: acc.color }}
              />
              <div className="min-w-0 flex-1">
                <div className="font-medium truncate">{acc.label}</div>
                <div className="text-xs text-nova-textDim truncate">
                  @{acc.username}
                  {acc.display_name ? ` · ${acc.display_name}` : ""}
                </div>
              </div>
              <button
                onClick={() => handleFavorite(acc.id)}
                className={acc.is_favorite ? "text-nova-warning" : "text-nova-textDim"}
                title="В избранное"
              >
                ★
              </button>
            </div>
            {acc.notes && (
              <p className="text-xs text-nova-textDim line-clamp-2">{acc.notes}</p>
            )}

            {placeIdPromptFor === acc.id ? (
              <div className="space-y-2">
                <input
                  autoFocus
                  className="nova-input w-full text-sm"
                  placeholder="Place ID (первый запуск)"
                  value={placeIdInput}
                  onChange={(e) => setPlaceIdInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && confirmFirstLaunch(acc)}
                />
                <div className="flex gap-2">
                  <button
                    className="nova-btn-primary flex-1 text-sm py-1.5"
                    disabled={busyId === acc.id}
                    onClick={() => confirmFirstLaunch(acc)}
                  >
                    {busyId === acc.id ? "Запуск..." : "Запустить"}
                  </button>
                  <button
                    className="nova-btn-secondary text-sm py-1.5 px-3"
                    onClick={() => setPlaceIdPromptFor(null)}
                  >
                    Отмена
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <button
                  className="nova-btn-primary flex-1 text-sm py-1.5"
                  disabled={busyId === acc.id}
                  onClick={() => handleLaunch(acc)}
                >
                  {busyId === acc.id
                    ? "Переключение..."
                    : acc.last_place_id
                      ? `Войти (Place ${acc.last_place_id})`
                      : "Запустить"}
                </button>
                <button
                  className="nova-btn-danger text-sm py-1.5 px-3"
                  onClick={() => handleRemove(acc.id)}
                >
                  Удалить
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {filtered.length === 0 && (
        <p className="text-nova-textDim text-sm">Аккаунты не найдены.</p>
      )}

      {showAdd && (
        <AddAccountModal
          onClose={() => setShowAdd(false)}
          onAdded={() => {
            setShowAdd(false);
            refresh();
          }}
        />
      )}
    </div>
  );
}

function AddAccountModal({
  onClose,
  onAdded,
}: {
  onClose: () => void;
  onAdded: () => void;
}) {
  const [label, setLabel] = useState("");
  const [username, setUsername] = useState("");
  const [cookie, setCookie] = useState("");
  const [notes, setNotes] = useState("");
  const [color, setColor] = useState(DEFAULT_COLORS[0]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setSubmitting(true);
    setError(null);
    try {
      await api.addAccount({ label, username, cookie, color, notes });
      onAdded();
    } catch (e) {
      setError(String(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="nova-card p-6 w-full max-w-md space-y-4">
        <h2 className="text-lg font-medium">Добавить аккаунт</h2>
        <p className="text-xs text-nova-textDim">
          Nova сохранит данные только локально в защищённом системном хранилище и не передаст их
          третьим лицам. Вставьте сессионный токен, полученный из вашего собственного официального
          входа в Roblox в браузере — Nova не выполняет вход за вас.
        </p>
        <input
          className="nova-input w-full"
          placeholder="Название (например, «Основной»)"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <input
          className="nova-input w-full"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <input
          className="nova-input w-full"
          type="password"
          placeholder="Сессионный токен (.ROBLOSECURITY)"
          value={cookie}
          onChange={(e) => setCookie(e.target.value)}
        />
        <textarea
          className="nova-input w-full"
          placeholder="Заметки (необязательно)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <div className="flex gap-2">
          {DEFAULT_COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={`h-7 w-7 rounded-full ${color === c ? "ring-2 ring-white" : ""}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
        {error && <p className="text-nova-danger text-xs">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button className="nova-btn-secondary" onClick={onClose}>
            Отмена
          </button>
          <button
            className="nova-btn-primary"
            disabled={!label || !username || !cookie || submitting}
            onClick={submit}
          >
            {submitting ? "Сохранение..." : "Сохранить"}
          </button>
        </div>
      </div>
    </div>
  );
}
