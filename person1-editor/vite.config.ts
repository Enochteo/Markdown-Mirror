import { defineConfig } from "vite";

// Minimal Vite config. We pin the dev port so two browser tabs can open the
// exact same URL (http://localhost:5173) to test live collaboration.
export default defineConfig({
  server: {
    port: 5173,
    host: true,
  },
});
