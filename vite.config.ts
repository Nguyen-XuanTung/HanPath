import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import path from "node:path";
import { execSync } from "node:child_process";

import { buildOfflineManifest } from "./src/infrastructure/data/offlineV3Manifest";
const offline = buildOfflineManifest(process.cwd());
// Shown in Settings, so a learner (and the person fixing a bug) can tell which build a device runs.
const git = (args: string) => { try { return execSync("git " + args, { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return ""; } };
const commit = git("rev-parse --short HEAD");
const build = { commit: commit && git("status --porcelain --untracked-files=no") ? commit + "+" : commit, builtAt: new Date().toISOString() };
export default defineConfig({
  define: {__HANPATH_OFFLINE__:JSON.stringify(offline), __HANPATH_BUILD__:JSON.stringify(build)},
  build: {
    rollupOptions: { output: {
      chunkFileNames: chunk => chunk.moduleIds.some(id => id.replaceAll("\\", "/").includes("/knowledgeMap/slices/"))
        ? "assets/map-slices/[name]-[hash].js"
        : "assets/[name]-[hash].js"
    }}
  },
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
        // Reloads windows still running an older build when this worker takes over (public/sw-update.js).
        importScripts: ["/sw-update.js"],
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        globPatterns: ["**/*.{js,css,html,webmanifest}", "icons/*.{svg,png}"],
        globIgnores: ["**/node_modules/**/*", "ocr/**", "assets/map-slices/**"],
        navigateFallbackDenylist: [/^\/api\//,/^\/data\//],
        runtimeCaching: [
          {
            urlPattern: ({url, sameOrigin}) => sameOrigin && url.pathname.startsWith("/ocr/v1/"),
            method: "GET",
            handler: "CacheFirst",
            options: {cacheName: "hanpath-ocr-v1", cacheableResponse: {statuses: [200]},
              expiration: {maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 180}}
          },
          {
            urlPattern: ({url, sameOrigin}) => sameOrigin && url.pathname.startsWith("/assets/map-slices/"),
            method: "GET",
            handler: "CacheFirst",
            options: {cacheName: "hanpath-map-slices", cacheableResponse: {statuses: [200]},
              expiration: {maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 90}}
          },
          ...Object.entries(offline.assets).map(([url,asset])=>({
            urlPattern:new RegExp(url.replaceAll(".","\\.")+"$"),
            handler:"CacheFirst" as const,
            options:{cacheName:offline.cacheName,fetchOptions:{mode:"same-origin" as const,integrity:asset.integrity}}
          })),
          {
            urlPattern: /\/data\/.*\.json$/,
            handler: "NetworkFirst",
            options: {
              cacheName: "hanpath-data-runtime-"+offline.version,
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
    // Claude Code keeps temporary worktrees (whole copies of the repo) in .claude/: watching them reloads the page
    // on every file they write.
    watch: { ignored: ["**/.claude/**"] },
    proxy: {
      "/api": {
        target: "http://localhost:8787",
        changeOrigin: true
      }
    }
  }
});
