/**
 * Creates an admin account. There is no sign-up for admins and the seed doesn't make one,
 * so a deployed stack never has an admin with a known password.
 *
 *   ADMIN_PASSWORD='a long passphrase' npm run admin:create -w apps/api -- --email you@example.com --name "Your Name"
 *
 * The password comes from the environment so it stays out of shell history and process lists.
 * Refuses an email that already has an account.
 */
import "dotenv/config";
import { parseArgs } from "node:util";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@servo/database";
import { BcryptPasswordHasher } from "../infrastructure/security/bcrypt-password-hasher.js";

const MIN_PASSWORD = 12;

const inputSchema = z.object({
  email: z.email("Pass a valid --email.").max(254),
  name: z.string().trim().min(2, "Pass --name (at least 2 characters).").max(100),
  password: z
    .string({ message: "Set ADMIN_PASSWORD in the environment." })
    .min(MIN_PASSWORD, `ADMIN_PASSWORD must be at least ${MIN_PASSWORD} characters.`)
    .max(72, "ADMIN_PASSWORD must be at most 72 characters."),
});

async function main(): Promise<number> {
  const { values } = parseArgs({ options: { email: { type: "string" }, name: { type: "string" } } });
  const parsed = inputSchema.safeParse({
    email: values.email?.trim().toLowerCase(),
    name: values.name,
    password: process.env.ADMIN_PASSWORD,
  });
  if (!parsed.success) {
    for (const issue of parsed.error.issues) console.error(issue.message);
    return 1;
  }
  const { email, name, password } = parsed.data;

  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) {
    console.error(`An account with ${email} already exists. Use a different email.`);
    return 1;
  }
  await prisma.user.create({
    data: {
      id: randomUUID(),
      email,
      name,
      role: "ADMIN",
      // Made by someone with server access, so the address is taken as confirmed.
      emailVerifiedAt: new Date(),
      passwordHash: await new BcryptPasswordHasher().hash(password),
    },
  });
  console.log(`Created admin ${email}. Sign in and open /admin.`);
  return 0;
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
