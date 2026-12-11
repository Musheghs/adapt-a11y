import { fileURLToPath } from "node:url";
import { cpSync, existsSync, readFileSync } from "node:fs";
import { defineConfig } from "vite";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: here("./demo"),
  plugins: [
    {
      name: "adapt-locales",
      configureServer: (server) => {
        server.middlewares.use("/locales", (req, res, next) => {
          const file = here(`./src/locales${req.url.split("?")[0]}`);
          if (!/^\/[\w-]+\.json$/.test(req.url.split("?")[0]) || !existsSync(file)) return next();
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(readFileSync(file));
        });
      },
      closeBundle: () => cpSync(here("./src/locales"), here("./dist/locales"), { recursive: true }),
    },
  ],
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
