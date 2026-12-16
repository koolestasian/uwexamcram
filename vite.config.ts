import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
export default defineConfig({
  root: "apps/web",
  build: { rollupOptions: { output: { manualChunks: { katex: ["katex"] } } } },
  plugins: [
    react(),
    {
      name: "offline-study",
      apply: "build",
      closeBundle() {
        const dir = resolve("apps/web/dist");
        const urls = readdirSync(dir, { recursive: true, withFileTypes: true })
          .filter((f) => f.isFile() && f.name !== "sw.js")
          .map((f) =>
            resolve(f.parentPath, f.name)
              .slice(dir.length)
              .replaceAll("\\", "/"),
          )
          .sort();
        const hash = createHash("sha256");
        for (const url of urls)
          hash.update(url).update(readFileSync(dir + url));
        const script = readFileSync("apps/web/service-worker.js", "utf8");
        const version = hash.update(script).digest("hex").slice(0, 16);
        writeFileSync(
          dir + "/sw.js",
          'const version="uwexam-' +
            version +
            '", assets=' +
            JSON.stringify(urls) +
            ";\n" +
            script,
        );
      },
    },
  ],
});
