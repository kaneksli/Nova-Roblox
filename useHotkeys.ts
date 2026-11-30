import { create } from "zustand";
import { api } from "@/utils/api";
import { HOTKEY_DEFS, defaultBindings, type HotkeyBindings } from "@/utils/hotkeys";

interface HotkeysState {
  bindings: HotkeyBindings;
  loaded: boolean;
  load: () => Promise<void>;
  setCombo: (id: string, combo: string) => Promise<void>;
  resetToDefaults: () => Promise<void>;
}

async function persistAndRegister(bindings: HotkeyBindings) {
  // Stored (and read back by Rust at startup) as an array of {id, combo} —
  // must match how main.rs's `HotkeyBinding` deserializes, not the
  // Record<string,string> shape this hook uses internally for easy lookup.
  const asArray = HOTKEY_DEFS.map((h) => ({
    id: h.id,
    combo: bindings[h.id] ?? h.defaultCombo,
  }));
  await api.setAppSetting("hotkeys", JSON.stringify(asArray));
  await api.registerHotkeys(asArray);
}

export const useHotkeys = create<HotkeysState>((set, get) => ({
  bindings: defaultBindings(),
  loaded: false,

  load: async () => {
    try {
      const raw = await api.getAppSetting("hotkeys");
      if (!raw) {
        set({ bindings: defaultBindings(), loaded: true });
        return;
      }
      const asArray: { id: string; combo: string }[] = JSON.parse(raw);
      const bindings = {
        ...defaultBindings(),
        ...Object.fromEntries(asArray.map((b) => [b.id, b.combo])),
      };
      set({ bindings, loaded: true });
    } catch {
      set({ bindings: defaultBindings(), loaded: true });
    }
  },

  setCombo: async (id, combo) => {
    const next = { ...get().bindings, [id]: combo };
    set({ bindings: next });
    await persistAndRegister(next);
  },

  resetToDefaults: async () => {
    const next = defaultBindings();
    set({ bindings: next });
    await persistAndRegister(next);
  },
}));
