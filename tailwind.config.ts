import type { Config } from "tailwindcss";

const config: Config = {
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
          forest: "var(--walk-forest)",
          "forest-deep": "var(--walk-forest-deep)",
          "forest-light": "var(--walk-forest-light)",
          black: "var(--walk-black)",
          surface: "var(--bg-surface)",
          "surface-alt": "var(--bg-secondary)",
          muted: "var(--bg-muted)",
          border: "var(--border-default)",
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
      },
      fontFamily: {
        sans: ["'Plus Jakarta Sans'", "system-ui", "-apple-system", "sans-serif"],
        serif: ["'Instrument Serif'", "Georgia", "serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "monospace"],
      },
      boxShadow: {
        "walk-xs": "0 1px 2px rgba(15, 15, 15, 0.04)",
        "walk-sm": "0 2px 8px rgba(15, 15, 15, 0.05), 0 1px 2px rgba(15, 15, 15, 0.03)",
        "walk-md": "0 8px 24px rgba(0, 51, 40, 0.08), 0 2px 6px rgba(15, 15, 15, 0.04)",
        "walk-lg": "0 20px 50px rgba(0, 51, 40, 0.14), 0 4px 12px rgba(15, 15, 15, 0.06)",
        "walk-card": "0 24px 60px rgba(0, 26, 20, 0.35), 0 8px 20px rgba(0, 0, 0, 0.25)",
      },
      borderRadius: {
        "walk-sm": "0.5rem",
        "walk-md": "0.75rem",
        "walk-lg": "1rem",
        "walk-xl": "1.25rem",
        "walk-2xl": "1.5rem",
      },
    },
  },
  plugins: [],
};

export default config;
