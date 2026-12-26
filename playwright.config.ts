import { defineConfig } from "@playwright/test";

// The tests have their own ports and database, apart from npm run dev.
const BACKEND = "http://127.0.0.1:8001";
const DASHBOARD = "http://127.0.0.1:5174";

export default defineConfig({
  testDir: "e2e",
  outputDir: "e2e/test-results",
  reporter: "list",
  use: { baseURL: DASHBOARD },
  webServer: [
    {
      command:
        "uv run -m backend.seed && uv run -m uvicorn backend.main:app --port 8001",
      url: `${BACKEND}/api/health`,
      env: { UNDERCOVER_DB: "e2e/undercover.db" },
      reuseExistingServer: false,
    },
    {
      command: "npx vite dashboard --host 127.0.0.1 --port 5174 --strictPort",
      url: DASHBOARD,
      env: { BACKEND_URL: BACKEND },
      reuseExistingServer: false,
    },
  ],
});
