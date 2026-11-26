import { defineConfig } from "@playwright/test";

// Worktrees run their suites side by side, so each one can claim its own port.
const port = process.env.E2E_PORT ?? "4173";
const origin = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests",
  timeout: 30_000,
  use: {
    baseURL: origin,
  },
  webServer: {
    command: `HOST=127.0.0.1 PORT=${port} bun run-s db:latest start`,
    url: `${origin}/api/session`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
