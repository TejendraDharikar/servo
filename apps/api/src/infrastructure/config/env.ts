import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z
    .string()
    .default("3001")
    .transform((val) => Number.parseInt(val, 10))
    .pipe(z.number().positive()),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  DATABASE_URL: z.string().optional(),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters long."),
  JWT_EXPIRES_IN: z.string().default("7d"),
  AUTH_COOKIE_NAME: z.string().default("servo_token"),
  /** Number of reverse proxies in front of the API (1 behind Caddy). 0 = connect directly. */
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  /** Set to "false" only for load tests; rate limits are on by default. */
  RATE_LIMIT: z.enum(["true", "false"]).default("true"),
});

export type EnvConfig = z.infer<typeof envSchema>;

function loadEnv(): EnvConfig {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    console.error("Invalid environment variables configuration:", z.treeifyError(result.error));
    throw new Error("Invalid environment configuration.");
  }

  return result.data;
}

export const env = loadEnv();
