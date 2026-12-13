import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { assertTestDatabaseUrl } from '../../src/config/testDbGuard';

let testPrisma: PrismaClient | null = null;

export function getTestDatabaseUrl(): string {
  return assertTestDatabaseUrl(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL);
}

export function getTestPrisma(): PrismaClient {
  if (!testPrisma) {
    const url = getTestDatabaseUrl();
    testPrisma = new PrismaClient({
      datasources: { db: { url } },
    });
  }
  return testPrisma;
}

export async function resetTestDb(): Promise<void> {
  const prisma = getTestPrisma();
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "Booking", "Event", "User" RESTART IDENTITY CASCADE',
  );
}

export async function resetEventsAndBookingsDb(): Promise<void> {
  const prisma = getTestPrisma();
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "Booking", "Event" RESTART IDENTITY CASCADE');
}

export async function disconnectTestDb(): Promise<void> {
  if (testPrisma) {
    await testPrisma.$disconnect();
    testPrisma = null;
  }
}
