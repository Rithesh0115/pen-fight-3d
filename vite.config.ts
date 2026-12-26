import { defineConfig } from "vite";
export default defineConfig({
  server: {
    proxy: {
      "/leaderboard": "http://localhost:4173",
      "/socket.io": { target: "http://localhost:4173", ws: true },
    },
  },
  build: {
    chunkSizeWarningLimit: 850,
    rollupOptions: {
      output: {
        manualChunks: {
          physics: ["@dimforge/rapier3d-compat"],
          three: ["three"],
        },
      },
    },
  },
});
