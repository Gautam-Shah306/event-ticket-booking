import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { UserRepository } from '../repositories/user.repository';
import type { AuthTokenPayload, Clock, PublicUser, UserRecord } from '../types/auth';
import { ConflictError, UnauthorizedError } from '../utils/errors';

// Precomputed bcrypt hash so unknown-email logins still execute constant-shape comparison work.
const DUMMY_BCRYPT_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8z3lO9sY0W9y9s9n5s9x9k9x9k9x9O';

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(plain: string, hash: string): Promise<boolean>;
}

export class BcryptPasswordHasher implements PasswordHasher {
  constructor(private readonly rounds = 10) {}

  async hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, this.rounds);
  }

  async verify(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }
}

export interface TokenService {
  sign(payload: AuthTokenPayload): string;
  verify(token: string): AuthTokenPayload;
}

export class JwtTokenService implements TokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string,
  ) {}

  private assertSecret(): string {
    if (!this.secret) {
      throw new Error('JWT_SECRET is required');
    }
    return this.secret;
  }

  sign(payload: AuthTokenPayload): string {
    const options: SignOptions = {
      algorithm: 'HS256',
      expiresIn: this.expiresIn as SignOptions['expiresIn'],
    };
    return jwt.sign(payload, this.assertSecret(), options);
  }

  verify(token: string): AuthTokenPayload {
    try {
      const decoded = jwt.verify(token, this.assertSecret(), {
        algorithms: ['HS256'],
      });
      if (typeof decoded !== 'object' || decoded === null) {
        throw new UnauthorizedError('Invalid token');
      }
      const { sub, email, role } = decoded as Partial<AuthTokenPayload>;
      if (
        typeof sub !== 'string' ||
        typeof email !== 'string' ||
        (role !== 'USER' && role !== 'ADMIN')
      ) {
        throw new UnauthorizedError('Invalid token payload');
      }
      return { sub, email, role };
    } catch {
      throw new UnauthorizedError('Invalid or expired token');
    }
  }
}

function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

export class AuthService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokenService: TokenService,
    private readonly _clock: Clock = () => new Date(),
  ) {}

  async register(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<{ token: string; user: PublicUser }> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.userRepo.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError('Email is already registered');
    }

    const passwordHash = await this.hasher.hash(input.password);
    const created = await this.userRepo.create({
      email: normalizedEmail,
      name: input.name.trim(),
      passwordHash,
      role: 'USER',
    });

    const token = this.tokenService.sign({
      sub: created.id,
      email: created.email,
      role: created.role,
    });

    return { token, user: toPublicUser(created) };
  }

  async login(input: {
    email: string;
    password: string;
  }): Promise<{ token: string; user: PublicUser }> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await this.userRepo.findByEmail(normalizedEmail);

    if (!user) {
      await this.hasher.verify(input.password, DUMMY_BCRYPT_HASH);
      throw new UnauthorizedError('Invalid email or password');
    }

    const valid = await this.hasher.verify(input.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const token = this.tokenService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return { token, user: toPublicUser(user) };
  }
}
