import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import serviceWorker from "./sw-plugin.js";

export default defineConfig({
  plugins: [vue(), serviceWorker()],
  base: "./",
  // cubing.js starts its own web worker; pre-bundling breaks the worker's file path.
  optimizeDeps: { exclude: ["cubing"] },
  // The solver's worker loads some of the same files as the page. Preloading would put
  // code that needs `document` into them. (App.vue also loads the solver lazily for this.)
  build: {
    modulePreload: false,
    // Vite's import helper is used by both the page and the worker, so it needs its own file.
    rolldownOptions: {
      output: {
        codeSplitting: { groups: [{ name: "preload", test: /preload-helper/ }] },
        // cubing.js looks for its worker under this exact name, so it gets no hash.
        chunkFileNames: (chunk) =>
          chunk.name === "search-worker-entry" ? "assets/[name].js" : "assets/[name]-[hash].js",
      },
    },
  },
});
