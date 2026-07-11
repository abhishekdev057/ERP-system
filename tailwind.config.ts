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
        marigold: {
          DEFAULT: "#C1861F",
          50: "#FBF3E3",
          100: "#F6E8C8",
          200: "#EDD69C",
          300: "#E2C071",
          400: "#D3A94A",
          500: "#C1861F",
          600: "#A66F16",
          700: "#8A5A11",
          800: "#6E480F",
          900: "#573A0D",
        },
        seal: {
          DEFAULT: "#A6392C",
          50: "#F7E9E5",
          100: "#F0D6CF",
          200: "#E2B3A8",
          300: "#D08B7A",
          400: "#BC624B",
          500: "#A6392C",
          600: "#8A2E23",
          700: "#6E251C",
          800: "#571D16",
          900: "#421611",
        },
        forest: "#26432F",
        // Extended "register ink" accents — one ink per module family so the
        // wide tool range can vary in look while staying in the ledger system.
        iris: {
          DEFAULT: "#41508F",
          soft: "#E8EAF5",
        },
        peacock: {
          DEFAULT: "#16606A",
          soft: "#E0EEEC",
        },
        plum: {
          DEFAULT: "#6C3D5F",
          soft: "#F1E5EE",
        },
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
