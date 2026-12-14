import { ConfigService } from '@nestjs/config';
import { buildDatabaseConfig } from './database.config';

describe('buildDatabaseConfig', () => {
  const makeConfig = (values: Record<string, unknown>): ConfigService =>
    ({
      get: jest.fn((key: string, defaultValue?: unknown) =>
        key in values ? values[key] : defaultValue,
      ),
    }) as unknown as ConfigService;

  it('uses DATABASE_URL and enables SSL when sslmode=require is present', () => {
    const options = buildDatabaseConfig(
      makeConfig({
        DATABASE_URL: 'postgresql://user:pass@ep-demo.neon.tech/neondb?sslmode=require',
        DATABASE_SSL: false,
        DATABASE_SYNCHRONIZE: false,
        NODE_ENV: 'production',
      }),
    );

    expect(options).toMatchObject({
      type: 'postgres',
      url: 'postgresql://user:pass@ep-demo.neon.tech/neondb?sslmode=require',
      ssl: { rejectUnauthorized: true },
      migrationsRun: false,
      synchronize: false,
    });
  });

  it('allows opting out of certificate verification explicitly', () => {
    const options = buildDatabaseConfig(
      makeConfig({
        DATABASE_URL: 'postgresql://user:pass@host/db',
        DATABASE_SSL: true,
        DATABASE_SSL_REJECT_UNAUTHORIZED: false,
      }),
    );

    expect(options).toMatchObject({ ssl: { rejectUnauthorized: false } });
  });

  it('falls back to individual POSTGRES_* vars without SSL in local dev', () => {
    const options = buildDatabaseConfig(
      makeConfig({
        POSTGRES_HOST: 'localhost',
        POSTGRES_PORT: 5432,
        POSTGRES_USER: 'starwars',
        POSTGRES_PASSWORD: 'starwars',
        POSTGRES_DB: 'starwars_catalog',
        DATABASE_SSL: false,
        DATABASE_SYNCHRONIZE: false,
        NODE_ENV: 'development',
      }),
    );

    expect(options).toMatchObject({
      type: 'postgres',
      host: 'localhost',
      port: 5432,
      ssl: false,
      migrationsRun: false,
    });
  });
});
