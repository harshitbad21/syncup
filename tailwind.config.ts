import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg:        "#0a0a0a",
        surface:   "#141414",
        border:    "#1e1e1e",
        primary:   "#f0f0f0",
        muted:     "#888888",
        inputbg:   "#111111",
        accent:    "#2563EB",
      },
      fontFamily: {
        body:    ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        heading: ["var(--font-syne)", "system-ui", "sans-serif"],
      },
      maxWidth: {
        app: "430px",
      },
    },
  },
  plugins: [],
};

export default config;
