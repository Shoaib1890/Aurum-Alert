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
        plum: {
          950: "#100916",
          900: "#180E22",
          850: "#21142E",
          800: "#2C1B3D",
          700: "#3E2854",
          600: "#5D4275",
          400: "#A893BD",
          300: "#C9B8DA",
          200: "#E4D7F0",
          100: "#F6EFFB",
        },
        blush: {
          50: "#FFF1F7",
          100: "#FFE4F0",
          200: "#FEC8E0",
          300: "#FA9BC6",
          400: "#F472B6",
          500: "#E84D95",
          600: "#D12E7A",
          700: "#A81D5E",
        },
        gold: {
          50: "#FFFBEB",
          100: "#FEF3C7",
          200: "#FDE68A",
          300: "#FCD34D",
          400: "#FBBF24",
          500: "#E0A430",
          600: "#B87E18",
        },
      },
      boxShadow: {
        velvet:
          "0 24px 56px -22px rgba(8, 3, 14, 0.72), inset 0 1px 0 rgba(254, 200, 224, 0.12)",
        "velvet-hover":
          "0 28px 64px -20px rgba(232, 77, 149, 0.22), inset 0 1px 0 rgba(254, 200, 224, 0.22)",
        "rose-glow":
          "0 24px 60px -18px rgba(232, 77, 149, 0.30), inset 0 1px 0 rgba(255, 228, 240, 0.18)",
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
