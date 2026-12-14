import { ConfigService } from '@nestjs/config';
import { DataSource, QueryRunner } from 'typeorm';
import { MigrationRunnerService } from './migration-runner.service';

describe('MigrationRunnerService', () => {
  let queryRunner: jest.Mocked<QueryRunner>;
  let dataSource: jest.Mocked<DataSource>;

  const makeConfig = (values: Record<string, unknown>): ConfigService =>
    ({
      get: jest.fn((key: string, defaultValue?: unknown) =>
        key in values ? values[key] : defaultValue,
      ),
    }) as unknown as ConfigService;

  beforeEach(() => {
    queryRunner = {
      connect: jest.fn().mockResolvedValue(undefined),
      query: jest.fn().mockResolvedValue(undefined),
      release: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<QueryRunner>;

    dataSource = {
      createQueryRunner: jest.fn().mockReturnValue(queryRunner),
      runMigrations: jest.fn().mockResolvedValue([{ name: 'M1' }]),
    } as unknown as jest.Mocked<DataSource>;
  });

  it('acquires and releases PostgreSQL advisory lock around migrations', async () => {
    const service = new MigrationRunnerService(
      dataSource,
      makeConfig({ NODE_ENV: 'production', DATABASE_SYNCHRONIZE: false }),
    );

    await service.runIfEnabled();

    expect(queryRunner.connect).toHaveBeenCalledTimes(1);
    expect(queryRunner.query).toHaveBeenNthCalledWith(1, 'SELECT pg_advisory_lock($1)', [74839201]);
    expect(dataSource.runMigrations).toHaveBeenCalledTimes(1);
    expect(queryRunner.query).toHaveBeenNthCalledWith(
      2,
      'SELECT pg_advisory_unlock($1)',
      [74839201],
    );
    expect(queryRunner.release).toHaveBeenCalledTimes(1);
  });

  it('always unlocks and releases even when runMigrations throws', async () => {
    dataSource.runMigrations.mockRejectedValue(new Error('migration failed'));
    const service = new MigrationRunnerService(
      dataSource,
      makeConfig({ DATABASE_RUN_MIGRATIONS: true }),
    );

    await expect(service.runIfEnabled()).rejects.toThrow('migration failed');
    expect(queryRunner.query).toHaveBeenNthCalledWith(
      2,
      'SELECT pg_advisory_unlock($1)',
      [74839201],
    );
    expect(queryRunner.release).toHaveBeenCalledTimes(1);
  });

  it('skips migrations in test environment unless DATABASE_RUN_MIGRATIONS is true', async () => {
    const service = new MigrationRunnerService(dataSource, makeConfig({ NODE_ENV: 'test' }));

    await service.runIfEnabled();

    expect(dataSource.createQueryRunner).not.toHaveBeenCalled();
    expect(dataSource.runMigrations).not.toHaveBeenCalled();
  });
});
