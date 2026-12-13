import type { NextFunction, Request, Response } from 'express';
import type { AuthTokenPayload, Clock, PublicUser } from '../types/auth';
import type { UserRepository } from '../repositories/user.repository';

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(plain: string, hash: string): Promise<boolean>;
}

export class BcryptPasswordHasher implements PasswordHasher {
  async hash(_plain: string): Promise<string> {
    throw new Error('Not implemented');
  }

  async verify(_plain: string, _hash: string): Promise<boolean> {
    throw new Error('Not implemented');
  }
}

export interface TokenService {
  sign(payload: AuthTokenPayload): string;
  verify(token: string): AuthTokenPayload;
}

export class JwtTokenService implements TokenService {
  constructor(
    private readonly _secret: string,
    private readonly _expiresIn: string,
  ) {}

  sign(_payload: AuthTokenPayload): string {
    throw new Error('Not implemented');
  }

  verify(_token: string): AuthTokenPayload {
    throw new Error('Not implemented');
  }
}

export class AuthService {
  constructor(
    private readonly _userRepo: UserRepository,
    private readonly _hasher: PasswordHasher,
    private readonly _tokenService: TokenService,
    private readonly _clock: Clock = () => new Date(),
  ) {}

  async register(_input: {
    name: string;
    email: string;
    password: string;
  }): Promise<{ token: string; user: PublicUser }> {
    throw new Error('Not implemented');
  }

  async login(_input: {
    email: string;
    password: string;
  }): Promise<{ token: string; user: PublicUser }> {
    throw new Error('Not implemented');
  }
}

export function createAuthenticateMiddleware(_tokenService: TokenService) {
  return (_req: Request, _res: Response, next: NextFunction): void => {
    next(new Error('Not implemented'));
  };
}

export function requireAdmin(_req: Request, _res: Response, next: NextFunction): void {
  next(new Error('Not implemented'));
}
