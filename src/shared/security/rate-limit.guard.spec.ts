import { ExecutionContext, HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { RateLimitGuard } from './rate-limit.guard';

describe('RateLimitGuard', () => {
  const headers: Record<string, string | number> = {};
  const makeContext = (
    ip: string,
    extraHeaders?: Record<string, string | string[] | undefined>,
  ): ExecutionContext =>
    ({
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({
          ip,
          method: 'POST',
          baseUrl: '',
          path: '/auth/login',
          headers: extraHeaders,
        }),
        getResponse: () => ({
          setHeader: (name: string, value: string | number) => {
            headers[name] = value;
          },
        }),
      }),
    }) as unknown as ExecutionContext;

  const makeGuard = (options: unknown, env: Record<string, unknown>) =>
    new RateLimitGuard(
      { getAllAndOverride: jest.fn().mockReturnValue(options) } as unknown as Reflector,
      { get: jest.fn((key: string) => env[key]) } as unknown as ConfigService,
    );

  it('blocks after the limit with 429 and Retry-After', () => {
    const guard = makeGuard({ limit: 2, windowMs: 60_000 }, { NODE_ENV: 'production' });
    expect(guard.canActivate(makeContext('1.1.1.1'))).toBe(true);
    expect(guard.canActivate(makeContext('1.1.1.1'))).toBe(true);
    expect(() => guard.canActivate(makeContext('1.1.1.1'))).toThrow(HttpException);
    expect(headers['Retry-After']).toBeGreaterThanOrEqual(1);
    expect(guard.canActivate(makeContext('2.2.2.2'))).toBe(true);
  });

  it('is disabled in the test environment unless explicitly enabled', () => {
    const disabled = makeGuard({ limit: 1, windowMs: 1000 }, { NODE_ENV: 'test' });
    for (let i = 0; i < 5; i++) expect(disabled.canActivate(makeContext('3.3.3.3'))).toBe(true);

    const enabled = makeGuard(
      { limit: 1, windowMs: 1000 },
      { NODE_ENV: 'test', AUTH_RATE_LIMIT_ENABLED: true },
    );
    enabled.canActivate(makeContext('3.3.3.3'));
    expect(() => enabled.canActivate(makeContext('3.3.3.3'))).toThrow(HttpException);
  });

  it('allows routes without rate-limit metadata', () => {
    const guard = makeGuard(undefined, { NODE_ENV: 'production' });
    expect(guard.canActivate(makeContext('4.4.4.4'))).toBe(true);
  });

  it('uses cf-connecting-ip on Render even when req.ip rotates across proxy hops', () => {
    const guard = makeGuard(
      { limit: 2, windowMs: 60_000 },
      { NODE_ENV: 'production', RENDER: 'true' },
    );
    expect(
      guard.canActivate(makeContext('172.70.1.1', { 'cf-connecting-ip': '203.0.113.5' })),
    ).toBe(true);
    expect(
      guard.canActivate(makeContext('172.70.1.2', { 'cf-connecting-ip': '203.0.113.5' })),
    ).toBe(true);
    expect(() =>
      guard.canActivate(makeContext('172.70.1.3', { 'cf-connecting-ip': '203.0.113.5' })),
    ).toThrow(HttpException);
  });

  it('ignores cf-connecting-ip when not running on Render', () => {
    const guard = makeGuard({ limit: 1, windowMs: 60_000 }, { NODE_ENV: 'production' });
    expect(guard.canActivate(makeContext('198.51.100.1', { 'cf-connecting-ip': '1.2.3.4' }))).toBe(
      true,
    );
    expect(() =>
      guard.canActivate(makeContext('198.51.100.1', { 'cf-connecting-ip': '5.6.7.8' })),
    ).toThrow(HttpException);
  });
});
