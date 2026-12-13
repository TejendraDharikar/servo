import { execFileSync } from "node:child_process";
import path from "node:path";

/** Refuses to run against anything that doesn't look like a test database, then migrates it. */
export default function setup(): void {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error(
      "TEST_DATABASE_URL is not set. Start a throwaway Postgres and point it there, e.g.\n" +
        "  docker run -d --name servo-test-db -e POSTGRES_PASSWORD=test -e POSTGRES_DB=servo_test -p 5434:5432 postgres:16-alpine\n" +
        "  TEST_DATABASE_URL=postgresql://postgres:test@localhost:5434/servo_test npm run test:integration",
    );
  }
  const database = new URL(url).pathname.slice(1);
  if (!/test/i.test(database)) {
    throw new Error(`Refusing to run: database "${database}" doesn't look like a test database (its name must contain "test").`);
  }

  // Vitest runs from apps/api (npm run test:integration).
  const databasePackage = path.resolve(process.cwd(), "../../packages/database");
  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    cwd: databasePackage,
    env: { ...process.env, DATABASE_URL: url },
    stdio: "inherit",
  });
}
