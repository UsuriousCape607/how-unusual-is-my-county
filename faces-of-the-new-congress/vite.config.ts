import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Relative base so the built site works from any static host path (GitHub Pages project page, a sub-folder, etc.).
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: { port: 5180 },
  preview: { port: 4180 },
  test: { include: ["src/**/*.test.ts"] },
});
