import { validateEnv } from './env.validation';

const base = { JWT_SECRET: 'a-sufficiently-long-secret-value' };

describe('validateEnv', () => {
  it('applies defaults when PORT is undefined or empty', () => {
    expect(validateEnv({ ...base, PORT: undefined }).PORT).toBe(3000);
    expect(validateEnv({ ...base, PORT: '' }).PORT).toBe(3000);
    expect(validateEnv({ ...base, PORT: '8080' }).PORT).toBe(8080);
  });

  it('rejects invalid JWT_EXPIRES_IN', () => {
    expect(() => validateEnv({ ...base, JWT_EXPIRES_IN: 'invalid-duration' })).toThrow(
      /JWT_EXPIRES_IN/,
    );
    expect(validateEnv({ ...base, JWT_EXPIRES_IN: '15m' }).JWT_EXPIRES_IN).toBe('15m');
  });

  it('rejects invalid SWAPI_SYNC_CRON', () => {
    expect(() => validateEnv({ ...base, SWAPI_SYNC_CRON: 'not-a-cron' })).toThrow(
      /SWAPI_SYNC_CRON/,
    );
  });

  it('rejects placeholder JWT secret and synchronize=true in production', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        JWT_SECRET: 'replace-with-a-strong-secret-at-least-32-chars',
      }),
    ).toThrow(/placeholder/);
    expect(() =>
      validateEnv({ ...base, NODE_ENV: 'production', DATABASE_SYNCHRONIZE: 'true' }),
    ).toThrow(/DATABASE_SYNCHRONIZE/);
    expect(() => validateEnv({ ...base, NODE_ENV: 'production' })).not.toThrow();
  });

  it('defaults DATABASE_SSL_REJECT_UNAUTHORIZED to true', () => {
    expect(validateEnv(base).DATABASE_SSL_REJECT_UNAUTHORIZED).toBe(true);
    expect(
      validateEnv({ ...base, DATABASE_SSL_REJECT_UNAUTHORIZED: 'false' })
        .DATABASE_SSL_REJECT_UNAUTHORIZED,
    ).toBe(false);
  });
});
