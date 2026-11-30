/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Each token reads a "R G B" triplet from a CSS variable so themes
        // can be swapped at runtime (Customization, spec section 8)
        // without a rebuild, while still supporting Tailwind's opacity
        // modifiers (e.g. bg-nova-accent/50).
        nova: {
          bg: "rgb(var(--nova-bg) / <alpha-value>)",
          surface: "rgb(var(--nova-surface) / <alpha-value>)",
          surfaceAlt: "rgb(var(--nova-surface-alt) / <alpha-value>)",
          border: "rgb(var(--nova-border) / <alpha-value>)",
          text: "rgb(var(--nova-text) / <alpha-value>)",
          textDim: "rgb(var(--nova-text-dim) / <alpha-value>)",
          accent: "rgb(var(--nova-accent) / <alpha-value>)",
          accentAlt: "rgb(var(--nova-accent-alt) / <alpha-value>)",
          danger: "rgb(var(--nova-danger) / <alpha-value>)",
          warning: "rgb(var(--nova-warning) / <alpha-value>)",
          success: "rgb(var(--nova-success) / <alpha-value>)",
        },
      },
      borderRadius: {
        xl2: "1.25rem",
      },
      boxShadow: {
        neon: "0 0 20px rgb(var(--nova-accent) / 0.35)",
        neonCyan: "0 0 20px rgb(var(--nova-accent-alt) / 0.3)",
        card: "0 4px 24px rgba(0,0,0,0.35)",
      },
      backdropBlur: {
        xs: "2px",
      },
    },
  },
  plugins: [],
};
