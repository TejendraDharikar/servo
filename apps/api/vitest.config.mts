import { defineConfig } from "vitest/config";

/** Unit tests: domain rules and use cases with in-memory fakes. No database needed. */
export default defineConfig({
  test: {
    include: ["test/unit/**/*.test.ts"],
    environment: "node",
  },
});
