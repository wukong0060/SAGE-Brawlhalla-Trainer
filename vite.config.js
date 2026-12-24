// SAGE FORGE — Vite build configuration (R4 architecture step 2).
//
// The React 18 feature layer is bundled into `dist/ui/` next to the static
// shell that `build.mjs` copies into `dist/`. Tauri 2 keeps pointing at
// `dist/` (see src-tauri/tauri.conf.json), `npm run check:budget` still
// measures `dist/`, and the e2e harness still drives `node server.mjs`
// over `dist/`. The library-mode entry is `src/ui/main.jsx`; route-level
// dynamic imports produce split chunks under `dist/ui/assets/`.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  define: {
    // React's CJS production build guards on process.env.NODE_ENV; the
    // browser must never see a bare `process` (the e2e boot gate enforces it).
    "process.env.NODE_ENV": '"production"',
    "process.env.VITE_DEV": '"false"',
  },
  build: {
    outDir: "dist/ui",
    emptyOutDir: true,
    lib: {
      entry: "src/ui/main.jsx",
      name: "ForgeUI",
      formats: ["es"],
      fileName: () => "forge-ui.js",
    },
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        entryFileNames: "forge-ui.js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "forge-ui[extname]",
      },
    },
    target: "es2020",
    minify: true,
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
});
