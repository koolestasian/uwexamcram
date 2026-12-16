import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 3,
  timeout: 30000,
  use: { baseURL: "http://127.0.0.1:43511", trace: "retain-on-failure" },
  webServer: {
    command:
      "node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 43511 --strictPort",
    url: "http://127.0.0.1:43511",
    reuseExistingServer: false,
  },
  projects: (["chromium", "firefox", "webkit"] as const).map((browserName) => ({
    name: browserName,
    use: { browserName, viewport: { width: 1440, height: 900 } },
  })),
});
