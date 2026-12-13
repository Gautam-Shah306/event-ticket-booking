import { PrismaClient } from '@prisma/client';

let sharedPrisma: PrismaClient | null = null;

export function getPrismaClient(): PrismaClient {
  if (!sharedPrisma) {
    sharedPrisma = new PrismaClient();
  }
  return sharedPrisma;
}
