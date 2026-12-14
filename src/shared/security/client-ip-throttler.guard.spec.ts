import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { ThrottlerStorageService } from '@nestjs/throttler';
import { ClientIpThrottlerGuard } from './client-ip-throttler.guard';

class TestableClientIpThrottlerGuard extends ClientIpThrottlerGuard {
  exposeGetTracker(req: Record<string, unknown>): Promise<string> {
    return this.getTracker(req);
  }

  exposeShouldSkip(): Promise<boolean> {
    return this.shouldSkip();
  }
}

describe('ClientIpThrottlerGuard', () => {
  const makeGuard = (env: Record<string, unknown>) =>
    new TestableClientIpThrottlerGuard(
      [{ ttl: 60_000, limit: 10 }],
      new ThrottlerStorageService(),
      new Reflector(),
      { get: jest.fn((key: string) => env[key]) } as unknown as ConfigService,
    );

  it('uses cf-connecting-ip on Render even when req.ip rotates', async () => {
    const guard = makeGuard({ RENDER: 'true' });

    await expect(
      guard.exposeGetTracker({
        ip: '172.70.1.1',
        headers: { 'cf-connecting-ip': '203.0.113.5' },
      }),
    ).resolves.toBe('203.0.113.5');
  });

  it('ignores cf-connecting-ip outside Render and falls back to req.ip', async () => {
    const guard = makeGuard({});

    await expect(
      guard.exposeGetTracker({
        ip: '198.51.100.1',
        headers: { 'cf-connecting-ip': '1.2.3.4' },
      }),
    ).resolves.toBe('198.51.100.1');
  });

  it('skips throttling in test unless AUTH_RATE_LIMIT_ENABLED is true', async () => {
    await expect(makeGuard({ NODE_ENV: 'test' }).exposeShouldSkip()).resolves.toBe(true);
    await expect(
      makeGuard({ NODE_ENV: 'test', AUTH_RATE_LIMIT_ENABLED: true }).exposeShouldSkip(),
    ).resolves.toBe(false);
    await expect(makeGuard({ NODE_ENV: 'production' }).exposeShouldSkip()).resolves.toBe(false);
  });
});
