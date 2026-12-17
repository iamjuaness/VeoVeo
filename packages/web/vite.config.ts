import path from "path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      workbox: { cleanupOutdatedCaches: true, skipWaiting: true, clientsClaim: true, navigateFallbackDenylist: [/^\/api\//, /^\/assets\//] },
      includeAssets: ["favicon.ico", "apple-touch-icon.png", "masked-icon.svg"],
      manifest: {
        name: "CineMate",
        short_name: "CineMate",
        description: "Tu red social de cine y series",
        theme_color: "#7c3aed",
        icons: [
          {
            src: "pelicula-de-video.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "pelicula-de-video.png",
            sizes: "512x512",
            type: "image/png",
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    hmr: {
      port: 5173,
      host: "localhost",
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "vendor-charts": ["recharts"],
          "vendor-pdf": ["jspdf", "html2canvas-pro"],
          "vendor-icons": ["lucide-react"],
        },
      },
    },
  },
});
