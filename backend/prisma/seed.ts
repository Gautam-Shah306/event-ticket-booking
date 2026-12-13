import type { UserRepository } from '../src/repositories/user.repository';
import type { PasswordHasher } from '../src/services/auth.service';

export interface SeedEnv {
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_NAME?: string;
}

export async function seedAdmin(
  _userRepo: UserRepository,
  _hasher: PasswordHasher,
  _env: SeedEnv = process.env,
): Promise<{ created: boolean; email: string }> {
  throw new Error('Not implemented');
}
