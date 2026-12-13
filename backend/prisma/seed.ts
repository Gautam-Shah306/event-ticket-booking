import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { PrismaUserRepository, type UserRepository } from '../src/repositories/user.repository';
import { BcryptPasswordHasher, type PasswordHasher } from '../src/services/auth.service';

export interface SeedEnv {
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_NAME?: string;
}

const seedEnvSchema = z.object({
  ADMIN_EMAIL: z
    .string()
    .trim()
    .email('ADMIN_EMAIL must be a valid email')
    .transform((value) => value.toLowerCase()),
  ADMIN_PASSWORD: z
    .string()
    .min(8, 'ADMIN_PASSWORD must be at least 8 characters')
    .refine(
      (value) => Buffer.byteLength(value, 'utf8') <= 72,
      'ADMIN_PASSWORD must be at most 72 bytes',
    ),
  ADMIN_NAME: z.string().trim().min(1).max(100).default('System Admin'),
});

export async function seedAdmin(
  userRepo: UserRepository,
  hasher: PasswordHasher,
  env: SeedEnv = process.env,
): Promise<{ created: boolean; email: string }> {
  const parsed = seedEnvSchema.parse(env);
  const existing = await userRepo.findByEmail(parsed.ADMIN_EMAIL);

  if (existing) {
    return { created: false, email: existing.email };
  }

  const passwordHash = await hasher.hash(parsed.ADMIN_PASSWORD);
  const created = await userRepo.create({
    email: parsed.ADMIN_EMAIL,
    name: parsed.ADMIN_NAME,
    passwordHash,
    role: 'ADMIN',
  });

  return { created: true, email: created.email };
}

/* istanbul ignore next */
async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const userRepo = new PrismaUserRepository(prisma);
    const hasher = new BcryptPasswordHasher();
    const result = await seedAdmin(userRepo, hasher, process.env);
    console.log(
      result.created
        ? `Admin user created: ${result.email}`
        : `Admin user already exists: ${result.email}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((err: unknown) => {
    console.error('Seed failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
