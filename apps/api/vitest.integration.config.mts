import { defineConfig } from "vitest/config";

/**
 * Integration tests: real HTTP requests through the whole app to a throwaway Postgres
 * database. Needs TEST_DATABASE_URL (its database name must contain "test", because every
 * table is emptied between tests). See test/integration/README.md.
 */
export default defineConfig({
  test: {
    include: ["test/integration/**/*.test.ts"],
    environment: "node",
    globalSetup: ["test/integration/global-setup.ts"],
    // One database, so test files run one at a time.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "",
      JWT_SECRET: "integration-tests-only-secret-0123456789abcdef",
    },
  },
});
