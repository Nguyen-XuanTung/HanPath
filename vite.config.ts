import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import path from "node:path";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["licenses/*.txt", "licenses/*.TXT", "icons/*.svg", "icons/*.png"],
      manifest: {
        name: "HanPath - Lộ trình học tiếng Trung HSK 1 đến 6",
        short_name: "HanPath",
        description: "Nền tảng học tiếng Trung toàn diện dành riêng cho người Việt theo chuẩn HSK 3.0",
        theme_color: "#1B5E53",
        background_color: "#F7F5EF",
        display: "standalone",
        start_url: "/",
        icons: [
          {
            src: "/icons/icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any"
          },
          {
            src: "/icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any"
          },
          {
            src: "/icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable"
          },
          {
            src: "/icons/hanpath-icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any"
          }
        ]
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        globPatterns: ["**/*.{js,css,html,webmanifest}", "icons/*.{svg,png}"],
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: /\/data\/.*\.json$/,
            handler: "CacheFirst",
            options: {
              cacheName: "hanpath-curriculum-data",
              expiration: { maxEntries: 250, maxAgeSeconds: 60 * 60 * 24 * 90 }
            }
          },
          {
            urlPattern: /\/assets\/.*\.(webp|svg|png|jpg|avif)$/,
            handler: "CacheFirst",
            options: {
              cacheName: "hanpath-visual-assets",
              expiration: { maxEntries: 5000, maxAgeSeconds: 60 * 60 * 24 * 180 }
            }
          },
          {
            urlPattern: /\/fonts\/.*/,
            handler: "CacheFirst",
            options: {
              cacheName: "hanpath-fonts",
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 }
            }
          }
        ]
      }
    })
  ],
  resolve: {
    alias: {
      "@domain": path.resolve(__dirname, "src/domain"),
      "@db": path.resolve(__dirname, "src/db"),
      "@ui": path.resolve(__dirname, "src/ui"),
      "@infra": path.resolve(__dirname, "src/infrastructure")
    }
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:8787",
        changeOrigin: true
      }
    }
  }
});
