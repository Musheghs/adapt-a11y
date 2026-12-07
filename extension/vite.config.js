import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: here("."),
  publicDir: here("./public"),
  build: {
    outDir: here("./dist"),
    emptyOutDir: true,
    target: "es2020",
    copyPublicDir: true,
    minify: false,
    lib: {
      entry: here("./page.js"),
      formats: ["iife"],
      name: "AdaptExtension",
      fileName: () => "page.js",
    },
  },
});
