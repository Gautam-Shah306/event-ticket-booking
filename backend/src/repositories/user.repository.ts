import type { PrismaClient } from '@prisma/client';
import type { UserRecord, UserRole } from '../types/auth';

export interface CreateUserInput {
  email: string;
  name: string;
  passwordHash: string;
  role: UserRole;
}

export interface UserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  create(input: CreateUserInput): Promise<UserRecord>;
}

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly _prisma: PrismaClient) {}

  async findByEmail(_email: string): Promise<UserRecord | null> {
    throw new Error('Not implemented');
  }

  async findById(_id: string): Promise<UserRecord | null> {
    throw new Error('Not implemented');
  }

  async create(_input: CreateUserInput): Promise<UserRecord> {
    throw new Error('Not implemented');
  }
}
