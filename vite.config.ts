import path from "path";
import { fileURLToPath } from "url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // tauri.conf.json devUrl points at 5173. Without a fixed, strict port, Vite silently moved to
  // 5174 when 5173 was busy and the desktop window then loaded whatever else held 5173.
  server: { port: 5173, strictPort: true },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});