# API tests

| Command (from the repo root) | What runs | Needs |
| --- | --- | --- |
| `npm test` | Unit tests: domain rules and use cases with in-memory fakes (`test/unit`) | Nothing |
| `npm run test:integration` | Real HTTP requests through the whole app to Postgres (`test/integration`) | `TEST_DATABASE_URL` |
| `npm run test:e2e` | Browser smoke test (`e2e/smoke.mjs`) | A running stack and Chrome |

## Integration test database

The integration tests empty every table between tests, so they only run against a database
whose name contains `test`. A throwaway container is the easiest option:

```bash
docker run -d --name servo-test-db -e POSTGRES_PASSWORD=test -e POSTGRES_DB=servo_test \
  -p 127.0.0.1:5434:5432 postgres:16-alpine

TEST_DATABASE_URL=postgresql://postgres:test@localhost:5434/servo_test npm run test:integration

docker rm -f servo-test-db   # when you're done
```

Migrations are applied automatically before the tests start.

## Writing tests

- Use cases get their ports from `test/support/fakes.ts`; add a fake there when a use case
  needs a new port.
- Integration tests build the app with `buildApp()` from `test/integration/helpers.ts`, call
  `resetDatabase` in `beforeEach`, and create users with `signUp()`. Rate limits are off unless
  a test passes `createRateLimiters()`.
- The test app keeps working hours in UTC, and providers start on 8:00 to 20:00 every day. Book
  jobs with `jobAt(days, hour)` (a fixed time of day), not `inDays()` (whatever time it is now),
  and give each job a provider accepts its own time: overlapping jobs can't both be accepted.
- Photos go to a `MemoryPhotoStorage`; pass your own in `overrides` to look at what was stored.
