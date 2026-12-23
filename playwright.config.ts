import { defineConfig } from "@playwright/test";

export default defineConfig({
  testMatch: "**/*.spec.ts",
  use: {
    baseURL: "http://127.0.0.1:4329",
    channel: process.env.CHROME_CHANNEL || undefined,
  },
  webServer: [
    {
      command: "next start -H 127.0.0.1 -p 4329",
      port: 4329,
      env: {
        PORT: "4329",
        SUPABASE_URL: "",
        SUPABASE_PUBLISHABLE_KEY: "",
        TMDB_TOKEN: "",
      },
    },
    {
      command:
        "node --import ./tests/connected.ts node_modules/next/dist/bin/next start -H 127.0.0.1 -p 4330",
      port: 4330,
      env: {
        PORT: "4330",
        SUPABASE_URL: "http://127.0.0.1:4331",
        SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
        TMDB_TOKEN: "sample",
        MDBLIST_CLIENT_ID: "fixture-client",
        MDBLIST_REDIRECT_URI: "http://127.0.0.1:4330/api/mdblist/callback",
        MDBLIST_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64"),
      },
    },
  ],
});
