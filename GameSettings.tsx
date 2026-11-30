import { useEffect, useState } from "react";
import { api } from "@/utils/api";
import type { GameProfile } from "@/utils/types";

const PRESETS = [
  { label: "1280×800 (окно)", width: 1280, height: 800, mode: "windowed" },
  { label: "1920×1080 (окно)", width: 1920, height: 1080, mode: "windowed" },
  { label: "Развёрнуто", width: 1920, height: 1080, mode: "maximized" },
];

export default function GameSettings() {
  const [profiles, setProfiles] = useState<GameProfile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  async function refresh() {
    try {
      setProfiles(await api.listGameProfiles());
      setError(null);
    } catch (e) {
      setError(String(e));
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Game Settings</h1>
          <p className="text-nova-textDim text-sm mt-1">
            Профили размера и положения окна Roblox. Nova управляет окном на уровне ОС — так же, как
            если бы вы сами перетащили его края — и не изменяет файлы или настройки самого клиента.
          </p>
        </div>
        <button className="nova-btn-primary" onClick={() => setShowAdd(true)}>
          + Новый профиль
        </button>
      </header>

      {error && (
        <div className="nova-card border-nova-danger/40 p-4 text-nova-danger text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-3 gap-4">
        {profiles.map((p) => (
          <div key={p.id} className="nova-card p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-medium">{p.name}</span>
              {p.is_default && (
                <span className="text-xs text-nova-accent border border-nova-accent/40 rounded px-2 py-0.5">
                  по умолчанию
                </span>
              )}
            </div>
            <div className="text-xs text-nova-textDim">
              {p.window_mode === "maximized"
                ? "Развёрнуто на весь экран"
                : `${p.width} × ${p.height}, окно`}
            </div>
            {p.notes && <p className="text-xs text-nova-textDim">{p.notes}</p>}
            <div className="flex gap-2 pt-1">
              <button
                className="nova-btn-secondary flex-1 text-sm py-1.5"
                onClick={() => api.applyGameProfile(p.id).catch((e) => setError(String(e)))}
              >
                Применить
              </button>
              <button
                className="nova-btn-secondary text-sm py-1.5 px-3"
                onClick={() => api.setDefaultGameProfile(p.id).then(refresh)}
              >
                ★
              </button>
              <button
                className="nova-btn-danger text-sm py-1.5 px-3"
                onClick={() => api.removeGameProfile(p.id).then(refresh)}
              >
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>

      {profiles.length === 0 && (
        <p className="text-nova-textDim text-sm">
          Профилей пока нет. «Применить» работает только когда Roblox уже запущен — Nova найдёт его
          окно и изменит размер/положение.
        </p>
      )}

      {showAdd && (
        <AddProfileModal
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

function AddProfileModal({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const [name, setName] = useState("");
  const [preset, setPreset] = useState(0);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setSubmitting(true);
    setError(null);
    try {
      const p = PRESETS[preset];
      await api.addGameProfile({
        name,
        width: p.width,
        height: p.height,
        window_mode: p.mode,
        notes,
      });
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
        <h2 className="text-lg font-medium">Новый профиль окна</h2>
        <input
          className="nova-input w-full"
          placeholder="Название профиля"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <select
          className="nova-input w-full"
          value={preset}
          onChange={(e) => setPreset(Number(e.target.value))}
        >
          {PRESETS.map((p, i) => (
            <option key={p.label} value={i}>
              {p.label}
            </option>
          ))}
        </select>
        <textarea
          className="nova-input w-full"
          placeholder="Заметки (необязательно)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        {error && <p className="text-nova-danger text-xs">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button className="nova-btn-secondary" onClick={onClose}>
            Отмена
          </button>
          <button
            className="nova-btn-primary"
            disabled={!name || submitting}
            onClick={submit}
          >
            {submitting ? "Сохранение..." : "Сохранить"}
          </button>
        </div>
      </div>
    </div>
  );
}
