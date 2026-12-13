import type { Config } from "tailwindcss";

// Colours are CSS variables (see app/globals.css) so Tailwind classes and
// inline styles share one palette and both follow the light/dark theme.
const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        surface: "var(--surface)",
        surface2: "var(--surface-2)",
        line: "var(--border)",
        strong: "var(--border-strong)",
        primary: "var(--text-primary)",
        muted: "var(--text-muted)",
        faint: "var(--text-faint)",
        inputbg: "var(--input-bg)",
        accent: "var(--accent)",
        accentsoft: "var(--accent-soft)",
        accentink: "var(--accent-ink)",
        onaccent: "var(--on-accent)",
        ink: "var(--ink)",
        onink: "var(--on-ink)",
        sage: "var(--sage)",
        sagesoft: "var(--sage-soft)",
        sun: "var(--sun)",
        sunsoft: "var(--sun-soft)",
        danger: "var(--danger)",
        warn: "var(--warning)",
      },
      fontFamily: {
        body: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        heading: ["var(--font-fraunces)", "Georgia", "serif"],
      },
      boxShadow: {
        card: "var(--shadow-card)",
        pop: "var(--shadow-pop)",
      },
      maxWidth: {
        app: "430px",
      },
    },
  },
  plugins: [],
};

export default config;
