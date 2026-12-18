/** @type {import('tailwindcss').Config} */
export default {
  content: ["./app.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // StoreForge "Wine" tokens (same as the StoreForge website)
        wine: { 950: "#1c0307", 900: "#2a050c", 800: "#4a0611", 700: "#6b0f1e", 600: "#7d1426", 500: "#8d1a2d", 100: "#f5eeed", 50: "#faf5f4" },
        cream: "#faf9f7", tile: "#f5eeed", mut: "#5e5654", gold: { DEFAULT: "#e8c27a", soft: "#f3d9a4" }, ink: "#111010", line: "#ebe6e3",
      },
      fontFamily: {
        sans: ["Inter Tight", "Noto Sans Bengali", "system-ui", "sans-serif"],
        serif: ["Instrument Serif", "Georgia", "serif"],          // italic accent words only
        bn: ["Noto Sans Bengali", "Inter Tight", "sans-serif"],
      },
      boxShadow: { wine: "0 6px 16px #6b0f1e33", card: "0 10px 30px #1110100b" },
    },
  },
  plugins: [],
};
