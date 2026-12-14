import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from './roles.enum';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  let reflector: jest.Mocked<Reflector>;
  let guard: RolesGuard;

  const createContext = (user?: { userId: string; email: string; role: Role }): ExecutionContext =>
    ({
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn(),
    } as unknown as jest.Mocked<Reflector>;
    guard = new RolesGuard(reflector);
  });

  it('allows access when no roles metadata is defined', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    expect(guard.canActivate(createContext())).toBe(true);
  });

  it('denies access when user is missing from request', () => {
    reflector.getAllAndOverride.mockReturnValue([Role.USER]);
    expect(guard.canActivate(createContext(undefined))).toBe(false);
  });

  it('allows USER when USER role is permitted', () => {
    reflector.getAllAndOverride.mockReturnValue([Role.USER, Role.ADMIN]);
    expect(
      guard.canActivate(createContext({ userId: '1', email: 'u@test.dev', role: Role.USER })),
    ).toBe(true);
  });

  it('denies USER when only ADMIN role is permitted', () => {
    reflector.getAllAndOverride.mockReturnValue([Role.ADMIN]);
    expect(
      guard.canActivate(createContext({ userId: '1', email: 'u@test.dev', role: Role.USER })),
    ).toBe(false);
  });

  it('grants ADMIN full access on any protected route', () => {
    reflector.getAllAndOverride.mockReturnValue([Role.USER]);
    expect(
      guard.canActivate(createContext({ userId: '2', email: 'a@test.dev', role: Role.ADMIN })),
    ).toBe(true);
  });
});
