import "dotenv/config";
import { z } from "zod";
import { parseCloudinaryUrl } from "../photos/cloudinary-photo-storage.js";

/** Blank values (e.g. "RESEND_API_KEY=" in an .env file) count as not set. */
const optionalText = z.preprocess((value) => (value === "" ? undefined : value), z.string().optional());

const optionalUrl = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z
    .url()
    .transform((url) => url.replace(/\/+$/, ""))
    .optional(),
);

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
  /** Emails go through Resend when set; otherwise through SMTP_URL, or else into the log. */
  RESEND_API_KEY: optionalText,
  /** An SMTP server, e.g. smtp://localhost:1025 for Mailpit. Used when RESEND_API_KEY isn't set. */
  SMTP_URL: optionalText.refine((v) => v === undefined || /^smtps?:\/\//.test(v), "SMTP_URL must start with smtp:// or smtps://"),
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
  /**
   * Where uploaded photos go: Cloudinary when CLOUDINARY_URL is set, an S3-compatible bucket
   * (Cloudflare R2, AWS S3) when S3_BUCKET is; otherwise PHOTO_DIR on this machine, served
   * at /api/photos.
   */
  /** cloudinary://<api key>:<api secret>@<cloud name>, the "API environment variable" in Cloudinary. */
  CLOUDINARY_URL: optionalText.refine(
    (value) => value === undefined || parseCloudinaryUrl(value) !== null,
    "CLOUDINARY_URL must look like cloudinary://<api key>:<api secret>@<cloud name>.",
  ),
  S3_BUCKET: optionalText,
  /** e.g. https://<account id>.r2.cloudflarestorage.com */
  S3_ENDPOINT: optionalUrl,
  S3_REGION: z.preprocess((value) => (value === "" ? undefined : value), z.string().default("auto")),
  S3_ACCESS_KEY_ID: optionalText,
  S3_SECRET_ACCESS_KEY: optionalText,
  /** Where photos can be seen: the bucket's public address, or this API's /api/photos. */
  PHOTO_PUBLIC_URL: optionalUrl,
  PHOTO_DIR: z.string().default("photos"),
  /** Unexpected errors and crashes also go to Sentry when set (the project's DSN). */
  SENTRY_DSN: optionalUrl,
  /** Defaults to NODE_ENV. */
  SENTRY_ENVIRONMENT: optionalText,
  /** The deployed version; Render's commit (RENDER_GIT_COMMIT) is used when not set. */
  SENTRY_RELEASE: optionalText,
  RENDER_GIT_COMMIT: optionalText,
})
  .refine((env) => !env.RESEND_API_KEY || env.EMAIL_FROM, {
    message: "EMAIL_FROM is required when RESEND_API_KEY is set.",
    path: ["EMAIL_FROM"],
  })
  .refine(
    (env) =>
      !env.S3_BUCKET ||
      (env.S3_ENDPOINT && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY && env.PHOTO_PUBLIC_URL),
    {
      message: "S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY and PHOTO_PUBLIC_URL are required with S3_BUCKET.",
      path: ["S3_BUCKET"],
    },
  )
  .refine((env) => !(env.CLOUDINARY_URL && env.S3_BUCKET), {
    message: "Set CLOUDINARY_URL or S3_BUCKET for photos, not both.",
    path: ["CLOUDINARY_URL"],
  });

export type EnvConfig = z.infer<typeof envSchema>;

function loadEnv(): EnvConfig {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    // Messages and setting names only, never the values (some are secrets).
    console.error(`Invalid environment variables configuration:\n${z.prettifyError(result.error)}`);
    throw new Error("Invalid environment configuration.");
  }

  return result.data;
}

export const env = loadEnv();
