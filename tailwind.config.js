/** @type {import('tailwindcss').Config} */
export default {
  content: ["./app.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        wine: { 950: "#1f050b", 900: "#2d0811", 800: "#4a0d1b", 700: "#6b1228", 600: "#8a1a35", 500: "#a82545", 100: "#fbe9ec", 50: "#fdf4f6" },
        cream: "#fdf8f3", gold: { DEFAULT: "#e8c27a", soft: "#f3d9a4" }, ink: "#24121a", line: "#eadbd6",
      },
      fontFamily: {
        sans: ["Inter", "Hind Siliguri", "system-ui", "sans-serif"],
        serif: ["Fraunces", "Georgia", "serif"],
        bn: ["Hind Siliguri", "Inter", "sans-serif"],
      },
      boxShadow: { wine: "0 18px 50px -20px rgba(74,13,27,.45)" },
    },
  },
  plugins: [],
};
