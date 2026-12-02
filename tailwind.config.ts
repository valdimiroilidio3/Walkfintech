import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        walk: {
          white: "var(--walk-white)",
          green: "var(--walk-green)",
          "green-hover": "var(--walk-green-hover)",
          "green-pressed": "var(--walk-green-pressed)",
          "green-soft": "var(--walk-green-soft)",
          "green-text": "var(--walk-green-text)",
          forest: "var(--walk-forest)",
          "forest-deep": "var(--walk-forest-deep)",
          "forest-light": "var(--walk-forest-light)",
          black: "var(--walk-black)",
          canvas: "var(--bg-primary)",
          surface: "var(--bg-surface)",
          "surface-alt": "var(--bg-secondary)",
          "surface-elevated": "var(--bg-elevated)",
          muted: "var(--bg-muted)",
          border: "var(--border-default)",
          "border-subtle": "var(--border-subtle)",
          "border-strong": "var(--border-strong)",
          ink: "var(--text-primary)",
          "ink-secondary": "var(--text-secondary)",
          "ink-muted": "var(--text-muted)",
          success: "var(--status-success)",
          "success-bg": "var(--status-success-bg)",
          warning: "var(--status-warning)",
          "warning-bg": "var(--status-warning-bg)",
          danger: "var(--status-danger)",
          "danger-bg": "var(--status-danger-bg)",
          info: "var(--status-info)",
          "info-bg": "var(--status-info-bg)",
        },
        volt: {
          canvas: "var(--volt-canvas)",
          surface: "var(--volt-surface)",
          capsule: "var(--volt-capsule)",
          "capsule-hover": "var(--volt-capsule-hover)",
          ink: "var(--volt-ink)",
          "ink-muted": "var(--volt-ink-muted)",
          lime: "var(--volt-lime)",
          "lime-strong": "var(--volt-lime-strong)",
          "lime-ink": "var(--volt-lime-ink)",
        },
      },
      fontFamily: {
        sans: ["'Plus Jakarta Sans'", "system-ui", "-apple-system", "sans-serif"],
        serif: ["'Instrument Serif'", "Georgia", "serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "monospace"],
      },
      boxShadow: {
        "walk-xs": "var(--shadow-xs)",
        "walk-sm": "var(--shadow-sm)",
        "walk-md": "var(--shadow-md)",
        "walk-lg": "var(--shadow-lg)",
        "walk-card": "var(--shadow-card)",
      },
      borderRadius: {
        "walk-sm": "0.5rem",
        "walk-md": "0.75rem",
        "walk-lg": "1rem",
        "walk-xl": "1.25rem",
        "walk-2xl": "1.5rem",
        "walk-3xl": "1.75rem",
      },
      transitionTimingFunction: {
        walk: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
