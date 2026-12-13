import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { createAuthenticateMiddleware, requireAdmin } from '../../src/middleware/auth.middleware';
import { AuthService, JwtTokenService } from '../../src/services/auth.service';
import type { UserRepository } from '../../src/repositories/user.repository';
import { ConflictError, ForbiddenError, UnauthorizedError } from '../../src/utils/errors';

describe('JwtTokenService & auth middleware unit tests', () => {
  const secret = 'unit-test-secret-123456';

  it('throws when JWT_SECRET is empty', () => {
    const service = new JwtTokenService('', '1h');
    expect(() => service.sign({ sub: '1', email: 'a@b.com', role: 'USER' })).toThrow(
      'JWT_SECRET is required',
    );
  });

  it('rejects string JWT payloads and invalid role claims', () => {
    const service = new JwtTokenService(secret, '1h');
    const stringToken = jwt.sign('plain-string-payload', secret, { algorithm: 'HS256' });
    expect(() => service.verify(stringToken)).toThrow(UnauthorizedError);

    const badRoleToken = jwt.sign(
      { sub: '1', email: 'a@b.com', role: 'SUPERADMIN' },
      secret,
      { algorithm: 'HS256' },
    );
    expect(() => service.verify(badRoleToken)).toThrow(UnauthorizedError);
  });

  it('rejects empty Bearer token in authenticate middleware', () => {
    const middleware = createAuthenticateMiddleware(new JwtTokenService(secret, '1h'));
    const next = jest.fn() as unknown as NextFunction;
    middleware({ headers: { authorization: 'Bearer   ' } } as Request, {} as Response, next);
    expect(next).toHaveBeenCalledWith(expect.any(UnauthorizedError));
  });

  it('requireAdmin checks missing user, non-admin, and admin roles', () => {
    const nextMissing = jest.fn() as unknown as NextFunction;
    requireAdmin({} as Request, {} as Response, nextMissing);
    expect(nextMissing).toHaveBeenCalledWith(expect.any(UnauthorizedError));

    const nextForbidden = jest.fn() as unknown as NextFunction;
    requireAdmin(
      { user: { sub: '1', email: 'a@b.com', role: 'USER' } } as Request,
      {} as Response,
      nextForbidden,
    );
    expect(nextForbidden).toHaveBeenCalledWith(expect.any(ForbiddenError));

    const nextAllowed = jest.fn() as unknown as NextFunction;
    requireAdmin(
      { user: { sub: '1', email: 'a@b.com', role: 'ADMIN' } } as Request,
      {} as Response,
      nextAllowed,
    );
    expect(nextAllowed).toHaveBeenCalledWith();
  });

  it('AuthService handles register and login with injected clock and mocked repo', async () => {
    const store = new Map<string, { id: string; email: string; name: string; passwordHash: string; role: 'USER' | 'ADMIN'; createdAt: Date; updatedAt: Date }>();
    const repo: UserRepository = {
      async findByEmail(email) {
        return store.get(email) ?? null;
      },
      async create(input) {
        if (store.has(input.email)) throw new ConflictError('Email is already registered');
        const rec = { ...input, id: 'u-1', createdAt: new Date(), updatedAt: new Date() };
        store.set(input.email, rec);
        return rec;
      },
    };
    const hasher = {
      hash: async (p: string) => `hashed:${p}`,
      verify: async (p: string, h: string) => h === `hashed:${p}`,
    };
    const tokens = new JwtTokenService(secret, '1h');
    const service = new AuthService(repo, hasher, tokens);

    const reg = await service.register({
      name: 'Unit User',
      email: 'unit@example.com',
      password: 'Password123!',
    });
    expect(reg.user.email).toBe('unit@example.com');

    const logged = await service.login({
      email: 'unit@example.com',
      password: 'Password123!',
    });
    expect(logged.user.id).toBe('u-1');
  });
});
