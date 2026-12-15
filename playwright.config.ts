import fs from "node:fs";
import { defineConfig } from "@playwright/test";

const cachedChrome =
  "/home/ubuntu/.cache/ms-playwright/chromium-1255/chrome-linux-arm64/chrome";

const baseURL = process.env.E2E_BASE_URL || "http://127.0.0.1:4321";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL,
    viewport: { width: 1280, height: 800 },
    launchOptions: fs.existsSync(cachedChrome)
      ? { executablePath: cachedChrome }
      : undefined,
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm --prefix web run preview -- --host 127.0.0.1 --port 4321",
        url: "http://127.0.0.1:4321",
        reuseExistingServer: true,
        timeout: 30_000,
      },
  projects: [
    {
      name: "chromium",
      use: { browserName: "chromium" },
    },
  ],
});
