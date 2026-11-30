import { useEffect, useState } from "react";
import { useHotkeys } from "@/hooks/useHotkeys";
import { HOTKEY_DEFS } from "@/utils/hotkeys";
import { api } from "@/utils/api";
import type { UpdateCheckResult } from "@/utils/types";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-nova-textDim text-sm mt-1">
          Горячие клавиши и проверка обновлений
        </p>
      </header>
      <HotkeysSection />
      <UpdateSection />
    </div>
  );
}

function HotkeysSection() {
  const { bindings, loaded, load, setCombo, resetToDefaults } = useHotkeys();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCapture(id: string, e: React.KeyboardEvent) {
    e.preventDefault();
    const parts: string[] = [];
    if (e.ctrlKey || e.metaKey) parts.push("CmdOrCtrl");
    if (e.altKey) parts.push("Alt");
    if (e.shiftKey) parts.push("Shift");
    const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    if (!["Control", "Alt", "Shift", "Meta"].includes(e.key)) {
      parts.push(key);
    } else {
      return; // wait for the actual key, not just the modifier
    }
    const combo = parts.join("+");
    try {
      await setCombo(id, combo);
      setError(null);
    } catch (err) {
      setError(String(err));
    }
    setEditingId(null);
  }

  return (
    <section className="nova-card p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-medium">Горячие клавиши</h2>
        <button className="nova-btn-secondary text-sm" onClick={() => resetToDefaults()}>
          Сбросить по умолчанию
        </button>
      </div>
      {error && <p className="text-nova-danger text-xs">{error}</p>}
      {!loaded ? (
        <p className="text-nova-textDim text-sm">Загрузка...</p>
      ) : (
        <div className="space-y-2">
          {HOTKEY_DEFS.map((h) => (
            <div
              key={h.id}
              className="flex items-center justify-between bg-nova-surfaceAlt/50 rounded-lg px-4 py-2.5"
            >
              <span className="text-sm">{h.label}</span>
              {editingId === h.id ? (
                <input
                  autoFocus
                  className="nova-input text-sm w-36 text-center"
                  placeholder="Нажмите клавиши..."
                  onKeyDown={(e) => handleCapture(h.id, e)}
                  onBlur={() => setEditingId(null)}
                  readOnly
                  value=""
                />
              ) : (
                <button
                  className="nova-btn-secondary text-sm py-1 px-3 font-mono"
                  onClick={() => setEditingId(h.id)}
                >
                  {bindings[h.id] ?? h.defaultCombo}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function UpdateSection() {
  const [result, setResult] = useState<UpdateCheckResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function check() {
    setChecking(true);
    setError(null);
    try {
      setResult(await api.checkForUpdate());
    } catch (e) {
      setError(String(e));
    } finally {
      setChecking(false);
    }
  }

  return (
    <section className="nova-card p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-medium">Обновления</h2>
        <button className="nova-btn-primary text-sm" onClick={check} disabled={checking}>
          {checking ? "Проверка..." : "Проверить обновления"}
        </button>
      </div>

      {error && <p className="text-nova-danger text-xs">{error}</p>}

      {result && (
        <div className="space-y-2 text-sm">
          <div className="text-nova-textDim">
            Текущая версия: <span className="text-nova-text">{result.current_version}</span>
          </div>
          {result.update_available ? (
            <div className="text-nova-success">
              Доступна новая версия: {result.latest_version}
            </div>
          ) : (
            <div className="text-nova-textDim">Установлена последняя версия или обновления не настроены</div>
          )}
          {result.changelog && (
            <p className="text-xs text-nova-textDim whitespace-pre-line">{result.changelog}</p>
          )}
          {result.notes.map((note, i) => (
            <div
              key={i}
              className="text-xs text-nova-warning bg-nova-warning/5 border border-nova-warning/30 rounded-lg px-3 py-2"
            >
              {note}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
