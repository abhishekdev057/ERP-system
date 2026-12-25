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
        // Tailwind's stock hues, redrawn in the register's own inks. Every
        // workspace was built with slate/violet/emerald/... classes; mapping
        // the scales here keeps all of them inside one palette.
        white: "#FFFDF8",
        slate: { 50: "#FAF6EC", 100: "#F3EBD9", 200: "#E7DBC0", 300: "#D5C49E", 400: "#7D7256", 500: "#675E46", 600: "#544C38", 700: "#3A3F50", 800: "#232E49", 900: "#17233F", 950: "#101A31" },
        gray: { 50: "#FAF6EC", 100: "#F3EBD9", 200: "#E7DBC0", 300: "#D5C49E", 400: "#7D7256", 500: "#675E46", 600: "#544C38", 700: "#3A3F50", 800: "#232E49", 900: "#17233F", 950: "#101A31" },
        zinc: { 50: "#FAF6EC", 100: "#F3EBD9", 200: "#E7DBC0", 300: "#D5C49E", 400: "#7D7256", 500: "#675E46", 600: "#544C38", 700: "#3A3F50", 800: "#232E49", 900: "#17233F", 950: "#101A31" },
        violet: { 50: "#F1F2F9", 100: "#E4E7F4", 200: "#CCD2EA", 300: "#A9B2DA", 400: "#7C88C0", 500: "#56659F", 600: "#41508F", 700: "#354279", 800: "#2B3663", 900: "#222B50", 950: "#181F3B" },
        indigo: { 50: "#F1F2F9", 100: "#E4E7F4", 200: "#CCD2EA", 300: "#A9B2DA", 400: "#7C88C0", 500: "#56659F", 600: "#41508F", 700: "#354279", 800: "#2B3663", 900: "#222B50", 950: "#181F3B" },
        purple: { 50: "#F8F0F6", 100: "#F1E5EE", 200: "#E0C9DA", 300: "#C9A3BE", 400: "#A8739A", 500: "#86507A", 600: "#6C3D5F", 700: "#5A324F", 800: "#482840", 900: "#371F31", 950: "#241420" },
        fuchsia: { 50: "#F8F0F6", 100: "#F1E5EE", 200: "#E0C9DA", 300: "#C9A3BE", 400: "#A8739A", 500: "#86507A", 600: "#6C3D5F", 700: "#5A324F", 800: "#482840", 900: "#371F31", 950: "#241420" },
        sky: { 50: "#EFF6F5", 100: "#E0EEEC", 200: "#BFDCDA", 300: "#8FC0BF", 400: "#549A9D", 500: "#2B7F8A", 600: "#16606A", 700: "#124F57", 800: "#0F4047", 900: "#0C3338", 950: "#072226" },
        cyan: { 50: "#EFF6F5", 100: "#E0EEEC", 200: "#BFDCDA", 300: "#8FC0BF", 400: "#549A9D", 500: "#2B7F8A", 600: "#16606A", 700: "#124F57", 800: "#0F4047", 900: "#0C3338", 950: "#072226" },
        teal: { 50: "#EFF6F5", 100: "#E0EEEC", 200: "#BFDCDA", 300: "#8FC0BF", 400: "#549A9D", 500: "#2B7F8A", 600: "#16606A", 700: "#124F57", 800: "#0F4047", 900: "#0C3338", 950: "#072226" },
        emerald: { 50: "#EFF5EE", 100: "#DEEBDC", 200: "#BFD7BE", 300: "#94BA95", 400: "#5F9568", 500: "#3F7A4C", 600: "#2F6640", 700: "#285537", 800: "#21452D", 900: "#1A3624", 950: "#102317" },
        green: { 50: "#EFF5EE", 100: "#DEEBDC", 200: "#BFD7BE", 300: "#94BA95", 400: "#5F9568", 500: "#3F7A4C", 600: "#2F6640", 700: "#285537", 800: "#21452D", 900: "#1A3624", 950: "#102317" },
        rose: { 50: "#F9EDE9", 100: "#F3DAD4", 200: "#E6BAB0", 300: "#D4917F", 400: "#C26A54", 500: "#B04736", 600: "#A6392C", 700: "#862D22", 800: "#6B241B", 900: "#521C15", 950: "#35110D" },
        red: { 50: "#F9EDE9", 100: "#F3DAD4", 200: "#E6BAB0", 300: "#D4917F", 400: "#C26A54", 500: "#B04736", 600: "#A6392C", 700: "#862D22", 800: "#6B241B", 900: "#521C15", 950: "#35110D" },
        amber: { 50: "#FDF3E1", 100: "#FAE5C2", 200: "#F2CD93", 300: "#E6AE60", 400: "#D99136", 500: "#C8771B", 600: "#A85F12", 700: "#874B10", 800: "#6C3C0F", 900: "#54300E", 950: "#331C07" },
        orange: { 50: "#FDF3E1", 100: "#FAE5C2", 200: "#F2CD93", 300: "#E6AE60", 400: "#D99136", 500: "#C8771B", 600: "#A85F12", 700: "#874B10", 800: "#6C3C0F", 900: "#54300E", 950: "#331C07" },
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
