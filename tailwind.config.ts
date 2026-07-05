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
        mono: [
          "var(--font-mono)",
          "ui-monospace",
          "SFMono-Regular",
          "monospace",
        ],
        display: ["var(--font-display)", "Georgia", "serif"],
      },
      colors: {
        // Institute-register brand system (landing page, sign-in, and admin
        // surfaces are migrating to this from the old generic blue/slate).
        ink: "#17233F",
        "ink-soft": "#6E6650",
        parchment: {
          DEFAULT: "#FAF5E9",
          deep: "#F1E7D2",
          line: "#E4D6B8",
          card: "#FFFCF5",
        },
        marigold: "#C1861F",
        seal: "#A6392C",
        forest: "#26432F",
      },
      animation: {
        "fade-in-up": "fadeInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "fade-in": "fadeIn 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "subtle-zoom": "subtleZoom 15s ease-out infinite alternate",
        "scale-in-bottom": "scaleInBottom 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "form-reveal": "formReveal 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards",
      },
      keyframes: {
        fadeInUp: {
          "0%": {
            opacity: "0",
            transform: "translateY(16px)",
          },
          "100%": {
            opacity: "1",
            transform: "translateY(0)",
          },
        },
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        subtleZoom: {
          "0%": { transform: "scale(1)" },
          "100%": { transform: "scale(1.08)" },
        },
        scaleInBottom: {
          "0%": {
            opacity: "0",
            transform: "scaleY(0.95) translateY(10px)",
            transformOrigin: "bottom",
          },
          "100%": {
            opacity: "1",
            transform: "scaleY(1) translateY(0)",
            transformOrigin: "bottom",
          },
        },
        formReveal: {
          "0%": {
            opacity: "0",
            maxHeight: "0px",
          },
          "100%": {
            opacity: "1",
            maxHeight: "450px",
          },
        },
      },
    },
  },
  plugins: [],
};

export default config;
