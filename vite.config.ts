import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The app lives in app.html; the marketing page is the plain public/index.html.
export default defineConfig({
  plugins: [react()],
  build: { rollupOptions: { input: "app.html" } },
  server: { open: "/app.html" },
});
