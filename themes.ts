// Each theme defines CSS variable values ("R G B" triplets, no commas —
// that's the format Tailwind's `rgb(var(--x) / <alpha-value>)` expects).
export interface ThemeDefinition {
  id: string;
  label: string;
  vars: Record<string, string>;
}

export const THEMES: ThemeDefinition[] = [
  {
    id: "dark",
    label: "Dark Theme",
    vars: {
      "--nova-bg": "11 11 18",
      "--nova-surface": "20 20 31",
      "--nova-surface-alt": "27 27 42",
      "--nova-border": "38 38 56",
      "--nova-text": "232 232 240",
      "--nova-text-dim": "154 154 176",
      "--nova-accent": "124 92 255",
      "--nova-accent-alt": "0 229 255",
      "--nova-danger": "255 92 124",
      "--nova-warning": "255 180 84",
      "--nova-success": "74 222 128",
    },
  },
  {
    id: "light",
    label: "Light Theme",
    vars: {
      "--nova-bg": "245 245 250",
      "--nova-surface": "255 255 255",
      "--nova-surface-alt": "237 237 244",
      "--nova-border": "220 220 230",
      "--nova-text": "20 20 31",
      "--nova-text-dim": "100 100 120",
      "--nova-accent": "108 74 255",
      "--nova-accent-alt": "0 180 210",
      "--nova-danger": "220 60 90",
      "--nova-warning": "200 130 20",
      "--nova-success": "40 160 90",
    },
  },
  {
    id: "midnight",
    label: "Midnight",
    vars: {
      "--nova-bg": "4 6 16",
      "--nova-surface": "10 13 28",
      "--nova-surface-alt": "16 20 38",
      "--nova-border": "28 33 56",
      "--nova-text": "222 228 245",
      "--nova-text-dim": "128 138 168",
      "--nova-accent": "90 110 255",
      "--nova-accent-alt": "70 200 255",
      "--nova-danger": "255 90 110",
      "--nova-warning": "255 180 80",
      "--nova-success": "70 220 150",
    },
  },
  {
    id: "purple-neon",
    label: "Purple Neon",
    vars: {
      "--nova-bg": "13 8 24",
      "--nova-surface": "22 13 38",
      "--nova-surface-alt": "32 18 54",
      "--nova-border": "54 28 90",
      "--nova-text": "240 230 255",
      "--nova-text-dim": "170 150 200",
      "--nova-accent": "180 70 255",
      "--nova-accent-alt": "255 70 220",
      "--nova-danger": "255 70 120",
      "--nova-warning": "255 170 70",
      "--nova-success": "120 230 140",
    },
  },
  {
    id: "blue-neon",
    label: "Blue Neon",
    vars: {
      "--nova-bg": "6 12 24",
      "--nova-surface": "10 20 38",
      "--nova-surface-alt": "15 28 52",
      "--nova-border": "26 48 80",
      "--nova-text": "225 240 255",
      "--nova-text-dim": "140 165 195",
      "--nova-accent": "40 140 255",
      "--nova-accent-alt": "0 230 255",
      "--nova-danger": "255 85 110",
      "--nova-warning": "255 180 60",
      "--nova-success": "70 220 170",
    },
  },
  {
    id: "crimson",
    label: "Crimson",
    vars: {
      "--nova-bg": "16 6 8",
      "--nova-surface": "28 12 15",
      "--nova-surface-alt": "40 18 22",
      "--nova-border": "70 28 34",
      "--nova-text": "245 230 230",
      "--nova-text-dim": "190 150 150",
      "--nova-accent": "230 60 70",
      "--nova-accent-alt": "255 140 60",
      "--nova-danger": "255 70 70",
      "--nova-warning": "255 170 60",
      "--nova-success": "110 210 130",
    },
  },
];

export function applyTheme(vars: Record<string, string>) {
  const root = document.documentElement;
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
}

export function hexToRgbTriplet(hex: string): string {
  const clean = hex.replace("#", "");
  const bigint = parseInt(clean, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return `${r} ${g} ${b}`;
}
