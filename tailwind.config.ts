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
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        alabaster: {
          50: "#FDFCFA",
          100: "#FAF7F2",
          200: "#F3ECE0",
          300: "#E7DDD0",
          400: "#D6C8B4",
        },
        obsidian: {
          950: "#141210",
          900: "#1C1915",
          800: "#2C2721",
          700: "#423B33",
          600: "#5F564B",
          500: "#786E61",
          400: "#948A7D",
        },
        bronze: {
          50: "#FAF5EB",
          100: "#F3E8D4",
          200: "#E4CFA9",
          300: "#D0B07B",
          400: "#B88E4F",
          500: "#9B7237",
          600: "#7E5926",
          700: "#60421B",
        },
        vault: {
          950: "#141210",
          900: "#1C1915",
          850: "#231F1A",
          800: "#2C2721",
          700: "#423B33",
          600: "#5F564B",
        },
        gold: {
          50: "#FCF8EE",
          100: "#F6EBD4",
          200: "#EAD4A6",
          300: "#D9B774",
          400: "#C59A4B",
          500: "#A77D35",
          600: "#8A6325",
          700: "#6C4C1B",
          800: "#523914",
          900: "#3D2A0F",
        },
      },
      boxShadow: {
        editorial:
          "0 22px 50px -24px rgba(34, 25, 14, 0.12), 0 4px 14px -4px rgba(34, 25, 14, 0.05)",
        "editorial-hover":
          "0 28px 60px -22px rgba(34, 25, 14, 0.16), 0 8px 20px -6px rgba(34, 25, 14, 0.06)",
        "card-soft":
          "0 12px 32px -16px rgba(34, 25, 14, 0.09), 0 2px 6px -2px rgba(34, 25, 14, 0.04)",
      },
      animation: {
        ticker: "ticker 42s linear infinite",
        "pulse-slow": "pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        float: "float 6s ease-in-out infinite",
      },
      keyframes: {
        ticker: {
          "0%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(-50%)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-5px)" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
