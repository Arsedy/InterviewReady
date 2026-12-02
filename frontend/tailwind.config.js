/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "system-ui", "-apple-system", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        paper: "#F6F8FA",
        surface: "#FFFFFF",
        ink: "#0F172A",
        "ink-muted": "#475569",
        cobalt: "#1D4ED8",
        "cobalt-hover": "#1E40AF",
        "cobalt-soft": "#EFF6FF",
        rule: "#DCE3EC",
        "rule-strong": "#B8C4D4",
        teal: "#0F766E",
        "teal-soft": "#F0FDFA",
        ochre: "#B45309",
        "ochre-soft": "#FFFBEB",
        crimson: "#BE123C",
        "crimson-soft": "#FFF1F2",
      },
    },
  },
  plugins: [],
};
