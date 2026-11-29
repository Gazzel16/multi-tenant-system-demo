import "dotenv/config";
import { randomUUID } from "node:crypto";
import { getDatabase, closeDatabase } from "../src/server/lib/database";
import { authRepository } from "../src/server/repositories/auth_repository";
import { hash_password } from "../src/server/auth/password";
import { seed_records, SeedError } from "../scripts/database/seed-records";

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  const email = process.env.SEED_SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_SUPER_ADMIN_PASSWORD;
  const fullName =
    process.env.SEED_SUPER_ADMIN_FULL_NAME?.trim() || "Super Admin";
  for (const [name, value] of Object.entries({
    DATABASE_URL: databaseUrl,
    SESSION_SECRET: process.env.SESSION_SECRET,
    SEED_SUPER_ADMIN_EMAIL: email,
    SEED_SUPER_ADMIN_PASSWORD: password,
  })) {
    if (!value || value.startsWith("replace-with-"))
      throw new SeedError(`Missing environment variable: ${name}`);
  }
  if (process.env.SESSION_SECRET!.length < 32)
    throw new SeedError("SESSION_SECRET must contain at least 32 characters.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email!))
    throw new SeedError("SEED_SUPER_ADMIN_EMAIL must be a valid email.");
  if (password!.length < 8)
    throw new SeedError(
      "SEED_SUPER_ADMIN_PASSWORD must contain at least 8 characters.",
    );
  if (fullName.length > 250)
    throw new SeedError(
      "SEED_SUPER_ADMIN_FULL_NAME must contain at most 250 characters.",
    );

  const database = getDatabase();
  try {
    const existingRole = await authRepository.get_super_admin_role();
    if (existingRole && existingRole.scope !== "global")
      throw new SeedError(
        "The existing super_admin role must have global scope. No account was created.",
      );

    const existing = await authRepository.get_user_credentials_by_email(email!);
    const created = !existing;
    const userId = existing?.id ?? randomUUID();
    // Preserve an existing hash on reruns; only set one when missing.
    const passwordHash = existing?.password_hash
      ? undefined
      : await hash_password(password!);
    await seed_records(database, userId, fullName, email!, passwordHash);
    console.log(
      created
        ? "Super-admin account created and global role assigned."
        : "Existing account reused; global super-admin role verified. Password unchanged.",
    );
  } finally {
    await closeDatabase();
  }
}

main().catch((error: unknown) => {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : undefined;
  console.error(
    error instanceof SeedError
      ? error.message
      : `Seed failed${code ? ` (${code})` : ""}. Check migrations, connectivity, and configuration, then rerun.`,
  );
  process.exitCode = 1;
});
