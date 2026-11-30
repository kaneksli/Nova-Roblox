import { useUiSettings } from "@/hooks/useUiSettings";
import { THEMES } from "@/utils/themes";
import { NAV_ITEMS } from "@/components/Sidebar";

export default function Customization() {
  const { settings, update } = useUiSettings();

  const activeTheme = THEMES.find((t) => t.id === settings.themeId) ?? THEMES[0];
  const currentAccentHex =
    settings.customAccentHex ?? rgbTripletToHex(activeTheme.vars["--nova-accent"]);

  const hideableItems = NAV_ITEMS.filter(
    (i) => i.to !== "/" && i.to !== "/settings"
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Customization</h1>
        <p className="text-nova-textDim text-sm mt-1">
          Все изменения применяются сразу и сохраняются автоматически
        </p>
      </header>

      <section className="nova-card p-5 space-y-3">
        <h2 className="font-medium">Темы</h2>
        <div className="grid grid-cols-3 gap-3">
          {THEMES.map((theme) => (
            <button
              key={theme.id}
              onClick={() => update({ themeId: theme.id, customAccentHex: null })}
              className={`rounded-lg p-3 text-left border transition-colors ${
                settings.themeId === theme.id
                  ? "border-nova-accent"
                  : "border-nova-border hover:border-nova-accent/40"
              }`}
              style={{
                background: `rgb(${theme.vars["--nova-bg"]})`,
              }}
            >
              <div
                className="h-6 w-6 rounded-full mb-2"
                style={{ background: `rgb(${theme.vars["--nova-accent"]})` }}
              />
              <div
                className="text-xs font-medium"
                style={{ color: `rgb(${theme.vars["--nova-text"]})` }}
              >
                {theme.label}
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="nova-card p-5 space-y-3">
        <h2 className="font-medium">Акцентный цвет</h2>
        <p className="text-xs text-nova-textDim">
          Переопределяет акцент выбранной темы (Custom Theme).
        </p>
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={currentAccentHex}
            onChange={(e) => update({ customAccentHex: e.target.value })}
            className="h-10 w-16 rounded cursor-pointer bg-transparent border border-nova-border"
          />
          {settings.customAccentHex && (
            <button
              className="nova-btn-secondary text-sm py-1.5"
              onClick={() => update({ customAccentHex: null })}
            >
              Сбросить к цвету темы
            </button>
          )}
        </div>
      </section>

      <section className="nova-card p-5 space-y-3">
        <h2 className="font-medium">Прозрачность карточек</h2>
        <input
          type="range"
          min={0.4}
          max={1}
          step={0.05}
          value={settings.cardOpacity}
          onChange={(e) => update({ cardOpacity: Number(e.target.value) })}
          className="w-full max-w-sm accent-nova-accent"
        />
        <div className="text-xs text-nova-textDim">
          {Math.round(settings.cardOpacity * 100)}%
        </div>
      </section>

      <section className="nova-card p-5 space-y-3">
        <h2 className="font-medium">Боковая панель</h2>
        <p className="text-xs text-nova-textDim">
          Скрыть ненужные разделы навигации (Dashboard и Settings всегда остаются видимыми).
        </p>
        <div className="grid grid-cols-2 gap-2">
          {hideableItems.map((item) => {
            const hidden = settings.hiddenSections.includes(item.to);
            return (
              <label
                key={item.to}
                className="flex items-center gap-2 text-sm bg-nova-surfaceAlt/50 rounded-lg px-3 py-2 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={!hidden}
                  onChange={() => {
                    const next = hidden
                      ? settings.hiddenSections.filter((s) => s !== item.to)
                      : [...settings.hiddenSections, item.to];
                    update({ hiddenSections: next });
                  }}
                />
                {item.label}
              </label>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function rgbTripletToHex(triplet: string): string {
  const [r, g, b] = triplet.split(" ").map(Number);
  const toHex = (n: number) => n.toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}
