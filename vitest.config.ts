import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import path from "path";

// Tests run against TEST_DATABASE_URL (a separate Neon branch) so they can never touch the main database.
const env = loadEnv("test", process.cwd(), "");
const testDatabase = env.TEST_DATABASE_URL ? { DATABASE_URL: env.TEST_DATABASE_URL, TEST_DATABASE_URL: env.TEST_DATABASE_URL } : {};

export default defineConfig({
  test: {
    env: testDatabase,
    environment: "node",
    globals: true,
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  },
});

