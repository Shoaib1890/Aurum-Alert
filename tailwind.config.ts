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
        glacier: {
          50: "#F8FBFE",
          100: "#F1F6FC",
          200: "#E4EEF8",
          300: "#CEDEF0",
          400: "#B2C9E4",
        },
        navy: {
          950: "#0A1426",
          900: "#101E38",
          850: "#152645",
          800: "#1D3258",
          700: "#2C436B",
          600: "#496082",
          500: "#647B9C",
          400: "#859BB8",
        },
        cobalt: {
          50: "#EFF6FF",
          100: "#DBEAFE",
          200: "#BFDBFE",
          400: "#60A5FA",
          500: "#3B82F6",
          600: "#2563EB",
          700: "#1D4ED8",
        },
        gold: {
          50: "#FFFBEB",
          100: "#FEF3C7",
          200: "#FDE68A",
          300: "#FCD34D",
          400: "#FBBF24",
          500: "#D99B26",
          600: "#B47B15",
          700: "#8F5F0E",
        },
      },
      boxShadow: {
        bento:
          "0 18px 42px -22px rgba(10, 20, 38, 0.14), 0 2px 8px -2px rgba(10, 20, 38, 0.05)",
        "bento-hover":
          "0 24px 54px -20px rgba(10, 20, 38, 0.18), 0 6px 16px -4px rgba(37, 99, 235, 0.08)",
        "navy-glow":
          "0 24px 56px -18px rgba(10, 20, 38, 0.45), 0 0 0 1px rgba(148, 185, 238, 0.14)",
      },
      animation: {
        ticker: "ticker 40s linear infinite",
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
