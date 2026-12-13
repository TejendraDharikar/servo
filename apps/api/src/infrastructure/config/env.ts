import "dotenv/config";
import { z } from "zod";

/** Blank values (e.g. "RESEND_API_KEY=" in an .env file) count as not set. */
const optionalText = z.preprocess((value) => (value === "" ? undefined : value), z.string().optional());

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
  /** Emails go through Resend when set; without it they are written to the log. */
  RESEND_API_KEY: optionalText,
  /** Sender, e.g. "Servo <notifications@example.com>". The domain must be verified in Resend. */
  EMAIL_FROM: optionalText,
  /** Where the web app runs; links in emails point here. */
  APP_URL: z.url().default("http://localhost:3000").transform((url) => url.replace(/\/+$/, "")),
  /** IANA time zone used to show booking times in emails, e.g. "Asia/Kathmandu". */
  APP_TIME_ZONE: z
    .string()
    .default("UTC")
    .refine((zone) => {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: zone });
        return true;
      } catch {
        return false;
      }
    }, "APP_TIME_ZONE must be an IANA time zone such as Asia/Kathmandu."),
}).refine((env) => !env.RESEND_API_KEY || env.EMAIL_FROM, {
  message: "EMAIL_FROM is required when RESEND_API_KEY is set.",
  path: ["EMAIL_FROM"],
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
