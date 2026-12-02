import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        sage: {
          50: "#EEF3F0",
          100: "#E3ECE6",
          200: "#D2E0D8",
          300: "#B8CDC1",
          400: "#93B0A1",
          500: "#6C8D7C",
          600: "#4F6E5F",
          700: "#3A5448",
        },
        pine: {
          950: "#0F1E19",
          900: "#142822",
          850: "#1A332B",
          800: "#224036",
          700: "#2F5347",
          600: "#476A5E",
          500: "#5F8074",
          400: "#829E94",
        },
        jade: {
          50: "#E8F4EE",
          100: "#D2E9DD",
          400: "#4FA684",
          500: "#2E7D5E",
          600: "#216349",
          700: "#184C38",
        },
        gold: {
          100: "#F6ECD4",
          200: "#EAD6A8",
          300: "#D9B972",
          400: "#C79F4B",
          500: "#A67E31",
          600: "#866322",
        },
      },
      boxShadow: {
        calm:
          "0 16px 38px -22px rgba(15, 30, 25, 0.14), 0 2px 8px -2px rgba(15, 30, 25, 0.05)",
        "calm-hover":
          "0 22px 48px -20px rgba(15, 30, 25, 0.19), 0 4px 12px -4px rgba(33, 99, 73, 0.08)",
        "pine-card":
          "0 22px 52px -18px rgba(15, 30, 25, 0.42), inset 0 1px 0 rgba(210, 233, 221, 0.10)",
      },
      animation: {
        ticker: "ticker 42s linear infinite",
        "pulse-slow": "pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite",
      },
      keyframes: {
        ticker: {
          "0%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(-50%)" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
