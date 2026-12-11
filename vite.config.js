import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: here("./demo"),
  server: {
    port: 5699,
    strictPort: true,
    fs: { allow: [here(".")] },
  },
  esbuild: { charset: "ascii" },
  build: {
    outDir: here("./dist"),
    emptyOutDir: true,
    target: "es2020",
    lib: {
      entry: here("./src/index.js"),
      name: "Adapt",
      formats: ["iife", "es"],
      fileName: (format) => (format === "es" ? "adapt.mjs" : "adapt.js"),
    },
  },
});
