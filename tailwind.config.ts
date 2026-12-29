import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["var(--font-sans)", "system-ui", "sans-serif"] },
      colors: {
        brand: {
          50: "#eef0fb",
          100: "#dde1f7",
          200: "#c0c7ef",
          500: "#4f5fd0",
          600: "#3a48b0",
          700: "#2f3a92",
          800: "#262f78",
          900: "#1d2459",
        },
        // the one warm accent: anything late or needing attention
        thread: { 50: "#fff0ec", 500: "#f0563a", 700: "#b3321a" },
      },
    },
  },
  plugins: [],
};

export default config;
