import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  // the CSP allows no data: fonts
  build: { assetsInlineLimit: 0 },
  // tauri.conf.json's devUrl points here
  server: { port: 1420, strictPort: true },
});
