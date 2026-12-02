/// <reference types="vitest/config" />
import { cpSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { searchForWorkspaceRoot } from "vite";

const disableHmr = process.env.VITE_DISABLE_HMR === "true";
const workspaceRoot = searchForWorkspaceRoot(process.cwd());
const nodeModulesRoot = realpathSync("node_modules");
const nodeOnlyTypeScriptTests = [
  "src/styles.*.test.ts",
  "src/PopupMigrations.*.styles.test.ts",
  "src/design-system/*.test.ts",
  "src/mediaBlobCache.test.ts",
  "src/callHistory.test.ts",
  "src/sharedFileQueue.test.ts",
  "src/messageMediaAlbum.test.ts",
  "src/audioNativeBridge.test.ts",
  "src/audioRestore.test.ts",
  "src/audioDurationCache.test.ts",
  "src/notificationActions.test.ts",
  "styles.*.test.ts",
  "src/components/ui/PopupControls.styles.test.ts",
  "src/components/ui/PopupSelect.styles.test.ts",
  "src/features/chats/PopupMigrations.styles.test.ts",
  "src/features/chats/calling/MeetingIntelligencePopover.styles.test.ts",
  "src/features/chats/details/AddPeopleDialog.styles.test.ts",
  "src/features/chats/details/chatDetailsOverflow.styles.test.ts",
  "src/features/chats/transfer/ChatTransferDialog.styles.test.ts",
  "src/pages/AdminMembersPage.styles.test.ts",
  "src/pages/CallStoragePlansLayout.styles.test.ts",
  "src/pages/FabButtons.styles.test.ts",
  "src/pages/PageWallpaper.styles.test.ts",
  "src/App.route-motion.test.ts",
  "src/videoPiPBridge.test.ts",
  "src/pages/AppFrame.responsive-layout.test.ts",
  "src/pages/FilesPage.storage-prod-layout.test.ts",
  "vite.config.test.ts",
];

function bundlePdfJsSupportAssets() {
  return {
    name: "bundle-pdfjs-support-assets",
    writeBundle() {
      const distPdfJs = fileURLToPath(new URL("./dist/pdfjs/", import.meta.url));
      const packageRoot = new URL("./node_modules/pdfjs-dist/", import.meta.url);

      // PDF.js loads character maps and fallback fonts at runtime. Keep them
      // in the app bundle so the Android WebView never relies on a CDN.
      cpSync(fileURLToPath(new URL("cmaps/", packageRoot)), `${distPdfJs}cmaps`, {
        recursive: true,
      });
      cpSync(
        fileURLToPath(new URL("standard_fonts/", packageRoot)),
        `${distPdfJs}standard_fonts`,
        { recursive: true },
      );
    },
  };
}

export default defineConfig({
  cacheDir: process.env.STOVO_VITE_CACHE_DIR || undefined,
  plugins: [react(), bundlePdfJsSupportAssets()],
  test: {
    // Threads avoid intermittent fork startup timeouts on shared Windows
    // runners; CI controls the worker cap through VITEST_MAX_WORKERS.
    pool: process.env.CI === "true" ? "threads" : undefined,
    maxWorkers: process.env.CI
      ? process.env.VITEST_MAX_WORKERS
        ? Number(process.env.VITEST_MAX_WORKERS)
        : 4
      : undefined,
    environment: "jsdom",
    projects: [
      {
        extends: true,
        test: {
          name: "frontend-light",
          environment: "node",
          include: nodeOnlyTypeScriptTests,
          exclude: configDefaults.exclude,
        },
      },
      {
        extends: true,
        test: {
          name: "frontend-heavy",
          environment: "jsdom",
          include: ["**/*.test.ts", "**/*.test.tsx"],
          exclude: [...configDefaults.exclude, ...nodeOnlyTypeScriptTests],
        },
      },
    ],
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
  },
  server: {
    fs: { allow: [workspaceRoot, nodeModulesRoot] },
    host: "0.0.0.0",
    allowedHosts: ["frontend", ".loca.lt", "stovo-cloud.stovo.ru"],
    port: 5173,
    hmr: disableHmr ? false : undefined,
    proxy: {
      "/api/v1/master": {
        target: "http://localhost:8001",
        changeOrigin: true,
      },
      "/api": {
        target: "http://localhost:8000",
        changeOrigin: true,
      },
      "/socket.io": {
        target: "http://localhost:8000",
        ws: true,
        changeOrigin: true,
      },
    },
  },
});
